/** 遊び方の手の動きのアニメ。文字は strings.mjs のものだけを使う。 */
import { drawRunner, PALETTES } from "./runner.mjs";
import { drawMeter } from "./hud.mjs";
import { L } from "./layout.mjs";
import { S } from "./strings.mjs";

export const GUIDE_W = 330;
export const GUIDE_H = 200;
export const GUIDE_PAGES = 5;

const FONT = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP",sans-serif';
const PAD_Y = 138;
const PADS = { L: { x: 10, w: 148 }, R: { x: 172, w: 148 } };

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pad(ctx, side, pressed, glow) {
  const p = PADS[side];
  ctx.fillStyle = pressed ? "#a6733a" : "#c98f4a";
  rr(ctx, p.x, PAD_Y + (pressed ? 4 : 0), p.w, 54, 12);
  ctx.fill();
  ctx.strokeStyle = "#5e3c1b";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  if (glow) {
    ctx.strokeStyle = "rgba(255,236,110,0.85)";
    ctx.lineWidth = 5;
    rr(ctx, p.x + 2, PAD_Y + 2, p.w - 4, 50, 10);
    ctx.stroke();
  }
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillText(side === "L" ? S.hud.padL : S.hud.padR, p.x + p.w / 2, PAD_Y + 46);
}

/** 親指。press 0..1 で、パッドへ下りる。 */
function thumb(ctx, side, press, held) {
  const p = PADS[side];
  const cx = p.x + p.w / 2;
  const tipY = PAD_Y + 52 - 12 * press + (1 - press) * 22;
  ctx.save();
  ctx.translate(cx + (side === "L" ? -8 : 8), 0);
  ctx.rotate(side === "L" ? 0.28 : -0.28);
  ctx.fillStyle = "#f0c49a";
  ctx.strokeStyle = "#8a5a36";
  ctx.lineWidth = 2;
  rr(ctx, -15, tipY - 6, 30, 96, 15);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  rr(ctx, -8, tipY + 2, 16, 10, 5);
  ctx.fill();
  ctx.restore();
  if (press > 0.6) {
    ctx.strokeStyle = held ? "rgba(70,140,230,0.9)" : "rgba(255,255,255,0.85)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, PAD_Y + 24, 20 + (held ? 5 : 0) + (1 - press) * 40, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function ground(ctx, scroll, bridge) {
  ctx.fillStyle = "#e7f5fa";
  ctx.fillRect(0, 0, GUIDE_W, 112);
  ctx.fillStyle = "#d9b98a";
  ctx.fillRect(0, 112, GUIDE_W, 20);
  ctx.fillStyle = "rgba(140,100,60,0.35)";
  for (let i = 0; i < 9; i++) {
    const x = ((i * 44 - scroll * 60) % 400 + 400) % 400 - 30;
    ctx.fillRect(x, 120 + (i % 3) * 4, 22, 2);
  }
  if (bridge) {
    ctx.fillStyle = "#8a5a2b";
    ctx.fillRect(40, 100, 250, 12);
    ctx.fillStyle = "#b9823f";
    ctx.fillRect(40, 96, 250, 6);
    ctx.strokeStyle = "#4a2f14";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(40, 96, 250, 16);
  }
}

function cueRing(ctx, cx, cy, prog) {
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,200,40,${(0.3 + 0.7 * prog).toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(cx, cy, 13 + 16 * (1 - prog), 0, Math.PI * 2);
  ctx.stroke();
  const flash = Math.max(0, 1 - prog * 6);
  ctx.fillStyle = `rgba(255,236,110,${(0.9 * flash).toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.fill();
}

function miniMeter(ctx, lean, danger, clock) {
  ctx.save();
  const k = 0.85;
  ctx.translate(GUIDE_W - 12 - L.meter.w * k, 6);
  ctx.scale(k, k);
  ctx.translate(-L.meter.x, -L.meter.y);
  drawMeter(ctx, { lean, danger }, clock, false);
  ctx.restore();
}

function runnerAt(ctx, o) {
  drawRunner(ctx, { x: 165, y: o.y ?? 114, scale: 0.62, pal: PALETTES.me, alpha: 1, stride: 0.9, ...o });
}

const tri = (x, a, b) => Math.max(0, 1 - Math.abs(x - a) / b);

/** 1枚ぶんを time（秒）で描く。 */
export function drawHowCard(ctx, page, time) {
  ctx.clearRect(0, 0, GUIDE_W, GUIDE_H);
  const T = time;
  if (page === 0) {
    const c = T % 3.2;
    const pL = tri(c, 0.5, 0.18);
    const pR = tri(c, 1.9, 0.18);
    ground(ctx, 0, false);
    let last = null;
    let age = 99;
    if (c >= 0.5 && c < 1.9) {
      last = "L";
      age = c - 0.5;
    } else if (c >= 1.9) {
      last = "R";
      age = c - 1.9;
    }
    runnerAt(ctx, { lastSide: last, stepAge: age });
    pad(ctx, "L", pL > 0.4, c > 1.3 && c < 1.9 ? false : false);
    pad(ctx, "R", pR > 0.4, false);
    thumb(ctx, "L", pL, false);
    thumb(ctx, "R", pR, false);
  } else if (page === 1) {
    const beat = 0.5;
    const idx = Math.floor(T / beat);
    const side = idx % 2 === 0 ? "L" : "R";
    const ph = (T % beat) / beat;
    ground(ctx, T, false);
    runnerAt(ctx, { lastSide: side, stepAge: (T % beat) });
    const pr = tri(ph, 0.04, 0.1);
    pad(ctx, "L", side === "L" && pr > 0.4, idx % 2 === 1 && ph > 0.4);
    pad(ctx, "R", side === "R" && pr > 0.4, idx % 2 === 0 && ph > 0.4);
    thumb(ctx, "L", side === "L" ? pr : 0, false);
    thumb(ctx, "R", side === "R" ? pr : 0, false);
    cueRing(ctx, 165, PAD_Y + 26, ph);
  } else if (page === 2) {
    // 同じ足を続ける → ぐらつく → 転ぶ。つぎに、両方いっしょ → 転ぶ。
    const c = T % 7;
    ground(ctx, 0, false);
    let lean = 0;
    let angle = 0;
    let pL = 0;
    let pR = 0;
    let last = "L";
    if (c < 4) {
      const taps = [0.4, 1.0, 1.6];
      for (const t of taps) pL = Math.max(pL, tri(c, t, 0.12));
      lean = c < 1.6 ? Math.min(0.5, 0.18 * Math.ceil(c / 0.6)) : Math.min(1, 0.5 + (c - 1.6) * 0.5);
      if (c > 2.4) angle = Math.min(1.5, (c - 2.4) * 1.4);
    } else {
      const u = c - 4;
      pL = tri(u, 0.5, 0.15);
      pR = tri(u, 0.5, 0.15);
      lean = u < 0.5 ? 0 : Math.min(1, (u - 0.5) * 1.2);
      if (u > 1.1) angle = Math.min(1.5, (u - 1.1) * 1.6);
      last = "R";
    }
    runnerAt(ctx, { lean: angle ? 0 : lean, angle, lastSide: last, stepAge: 0.4 });
    pad(ctx, "L", pL > 0.4, false);
    pad(ctx, "R", pR > 0.4, false);
    thumb(ctx, "L", pL, false);
    thumb(ctx, "R", pR, false);
    const dn = Math.abs(lean);
    miniMeter(ctx, angle ? Math.sign(lean || 1) : lean, dn < 0.55 ? 0 : (dn - 0.55) / 0.45, T);
  } else if (page === 3) {
    // ぐらついたら、指を押さえたままにする → 体が戻る
    const u = T % 5.5;
    ground(ctx, 0, false);
    const pL = u > 0.3 && u < 4.2 ? 1 : 0;
    const held = pL > 0.5 && u > 0.7;
    let lean = u < 0.3 ? 0.2 : u < 1.6 ? 0.2 + (u - 0.3) * 0.5 : Math.max(0, 0.85 - (u - 1.6) * 0.45);
    lean = Math.min(lean, 0.85);
    runnerAt(ctx, { lean, angle: 0, lastSide: "L", stepAge: 0.4 });
    pad(ctx, "L", pL > 0.4, false);
    pad(ctx, "R", false, false);
    if (held) {
      ctx.strokeStyle = "rgba(70,140,230,0.9)";
      ctx.lineWidth = 5;
      rr(ctx, PADS.L.x + 4, PAD_Y + 6, PADS.L.w - 8, 46, 9);
      ctx.stroke();
    }
    thumb(ctx, "L", pL, held);
    thumb(ctx, "R", 0, false);
    const dn = Math.abs(lean);
    miniMeter(ctx, lean, dn < 0.55 ? 0 : (dn - 0.55) / 0.45, T);
  } else {
    const beat = 0.33;
    const idx = Math.floor(T / beat);
    const side = idx % 2 === 0 ? "L" : "R";
    const ph = (T % beat) / beat;
    ground(ctx, T * 0.8, true);
    runnerAt(ctx, { y: 94, lastSide: side, stepAge: T % beat, stride: 0.5 });
    const pr = tri(ph, 0.05, 0.14);
    pad(ctx, "L", side === "L" && pr > 0.4, false);
    pad(ctx, "R", side === "R" && pr > 0.4, false);
    thumb(ctx, "L", side === "L" ? pr * 0.8 : 0, false);
    thumb(ctx, "R", side === "R" ? pr * 0.8 : 0, false);
    cueRing(ctx, 165, PAD_Y + 26, ph);
  }
}
