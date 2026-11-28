/** 見本（決まったスクリプトを本物のエンジンへ通す）と、走りの軌跡・再生。DESIGN.md §5。 */
import { hashSeed, rngGauss } from "./rng.mjs";
import { createRun, pointer, advance, view } from "./sim.mjs";
import { cueInterval } from "./course.mjs";
import { CAP, REMOUNT, MIHON_INTERVAL, MIHON_JIT, MIHON_DRIFT, CUE_BASE } from "./constants.mjs";

const PAD_X = { L: 211, R: 633 };
const PAD_Y = 320;
const PRESS = 0.07;

/** 見本の走り。基本の間隔 0.50 秒（橋の周りは cueInterval に比例）、間隔の乱れ 4.5%、ドリフト 0.4%。取りこぼし・同時・同足なし。 */
export function mihonRun(course) {
  const s = createRun(course);
  let a = hashSeed(`takeuma-kakekko:mihon:${course.dateStr}`);
  const gauss = () => { const r = rngGauss(a); a = r.a; return r.value; };
  let t = 0.9, side = "L", tempo = 1, id = 1;
  while (s.phase === "run" || s.phase === "fallen") {
    if (t >= CAP) { advance(s, CAP); break; }
    pointer(s, { type: "down", id, x: PAD_X[side], y: PAD_Y, t });
    pointer(s, { type: "up", id, x: PAD_X[side], y: PAD_Y, t: t + PRESS });
    id++;
    tempo = Math.max(0.7, Math.min(1.5, tempo * Math.exp(gauss() * MIHON_DRIFT)));
    const I = (MIHON_INTERVAL / CUE_BASE) * cueInterval(course, view(s).x) * tempo * Math.exp(gauss() * MIHON_JIT);
    t += I;
    side = side === "L" ? "R" : "L";
  }
  return { time: s.finishT, trace: traceOf(s) };
}

/** 走りの軌跡（0.1 秒ごとの距離、足、転倒）。 */
export function traceOf(s) {
  return {
    v: 1, dt: 0.1, xs: s.trace.xs.slice(), steps: s.trace.steps.map((p) => [p[0], p[1]]), falls: s.trace.falls.slice(),
    time: s.finishT, length: s.course.length,
  };
}

/** 時刻 t の影の姿。xs の線形補間。ゴール後は length。 */
export function ghostAt(trace, t) {
  const dt = trace.dt;
  const xs = trace.xs;
  const tt = Math.max(0, t);
  let x;
  if (trace.time != null && tt >= trace.time) x = trace.length;
  else {
    const f = tt / dt;
    const i = Math.floor(f);
    const last = xs.length - 1;
    if (i >= last) {
      // 最後の標本のあと: ゴールの結び目 (time, length) があればそこへ、なければそのまま
      if (trace.time != null && trace.time > last * dt) x = xs[last] + (trace.length - xs[last]) * Math.min(1, (tt - last * dt) / (trace.time - last * dt));
      else x = xs[last];
    } else x = xs[i] + (xs[i + 1] - xs[i]) * (f - i);
  }
  let lastSide = null, stepAge = null;
  let lo = 0, hi = trace.steps.length - 1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (trace.steps[m][0] <= tt) { lastSide = trace.steps[m][1]; stepAge = tt - trace.steps[m][0]; lo = m + 1; } else hi = m - 1;
  }
  let fallen = false;
  for (const f of trace.falls) if (f <= tt && tt < f + REMOUNT) { fallen = true; break; }
  return { x, lastSide, stepAge, fallen };
}
