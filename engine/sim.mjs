/**
 * 竹馬かけっこの物理（DESIGN.md §3 の式どおり）。決定的・DOM なし・Math.random なし。
 * 入力は座標付きの生のポインタ列だけ。足場の判定はここで行う。
 * 入力イベントは自分の時刻 ev.t で適用し、pointer() が先に advance(state, ev.t) を呼ぶ。
 * 物理は固定刻み DT（フレーム番号で数える）。advance は何回に分けて呼んでも同じ結果になる。
 */
import {
  DT, PAD_SPLIT_X, PAD_MIN_Y, REMOUNT, CAP, T_STAR, SIG, VMAX, K, LAM, CATCH, LAM_BR, CATCH_BR, BR_STRIDE, BR_FALL,
  LEAN_AFTER, HOLD_CREDIT, PAUSE_MIN, KICK_EARLY, KICK_LATE, KICK_KNEE, LEAN_RATE, BRACE, BRAKE_TAU, SIMUL, BOUNCE,
} from "./constants.mjs";
import { bridgeAt } from "./course.mjs";

const REMOUNT_FRAMES = Math.round(REMOUNT / DT);
const EPS = 1e-9;

const g = (I) => Math.exp(-(Math.log(I / T_STAR) ** 2) / (2 * SIG * SIG));

export function createRun(course) {
  return {
    phase: "run", course, t: 0, frame: 0,
    x: 0, v: 0, vt: 0, b: 0, r: 0.5, Iref: 0.62,
    lastSide: null, lastT: -9, sinceStand: 0, stride: 0, standCredit: false,
    hold: { L: null, R: null },
    ptr: new Map(), // id -> { side, dead }
    fallUntil: 0, falls: 0, finishT: null,
    wasOnBridge: false, braced: false,
    events: [],
    trace: { xs: [0], steps: [], falls: [] },
  };
}

function padOf(x, y) {
  if (!(y >= PAD_MIN_Y) || !(x >= 0) || !(x < 844) || !(y < 390)) return null;
  return x < PAD_SPLIT_X ? "L" : "R";
}

const onBridgeNow = (s) => bridgeAt(s.course, s.x);

function fall(s, cause, t) {
  const onB = onBridgeNow(s);
  const dir = s.b > 0 ? 1 : s.b < 0 ? -1 : (s.lastSide === "L" ? 1 : -1);
  if (onB) s.x = s.course.bridge.start - 1.5;
  s.falls++;
  s.v = 0; s.vt = 0; s.b = 0; s.r = 0.5; s.Iref = 0.62;
  s.lastSide = null; s.lastT = -9; s.sinceStand = 0; s.stride = 0; s.standCredit = false;
  s.hold.L = null; s.hold.R = null; s.braced = false;
  for (const p of s.ptr.values()) p.dead = true;
  s.phase = "fallen";
  s.fallUntil = s.frame + REMOUNT_FRAMES;
  s.events.push({ type: "fall", cause, dir, t, x: s.x });
  s.trace.falls.push(t);
  if (s.wasOnBridge && !bridgeAt(s.course, s.x)) { s.wasOnBridge = false; s.events.push({ type: "bridge-exit", t }); }
}

function frameStep(s) {
  s.frame++;
  const T = s.frame * DT;
  s.t = T;
  if (s.phase === "fallen") {
    if (s.frame >= s.fallUntil) { s.phase = "run"; s.events.push({ type: "remount", t: T }); }
  } else {
    let braced = false;
    for (const side of ["L", "R"]) {
      const h = s.hold[side];
      if (h !== null && T - h > LEAN_AFTER) { s.b += (side === "R" ? 1 : -1) * LEAN_RATE * DT; braced = true; }
    }
    s.braced = braced;
    const onB = onBridgeNow(s);
    s.b *= Math.exp((onB ? LAM_BR : LAM) * (braced ? BRACE : 1) * DT);
    const lim = onB ? BR_FALL : 1;
    if (Math.abs(s.b) >= lim) {
      fall(s, onB ? "bridge" : "balance", T);
    } else {
      const idle = T - s.lastT;
      if (idle > 1.25 * s.Iref + 0.2) s.vt *= Math.exp(-DT / 0.5);
      if (braced) { s.v *= Math.exp(-DT / BRAKE_TAU); s.vt *= Math.exp(-DT / BRAKE_TAU); }
      else s.v += (s.vt - s.v) * (1 - Math.exp(-DT / 0.3));
      const x0 = s.x;
      s.x += s.v * DT;
      const nb = onBridgeNow(s);
      if (nb !== s.wasOnBridge) { s.wasOnBridge = nb; s.events.push({ type: nb ? "bridge-enter" : "bridge-exit", t: T }); }
      if (s.x >= s.course.length) {
        s.finishT = T - DT + DT * (s.course.length - x0) / (s.x - x0);
        s.x = s.course.length;
        s.phase = "finished";
        s.events.push({ type: "finish", t: s.finishT });
      }
    }
  }
  if (s.frame % 6 === 0) s.trace.xs.push(s.x);
  if (s.phase !== "finished" && T >= CAP - EPS) { s.phase = "timeup"; s.events.push({ type: "timeup", t: T }); }
}

export function advance(s, t) {
  if (!(t > s.t)) return;
  if (s.phase === "finished" || s.phase === "timeup") return;
  const target = Math.floor(t / DT + EPS);
  while (s.frame < target && s.phase !== "finished" && s.phase !== "timeup") frameStep(s);
  if (s.phase === "run" || s.phase === "fallen") s.t = t;
}

function activeHeld(s, side) {
  for (const p of s.ptr.values()) if (p.side === side && !p.dead) return true;
  return false;
}

function releasePointer(s, ev) {
  const p = s.ptr.get(ev.id);
  if (!p) return;
  s.ptr.delete(ev.id);
  if (p.dead) return;
  const h = s.hold[p.side];
  if (h !== null && ev.t - h > HOLD_CREDIT) s.standCredit = true;
  s.hold[p.side] = null;
  const T = s.frame * DT;
  s.braced = (s.hold.L !== null && T - s.hold.L > LEAN_AFTER) || (s.hold.R !== null && T - s.hold.R > LEAN_AFTER);
}

export function pointer(s, ev) {
  if (ev && ev.type !== "down") {
    if (ev.type === "up" || ev.type === "cancel") { advance(s, ev.t); releasePointer(s, ev); }
    return;
  }
  if (!ev) return;
  advance(s, ev.t);
  if (s.phase !== "run") return;
  const t = ev.t;
  const side = padOf(ev.x, ev.y);
  if (!side) return;
  if (s.ptr.has(ev.id)) return;
  if (activeHeld(s, side)) return;
  s.ptr.set(ev.id, { side, dead: false });
  s.hold[side] = t;

  const credit = s.standCredit;
  s.standCredit = false;
  const dtl = t - s.lastT;
  if (s.lastSide && side !== s.lastSide && dtl < SIMUL) { fall(s, "simul", t); return; }
  if (side === s.lastSide && dtl < BOUNCE) return;
  const sgn = side === "L" ? 1 : -1; // 左を上げると体は右へ（+）、右を上げると左へ（−）
  const onB = onBridgeNow(s);
  if (side === s.lastSide) {
    s.b = s.b * (1 - CATCH) + sgn * K * 1.15;
    s.r = Math.max(0, s.r - 0.3);
    s.lastT = t;
    s.events.push({ type: "stumble", cause: "same" });
    if (Math.abs(s.b) >= (onB ? BR_FALL : 1)) fall(s, "same", t);
    return;
  }
  let I = t - s.lastT;
  if (I > 1.6) I = 0.62;
  const first = s.lastSide === null;
  if (credit && I >= PAUSE_MIN) s.sinceStand = 0; // 長く押さえて立て直した後の最初の1歩（本当のひと休みのあと）だけ猶予
  const grace = first || I === 0.62 || s.sinceStand < 2;
  const prevRef = s.Iref;
  const dev = grace ? 0 : Math.abs(Math.log(I / s.Iref));
  // 早すぎる（せっかち）はきびしく。遅れは、小さいうち（KICK_KNEE まで）は同じ、大きく遅れた分はゆるく（1拍ぬけの崖をなだらかに）
  const kick = I > prevRef ? KICK_EARLY * Math.min(dev, KICK_KNEE) + KICK_LATE * Math.max(0, dev - KICK_KNEE) : KICK_EARLY * dev;
  const q = Math.max(0, Math.min(1, 1 - dev / 0.45));
  s.r += (q - s.r) * 0.4;
  s.Iref += (I - s.Iref) * (s.sinceStand < 2 ? 1 : 0.5);
  s.vt = VMAX * g(I) * (0.55 + 0.45 * s.r);
  const stride = (s.v + s.vt) / 2 * Math.min(I, 0.7);
  s.stride = stride;
  const ks = onB ? (stride / BR_STRIDE) ** 2 : 0.7 + 0.3 * stride / 1.5;
  s.b = s.b * (1 - (onB ? CATCH_BR : CATCH)) + sgn * K * ks * (1 + kick);
  s.lastSide = side; s.lastT = t; s.sinceStand++;
  s.events.push({ type: "step", side, t, x: s.x, interval: I, quality: q });
  s.trace.steps.push([t, side]);
}

export function view(s) {
  const onB = onBridgeNow(s) && (s.phase === "run");
  const lim = onBridgeNow(s) ? BR_FALL : 1;
  const lean = Math.max(-1, Math.min(1, s.b / lim));
  const danger = Math.max(0, Math.min(1, (Math.abs(lean) - 0.55) / 0.45));
  const b = s.course.bridge;
  return {
    phase: s.phase, t: s.t, x: s.x, v: s.v, speed01: s.v / VMAX,
    lean, danger, rhythm: s.r,
    nextSide: s.lastSide === null ? null : (s.lastSide === "L" ? "R" : "L"),
    lastSide: s.lastSide, sinceStep: s.lastSide === null ? null : Math.max(0, s.t - s.lastT),
    held: { L: activeHeld(s, "L"), R: activeHeld(s, "R") }, braced: s.braced && s.phase === "run",
    onBridge: onB, bridgeProgress: onB ? Math.max(0, Math.min(1, (s.x - b.start) / b.len)) : null,
    stride: s.stride,
    fallT: s.phase === "fallen" ? Math.max(0, (s.fallUntil - s.frame) * DT) : 0,
    falls: s.falls, finishT: s.finishT,
  };
}

export function drainEvents(s) {
  const e = s.events;
  s.events = [];
  return e;
}
