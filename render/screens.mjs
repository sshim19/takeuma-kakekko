/** HTML の画面（タイトル・遊び方・れんしゅう・結果・縦向き）。文言は strings.mjs から入れる。 */
import { S, TITLE, timeText, fallsText, gradeLabel, diffMihonText, diffBestText, timeupText, bridgeMapLabel } from "./strings.mjs";
import { L, VIEW_W, VIEW_H, placeRect, chipRects, tapSize } from "./layout.mjs";
import { drawHowCard, GUIDE_PAGES } from "./hand-guides.mjs";

function lookup(path) {
  return path.split(".").reduce((o, k) => (o == null ? o : o[k]), S);
}

/** data-s / data-aria の文言を、strings.mjs から流し込む。 */
export function fillCopy(root) {
  root.querySelectorAll("[data-s]").forEach((el) => {
    const v = lookup(el.dataset.s);
    if (typeof v === "string") el.textContent = v;
  });
  root.querySelectorAll("[data-aria]").forEach((el) => {
    const v = lookup(el.dataset.aria);
    if (typeof v === "string") el.setAttribute("aria-label", v);
  });
}

export const QUIT_CONFIRM_MS = 2200;
const NAMES = ["title", "how", "practice", "result"];

export function bindScreens(doc) {
  const $ = (id) => doc.getElementById(id);
  const el = {
    view: $("view"),
    ui: $("ui"),
    canvas: $("game"),
    playUi: $("play-ui"),
    btnQuit: $("btn-quit"),
    btnCue: $("btn-cue"),
    btnMute: $("btn-mute"),
    portrait: $("screen-portrait"),
    screens: Object.fromEntries(NAMES.map((n) => [n, $(`screen-${n}`)])),
    btnRun: $("btn-run"),
    btnPractice: $("btn-practice"),
    btnHow: $("btn-how"),
    map: $("map"),
    mapRange: $("map-range"),
    titleBest: $("title-best"),
    howCanvas: $("how-canvas"),
    howText: $("how-text"),
    howDots: $("how-dots"),
    howPrev: $("how-prev"),
    howNext: $("how-next"),
    howStart: $("how-start"),
    howClose: $("how-close"),
    practiceGo: $("practice-go"),
    practiceBack: $("practice-back"),
    resHead: $("result-heading"),
    resTime: $("result-time"),
    resGrade: $("result-grade"),
    resNewBest: $("result-newbest"),
    resFalls: $("result-falls"),
    resMihon: $("result-mihon"),
    resBest: $("result-best"),
    resTip: $("result-tip"),
    resAgain: $("result-again"),
    resRun: $("result-run"),
    resTitle: $("result-title"),
    resShare: $("result-share"),
    shareRow: $("share-row"),
    btnShareX: $("btn-share-x"),
    btnShareLine: $("btn-share-line"),
  };
  fillCopy(doc);
  doc.title = TITLE;
  let quitTimer = null;
  let quitArmedAt = null;

  let howPage = 0;
  let howT0 = 0;
  let current = "title";

  // UI 層は 844×390 の固定サイズで作り、画面の大きさに合わせて拡大縮小する。
  function fitUi() {
    const w = el.view.clientWidth || VIEW_W;
    const scale = w / VIEW_W;
    el.ui.style.transform = `scale(${scale})`;
    // 画面が小さいときも、押す所は 44 CSS px 以上（論理座標で広げる）
    el.ui.style.setProperty("--tap", `${tapSize(scale)}px`);
    const r = chipRects(scale);
    placeRect(el.btnQuit, r.quitBtn);
    placeRect(el.btnCue, r.cueBtn);
    placeRect(el.btnMute, r.muteBtn);
  }
  fitUi();
  if (typeof ResizeObserver === "function") new ResizeObserver(fitUi).observe(el.view);
  doc.defaultView?.addEventListener("resize", fitUi);

  function show(name) {
    current = name;
    for (const n of NAMES) el.screens[n].hidden = n !== name;
    if (name === "how") setHowPage(0);
    const h = name && el.screens[name]?.querySelector("h1");
    h?.focus?.({ preventScroll: true });
  }

  function hideAll() {
    current = null;
    for (const n of NAMES) el.screens[n].hidden = true;
  }

  function setPlayUi(on) {
    el.playUi.hidden = !on;
    if (!on) resetQuit();
  }

  /** 「やめる」は 1 回目のタップで「もう一度」に変わり、約 2 秒のあいだにもう一度押すと実行される（親指が触れても走りが消えない）。 */
  function resetQuit() {
    if (quitTimer != null) clearTimeout(quitTimer);
    quitTimer = null;
    quitArmedAt = null;
    el.btnQuit.classList.remove("is-confirm");
    el.btnQuit.textContent = S.hud.quit;
  }

  /** true なら実行してよい（2 回目のタップ）。false なら確認待ちにした。 */
  function quitTap(nowMs = 0) {
    if (quitArmedAt != null && nowMs - quitArmedAt <= QUIT_CONFIRM_MS) {
      resetQuit();
      return true;
    }
    resetQuit();
    quitArmedAt = nowMs;
    el.btnQuit.classList.add("is-confirm");
    el.btnQuit.textContent = S.hud.quitConfirm;
    quitTimer = setTimeout(resetQuit, QUIT_CONFIRM_MS);
    quitTimer?.unref?.();
    return false;
  }

  function setMuteUi(muted) {
    el.btnMute.classList.toggle("is-muted", muted);
    el.btnMute.setAttribute("aria-pressed", String(muted));
    el.btnMute.setAttribute("aria-label", muted ? S.hud.unmute : S.hud.mute);
  }

  function setCueUi(on) {
    el.btnCue.textContent = on ? S.hud.cueStateOn : S.hud.cueStateOff;
    el.btnCue.classList.toggle("is-off", !on);
    el.btnCue.setAttribute("aria-pressed", String(on));
    el.btnCue.setAttribute("aria-label", on ? S.hud.cueOn : S.hud.cueOff);
  }

  function setPortrait(on) {
    el.portrait.hidden = !on;
    doc.documentElement.classList.toggle("is-portrait", on);
  }

  function setPlaying(on) {
    doc.documentElement.classList.toggle("is-playing", on);
  }

  function setHowPage(i) {
    howPage = Math.max(0, Math.min(GUIDE_PAGES - 1, i));
    howT0 = 0;
    el.howText.textContent = howPage < S.how.cards.length ? S.how.cards[howPage] : S.how.bridge;
    const last = howPage === GUIDE_PAGES - 1;
    el.howPrev.hidden = howPage === 0;
    el.howNext.hidden = last;
    el.howStart.hidden = !last;
    el.howDots.replaceChildren(
      ...Array.from({ length: GUIDE_PAGES }, (_, k) => {
        const d = doc.createElement("i");
        if (k === howPage) d.className = "on";
        return d;
      }),
    );
  }

  function tickHow(seconds) {
    if (current !== "how") return;
    if (!howT0) howT0 = seconds;
    const ctx = el.howCanvas.getContext("2d");
    drawHowCard(ctx, howPage, seconds - howT0);
  }

  function fillTitle({ course, best, bestLabel }) {
    el.mapRange.textContent = bridgeMapLabel(course);
    if (best) {
      el.titleBest.textContent = `${bestLabel || S.hud.best} ${timeText(best.time)}`;
    } else el.titleBest.textContent = "";
    drawMap(el.map, course);
  }

  function showResult({ result, practice, course, isBest }) {
    const timeup = !result.finished;
    el.resHead.textContent = practice ? S.result.practiceHeading : timeup ? S.result.timeupHeading : S.result.heading;
    el.resTime.textContent = timeup ? timeupText(result.distance, course.length) : practice ? "" : timeText(result.time);
    el.resTime.classList.toggle("is-text", timeup);
    el.resTime.hidden = practice && !timeup ? true : false;
    el.resGrade.textContent = practice || timeup ? "" : gradeLabel(result.gradeId);
    el.resGrade.hidden = practice || timeup;
    el.resFalls.textContent = fallsText(result.falls);
    const showCmp = !practice && !timeup;
    el.resMihon.textContent = showCmp && result.diffMihon != null ? diffMihonText(result.diffMihon) : "";
    el.resMihon.hidden = !showCmp;
    const bd = showCmp ? diffBestText(result.diffBest, result.bestLabel || S.hud.best) : "";
    el.resBest.textContent = bd;
    el.resBest.hidden = !bd;
    el.resNewBest.hidden = !(showCmp && isBest);
    el.resTip.textContent = S.result.practiceTip;
    el.resTip.hidden = !(practice && !timeup);
    el.resAgain.textContent = practice ? S.result.againPractice : S.result.again;
    el.resRun.hidden = !practice;
    el.resShare.hidden = practice || timeup;
    el.shareRow.hidden = true;
    show("result");
  }

  return {
    el,
    show,
    hideAll,
    current: () => current,
    setPlayUi,
    quitTap,
    resetQuit,
    setMuteUi,
    setCueUi,
    setPortrait,
    setPlaying,
    setHowPage,
    howPage: () => howPage,
    tickHow,
    fillTitle,
    showResult,
    fitUi,
  };
}

/** タイトルの小さな橋の地図。 */
export function drawMap(canvas, course) {
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  const x0 = 14;
  const x1 = W - 14;
  const y = 38;
  const px = (m) => x0 + ((x1 - x0) * m) / course.length;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#cdbb9c";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  if (course.bridge) {
    ctx.strokeStyle = "#8a5a2b";
    ctx.lineCap = "butt";
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(px(course.bridge.start), y);
    ctx.lineTo(px(course.bridge.start + course.bridge.len), y);
    ctx.stroke();
    ctx.fillStyle = "#e5632c";
    const fx = px(course.bridge.start - 12);
    ctx.fillRect(fx - 1, y - 24, 2, 20);
    ctx.beginPath();
    ctx.moveTo(fx + 1, y - 24);
    ctx.lineTo(fx + 13, y - 20);
    ctx.lineTo(fx + 1, y - 15);
    ctx.fill();
  }
  ctx.fillStyle = "#e03a3a";
  ctx.beginPath();
  ctx.arc(x0, y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#33261a";
  ctx.fillRect(x1 - 1, y - 20, 2, 20);
  ctx.fillRect(x1 - 1, y - 20, 12, 8);
}
