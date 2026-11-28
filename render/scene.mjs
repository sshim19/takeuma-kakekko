/** 校庭の背景、トラック、一本橋、ゴール。 */
import { RUNNER_X, GROUND_Y, PPM, VIEW_W } from "./layout.mjs";
import { S } from "./strings.mjs";

export const BRIDGE_H = 16;

export function sx(wx, camX) {
  return RUNNER_X + (wx - camX) * PPM;
}

/** 橋の高さ（px）。両端はなだらかな坂。 */
export function bridgeLift(course, x) {
  const b = course?.bridge;
  if (!b) return 0;
  const s = b.start;
  const e = b.start + b.len;
  if (x <= s - 0.8 || x >= e + 0.8) return 0;
  if (x < s) return (BRIDGE_H * (x - (s - 0.8))) / 0.8;
  if (x > e) return (BRIDGE_H * (e + 0.8 - x)) / 0.8;
  return BRIDGE_H;
}

const FLAG_COLORS = ["#e24b4b", "#f2c230", "#3b8fd9", "#4cae6a", "#ffffff", "#e87ab0"];
const CROWD_COLORS = ["#e24b4b", "#3b8fd9", "#f2c230", "#4cae6a", "#a06ad0", "#ff9a3c", "#ffffff"];

function hash01(i) {
  let h = Math.imul(i + 1, 2654435761) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

function drawSky(ctx, camX, t) {
  const g = ctx.createLinearGradient(0, 0, 0, 200);
  g.addColorStop(0, "#8fcdf0");
  g.addColorStop(1, "#e7f5fa");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, 252);
  // 雲
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  const cp = 420;
  const off = -((camX * PPM * 0.06 + t * 4) % cp);
  for (let k = -1; k < 4; k++) {
    const bx = off + k * cp + 80;
    const by = 64 + ((k + 5) % 3) * 22;
    ctx.beginPath();
    ctx.ellipse(bx, by, 40, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(bx + 26, by - 8, 26, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(bx - 24, by - 4, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFar(ctx, camX) {
  // 校舎
  const per = 640;
  const off = -((camX * PPM * 0.2) % per);
  for (let k = -1; k < 3; k++) {
    const bx = off + k * per + 40;
    ctx.fillStyle = "#e9e2d2";
    ctx.fillRect(bx, 118, 330, 76);
    ctx.fillStyle = "#c7bfae";
    ctx.fillRect(bx, 112, 330, 8);
    ctx.fillStyle = "#8aa7c4";
    for (let w = 0; w < 9; w++) {
      ctx.fillRect(bx + 14 + w * 35, 132, 22, 16);
      ctx.fillRect(bx + 14 + w * 35, 160, 22, 16);
    }
    ctx.fillStyle = "#b33a3a";
    ctx.fillRect(bx + 150, 98, 30, 22);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(bx + 165, 109, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // 木
  const tp = 150;
  const o2 = -((camX * PPM * 0.38) % tp);
  for (let k = -1; k < 7; k++) {
    const bx = o2 + k * tp + 20;
    ctx.fillStyle = "#6e8a4c";
    ctx.beginPath();
    ctx.arc(bx, 176, 24, 0, Math.PI * 2);
    ctx.arc(bx + 22, 182, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5a4630";
    ctx.fillRect(bx - 2, 186, 5, 10);
  }
}

function drawBunting(ctx, camX) {
  const per = 36;
  const off = -((camX * PPM * 0.55) % per);
  ctx.strokeStyle = "#6b5a46";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let x = -per; x <= VIEW_W + per; x += 6) {
    const y = 74 + Math.sin(((x + off) / per) * Math.PI) * 4;
    if (x === -per) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  for (let k = -1; k <= VIEW_W / per + 1; k++) {
    const x = off + k * per;
    const idx = Math.round((camX * PPM * 0.55 - off) / per) + k;
    ctx.fillStyle = FLAG_COLORS[((idx % 6) + 6) % 6];
    const y = 74 + Math.sin(((x) / per) * Math.PI) * 4;
    ctx.beginPath();
    ctx.moveTo(x - 7, y);
    ctx.lineTo(x + 7, y);
    ctx.lineTo(x, y + 15);
    ctx.fill();
  }
}

function drawCrowd(ctx, camX, t, course) {
  const x0 = camX - RUNNER_X / PPM - 1;
  const x1 = camX + (VIEW_W - RUNNER_X) / PPM + 1;
  const step = 1.3;
  for (let i = Math.floor(x0 / step); i <= Math.ceil(x1 / step); i++) {
    const wx = i * step + hash01(i) * 0.8;
    if (wx < -2 || wx > course.length + 3) continue;
    const px = sx(wx, camX);
    const near = Math.abs(wx - camX) < 4;
    const bob = Math.sin(t * (near ? 9 : 3) + i) * (near ? 3 : 1);
    const col = CROWD_COLORS[Math.floor(hash01(i + 77) * CROWD_COLORS.length)];
    const base = 197 + hash01(i + 9) * 3;
    ctx.fillStyle = col;
    ctx.fillRect(px - 5, base - 22 + bob, 10, 14);
    ctx.fillStyle = "#f0c9a0";
    ctx.beginPath();
    ctx.arc(px, base - 27 + bob, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3a2a1c";
    ctx.beginPath();
    ctx.arc(px, base - 29 + bob, 5.4, Math.PI, 0);
    ctx.fill();
    if (near) {
      ctx.strokeStyle = "#f0c9a0";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px + 4, base - 20 + bob);
      ctx.lineTo(px + 9, base - 32 + bob + Math.sin(t * 12 + i) * 3);
      ctx.stroke();
    }
  }
  // 観客席の手前のロープ
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 199);
  ctx.lineTo(VIEW_W, 199);
  ctx.stroke();
}

function drawTrack(ctx, camX, course) {
  const g = ctx.createLinearGradient(0, 200, 0, 252);
  g.addColorStop(0, "#d9b98a");
  g.addColorStop(1, "#c9a373");
  ctx.fillStyle = g;
  ctx.fillRect(0, 200, VIEW_W, 52);
  // レーン線
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.fillRect(0, 204, VIEW_W, 2);
  ctx.fillRect(0, 248, VIEW_W, 2);
  // 土のすじ（流れが分かる）
  ctx.fillStyle = "rgba(140,100,60,0.28)";
  const x0 = Math.floor((camX - RUNNER_X / PPM) / 1.5) - 1;
  for (let i = x0; i < x0 + 24; i++) {
    const wx = i * 1.5;
    const px = sx(wx, camX);
    const y = 214 + hash01(i * 3) * 30;
    ctx.fillRect(px, y, 14 + hash01(i) * 20, 2);
  }
  // 距離の目印
  ctx.font = "700 11px sans-serif";
  ctx.textAlign = "center";
  const m0 = Math.max(0, Math.floor((camX - RUNNER_X / PPM) / 20) * 20);
  for (let m = m0; m <= camX + (VIEW_W - RUNNER_X) / PPM; m += 20) {
    if (m <= 0 || m >= course.length) continue;
    const px = sx(m, camX);
    ctx.fillStyle = "#6b5a46";
    ctx.fillRect(px - 1, 187, 2, 16);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(px - 15, 176, 30, 13);
    ctx.fillStyle = "#33261a";
    ctx.fillText(`${m}m`, px, 186.5);
  }
}

function drawStartGoal(ctx, camX, course) {
  const s = sx(0, camX);
  if (s > -20 && s < VIEW_W + 20) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(s - 2, 204, 4, 46);
  }
  const g = sx(course.length, camX);
  if (g > -60 && g < VIEW_W + 60) {
    // 手前の旗竿とゴールの門
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(g - 3, 204, 6, 46);
    ctx.fillStyle = "#6b4a2e";
    ctx.fillRect(g - 40, 118, 7, 84);
    ctx.fillRect(g + 33, 118, 7, 84);
    ctx.fillStyle = "#d9433a";
    ctx.fillRect(g - 46, 108, 92, 24);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 16px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(S.result.heading, g, 121);
    ctx.textBaseline = "alphabetic";
    // チェッカー
    for (let k = 0; k < 8; k++) {
      ctx.fillStyle = k % 2 ? "#ffffff" : "#222222";
      ctx.fillRect(g - 40 + k * 10, 132, 10, 7);
    }
  }
}

function drawBridge(ctx, camX, course, t, lean) {
  const b = course.bridge;
  if (!b) return;
  const a = sx(b.start - 0.8, camX);
  const z = sx(b.start + b.len + 0.8, camX);
  if (z < -20 || a > VIEW_W + 20) {
    return;
  }
  const a1 = sx(b.start, camX);
  const z1 = sx(b.start + b.len, camX);
  const topY = GROUND_Y - BRIDGE_H;
  const wob = Math.sin(t * 18) * Math.abs(lean || 0) * 1.4;
  // 側面
  ctx.fillStyle = "#8a5a2b";
  ctx.beginPath();
  ctx.moveTo(a, GROUND_Y + 0);
  ctx.lineTo(a1, topY + wob);
  ctx.lineTo(z1, topY + wob);
  ctx.lineTo(z, GROUND_Y + 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#4a2f14";
  ctx.lineWidth = 2;
  ctx.stroke();
  // 板
  ctx.fillStyle = "#b9803f";
  ctx.fillRect(a1, topY - 3 + wob, z1 - a1, 6);
  ctx.strokeStyle = "rgba(74,47,20,0.55)";
  ctx.lineWidth = 1;
  for (let m = b.start; m <= b.start + b.len; m += 0.9) {
    const px = sx(m, camX);
    ctx.beginPath();
    ctx.moveTo(px, topY - 3 + wob);
    ctx.lineTo(px, topY + 3 + wob);
    ctx.stroke();
  }
  // 脚
  ctx.fillStyle = "#5e3c1b";
  const n = Math.max(2, Math.round(b.len / 2.5));
  for (let k = 0; k <= n; k++) {
    const px = a1 + ((z1 - a1) * k) / n;
    ctx.fillRect(px - 3, topY + 3, 6, GROUND_Y - topY - 1);
  }
}

function drawBridgeFlag(ctx, camX, course, t, showHint) {
  const b = course.bridge;
  if (!b) return;
  const px = sx(b.start - 12, camX);
  if (px < -90 || px > VIEW_W + 40) return;
  ctx.fillStyle = "#4a2f14";
  ctx.fillRect(px - 1.5, 140, 3, 62);
  const flap = Math.sin(t * 5) * 2;
  ctx.fillStyle = "#e5632c";
  ctx.beginPath();
  ctx.moveTo(px + 1.5, 142);
  ctx.lineTo(px + 92, 146 + flap);
  ctx.lineTo(px + 92, 166 + flap);
  ctx.lineTo(px + 1.5, 170);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#7a3010";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 13px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(S.hud.bridgeFlag, px + 7, 157 + flap * 0.5);
  ctx.textBaseline = "alphabetic";
}

/** 背景全体。runner や影は draw.mjs が上から重ねる。 */
export function drawWorld(ctx, { course, camX, t, lean = 0 }) {
  drawSky(ctx, camX, t);
  drawFar(ctx, camX);
  drawBunting(ctx, camX);
  drawCrowd(ctx, camX, t, course);
  drawTrack(ctx, camX, course);
  drawStartGoal(ctx, camX, course);
  drawBridgeFlag(ctx, camX, course, t);
  drawBridge(ctx, camX, course, t, lean);
}

/** 足場のある下段の地面。 */
export function drawFloor(ctx) {
  const g = ctx.createLinearGradient(0, 250, 0, 390);
  g.addColorStop(0, "#7b5530");
  g.addColorStop(1, "#5a3c20");
  ctx.fillStyle = g;
  ctx.fillRect(0, 252, VIEW_W, 138);
  ctx.fillStyle = "#4a2f14";
  ctx.fillRect(0, 250, VIEW_W, 3);
}
