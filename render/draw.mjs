/** 1フレームの描画。エンジンの view() と、ghostAt() の結果だけを読む。 */
import { VIEW_W, VIEW_H, RUNNER_X, GROUND_Y, PPM } from "./layout.mjs";
import { drawWorld, drawFloor, sx, bridgeLift } from "./scene.mjs";
import { drawRunner, PALETTES } from "./runner.mjs";
import {
  drawMeter,
  drawProgress,
  drawTime,
  drawPads,
  drawCueRing,
  drawCueOff,
  drawFallInfo,
  drawCountdown,
  drawHint,
  pill,
} from "./hud.mjs";
import { drawDust, drawSparkles, drawRipples, runnerAngle, shakeOffset } from "./fx.mjs";
import { S, aheadText } from "./strings.mjs";

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function clientToLogical(canvas, clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  if (!r.width || !r.height) return { x: NaN, y: NaN };
  return { x: ((clientX - r.left) / r.width) * VIEW_W, y: ((clientY - r.top) / r.height) * VIEW_H };
}

/** タイトル・カウントダウン用の、走っていない view（契約の形に合わせる）。 */
export function idleView(x = 0, over = {}) {
  return {
    phase: "run",
    t: 0,
    x,
    v: 0,
    speed01: 0,
    lean: 0,
    danger: 0,
    rhythm: 0.5,
    nextSide: null,
    lastSide: null,
    sinceStep: 0,
    held: { L: false, R: false },
    braced: false,
    onBridge: false,
    bridgeProgress: null,
    stride: 0.9,
    fallT: 0,
    falls: 0,
    finishT: null,
    ...over,
  };
}

/** タイトルの見せ場: 走者がゆっくり走り続ける、見た目だけの view。 */
export function attractView(course, clock) {
  const x = (clock * 2.6) % 40;
  const phase = Math.floor(clock / 0.5);
  return idleView(x, {
    t: clock,
    lastSide: phase % 2 ? "R" : "L",
    sinceStep: clock - phase * 0.5,
    lean: Math.sin(clock * 3.1) * 0.22,
    stride: 1.2,
    speed01: 0.8,
  });
}

function ghostLane(id) {
  return id === "best" ? { dy: -9, scale: 0.9 } : { dy: -4, scale: 0.95 };
}

/** 見本と今日のベストの名札が近いとき、重ならないよう上へ積む。画面の端では、はみ出さないよう内側へ寄せる。 */
export function layoutLabels(ctx, labels) {
  ctx.font = "700 12px sans-serif";
  for (const l of labels) {
    l.w = (ctx.measureText(l.text)?.width ?? 40) + 14;
    l.x = Math.max(l.w / 2 + 4, Math.min(VIEW_W - l.w / 2 - 4, l.x));
  }
  const placed = [];
  for (const l of [...labels].sort((a, b) => a.x - b.x)) {
    let guard = 0;
    while (guard++ < 4 && placed.some((q) => Math.abs(l.x - q.x) < (l.w + q.w) / 2 + 6 && Math.abs(l.y - q.y) < 22)) l.y -= 22;
    placed.push(l);
  }
  return labels;
}

/**
 * model: {
 *   course, view, clock, reduced, practice,
 *   ghosts: [{ id:"mihon"|"best", label, pose:{x,lastSide,stepAge,fallen}, pal, color }],
 *   showHints, cueOn, cue:{last,next,t}, down:{L,R}, fx, countdown:{idx,frac}|null,
 *   mode: "title"|"countdown"|"run"|"result"
 * }
 */
export function drawFrame(ctx, model) {
  const { course, view, fx, clock } = model;
  const rx = model.runnerX ?? RUNNER_X;
  const camX = view.x - (rx - RUNNER_X) / PPM;
  const hud = model.mode === "run" || model.mode === "countdown" || model.mode === "result";
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);

  const sh = shakeOffset(fx, model.reduced);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, VIEW_W, 252);
  ctx.clip();
  ctx.translate(sh.x, sh.y);
  drawWorld(ctx, { course, camX, t: clock, lean: view.lean });

  // 見本・前のベストの影（自分の後ろ側）
  const marks = [];
  const edges = [];
  const labels = [];
  for (const g of model.ghosts || []) {
    const lane = ghostLane(g.id);
    const px = sx(g.pose.x, camX);
    const d = g.pose.x - view.x;
    marks.push({ x: g.pose.x, color: g.color, up: g.id === "mihon" });
    if (px > -80 && px < VIEW_W + 60) {
      const gy = GROUND_Y + lane.dy - bridgeLift(course, g.pose.x);
      drawRunner(ctx, {
        x: px,
        y: gy,
        scale: lane.scale,
        lean: 0,
        angle: g.pose.fallen ? 1.5 : 0,
        lastSide: g.pose.lastSide,
        stepAge: g.pose.stepAge,
        stride: 0.9,
        pal: g.pal,
        alpha: 0.42,
      });
      labels.push({ text: g.label, x: px, y: gy - 138 * lane.scale - 12, color: g.color });
    } else {
      edges.push({ g, d });
    }
  }

  // 自分
  const ang = runnerAngle(fx, view);
  const myY = GROUND_Y - bridgeLift(course, view.x);
  drawRunner(ctx, {
    x: rx,
    y: myY,
    scale: 1,
    lean: view.phase === "fallen" || fx.stand ? 0 : view.lean,
    angle: ang,
    lastSide: view.lastSide,
    stepAge: view.sinceStep,
    stride: view.stride,
    pal: PALETTES.me,
    alpha: 1,
  });
  drawDust(ctx, fx);
  layoutLabels(ctx, labels);
  for (const l of labels) pill(ctx, l.text, l.x, l.y, { font: 12, bg: l.color, h: 18, padX: 7 });

  // 画面の外にいる影の印
  let ey = 104;
  for (const e of edges) {
    const ahead = e.d >= 0;
    const text = aheadText(e.g.label, e.d);
    const x = ahead ? VIEW_W - 14 : 14;
    ctx.fillStyle = e.g.color;
    ctx.beginPath();
    if (ahead) {
      ctx.moveTo(x + 6, ey);
      ctx.lineTo(x - 4, ey - 8);
      ctx.lineTo(x - 4, ey + 8);
    } else {
      ctx.moveTo(x - 6, ey);
      ctx.lineTo(x + 4, ey - 8);
      ctx.lineTo(x + 4, ey + 8);
    }
    ctx.fill();
    ctx.font = "700 12px sans-serif";
    const w = ctx.measureText(text).width + 14;
    pill(ctx, text, ahead ? x - 12 - w / 2 : x + 12 + w / 2, ey, { font: 12, bg: e.g.color, h: 20, padX: 7 });
    ey += 26;
  }
  if (view.phase === "fallen") {
    ctx.fillStyle = "rgba(20,24,40,0.28)";
    ctx.fillRect(0, 52, VIEW_W, 200);
  }
  ctx.restore();

  drawFloor(ctx);

  if (model.mode === "result") {
    ctx.fillStyle = "rgba(20,24,40,0.38)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  if (hud) {
    const dim = view.phase === "finished" || view.phase === "timeup" || model.mode === "result";
    const cueOn = model.cueOn && model.mode === "run";
    drawPads(ctx, view, fx, { clock, showHints: model.showHints && model.mode !== "result", down: model.down || {}, dim });
    if (model.mode === "run" || model.mode === "countdown") {
      if (cueOn) drawCueRing(ctx, model.cue, view, clock);
      else if (!model.cueOn) drawCueOff(ctx);
    }
    drawProgress(ctx, view, course, marks);
    drawMeter(ctx, view, clock, dim);
    if (!model.practice && model.mode !== "countdown") drawTime(ctx, view, false);
    else if (model.practice) drawTime(ctx, view, true);
    else drawTime(ctx, { ...view, t: 0 }, false);
    drawRipples(ctx, fx);
    if (model.mode === "run") {
      drawFallInfo(ctx, view, fx);
      if (model.showHints && course.bridge && view.phase === "run") {
        const b = course.bridge;
        if (view.x > b.start - 6 && view.x < b.start + b.len + 1) drawHint(ctx, S.hud.bridgeHint);
        else if (view.braced) drawHint(ctx, S.hud.braceHint);
      } else if (model.showHints && view.braced) drawHint(ctx, S.hud.braceHint);
    }
    if (model.countdown) drawCountdown(ctx, model.countdown.idx, model.countdown.frac);
    drawSparkles(ctx, fx);
  }
}

export { PPM };
