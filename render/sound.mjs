/** Web Audio の手続き生成。外部ファイルなし。ユーザー操作のあとに初めて鳴らす。 */

export function createSfx({ AudioContextCtor = globalThis.AudioContext || globalThis.webkitAudioContext, muted = false, cueOn = true } = {}) {
  return { Ctor: AudioContextCtor, ctx: null, master: null, noiseBuf: null, muted: !!muted, cueOn: !!cueOn, unlocked: false, count: 0 };
}

export function unlockSfx(sfx) {
  if (!sfx.Ctor) return false;
  try {
    if (!sfx.ctx) {
      sfx.ctx = new sfx.Ctor();
      sfx.master = sfx.ctx.createGain();
      sfx.master.gain.value = 0.9;
      sfx.master.connect(sfx.ctx.destination);
      const len = Math.floor(sfx.ctx.sampleRate * 0.6);
      const buf = sfx.ctx.createBuffer(1, len, sfx.ctx.sampleRate);
      const d = buf.getChannelData(0);
      let seed = 12345;
      for (let i = 0; i < len; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        d[i] = (seed / 4294967296) * 2 - 1;
      }
      sfx.noiseBuf = buf;
    }
    if (sfx.ctx.state === "suspended") sfx.ctx.resume?.();
    sfx.unlocked = true;
    return true;
  } catch {
    return false;
  }
}

export function setMuted(sfx, v) {
  sfx.muted = !!v;
}
export function setCueSound(sfx, v) {
  sfx.cueOn = !!v;
}

function ready(sfx) {
  return !!(sfx.unlocked && sfx.ctx && !sfx.muted);
}

function tone(sfx, { f = 440, f2 = null, dur = 0.1, type = "sine", gain = 0.2, at = 0, attack = 0.004, lp = null }) {
  const c = sfx.ctx;
  const t0 = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (f2 != null) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  let node = o;
  if (lp) {
    const fl = c.createBiquadFilter();
    fl.type = "lowpass";
    fl.frequency.value = lp;
    o.connect(fl);
    node = fl;
  }
  node.connect(g);
  g.connect(sfx.master);
  o.start(t0);
  o.stop(t0 + dur + 0.03);
}

function noise(sfx, { dur = 0.1, gain = 0.2, freq = 1200, q = 1, kind = "bandpass", at = 0, f2 = null }) {
  const c = sfx.ctx;
  const t0 = c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = sfx.noiseBuf;
  const fl = c.createBiquadFilter();
  fl.type = kind;
  fl.frequency.setValueAtTime(freq, t0);
  if (f2 != null) fl.frequency.exponentialRampToValueAtTime(Math.max(40, f2), t0 + dur);
  fl.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(fl);
  fl.connect(g);
  g.connect(sfx.master);
  src.start(t0);
  src.stop(t0 + dur + 0.03);
}

export const SOUNDS = {
  /** 足出し「コッ」: 木をたたく音。左は低め、右は高め。リズムが良いほど少し高く。 */
  step(sfx, { side = "L", rhythm = 0.5 } = {}) {
    const base = side === "L" ? 190 : 270;
    const up = 1 + 0.14 * Math.min(1, Math.max(0, rhythm));
    tone(sfx, { f: base * up * 1.5, f2: base * up * 0.8, dur: 0.07, type: "triangle", gain: 0.34 });
    noise(sfx, { dur: 0.04, gain: 0.3, freq: base * 7 * up, q: 2.2 });
    tone(sfx, { f: base * up * 2.05, f2: base * up * 1.9, dur: 0.05, type: "sine", gain: 0.1, at: 0.004 });
  },
  /** つまずき（同じ足）。にぶい「コツ」。 */
  stumble(sfx) {
    tone(sfx, { f: 120, f2: 80, dur: 0.09, type: "triangle", gain: 0.3 });
    noise(sfx, { dur: 0.05, gain: 0.18, freq: 600, q: 1.2 });
  },
  /** 合図「トン」。小さめ。 */
  cue(sfx, { fast = false } = {}) {
    tone(sfx, { f: fast ? 700 : 560, f2: fast ? 640 : 520, dur: 0.07, type: "sine", gain: 0.1 });
  },
  /** 橋の板のきしみ。 */
  creak(sfx) {
    tone(sfx, { f: 95, f2: 70 + Math.random() * 30, dur: 0.16, type: "sawtooth", gain: 0.09, lp: 380 });
    noise(sfx, { dur: 0.1, gain: 0.08, freq: 260, q: 5, kind: "bandpass" });
  },
  /** 転倒「ドサッ」。 */
  fall(sfx) {
    noise(sfx, { dur: 0.42, gain: 0.5, freq: 900, f2: 120, q: 0.7, kind: "lowpass" });
    tone(sfx, { f: 120, f2: 38, dur: 0.38, type: "sine", gain: 0.55 });
    tone(sfx, { f: 300, f2: 150, dur: 0.12, type: "triangle", gain: 0.2, at: 0.05 });
  },
  /** 乗り直し「カタン」。 */
  remount(sfx) {
    tone(sfx, { f: 420, f2: 300, dur: 0.06, type: "triangle", gain: 0.3 });
    noise(sfx, { dur: 0.03, gain: 0.25, freq: 2200, q: 2 });
    tone(sfx, { f: 520, f2: 380, dur: 0.07, type: "triangle", gain: 0.3, at: 0.1 });
    noise(sfx, { dur: 0.03, gain: 0.25, freq: 2600, q: 2, at: 0.1 });
  },
  count(sfx) {
    tone(sfx, { f: 440, dur: 0.14, type: "square", gain: 0.12, lp: 1800 });
  },
  go(sfx) {
    tone(sfx, { f: 880, dur: 0.35, type: "square", gain: 0.14, lp: 2400 });
  },
  finish(sfx) {
    [523, 659, 784, 1047].forEach((f, i) => tone(sfx, { f, dur: 0.22, type: "triangle", gain: 0.22, at: i * 0.11 }));
  },
  best(sfx) {
    [784, 988, 1175, 1568, 1319, 1568].forEach((f, i) => tone(sfx, { f, dur: 0.16, type: "sine", gain: 0.2, at: 0.5 + i * 0.07 }));
  },
  timeup(sfx) {
    tone(sfx, { f: 330, f2: 220, dur: 0.5, type: "triangle", gain: 0.22 });
  },
};

export function play(sfx, name, params) {
  if (!ready(sfx)) return false;
  const fn = SOUNDS[name];
  if (!fn) return false;
  try {
    fn(sfx, params);
    sfx.count++;
    return true;
  } catch {
    return false;
  }
}

/** エンジンのイベントから音を起こす。 */
export function soundForEvent(sfx, e, view) {
  switch (e.type) {
    case "step":
      play(sfx, "step", { side: e.side, rhythm: view?.rhythm ?? e.quality ?? 0.5 });
      if (view?.onBridge) play(sfx, "creak");
      break;
    case "stumble":
      play(sfx, "stumble");
      break;
    case "fall":
      play(sfx, "fall");
      break;
    case "remount":
      play(sfx, "remount");
      break;
    case "bridge-enter":
      play(sfx, "creak");
      break;
    case "finish":
      play(sfx, "finish");
      break;
    case "timeup":
      play(sfx, "timeup");
      break;
    default:
  }
}

export function soundForCue(sfx, fast) {
  if (!sfx.cueOn) return false;
  return play(sfx, "cue", { fast });
}
