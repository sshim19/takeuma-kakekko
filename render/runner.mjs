/** 竹馬の走者の絵。実体（青緑の線画）と、半透明の見本・前のベストの影の両方をここで描く。 */

export const PALETTES = {
  me: { shirt: "#ffffff", shorts: "#26418f", skin: "#f0c49a", cap: "#e03a3a", stilt: "#8b5a2b", line: "#33261a", pad: "#d7a15a" },
  mihon: { shirt: "#dbe9ff", shorts: "#3567c9", skin: "#a9c6f2", cap: "#3567c9", stilt: "#3f69b8", line: "#1f3d78", pad: "#7fa4e2" },
  best: { shirt: "#ffe7c8", shorts: "#d9731c", skin: "#f2c08c", cap: "#d9731c", stilt: "#b8651b", line: "#7a3d08", pad: "#eaa862" },
};

const ease = (p) => p * p * (3 - 2 * p);

/** 足の位置（体から見て前後のずれ px と、持ち上げ px）を、直前の足と経過秒から決める。 */
export function footPose(lastSide, stepAge, strideM = 0.9) {
  const sw = 5 + Math.min(1.6, Math.max(0, strideM)) * 5;
  const out = { L: { dx: -6, lift: 0 }, R: { dx: 6, lift: 0 } };
  if (!lastSide) return out;
  const other = lastSide === "L" ? "R" : "L";
  const p = Math.min(1, Math.max(0, stepAge) / 0.3);
  const q = Math.min(1, Math.max(0, stepAge) / 0.5);
  out[lastSide] = { dx: (lastSide === "L" ? -6 : 6) + (-sw + 2 * sw * ease(p)), lift: Math.sin(Math.PI * p) * 22 };
  out[other] = { dx: (other === "L" ? -6 : 6) + (sw - 2 * sw * ease(q)), lift: 0 };
  return out;
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * o: { x, y(地面), scale, lean(-1..1), angle(転倒の追加角, rad), lastSide, stepAge, stride, pal }
 */
export function drawRunnerBody(ctx, o) {
  const pal = o.pal || PALETTES.me;
  const s = o.scale || 1;
  const foot = footPose(o.lastSide, o.stepAge ?? 99, o.stride ?? 0.9);
  const theta = (o.lean || 0) * 0.42 + (o.angle || 0);
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(s, s);
  ctx.rotate(theta);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const POLE_TOP = -112;
  const REST = -30;
  const HIP = -86;
  const hipX = (foot.L.dx + foot.R.dx) / 2;

  const stilt = (side) => {
    const f = foot[side];
    const top = f.dx * 0.8 + hipX * 0.2;
    ctx.save();
    ctx.translate(0, -f.lift);
    // 竹
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(f.dx, 0);
    ctx.lineTo(top, POLE_TOP);
    ctx.stroke();
    ctx.strokeStyle = pal.stilt;
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(f.dx, 0);
    ctx.lineTo(top, POLE_TOP);
    ctx.stroke();
    // 足台
    const px = f.dx + (top - f.dx) * (-REST / -POLE_TOP);
    ctx.fillStyle = pal.pad;
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.rect(px - 3, REST - 3, 17, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return { px, top, lift: f.lift };
  };
  const leg = (side, info) => {
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(info.px + 4, REST - 3 - info.lift);
    ctx.lineTo(hipX + (side === "L" ? -3 : 3), HIP);
    ctx.stroke();
    ctx.strokeStyle = pal.skin;
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(info.px + 4, REST - 3 - info.lift);
    ctx.lineTo(hipX + (side === "L" ? -3 : 3), HIP);
    ctx.stroke();
  };

  // 奥の足（L）→ 体 → 手前の足（R）
  const iL = stilt("L");
  leg("L", iL);

  // 胴（わずかに前へ傾ける）
  const shX = hipX + 3;
  ctx.fillStyle = pal.shirt;
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(hipX - 8, HIP + 2);
  ctx.lineTo(shX - 9, -118);
  ctx.quadraticCurveTo(shX, -124, shX + 9, -118);
  ctx.lineTo(hipX + 8, HIP + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // 短パン
  ctx.fillStyle = pal.shorts;
  ctx.beginPath();
  ctx.rect(hipX - 9, HIP - 3, 18, 12);
  ctx.fill();
  ctx.stroke();

  const iR = stilt("R");
  leg("R", iR);

  // 腕（竹を握る）
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 6.6;
  for (const [info] of [[iL], [iR]]) {
    ctx.beginPath();
    ctx.moveTo(shX, -114);
    ctx.lineTo(info.top + 0.5, POLE_TOP + 7 - info.lift);
    ctx.stroke();
  }
  ctx.strokeStyle = pal.skin;
  ctx.lineWidth = 4.2;
  for (const [info] of [[iL], [iR]]) {
    ctx.beginPath();
    ctx.moveTo(shX, -114);
    ctx.lineTo(info.top + 0.5, POLE_TOP + 7 - info.lift);
    ctx.stroke();
  }

  // 頭と帽子
  const hx = shX + 2;
  ctx.fillStyle = pal.skin;
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(hx, -134, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.cap;
  ctx.beginPath();
  ctx.arc(hx, -136, 11.4, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(hx + 5, -137);
  ctx.lineTo(hx + 15, -135);
  ctx.lineTo(hx + 5, -133);
  ctx.fill();
  // 目
  ctx.fillStyle = pal.line;
  ctx.beginPath();
  ctx.arc(hx + 5, -132, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

let layer = null;
function getLayer(w, h) {
  if (!layer || layer.width !== w || layer.height !== h) {
    layer = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h });
  }
  return layer;
}

/** alpha < 1 のときは、いったん別の面へ描いてから薄く重ねる（重なりの濃淡を出さない）。 */
export function drawRunner(ctx, o) {
  const alpha = o.alpha ?? 1;
  if (alpha >= 0.999) {
    drawRunnerBody(ctx, o);
    return;
  }
  if (typeof OffscreenCanvas !== "function" && typeof globalThis.document?.createElement !== "function") {
    ctx.save();
    ctx.globalAlpha = alpha;
    drawRunnerBody(ctx, o);
    ctx.restore();
    return;
  }
  const W = 340;
  const H = 250;
  const cv = getLayer(W, H);
  const lc = cv.getContext("2d");
  lc.clearRect(0, 0, W, H);
  drawRunnerBody(lc, { ...o, x: W / 2, y: H - 20 });
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(cv, o.x - W / 2, o.y - (H - 20));
  ctx.restore();
}
