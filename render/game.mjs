/**
 * ゲーム全体の配線（入力・ループ・画面の移り変わり）。DOM とエンジンは env で受け取る。
 * こうしておくと、偽エンジンでも本物でも、DOM の代役でも同じコードが動く（tests/wiring.test.mjs）。
 *
 * env: { document, window, engine, storage, now(), raf(cb), AudioContextCtor, Date }
 * engine: courseFor, practiceCourse, cueInterval, createRun, pointer, advance, view, drainEvents,
 *         mihonRun, traceOf, ghostAt, resultOf  （DESIGN.md §11 の契約）
 */
import { bindScreens } from "./screens.mjs";
import { drawFrame, idleView, attractView, clientToLogical } from "./draw.mjs";
import { PALETTES } from "./runner.mjs";
import { createFx, fxEvents, fxUpdate, fxTap, resetFx } from "./fx.mjs";
import { createInput } from "./input.mjs";
import { RUNNER_X, GROUND_Y, VIEW_W, VIEW_H } from "./layout.mjs";
import {
  createSfx,
  unlockSfx,
  setMuted,
  setCueSound,
  play,
  soundForEvent,
  soundForCue,
} from "./sound.mjs";
import {
  getJstDate,
  loadStore,
  saveStore,
  setPrefs,
  totalRuns,
  ghostBestFor,
  recordRun,
  shareText,
  sharePageUrl,
  tweetShareUrl,
  lineShareUrl,
} from "./share.mjs";
import { S } from "./strings.mjs";

const COUNT_STEP = 1.0; // 3・2・1 の1つぶん（秒）
const GO_SHOW = 0.7; // 「どん！」を出している長さ
const RESULT_DELAY = 1.3; // ゴールしてから結果を出すまで（秒）

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function createGame(env) {
  const { document: doc, window: win, engine: E } = env;
  const now = env.now || (() => performance.now());
  const raf = env.raf || ((cb) => win.requestAnimationFrame(cb));
  const storage = env.storage;

  const screens = bindScreens(doc);
  const canvas = screens.el.canvas;
  const ctx = canvas.getContext("2d", { alpha: false });
  const fx = createFx();

  let store = loadStore(storage);
  const sfx = createSfx({ AudioContextCtor: env.AudioContextCtor, muted: store.muted, cueOn: store.cue });

  let dateObj = getJstDate(env.Date ? new env.Date() : new Date());
  let course = E.courseFor(dateObj.dateJst);
  let mihon = null;
  let mihonMs = 0;
  function buildMihon() {
    const t0 = now();
    mihon = E.mihonRun(course);
    mihonMs = now() - t0;
  }
  buildMihon();

  let mode = "title"; // title | how | practice | countdown | run | finishing | result
  let practice = false;
  let runCourse = course;
  let state = null;
  let curView = idleView(0);
  let ghosts = []; // { id, label, trace, pal, color }
  let ghostBest = null;
  let showHints = false;
  let cdStart = 0;
  let runStart = 0;
  let pausedAt = null;
  let finishedAt = 0;
  let lastEvents = [];
  let cue = { last: 0, next: 0.48, t: 0 };
  let clock = 0;
  let lastTs = null;
  let lastShare = { text: "", url: "" };
  let landscape = win.innerWidth >= win.innerHeight;
  let cdIdx = -1;
  const sent = []; // QA 用: エンジンへ渡した入力の記録（最新 200 件）

  screens.setMuteUi(sfx.muted);
  screens.setCueUi(sfx.cueOn);
  screens.setPortrait(!landscape);

  // ---- 時刻 ----
  function runT(ms) {
    return (ms - runStart) / 1000;
  }

  function enabled() {
    return landscape && pausedAt == null && (mode === "run" || mode === "finishing");
  }

  // ---- 入力 ----
  const input = createInput({
    toLogical: (e) => clientToLogical(canvas, e.clientX, e.clientY),
    timeOf: (e) => runT(typeof e.timeStamp === "number" && e.timeStamp > 0 ? e.timeStamp : now()),
    send: (ev) => {
      sent.push(ev);
      if (sent.length > 200) sent.shift();
      if (!state) return;
      E.pointer(state, ev);
      if (ev.type === "down") fxTap(fx, ev.x, ev.y);
      curView = E.view(state);
      absorbEvents(ev.t);
    },
    enabled: () => enabled() && !!state,
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType && e.pointerType !== "touch") {
      try {
        canvas.setPointerCapture?.(e.pointerId);
      } catch {
        /* ignore */
      }
    }
    unlock();
    input.down(e);
  }, { passive: false });
  win.addEventListener("pointerup", (e) => input.up(e), { passive: false });
  win.addEventListener("pointercancel", (e) => input.cancel(e), { passive: false });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  const stopTouch = (e) => {
    if ((mode === "run" || mode === "countdown" || mode === "finishing") && e.cancelable) e.preventDefault();
  };
  canvas.addEventListener("touchstart", stopTouch, { passive: false });
  win.addEventListener("touchmove", stopTouch, { passive: false });

  // ---- 音 ----
  function unlock() {
    unlockSfx(sfx);
  }
  win.addEventListener("pointerdown", unlock, { capture: true });
  win.addEventListener("keydown", unlock);

  // ---- 走りの管理 ----
  function absorbEvents(t) {
    if (!state) return;
    const evs = E.drainEvents(state);
    if (!evs.length) return;
    const v = E.view(state);
    curView = v;
    fxEvents(fx, evs, v, { x: RUNNER_X, y: GROUND_Y });
    for (const e of evs) soundForEvent(sfx, e, v);
    lastEvents = evs;
    if (v.phase === "fallen") {
      cue.last = t;
      cue.next = t + 0.48;
    }
  }

  function prepareGhosts() {
    ghosts = [];
    ghostBest = null;
    if (practice) return;
    ghostBest = ghostBestFor(store, dateObj.dateJst);
    if (ghostBest) {
      ghosts.push({
        id: "best",
        label: ghostBest.label === "prev" ? S.hud.prevBest : S.hud.best,
        trace: ghostBest.trace,
        pal: PALETTES.best,
        color: "rgba(217,115,28,0.92)",
      });
    }
    ghosts.push({ id: "mihon", label: S.hud.mihon, trace: mihon.trace, pal: PALETTES.mihon, color: "rgba(53,103,201,0.92)" });
  }

  function refreshDay() {
    const d = getJstDate(env.Date ? new env.Date() : new Date());
    if (d.dateJst !== dateObj.dateJst) {
      dateObj = d;
      course = E.courseFor(d.dateJst);
      buildMihon();
    }
    store = loadStore(storage);
  }

  function startRun(isPractice) {
    if (!landscape) {
      screens.setPortrait(true);
      return;
    }
    unlock();
    refreshDay();
    practice = isPractice;
    runCourse = isPractice ? E.practiceCourse() : course;
    state = E.createRun(runCourse);
    curView = E.view(state);
    resetFx(fx);
    input.cancelAll(0);
    prepareGhosts();
    showHints = isPractice || totalRuns(store) === 0;
    mode = "countdown";
    cdStart = now();
    cdIdx = -1;
    cue = { last: 0, next: E.cueInterval(runCourse, 0), t: 0 };
    screens.hideAll();
    screens.setPlayUi(true);
    screens.setPlaying(true);
    screens.setCueUi(sfx.cueOn);
  }

  function goTitle() {
    mode = "title";
    state = null;
    practice = false;
    ghosts = [];
    resetFx(fx);
    input.cancelAll(0);
    screens.setPlayUi(false);
    screens.setPlaying(false);
    refreshDay();
    const gb = ghostBestFor(store, dateObj.dateJst);
    screens.fillTitle({ course, best: gb, bestLabel: gb?.label === "prev" ? S.hud.prevBest : S.hud.best });
    screens.show("title");
  }

  function finishRun() {
    mode = "result";
    screens.setPlayUi(false);
    screens.setPlaying(false);
    const v = E.view(state);
    const best = !practice && ghostBest ? { time: ghostBest.time, falls: ghostBest.falls } : null;
    const result = { ...E.resultOf(state, practice ? null : mihon, best), bestLabel: ghostBest?.label === "prev" ? S.hud.prevBest : S.hud.best };
    let isBest = false;
    if (!practice && result.finished) {
      const rec = recordRun(store, dateObj.dateJst, {
        finished: true,
        practice: false,
        time: result.time,
        falls: result.falls,
        trace: E.traceOf(state),
      });
      if (rec.saved) saveStore(store, storage);
      isBest = rec.isBest && (!ghostBest || ghostBest.label === "today" || result.time < ghostBest.time);
      lastShare = { text: shareText(dateObj, result.time, result.gradeId), url: sharePageUrl(win.location) };
    }
    curView = v;
    if (isBest) play(sfx, "best");
    screens.showResult({ result, practice, course: runCourse, isBest });
    qa.lastResult = { ...result, isBest };
  }

  function pause() {
    if (pausedAt != null) return;
    if (!(mode === "countdown" || mode === "run" || mode === "finishing")) return;
    pausedAt = now();
    input.cancelAll(Math.max(0, runT(pausedAt)));
  }

  function resume() {
    if (pausedAt == null) return;
    if (!landscape || doc.visibilityState === "hidden") return;
    const shift = now() - pausedAt;
    cdStart += shift;
    runStart += shift;
    finishedAt += shift;
    pausedAt = null;
    lastTs = null;
  }

  function applyOrientation() {
    const next = win.innerWidth >= win.innerHeight;
    landscape = next;
    screens.setPortrait(!next);
    if (!next) pause();
    else resume();
  }
  win.addEventListener("resize", applyOrientation);
  win.addEventListener("orientationchange", applyOrientation);
  doc.addEventListener("visibilitychange", () => {
    if (doc.visibilityState === "hidden") pause();
    else resume();
  });

  // ---- 画面のボタン ----
  const on = (el, fn) => el?.addEventListener("click", (e) => { e.preventDefault?.(); unlock(); fn(e); });
  on(screens.el.btnRun, () => startRun(false));
  on(screens.el.btnPractice, () => {
    mode = "practice";
    screens.show("practice");
  });
  on(screens.el.practiceGo, () => startRun(true));
  on(screens.el.practiceBack, goTitle);
  on(screens.el.btnHow, () => {
    mode = "how";
    screens.show("how");
  });
  on(screens.el.howPrev, () => screens.setHowPage(screens.howPage() - 1));
  on(screens.el.howNext, () => screens.setHowPage(screens.howPage() + 1));
  on(screens.el.howClose, goTitle);
  on(screens.el.howStart, () => startRun(false));
  on(screens.el.resAgain, () => startRun(practice));
  on(screens.el.resRun, () => startRun(false));
  on(screens.el.resTitle, goTitle);
  on(screens.el.resShare, () => {
    if (typeof win.navigator?.share === "function") {
      win.navigator.share({ text: lastShare.text, url: lastShare.url || undefined }).catch(() => {});
    } else screens.el.shareRow.hidden = false;
  });
  on(screens.el.btnShareX, () => win.open?.(tweetShareUrl(lastShare), "_blank", "noopener,noreferrer"));
  on(screens.el.btnShareLine, () => win.open?.(lineShareUrl(lastShare), "_blank", "noopener,noreferrer"));
  on(screens.el.btnQuit, () => {
    if (screens.quitTap(now())) goTitle();
  });
  on(screens.el.btnMute, () => {
    setMuted(sfx, !sfx.muted);
    screens.setMuteUi(sfx.muted);
    setPrefs(store, { muted: sfx.muted });
    saveStore(store, storage);
  });
  on(screens.el.btnCue, () => {
    setCueSound(sfx, !sfx.cueOn);
    screens.setCueUi(sfx.cueOn);
    setPrefs(store, { cue: sfx.cueOn });
    saveStore(store, storage);
  });

  // ---- ループ ----
  function frame(ts) {
    const nowMs = ts ?? now();
    if (lastTs == null) lastTs = nowMs;
    const dt = clamp((nowMs - lastTs) / 1000, 0, 0.1);
    lastTs = nowMs;
    clock += dt;
    if (pausedAt == null) update(nowMs);
    fxUpdate(fx, dt);
    paint();
    raf(frame);
  }

  function update(ms) {
    if (mode === "title" || mode === "how" || mode === "practice") {
      curView = attractView(course, clock);
      return;
    }
    if (mode === "countdown") {
      const el = (ms - cdStart) / 1000;
      const idx = Math.min(3, Math.floor(el / COUNT_STEP));
      if (idx !== cdIdx) {
        cdIdx = idx;
        play(sfx, idx >= 3 ? "go" : "count");
      }
      curView = E.view(state);
      if (el >= 3 * COUNT_STEP) {
        mode = "run";
        runStart = cdStart + 3 * COUNT_STEP * 1000;
      } else return;
    }
    if (mode === "run" || mode === "finishing") {
      const t = Math.max(0, runT(ms));
      if (mode === "run") {
        E.advance(state, t);
        absorbEvents(t);
        const v = E.view(state);
        curView = v;
        if (v.phase === "finished" || v.phase === "timeup") {
          mode = "finishing";
          finishedAt = ms;
          input.cancelAll(t);
        } else {
          // リズムの合図
          if (t - cue.last > 1.2) cue = { last: t, next: t + E.cueInterval(runCourse, v.x), t };
          while (t >= cue.next) {
            const iv = E.cueInterval(runCourse, v.x);
            cue.last = cue.next;
            cue.next = cue.last + iv;
            if (v.phase === "run") soundForCue(sfx, iv < 0.4);
          }
          cue.t = t;
        }
      }
      if (mode === "finishing" && ms - finishedAt >= RESULT_DELAY * 1000) finishRun();
    }
  }

  function paint() {
    const v = curView;
    let countdown = null;
    if (mode === "countdown" || (mode === "run" && runT(now()) < GO_SHOW - 0.0)) {
      const el = (mode === "countdown" ? (now() - cdStart) / 1000 : 3 * COUNT_STEP + runT(now()));
      if (el < 3 * COUNT_STEP + GO_SHOW) {
        const idx = Math.min(3, Math.floor(el / COUNT_STEP));
        countdown = { idx, frac: idx >= 3 ? (el - 3 * COUNT_STEP) / GO_SHOW : el - idx * COUNT_STEP };
      }
    }
    const drawMode = mode === "finishing" ? "run" : mode;
    let drawGhosts = [];
    if (state && (mode === "countdown" || mode === "run" || mode === "finishing" || mode === "result")) {
      const gt = Math.max(0, v.t || 0);
      drawGhosts = ghosts.map((g) => ({ ...g, pose: E.ghostAt(g.trace, gt) }));
    }
    drawFrame(ctx, {
      course: state ? runCourse : course,
      view: v,
      clock,
      reduced: false,
      practice,
      runnerX: mode === "title" || mode === "how" || mode === "practice" ? 752 : undefined,
      ghosts: drawGhosts,
      showHints,
      cueOn: sfx.cueOn,
      cue,
      down: v.held || {},
      fx,
      countdown,
      mode: drawMode,
    });
    if (mode === "how") screens.tickHow(clock);
  }

  // ---- 開始 ----
  function start() {
    goTitle();
    paint();
    raf(frame);
  }

  function alignClock(opts = {}) {
    if (!state) return;
    const ms = now();
    runStart = ms - Math.max(0, state.t) * 1000;
    if (mode === "countdown") mode = "run";
    curView = E.view(state);
    if (curView.phase === "finished" || curView.phase === "timeup") {
      if (opts.showResult) finishRun();
      else {
        mode = "finishing";
        finishedAt = opts.immediate ? ms - RESULT_DELAY * 1000 - 20 : ms;
      }
    }
  }

  const qa = {
    getMode: () => mode,
    getState: () => state,
    getView: () => curView,
    getFx: () => fx,
    getSent: () => sent.slice(),
    getSfx: () => sfx,
    getStore: () => store,
    getMihon: () => mihon,
    getCourse: () => course,
    getLastEvents: () => lastEvents,
    isPaused: () => pausedAt != null,
    mihonMs: () => mihonMs,
    frame,
    startRun,
    goTitle,
    alignClock,
    lastResult: null,
  };

  return { start, qa, screens };
}
