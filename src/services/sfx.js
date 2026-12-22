// Sound effects, made in code with Web Audio: original, nothing to download or license.
// Each effect draws itself into `out` starting at time `t`.

const C5 = 523.25;
const note = (semitones) => C5 * 2 ** (semitones / 12);

// One soft mallet note. `type` sets the colour; a quiet octave above keeps it clear on phone speakers.
function mallet(ctx, out, t, freq, { gain = 0.3, len = 0.35, type = 'triangle', to = freq } = {}) {
  for (const [mult, level] of [[1, 1], [2, 0.25]]) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = mult === 1 ? type : 'sine';
    o.frequency.setValueAtTime(freq * mult, t);
    if (to !== freq) o.frequency.exponentialRampToValueAtTime(to * mult, t + len * 0.8);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain * level, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + len + 0.02);
  }
}

// Filtered noise that slides from one pitch to another: paper, air, a stamp landing.
function paper(ctx, out, t, { from, to = from, len, gain, q = 1.2, attack = 0.004 }) {
  const n = Math.ceil(ctx.sampleRate * len), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buf;
  f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(out);
  s.start(t);
}

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16]; // a cheerful five-note scale, so any run of taps sounds good

export const EFFECTS = {
  // A stamp set down. Each letter along the word sounds a step higher.
  tile(ctx, out, t, step = 0) {
    paper(ctx, out, t, { from: 2600, to: 1500, len: 0.05, gain: 0.35 });
    mallet(ctx, out, t, note(SCALE[step % SCALE.length]), { gain: 0.22, len: 0.16 });
  },
  // The word is right: three quick notes up.
  correct(ctx, out, t) {
    [0, 4, 7, 12].forEach((s, i) => mallet(ctx, out, t + i * 0.075, note(s), { gain: 0.3, len: i === 3 ? 0.6 : 0.3 }));
  },
  // Not quite: two soft notes down. A shrug, not a buzzer.
  incorrect(ctx, out, t) {
    mallet(ctx, out, t, note(-3), { gain: 0.3, len: 0.24 });
    mallet(ctx, out, t + 0.15, note(-7), { gain: 0.3, len: 0.4, to: note(-7.6) });
  },
  // The puzzle is done: a little fanfare, then the passport stamp lands.
  finished(ctx, out, t) {
    [0, 4, 7, 12, 7, 12].forEach((s, i) => mallet(ctx, out, t + i * 0.11, note(s), { gain: 0.28, len: 0.35 }));
    [0, 7, 12, 16].forEach((s) => mallet(ctx, out, t + 0.72, note(s), { gain: 0.17, len: 1.3 }));
    paper(ctx, out, t + 0.72, { from: 500, to: 180, len: 0.16, gain: 0.5, q: 0.7 });
  },
  // On to the next word: a breath of air.
  skip(ctx, out, t) {
    paper(ctx, out, t, { from: 600, to: 3200, len: 0.28, gain: 0.55, attack: 0.12 });
    mallet(ctx, out, t + 0.14, note(7), { gain: 0.16, len: 0.22, type: 'sine' });
  },
  // Paper stamps riffled together.
  shuffle(ctx, out, t) {
    [0, 0.05, 0.095, 0.15, 0.19, 0.25, 0.3].forEach((d, i) => paper(ctx, out, t + d, { from: 1700 + (i % 3) * 700, len: 0.05, gain: 1 }));
  },
  // Letters sweep back to the pile.
  clear(ctx, out, t) {
    paper(ctx, out, t, { from: 3000, to: 700, len: 0.22, gain: 0.5, attack: 0.02 });
    [9, 4, 0].forEach((s, i) => mallet(ctx, out, t + i * 0.055, note(s), { gain: 0.15, len: 0.14 }));
  }
};

export const VOLUME = 1.1;
let ctx = null, master = null, on = true;
let blocked = () => false; // true while a word is being spoken

export function setupSfx({ enabled, isSpeaking }) { on = enabled; blocked = isSpeaking; }
export function setSfx(enabled) { on = enabled; if (!on) hushSfx(); }

// Stop anything still ringing, so it never covers a spoken word.
export function hushSfx() {
  if (!master) return;
  master.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
  master = null;
}

// Browsers only allow sound after a tap or key press, so the first effect starts the audio.
export async function playSfx(name, ...args) {
  if (!on || blocked()) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') await ctx.resume(); // phones pause audio after a call or a spoken word
    if (!on || blocked()) return;
    if (!master) {
      master = ctx.createGain();
      master.gain.value = VOLUME;
      master.connect(ctx.destination);
    }
    EFFECTS[name](ctx, master, ctx.currentTime + 0.005, ...args);
  } catch { /* no audio here: the game plays on silently */ }
}
