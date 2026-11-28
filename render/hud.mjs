/** 傾きメーター、進み具合、タイム、足場、リズムの合図、帯の文言。 */
import { L, RUNNER_X } from "./layout.mjs";
import { S, fmtTime, remainText, fallCountdown } from "./strings.mjs";

const FONT = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP",sans-serif';
const clamp01 = (x) => Math.min(1, Math.max(0, x));

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function pill(ctx, text, cx, cy, { font = 12, fg = "#fff", bg = "rgba(30,40,60,0.8)", padX = 8, h = 20 } = {}) {
  ctx.font = `700 ${font}px ${FONT}`;
  const w = ctx.measureText(text).width + padX * 2;
  ctx.fillStyle = bg;
  rrect(ctx, cx - w / 2, cy - h / 2, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, cx, cy + 0.5);
  ctx.textBaseline = "alphabetic";
  return w;
}

/** 傾きメーター: 振り子。緑 ±0.55 / 黄 ±0.8 / 赤。危ないと赤が点滅。 */
export function drawMeter(ctx, view, clock, dim = false) {
  const r = L.meter;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h - 4;
  const R = 46;
  ctx.save();
  ctx.globalAlpha = dim ? 0.6 : 1;
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  rrect(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(51,38,26,0.55)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const MAXA = (62 * Math.PI) / 180;
  const ang = (v) => -Math.PI / 2 + v * MAXA;
  const arc = (a, b, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 9;
    ctx.lineCap = "butt";
    ctx.beginPath();
    ctx.arc(cx, cy, R - 6, ang(a), ang(b));
    ctx.stroke();
  };
  arc(-1, -0.8, "#d8443b");
  arc(-0.8, -0.55, "#f2b632");
  arc(-0.55, 0.55, "#4cae6a");
  arc(0.55, 0.8, "#f2b632");
  arc(0.8, 1, "#d8443b");
  // 危険の点滅
  const danger = view.danger || 0;
  if (danger > 0.35) {
    const on = Math.sin(clock * (10 + danger * 8)) > 0;
    if (on) {
      ctx.fillStyle = `rgba(216,68,59,${(0.18 + 0.25 * danger).toFixed(3)})`;
      rrect(ctx, r.x, r.y, r.w, r.h, 12);
      ctx.fill();
    }
  }
  // 中心の目盛り
  ctx.strokeStyle = "rgba(51,38,26,0.8)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - R + 2);
  ctx.lineTo(cx, cy - R + 8);
  ctx.stroke();
  // 針
  const lean = Math.max(-1, Math.min(1, view.lean || 0));
  const a = ang(lean);
  const tx = cx + Math.cos(a) * (R - 8);
  const ty = cy + Math.sin(a) * (R - 8);
  ctx.strokeStyle = "#33261a";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.fillStyle = danger > 0.35 ? "#d8443b" : "#33261a";
  ctx.beginPath();
  ctx.arc(tx, ty, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#33261a";
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = "right";
  ctx.fillStyle = "#4a3a2a";
  ctx.fillText(S.hud.wobble, r.x + 36, r.y + r.h - 7);
  ctx.restore();
}

/** 左上の進み具合。橋は茶色。自分は赤い丸、見本は青、前のベストは橙の三角。 */
export function drawProgress(ctx, view, course, marks) {
  const r = L.progress;
  const x0 = r.x + 6;
  const x1 = r.x + r.w - 6;
  const y = r.y + 30;
  const px = (m) => x0 + (x1 - x0) * clamp01(m / course.length);
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  rrect(ctx, r.x, r.y, r.w, r.h, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(51,38,26,0.55)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.lineCap = "round";
  ctx.strokeStyle = "#cdbb9c";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  if (course.bridge) {
    ctx.strokeStyle = "#8a5a2b";
    ctx.lineCap = "butt";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(px(course.bridge.start), y);
    ctx.lineTo(px(course.bridge.start + course.bridge.len), y);
    ctx.stroke();
  }
  ctx.lineCap = "round";
  ctx.strokeStyle = "#e03a3a";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(px(view.x), y);
  ctx.stroke();
  // ゴール旗
  ctx.fillStyle = "#33261a";
  ctx.fillRect(x1 - 1, y - 12, 2, 12);
  // 見本・前のベスト
  const tri = (m, color, up) => {
    const cx = px(m);
    ctx.fillStyle = color;
    ctx.beginPath();
    if (up) {
      ctx.moveTo(cx, y - 5);
      ctx.lineTo(cx - 5, y - 13);
      ctx.lineTo(cx + 5, y - 13);
    } else {
      ctx.moveTo(cx, y + 5);
      ctx.lineTo(cx - 5, y + 12);
      ctx.lineTo(cx + 5, y + 12);
    }
    ctx.fill();
  };
  for (const m of marks) tri(m.x, m.color, m.up);
  ctx.fillStyle = "#e03a3a";
  ctx.beginPath();
  ctx.arc(px(view.x), y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillStyle = "#33261a";
  ctx.fillText(remainText(course.length - view.x), x0, r.y + 15);
  ctx.restore();
}

export function drawTime(ctx, view, practice) {
  const r = L.time;
  ctx.save();
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  if (practice) {
    ctx.font = `700 18px ${FONT}`;
    ctx.fillStyle = "#33261a";
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 4;
    ctx.strokeText(S.practice.heading, r.x + r.w, r.y + 30);
    ctx.fillText(S.practice.heading, r.x + r.w, r.y + 30);
  } else {
    const txt = fmtTime(view.finishT ?? view.t);
    ctx.font = `700 15px ${FONT}`;
    const unitW = ctx.measureText(S.hud.seconds).width + 3;
    ctx.font = `700 32px ${FONT}`;
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 5;
    ctx.fillStyle = "#33261a";
    ctx.strokeText(txt, r.x + r.w - unitW, r.y + 34);
    ctx.fillText(txt, r.x + r.w - unitW, r.y + 34);
    ctx.font = `700 15px ${FONT}`;
    ctx.lineWidth = 4;
    ctx.strokeText(S.hud.seconds, r.x + r.w, r.y + 34);
    ctx.fillText(S.hud.seconds, r.x + r.w, r.y + 34);
  }
  ctx.restore();
}

function drawStiltIcon(ctx, cx, cy, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx, cy - 36);
  ctx.lineTo(cx, cy + 24);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillRect(cx - 4, cy + 4, 24, 8);
}

/** 足場。次に踏む側がやさしく光る。押さえ中は青いふち。 */
export function drawPads(ctx, view, fx, opts) {
  const { clock, showHints, down, dim } = opts;
  for (const side of ["L", "R"]) {
    const r = side === "L" ? L.padL : L.padR;
    const sink = fx.padSink[side] * 7 + (down[side] ? 5 : 0);
    const y = r.y + sink;
    ctx.save();
    ctx.globalAlpha = dim ? 0.7 : 1;
    // 影
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    rrect(ctx, r.x + 2, r.y + 8, r.w, r.h, 18);
    ctx.fill();
    const g = ctx.createLinearGradient(0, y, 0, y + r.h);
    g.addColorStop(0, down[side] ? "#b9823f" : "#d49a52");
    g.addColorStop(1, down[side] ? "#9a6a30" : "#b9823f");
    ctx.fillStyle = g;
    rrect(ctx, r.x, y, r.w, r.h - sink * 0.4, 18);
    ctx.fill();
    ctx.strokeStyle = "#5e3c1b";
    ctx.lineWidth = 3;
    ctx.stroke();
    // 木目
    ctx.strokeStyle = "rgba(94,60,27,0.22)";
    ctx.lineWidth = 2;
    for (let k = 1; k <= 3; k++) {
      ctx.beginPath();
      ctx.moveTo(r.x + 16, y + (r.h * k) / 4);
      ctx.lineTo(r.x + r.w - 16, y + (r.h * k) / 4);
      ctx.stroke();
    }
    drawStiltIcon(ctx, r.x + r.w / 2 - 8, y + r.h / 2 - 2, "rgba(94,60,27,0.45)");
    // 次の足の光
    const glowSide = view.nextSide;
    const ready = view.phase === "run";
    const standing = view.phase === "fallen" && view.fallT <= 1;
    let glow = 0;
    if (ready) glow = glowSide === side ? 1 : glowSide == null ? 0.5 : 0;
    if (standing) glow = 0.9;
    if (glow > 0 && !dim) {
      const a = (0.35 + 0.25 * Math.sin(clock * 7)) * glow;
      ctx.strokeStyle = `rgba(255,236,110,${a.toFixed(3)})`;
      ctx.lineWidth = 9;
      rrect(ctx, r.x + 2, y + 2, r.w - 4, r.h - 4 - sink * 0.4, 16);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,236,110,${(a * 0.35).toFixed(3)})`;
      rrect(ctx, r.x + 2, y + 2, r.w - 4, r.h - 4 - sink * 0.4, 16);
      ctx.fill();
    }
    if (view.held?.[side] && view.braced) {
      ctx.strokeStyle = "rgba(70,140,230,0.9)";
      ctx.lineWidth = 7;
      rrect(ctx, r.x + 4, y + 4, r.w - 8, r.h - 8 - sink * 0.4, 14);
      ctx.stroke();
    }
    if (showHints) {
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.fillText(side === "L" ? S.hud.padL : S.hud.padR, r.x + r.w / 2, y + r.h - 12);
    }
    ctx.restore();
  }
}

/** パッドの間のリズムの合図。外の輪が縮んで、拍で中がぱっと光る。 */
export function drawCueRing(ctx, cue, view, clock) {
  const cx = L.cueRing.x + L.cueRing.w / 2;
  const cy = L.cueRing.y + L.cueRing.h / 2;
  const active = view.phase === "run";
  ctx.save();
  ctx.globalAlpha = active ? 1 : 0.35;
  const prog = clamp01((cue.t - cue.last) / Math.max(0.05, cue.next - cue.last));
  const flash = clamp01(1 - (cue.t - cue.last) / 0.14);
  ctx.fillStyle = `rgba(255,255,255,${(0.18 + 0.7 * flash).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(cx, cy, 11 + 3 * flash, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 17, 0, Math.PI * 2);
  ctx.stroke();
  const rr = 17 + 5 * (1 - prog) * 1.8;
  ctx.strokeStyle = `rgba(255,236,110,${(0.25 + 0.7 * prog).toFixed(3)})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, rr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawCueOff(ctx) {
  const cx = L.cueRing.x + L.cueRing.w / 2;
  const cy = L.cueRing.y + L.cueRing.h / 2;
  ctx.strokeStyle = "rgba(255,255,255,0.3)";
  ctx.lineWidth = 3;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.arc(cx, cy, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function bigText(ctx, text, cx, cy, size, { fg = "#fff", stroke = "#33261a", alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `800 ${size}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(5, size / 7);
  ctx.strokeText(text, cx, cy);
  ctx.fillStyle = fg;
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

/** 転倒の帯と、乗り直しまでの秒。 */
export function drawFallInfo(ctx, view, fx) {
  if (fx.banner && fx.banner.kind === "fall") {
    const k = clamp01((fx.clock - fx.banner.t0) / 1.1);
    const pop = 1 + 0.25 * Math.max(0, 1 - k * 5);
    bigText(ctx, fx.banner.text, 422, 112, 46 * pop, { fg: "#ffe9a8", alpha: 1 - Math.max(0, k - 0.75) * 4 });
    return;
  }
  if (view.phase !== "fallen") return;
  const standing = view.fallT <= 1;
  const text = standing ? S.hud.stand : fallCountdown(view.fallT);
  const cx = RUNNER_X;
  const cy = 112;
  // 起き上がりの輪
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy + 46, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = standing ? "#ffe66b" : "#ffffff";
  ctx.beginPath();
  ctx.arc(cx, cy + 46, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - clamp01(view.fallT / 3)));
  ctx.stroke();
  ctx.restore();
  bigText(ctx, text, cx, cy, standing ? 34 : 28, { fg: standing ? "#fff2a0" : "#ffffff" });
}

export function drawCountdown(ctx, idx, frac) {
  const text = S.hud.countdown[Math.min(idx, S.hud.countdown.length - 1)];
  const last = idx >= S.hud.countdown.length - 1;
  const pop = 1 + 0.35 * Math.max(0, 1 - frac * 4);
  bigText(ctx, text, 422, 140, (last ? 78 : 100) * pop, { fg: last ? "#ffe66b" : "#fff", alpha: last ? 1 - Math.max(0, frac - 0.6) * 2.5 : 1 });
}

export function drawHint(ctx, text) {
  pill(ctx, text, 422, 80, { font: 14, h: 24, padX: 12, bg: "rgba(30,40,60,0.72)" });
}
