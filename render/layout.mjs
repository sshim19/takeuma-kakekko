/** 844×390 の論理座標での配置。描画・HTML ボタン・テストが同じ数字を使う。 */
export const VIEW_W = 844;
export const VIEW_H = 390;

export const PAD_SPLIT_X = 422; // エンジンの判定と同じ（engine/constants.mjs の PAD_SPLIT_X）
export const PAD_MIN_Y = 130;

export const L = {
  quitBtn: { x: 8, y: 4, w: 84, h: 44 },
  progress: { x: 100, y: 8, w: 232, h: 40 },
  meter: { x: 362, y: 2, w: 120, h: 54 },
  time: { x: 530, y: 6, w: 136, h: 42 },
  cueBtn: { x: 692, y: 4, w: 88, h: 44 },
  muteBtn: { x: 788, y: 4, w: 44, h: 44 },
  scene: { x: 0, y: 52, w: 844, h: 198 },
  padL: { x: 14, y: 262, w: 384, h: 116 },
  padR: { x: 446, y: 262, w: 384, h: 116 },
  cueRing: { x: 400, y: 298, w: 44, h: 44 },
  banner: { x: 262, y: 96, w: 320, h: 74 },
  panel: { x: 60, y: 20, w: 724, h: 350 },
};

export const MIN_TAP = 44; // 画面の上での最小のタップの大きさ（CSS px）

/** 画面が縮むとき（scale < 1）も、押す所が 44 CSS px 以上になるよう、論理座標でのボタンの大きさを広げる。 */
export function tapSize(scale) {
  const s = Number(scale) > 0 ? Number(scale) : 1;
  return Math.ceil(Math.max(MIN_TAP, MIN_TAP / s));
}

/** 走行中の上段のボタン（やめる・合図・消音）。右端と上端の余白は 8。 */
export function chipRects(scale = 1) {
  const t = tapSize(scale);
  const mute = { x: VIEW_W - 8 - t, y: 4, w: t, h: t };
  const cue = { x: mute.x - 8 - 88, y: 4, w: 88, h: t };
  const quit = { x: 8, y: 4, w: 84, h: t };
  return { quitBtn: quit, cueBtn: cue, muteBtn: mute };
}

export const RUNNER_X = 300;
export const GROUND_Y = 232;
export const PPM = 52; // 1m = 52px

export function overlaps(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function inside(r, outer = { x: 0, y: 0, w: VIEW_W, h: VIEW_H }) {
  return r.x >= outer.x && r.y >= outer.y && r.x + r.w <= outer.x + outer.w && r.y + r.h <= outer.y + outer.h;
}

/** 走行中に重なってはいけない部品。 */
export const HUD_PARTS = ["quitBtn", "progress", "meter", "time", "cueBtn", "muteBtn", "padL", "padR", "cueRing"];

export function placeRect(el, r) {
  el.style.left = `${r.x}px`;
  el.style.top = `${r.y}px`;
  el.style.width = `${r.w}px`;
  el.style.height = `${r.h}px`;
}
