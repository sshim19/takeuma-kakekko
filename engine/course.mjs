/** コース（日次の一本橋）と、リズムの合図の間隔。DESIGN.md §2 / §3-6。 */
import { hashSeed, rngStep } from "./rng.mjs";
import {
  COURSE_LENGTH, PRACTICE_LENGTH, BRIDGE_START_MIN, BRIDGE_START_RANGE, BRIDGE_LEN_MIN, BRIDGE_LEN_RANGE, CUE_BASE, CUE_BRIDGE,
} from "./constants.mjs";

export function courseFor(dateStr) {
  let a = hashSeed(`takeuma-kakekko:${dateStr}`);
  const s1 = rngStep(a);
  const s2 = rngStep(s1.a);
  const start = BRIDGE_START_MIN + Math.floor(s1.value * BRIDGE_START_RANGE);
  const len = BRIDGE_LEN_MIN + Math.floor(s2.value * BRIDGE_LEN_RANGE);
  return { dateStr, length: COURSE_LENGTH, bridge: { start, len }, practice: false };
}

export function practiceCourse() {
  return { dateStr: null, length: PRACTICE_LENGTH, bridge: null, practice: true };
}

const smooth = (a, b, x) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** 合図の間隔（秒）。通常 0.48 → 橋の手前 (start−12 … −3) m で 0.33 へ → 橋の上は 0.33 → 橋のあと (end … +8) m で 0.48 へ。ボットも描画も同じ関数。 */
export function cueInterval(course, x) {
  if (!course || !course.bridge) return CUE_BASE;
  const { start, len } = course.bridge;
  const w = smooth(start - 12, start - 3, x) * (1 - smooth(start + len, start + len + 8, x));
  return CUE_BASE + (CUE_BRIDGE - CUE_BASE) * w;
}

export function bridgeAt(course, x) {
  return !!course.bridge && x >= course.bridge.start && x < course.bridge.start + course.bridge.len;
}
