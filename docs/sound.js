{// The sounds of the boards. Made here from tones and noise, after the pitch and length of the game's own; none is a recording.
const SOUNDS = {
  tap: ['Pick up a hole', 'A short, bright tap.'],
  drop: ['Let go of a hole', 'A softer, higher knock.'],
  chirp: ['A cat falls in, 1', 'A short, breathy meow.'],
  meow: ['A cat falls in, 2', 'The meow slides up, holds and falls.'],
  mew: ['A cat falls in, 3', 'A clear, long mew that slowly sinks.'],
  win: ['The board is clear', 'Four rising notes and a chord.'],
};
let ctx, out, noise;
const kept = {get: () => { try { return localStorage.getItem('sound') !== 'off'; } catch { return true; } }, set: on => { try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch {} }};
let on = globalThis.document ? kept.get() : false;
const sound = {get on() { return on; }, set on(v) { on = v; kept.set(v); if (out) out.gain.value = v ? .4 : 0; }};

function start() {
  if (!ctx) {
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!Context) return false;
    ctx = new Context(); out = ctx.createGain(); out.gain.value = .4;
    const limit = ctx.createDynamicsCompressor(); out.connect(limit).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return true;
}
// points: [[seconds, value], ...], joined by lines.
const line = (param, at, points) => { param.setValueAtTime(points[0][1], at); for (const [t, v] of points) param.linearRampToValueAtTime(v, at + t); };
function voice(at, long, gain, source, ...through) {
  const g = ctx.createGain(); line(g.gain, at, gain);
  [source, ...through, g].reduce((a, b) => a.connect(b)); g.connect(out); source.start(at); source.stop(at + long + .02);
}
const tone = (at, type, pitch) => { const o = ctx.createOscillator(); o.type = type; line(o.frequency, at, pitch); return o; };
const hiss = () => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; return s; };
const filter = (at, type, pitch, q) => { const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; line(f.frequency, at, pitch); return f; };
const knock = (at, long, loud, pitch) => voice(at, long, [[0, loud], [long * .3, loud * .35], [long, 0]], tone(at, 'sine', [[0, pitch * 1.06], [long, pitch]]));
// A cat: a buzz for the throat and two filters for a mouth that opens and closes, with some breath.
function cat(at, long, pitch, mouth, loud, breath, clear) {
  voice(at, long, loud.map(([t, v]) => [t, v * clear]), tone(at, 'sine', pitch));
  for (const [share, q, v] of [[1, 3.5, 1], [1.6, 5, .45]]) voice(at, long, loud.map(([t, x]) => [t, x * v * (1 - clear * .6)]), tone(at, 'sawtooth', pitch), filter(at, 'bandpass', mouth.map(([t, f]) => [t, f * share]), q));
  if (breath) voice(at, long, loud.map(([t, v]) => [t, v * breath]), hiss(), filter(at, 'bandpass', mouth, 1.2));
}
const MAKE = {
  tap(at) { knock(at, .035, .5, 905); knock(at, .018, .28, 3190); voice(at, .008, [[0, .25], [.008, 0]], hiss()); },
  drop(at) { knock(at, .045, .32, 1590); voice(at, .03, [[0, .3], [.03, 0]], hiss(), filter(at, 'bandpass', [[0, 1700]], 1)); },
  chirp(at) { cat(at, .22, [[0, 500], [.08, 572], [.22, 440]], [[0, 1500], [.07, 2500], [.22, 1100]], [[0, 0], [.05, .5], [.11, .5], [.22, 0]], .7, .15); },
  meow(at) { cat(at, .72, [[0, 460], [.16, 712], [.46, 728], [.58, 690], [.72, 465]], [[0, 1300], [.2, 2900], [.36, 2300], [.72, 900]], [[0, 0], [.07, .3], [.2, .6], [.45, .5], [.72, 0]], .12, .3); },
  mew(at) { cat(at, .85, [[0, 775], [.12, 900], [.38, 815], [.75, 805], [.85, 710]], [[0, 1200], [.17, 2600], [.36, 1500], [.85, 900]], [[0, 0], [.06, .45], [.3, .42], [.42, .16], [.85, 0]], .03, .75); },
  win(at) {
    [523, 698, 880, 1047].forEach((f, i) => { const t = at + i * .125; voice(t, .5, [[0, 0], [.004, .3], [.12, .1], [.5, 0]], tone(t, 'triangle', [[0, f]])); knock(t, .05, .1, f * 4); });
    for (const f of [349, 698, 880, 1047, 1397]) voice(at + .5, 1.1, [[0, 0], [.01, .16], [.3, .07], [1.1, 0]], tone(at + .5, 'triangle', [[0, f]]));
  },
};
const CATS = ['chirp', 'meow', 'mew'];
// play('tap'), or play('cat') for any of the three; after so many seconds.
function play(name, after = 0) {
  if (!on || document.hidden || !start()) return;
  MAKE[name === 'cat' ? CATS[Math.floor(Math.random() * 3)] : name](ctx.currentTime + .005 + after);
}

Object.assign(window,{sound,play})}