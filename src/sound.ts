/** Soft sound effects, made in code with the Web Audio API (no audio files). */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean): void {
  enabled = on;
}

function audio(): { ctx: AudioContext; out: GainNode } | null {
  if (!enabled) return null;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.4;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") void ctx.resume();
    return { ctx, out: master! };
  } catch {
    return null;
  }
}

/** A short, filtered burst of noise: the "wood" of a tile being touched. */
function knock(at: number, freq: number, gain: number, length = 0.06): void {
  const a = audio();
  if (!a) return;
  const t = a.ctx.currentTime + at;
  const n = Math.floor(a.ctx.sampleRate * length);
  const buffer = a.ctx.createBuffer(1, n, a.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const src = a.ctx.createBufferSource();
  src.buffer = buffer;
  const filter = a.ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  filter.Q.value = 2.5;
  const g = a.ctx.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(a.out);
  src.start(t);
}

/** A soft tone that fades away. */
function tone(at: number, freq: number, gain: number, length: number, type: OscillatorType = "sine"): void {
  const a = audio();
  if (!a) return;
  const t = a.ctx.currentTime + at;
  const osc = a.ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const g = a.ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(g).connect(a.out);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

export const sfx = {
  tap() {
    knock(0, 1500, 0.5);
    tone(0, 520, 0.05, 0.08);
  },
  match() {
    knock(0, 1100, 0.6, 0.07);
    knock(0.07, 900, 0.5, 0.08);
    tone(0.02, 392, 0.1, 0.5);
    tone(0.02, 587, 0.06, 0.6);
  },
  blocked() {
    knock(0, 320, 0.5, 0.09);
    tone(0, 150, 0.1, 0.12);
  },
  shuffle() {
    for (let i = 0; i < 8; i++) knock(i * 0.06 + Math.random() * 0.02, 900 + Math.random() * 900, 0.3, 0.05);
  },
  /** Two calm bell notes: one minute left. */
  warning() {
    [880, 659.25].forEach((f, i) => {
      tone(i * 0.28, f, 0.2, 0.9);
      tone(i * 0.28, f * 2, 0.04, 0.5, "triangle");
    });
  },
  /** Three quick, bright rings: fifteen seconds left. */
  urgent() {
    for (let i = 0; i < 3; i++) {
      tone(i * 0.16, 1318.5, 0.28, 0.3, "triangle");
      tone(i * 0.16, 1760, 0.14, 0.25);
    }
  },
  win() {
    [523.25, 659.25, 783.99].forEach((f, i) => {
      tone(i * 0.22, f, 0.16, 1.4);
      tone(i * 0.22, f * 2, 0.03, 0.9, "triangle");
    });
  },
};
