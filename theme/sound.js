// The sounds of the boards, made from tones and noise to resemble the game's. None is a recording: those belong to ACTIONFIT.
// Pitches and times are measured in a recording of the game.
//
// To add a sound: describe it in SOUNDS, which is what the page "Sprites and sounds" lists, make it in MAKE, and call play().
export const SOUNDS = {
  tap: ['Pick up a hole', 'A short, bright tap.'],
  drop: ['Let go of a hole', 'A softer, higher knock.'],
  chirp: ['A cat falls in, 1', 'A short, breathy meow.'],
  meow: ['A cat falls in, 2', 'The meow slides up, holds and falls.'],
  mew: ['A cat falls in, 3', 'A clear, long mew that slowly sinks.'],
  win: ['The board is clear', 'Four rising notes and a chord.'],
};
let ctx, out, noise;
// Storage can be blocked by the browser; the sound then stays on for this page only.
const kept = {
  get: () => {
    try {
      return localStorage.getItem('sound') !== 'off';
    } catch {
      return true;
    }
  },
  set: on => {
    try {
      localStorage.setItem('sound', on ? 'on' : 'off');
    } catch {}
  },
};
let on = globalThis.document ? kept.get() : false;
export const sound = {
  get on() {
    return on;
  },
  set on(v) {
    on = v;
    kept.set(v);
    if (out) out.gain.value = v ? 0.4 : 0;
  },
};

function start() {
  if (!ctx) {
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Context) return false;
    ctx = new Context();
    out = ctx.createGain();
    out.gain.value = 0.4;
    const limit = ctx.createDynamicsCompressor();
    out.connect(limit).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return true;
}
// Moves an audio parameter through [[seconds, value], ...] in straight lines.
const line = (param, at, points) => {
  param.setValueAtTime(points[0][1], at);
  for (const [t, v] of points) param.linearRampToValueAtTime(v, at + t);
};
function voice(at, long, gain, source, ...through) {
  const g = ctx.createGain();
  line(g.gain, at, gain);
  [source, ...through, g].reduce((a, b) => a.connect(b));
  g.connect(out);
  source.start(at);
  source.stop(at + long + 0.02);
}
const tone = (at, type, pitch) => {
  const o = ctx.createOscillator();
  o.type = type;
  line(o.frequency, at, pitch);
  return o;
};
const hiss = () => {
  const s = ctx.createBufferSource();
  s.buffer = noise;
  s.loop = true;
  return s;
};
const filter = (at, type, pitch, q) => {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  line(f.frequency, at, pitch);
  return f;
};
const knock = (at, long, loud, pitch) =>
  voice(
    at,
    long,
    [
      [0, loud],
      [long * 0.3, loud * 0.35],
      [long, 0],
    ],
    tone(at, 'sine', [
      [0, pitch * 1.06],
      [long, pitch],
    ]),
  );
// A meow: a buzz as the voice, filtered by two resonances that stand for the opening and closing mouth.
// `pitch` is the voice, `mouth` the resonance, `loud` the volume; `breath` adds noise and `clear` a pure tone.
function cat(at, long, pitch, mouth, loud, breath, clear) {
  voice(
    at,
    long,
    loud.map(([t, v]) => [t, v * clear]),
    tone(at, 'sine', pitch),
  );
  for (const [share, q, v] of [
    [1, 3.5, 1],
    [1.6, 5, 0.45],
  ])
    voice(
      at,
      long,
      loud.map(([t, x]) => [t, x * v * (1 - clear * 0.6)]),
      tone(at, 'sawtooth', pitch),
      filter(
        at,
        'bandpass',
        mouth.map(([t, f]) => [t, f * share]),
        q,
      ),
    );
  if (breath)
    voice(
      at,
      long,
      loud.map(([t, v]) => [t, v * breath]),
      hiss(),
      filter(at, 'bandpass', mouth, 1.2),
    );
}
const MAKE = {
  tap(at) {
    knock(at, 0.035, 0.5, 905);
    knock(at, 0.018, 0.28, 3190);
    voice(
      at,
      0.008,
      [
        [0, 0.25],
        [0.008, 0],
      ],
      hiss(),
    );
  },
  drop(at) {
    knock(at, 0.045, 0.32, 1590);
    voice(
      at,
      0.03,
      [
        [0, 0.3],
        [0.03, 0],
      ],
      hiss(),
      filter(at, 'bandpass', [[0, 1700]], 1),
    );
  },
  chirp(at) {
    cat(
      at,
      0.22,
      [
        [0, 500],
        [0.08, 572],
        [0.22, 440],
      ],
      [
        [0, 1500],
        [0.07, 2500],
        [0.22, 1100],
      ],
      [
        [0, 0],
        [0.05, 0.5],
        [0.11, 0.5],
        [0.22, 0],
      ],
      0.7,
      0.15,
    );
  },
  meow(at) {
    cat(
      at,
      0.72,
      [
        [0, 460],
        [0.16, 712],
        [0.46, 728],
        [0.58, 690],
        [0.72, 465],
      ],
      [
        [0, 1300],
        [0.2, 2900],
        [0.36, 2300],
        [0.72, 900],
      ],
      [
        [0, 0],
        [0.07, 0.3],
        [0.2, 0.6],
        [0.45, 0.5],
        [0.72, 0],
      ],
      0.12,
      0.3,
    );
  },
  mew(at) {
    cat(
      at,
      0.85,
      [
        [0, 775],
        [0.12, 900],
        [0.38, 815],
        [0.75, 805],
        [0.85, 710],
      ],
      [
        [0, 1200],
        [0.17, 2600],
        [0.36, 1500],
        [0.85, 900],
      ],
      [
        [0, 0],
        [0.06, 0.45],
        [0.3, 0.42],
        [0.42, 0.16],
        [0.85, 0],
      ],
      0.03,
      0.75,
    );
  },
  win(at) {
    [523, 698, 880, 1047].forEach((f, i) => {
      const t = at + i * 0.125;
      voice(
        t,
        0.5,
        [
          [0, 0],
          [0.004, 0.3],
          [0.12, 0.1],
          [0.5, 0],
        ],
        tone(t, 'triangle', [[0, f]]),
      );
      knock(t, 0.05, 0.1, f * 4);
    });
    for (const f of [349, 698, 880, 1047, 1397])
      voice(
        at + 0.5,
        1.1,
        [
          [0, 0],
          [0.01, 0.16],
          [0.3, 0.07],
          [1.1, 0],
        ],
        tone(at + 0.5, 'triangle', [[0, f]]),
      );
  },
};
const CATS = ['chirp', 'meow', 'mew'];
// Plays a sound after so many seconds. 'cat' is any of the three meows.
export function play(name, after = 0) {
  if (!on || document.hidden || !start()) return;
  MAKE[name === 'cat' ? CATS[Math.floor(Math.random() * 3)] : name](ctx.currentTime + 0.005 + after);
}
