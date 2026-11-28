/** 演出の状態（砂ぼこり、足場の沈み、画面の揺れ、転倒の姿勢）。エンジンのイベントだけで動く。 */
import { S } from "./strings.mjs";

const ease = (p) => p * p * (3 - 2 * p);

export function createFx() {
  return {
    dust: [],
    ripples: [],
    padSink: { L: 0, R: 0 },
    shake: 0,
    banner: null, // { text, t0, kind }
    fall: null, // { dir, t0 }
    stand: null, // { t0, dir }
    standBanner: false,
    sparkles: [],
    clock: 0,
  };
}

export function resetFx(fx) {
  fx.dust.length = 0;
  fx.ripples.length = 0;
  fx.sparkles.length = 0;
  fx.padSink.L = fx.padSink.R = 0;
  fx.shake = 0;
  fx.banner = null;
  fx.fall = null;
  fx.stand = null;
  fx.standBanner = false;
}

function puff(fx, x, y, n, power) {
  for (let i = 0; i < n; i++) {
    fx.dust.push({
      x: x + (Math.random() - 0.5) * 10,
      y,
      vx: (Math.random() - 0.7) * 40 * power,
      vy: -(8 + Math.random() * 28) * power,
      r: 2 + Math.random() * 3 * power,
      life: 0,
      max: 0.45 + Math.random() * 0.3,
    });
  }
}

/** drainEvents の結果と view を受けて、演出を起こす。 */
export function fxEvents(fx, events, view, anchor) {
  for (const e of events) {
    if (e.type === "step") {
      fx.padSink[e.side] = 1;
      puff(fx, anchor.x + (e.side === "L" ? -4 : 6), anchor.y, 3, 0.7);
    } else if (e.type === "stumble") {
      fx.shake = Math.max(fx.shake, 0.35);
    } else if (e.type === "fall") {
      fx.fall = { dir: e.dir || 1, t0: e.t ?? view.t };
      fx.stand = null;
      fx.shake = 1;
      fx.banner = { text: S.hud.fell, t0: fx.clock, kind: "fall" };
      fx.standBanner = false;
      puff(fx, anchor.x, anchor.y, 14, 1.6);
    } else if (e.type === "remount") {
      fx.stand = { t0: e.t ?? view.t, dir: fx.fall?.dir || 1 };
      fx.fall = null;
      puff(fx, anchor.x, anchor.y, 5, 0.8);
    } else if (e.type === "finish") {
      for (let i = 0; i < 26; i++) {
        fx.sparkles.push({
          x: 422 + (Math.random() - 0.5) * 300,
          y: 80 + Math.random() * 60,
          vy: 30 + Math.random() * 60,
          vx: (Math.random() - 0.5) * 40,
          hue: Math.floor(Math.random() * 360),
          life: 0,
          max: 1.2 + Math.random() * 0.8,
        });
      }
    }
  }
}

export function fxTap(fx, x, y) {
  fx.ripples.push({ x, y, life: 0 });
}

export function fxUpdate(fx, dt) {
  fx.clock += dt;
  fx.padSink.L = Math.max(0, fx.padSink.L - dt * 6);
  fx.padSink.R = Math.max(0, fx.padSink.R - dt * 6);
  fx.shake = Math.max(0, fx.shake - dt * 2.6);
  for (const p of fx.dust) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 40 * dt;
  }
  fx.dust = fx.dust.filter((p) => p.life < p.max);
  for (const r of fx.ripples) r.life += dt;
  fx.ripples = fx.ripples.filter((r) => r.life < 0.35);
  for (const s of fx.sparkles) {
    s.life += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  }
  fx.sparkles = fx.sparkles.filter((s) => s.life < s.max);
  if (fx.banner && fx.clock - fx.banner.t0 > 1.1) fx.banner = null;
}

/** 転倒・起き上がりの追加角（rad）。 */
export function runnerAngle(fx, view) {
  if (fx.fall && view.phase === "fallen") {
    const el = Math.max(0, view.t - fx.fall.t0);
    const p = Math.min(1, el / 0.5);
    const bounce = p >= 1 ? Math.max(0, 0.07 * Math.sin((el - 0.5) * 18) * Math.exp(-(el - 0.5) * 6)) : 0;
    return fx.fall.dir * (1.5 * p * p - bounce);
  }
  if (fx.stand) {
    const p = Math.min(1, Math.max(0, view.t - fx.stand.t0) / 0.4);
    if (p >= 1) return 0;
    return fx.stand.dir * 1.5 * (1 - ease(p));
  }
  return 0;
}

export function shakeOffset(fx, reduced) {
  if (reduced || fx.shake <= 0) return { x: 0, y: 0 };
  const a = fx.shake * 5;
  return { x: Math.sin(fx.clock * 70) * a, y: Math.cos(fx.clock * 63) * a * 0.6 };
}

export function drawDust(ctx, fx) {
  for (const p of fx.dust) {
    const k = 1 - p.life / p.max;
    ctx.fillStyle = `rgba(190,160,120,${(0.55 * k).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (1.2 - 0.4 * k), 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawSparkles(ctx, fx) {
  for (const s of fx.sparkles) {
    const k = 1 - s.life / s.max;
    ctx.fillStyle = `hsla(${s.hue},90%,60%,${k.toFixed(3)})`;
    ctx.fillRect(s.x - 3, s.y - 3, 6, 6);
  }
}

export function drawRipples(ctx, fx) {
  for (const r of fx.ripples) {
    const k = r.life / 0.35;
    ctx.strokeStyle = `rgba(255,255,255,${(0.7 * (1 - k)).toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 14 + 34 * k, 0, Math.PI * 2);
    ctx.stroke();
  }
}
