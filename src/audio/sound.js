// Sound (13 Nov 2026; recorded since the same day): real recordings, all CC0, prepared by tools/blender_sfx.py into
// public/sfx/ (sources in public/sfx/CREDITS.md). A few things the packs don't have are still made in code: the
// level-up and quest fanfares, the boss drums, and a deep thump under lightning and slams.
//   const snd = makeSound(); snd.unlock() on the first click or key (browsers allow no sound before one);
//   snd.play('hit', { x, z }) for a sound in the world (quieter and panned with distance), snd.ui('click') for the UI;
//   snd.setScene({ zone, inTown, night, boss }) and snd.tick(dt) every frame, for the ambience, echo and music.
// How it stays cheap (PERFORMANCE.md):
//   - short effects (about 90 takes, 0.2-1 s each) are fetched and decoded once, after the first click: ~8 MB of samples;
//   - ambience and music aren't decoded into memory: they stream from <audio> elements through the mixer, and an
//     element that has faded out is paused;
//   - playing an effect is a buffer source, a gain and a panner, freed when it ends; each sound has a minimum gap and a
//     cap on copies, and there's a cap on all voices; levels change 4 times a second, not every frame;
//   - everything is suspended while the tab is hidden.

const SR = 44100, TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------------------------------------------------------------- the few sounds still made in code
const arr = s => new Float32Array(Math.max(1, Math.ceil(s * SR)));
function noise(s) { const x = arr(s); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; return x; }
function filt(x, type, f, q = 0.7) {
  const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
  const set = fc => { const w = TAU * Math.min(Math.max(fc, 10), SR * 0.45) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A0 = 1 + al;
    let B0, B1, B2; if (type === 'lp') { B0 = (1 - c) / 2; B1 = 1 - c; B2 = B0; } else if (type === 'hp') { B0 = (1 + c) / 2; B1 = -(1 + c); B2 = B0; } else { B0 = al; B1 = 0; B2 = -al; }
    b0 = B0 / A0; b1 = B1 / A0; b2 = B2 / A0; a1 = -2 * c / A0; a2 = (1 - al) / A0; };
  const dyn = typeof f === 'function'; if (!dyn) set(f);
  for (let i = 0; i < x.length; i++) { if (dyn && (i & 31) === 0) set(f(i / SR)); const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
  return y;
}
function env(x, a, d) { for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] *= t < a ? t / a : Math.exp(-(t - a) / d); } return x; }
function osc(s, f) { const x = arr(s); let ph = 0; for (let i = 0; i < x.length; i++) { ph += f(i / SR) / SR; x[i] = Math.sin(TAU * (ph - Math.floor(ph))); } return x; }
function ring(s, f, parts) { const x = arr(s); for (const [r, g, d] of parts) { const w = TAU * f * r / SR; for (let i = 0; i < x.length; i++) x[i] += g * Math.sin(w * i) * Math.exp(-i / SR / d); } return x; }
function mix(...xs) { const n = Math.max(...xs.map(([x, , at = 0]) => x.length + Math.round(at * SR))), y = new Float32Array(n); for (const [x, g = 1, at = 0] of xs) { const o = Math.round(at * SR); for (let i = 0; i < x.length; i++) y[i + o] += x[i] * g; } return y; }
function norm(x, peak = 0.8) { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); if (m > 0) for (let i = 0; i < x.length; i++) x[i] *= peak / m; return x; }
const MADE = {
  // level up (18 Nov 2026, the user: the bright chime didn't fit): a low boom, a tolling bell (minor-third bell partials on D,
  // two copies a hair apart so it beats), a slow swell of open fifths on D that warms as it opens and resolves up to F# and
  // A, a rising whoosh and a few sparkles high above. About 3.6 s; built once when sound is unlocked.
  levelup: () => {
    const D = 3.6, boom = env(osc(1.2, t => 34 + 26 * Math.exp(-t * 6)), 0.004, 0.42), thud = env(filt(noise(0.6), 'lp', t => 500 * Math.exp(-t * 6) + 80), 0.003, 0.18);
    const BELL = [[0.5, 0.35, 3.2], [1, 0.5, 2.6], [1.2, 0.32, 1.9], [1.5, 0.22, 1.5], [2, 0.3, 1.3], [2.51, 0.14, 0.8], [3, 0.1, 0.6], [4.07, 0.06, 0.4]];
    const bell = mix([ring(D, 146.8, BELL), 1], [ring(D, 147.3, BELL), 0.7]);
    // one warm voice: five harmonics (1/n), a slow vibrato, its filter opening over the first 1.2 s, in over 0.55 s and out over the last 1.6
    const voice = (f, at, dur, g) => { const x = arr(dur); let ph = Math.random();
      for (let i = 0; i < x.length; i++) { const t = i / SR; ph += f * (1 + 0.004 * Math.sin(TAU * 5.1 * t)) / SR; const a = TAU * ph; x[i] = Math.sin(a) + Math.sin(2 * a) / 2 + Math.sin(3 * a) / 3 + Math.sin(4 * a) / 4 + Math.sin(5 * a) / 5; }
      const y = filt(x, 'lp', t => 350 + 1900 * Math.min(1, t / 1.2), 0.8);
      for (let i = 0; i < y.length; i++) { const t = i / SR; y[i] *= Math.min(1, t / 0.55) * (t < dur - 1.6 ? 1 : Math.max(0, (dur - t) / 1.6)); }
      return [y, g, at]; };
    const pad = [voice(73.4, 0.05, 3.4, 0.5), voice(110, 0.05, 3.4, 0.4), voice(146.8, 0.1, 3.3, 0.38), voice(220, 0.15, 3.2, 0.3), voice(293.7, 0.25, 3.1, 0.26), voice(370, 0.7, 2.6, 0.22), voice(440, 0.75, 2.5, 0.18)];
    const whoosh = env(filt(noise(1.4), 'bp', t => 400 * Math.pow(12, Math.min(1, t / 1.1)), 1.4), 0.6, 0.35);
    const sparkles = []; for (let k = 0; k < 9; k++) sparkles.push([ring(0.9, rnd(1800, 3600), [[1, 0.5, 0.25], [2.01, 0.15, 0.12]]), 0.12, 0.5 + k * 0.13 + rnd(0, 0.06)]);
    return norm(mix([boom, 0.9], [thud, 0.5], [bell, 0.55, 0.02], ...pad, [whoosh, 0.18], ...sparkles), 0.85); },
  quest: () => norm(mix([ring(1.6, 392, [[1, 0.5, 0.7], [2, 0.25, 0.4]]), 1], [ring(1.6, 494, [[1, 0.5, 0.7], [2, 0.2, 0.4]]), 0.9, 0.06], [ring(1.6, 587, [[1, 0.5, 0.7], [2, 0.2, 0.4]]), 0.9, 0.12], [ring(1.6, 784, [[1, 0.4, 0.8]]), 0.7, 0.24]), 0.5),
  drum: () => norm(mix([env(osc(0.45, t => 42 + 50 * Math.exp(-t * 14)), 0.002, 0.16), 1], [env(filt(noise(0.08), 'lp', 400), 0.001, 0.02), 0.5]), 0.8),
  thump: () => norm(mix([env(osc(0.7, t => 30 + 60 * Math.exp(-t * 8)), 0.003, 0.25), 1], [env(filt(noise(1.0), 'lp', t => 700 * Math.exp(-t * 3) + 100), 0.004, 0.3), 0.7]), 0.9),
  lightning: () => norm(mix([env(filt(noise(0.08), 'hp', 900), 0.0005, 0.02), 1.2], [env(filt(noise(0.9), 'lp', 220), 0.02, 0.35), 0.9, 0.03], [env(filt(noise(0.2), 'bp', 3200, 2), 0.001, 0.04), 0.5, 0.01]), 0.9),
};
// how loud each recording sits in the mix (the files are all levelled to the same peak)
const LEVEL = { swing: 0.55, hit: 0.75, crit: 0.6, block: 0.55, bow: 0.6, arrow: 0.3, thunk: 0.6, roll: 0.5, fire: 0.6, frost: 0.55, magic: 0.55, poison: 0.5,
  rubble: 0.8, potion: 0.55, warcry: 0.7, growl: 0.5, howl: 0.5, roar: 0.75, grunt: 0.5, wdeath: 0.55, bdeath: 0.7, hdeath: 0.6, step_stone: 0.28, step_grass: 0.3, coins: 0.55, drop: 0.45,
  rare: 0.6, deny: 0.5, click: 0.35, page: 0.45, close: 0.4, anvil: 0.7, crack: 0.7, gull: 0.35, levelup: 0.9, quest: 0.9, drum: 0.8, thump: 0.7, lightning: 0.8,
  icecast: 0.6, freeze: 0.7, shatter: 0.65, icecrack: 0.6, gale: 0.55 };   // the archer's Frost skills (14 Nov 2026)

export function makeSound() {
  let ctx = null, ready = false;
  const B = {};
  const vol = { master: 0.8, music: 0.35, sfx: 0.9, amb: 0.7 };
  try { Object.assign(vol, JSON.parse(localStorage.getItem('rh-sound') || '{}')); } catch {}
  const bus = {}; let locate = () => [0, 0]; const scene = { zone: 'town', inTown: true, night: 0, boss: false };
  const lastAt = {}, playing = {}; let voices = 0;
  const beds = {};

  // fetch and decode the effects (a few at a time); then the beds can start
  async function load() {
    let index; try { index = await (await fetch('/sfx/index.json')).json(); } catch { return; }
    const jobs = [];
    for (const [k, n] of Object.entries(index.fx)) for (let i = 1; i <= n; i++) jobs.push([k, `/sfx/${k}_${i}.ogg`]);
    const one = async ([k, url]) => { try { const buf = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer()); (B[k] ||= []).push(buf); } catch (e) { console.warn('sound', url, e?.message); } };
    for (let i = 0; i < jobs.length; i += 6) await Promise.all(jobs.slice(i, i + 6).map(one));
    for (const [k, f] of Object.entries(MADE)) { const x = f(), b = ctx.createBuffer(1, x.length, SR); b.copyToChannel(x, 0); B[k] = [b]; }
    for (const name of index.beds) beds[name] = makeBed(name);
    ready = true;
  }
  function impulse(len, decay) { const n = Math.floor(len * ctx.sampleRate), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); } return b; }

  function unlock() {
    if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); for (const b of Object.values(beds)) if (b.want > 0.001 && b.el.paused) b.el.play().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    const g = (to, v = 1) => { const n = ctx.createGain(); n.gain.value = v; n.connect(to); return n; };
    bus.master = g(ctx.destination, vol.master);
    bus.comp = ctx.createDynamicsCompressor(); bus.comp.threshold.value = -12; bus.comp.ratio.value = 4; bus.comp.connect(bus.master);
    bus.sfx = g(bus.comp, vol.sfx); bus.amb = g(bus.comp, vol.amb); bus.music = g(bus.comp, vol.music);
    // echo: one convolver per kind of place, fed by sends whose level follows where you are
    bus.send = {};
    for (const [k, len, dec, wet] of [['cave', 2.8, 2.2, 0.5], ['hall', 1.0, 3, 0.3], ['open', 0.6, 4, 0.1]]) {
      const cv = ctx.createConvolver(); cv.buffer = impulse(len, dec); cv.connect(g(bus.comp, wet)); bus.send[k] = g(cv, 0); bus.sfx.connect(bus.send[k]);
    }
    document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) { ctx.suspend(); for (const b of Object.values(beds)) b.el.pause(); } else { ctx.resume(); for (const b of Object.values(beds)) if (b.want > 0.001) b.el.play().catch(() => {}); } });
    load();
  }

  function voice(name, out, { gain = 1, pan = 0, rate = 1, at = 0 } = {}) {
    if (!ready || !B[name]) return;
    const now = ctx.currentTime, when = now + at, gap = name.startsWith('step') ? 0.05 : 0.035;
    if (Math.abs(when - (lastAt[name] ?? -9)) < gap || (playing[name] || 0) >= 4 || voices >= 28) return;
    lastAt[name] = when; playing[name] = (playing[name] || 0) + 1; voices++;
    const list = B[name], src = ctx.createBufferSource(); src.buffer = list[Math.floor(Math.random() * list.length)];
    src.playbackRate.value = rate * rnd(0.95, 1.05);
    const gn = ctx.createGain(); gn.gain.value = gain * (LEVEL[name] ?? 0.6); const pn = ctx.createStereoPanner(); pn.pan.value = pan;
    src.connect(gn).connect(pn).connect(out);
    src.onended = () => { playing[name]--; voices--; src.disconnect(); gn.disconnect(); pn.disconnect(); };
    src.start(when);
  }

  // ---------------------------------------------------------------- beds: ambience and music, streamed
  function makeBed(name) {
    const el = new Audio(`/sfx/${name}.ogg`); el.loop = true; el.preload = 'auto'; el.crossOrigin = 'anonymous';
    const src = ctx.createMediaElementSource(el), g = ctx.createGain(); g.gain.value = 0;
    src.connect(g).connect(name.startsWith('mus') ? bus.music : bus.amb);
    return { el, g, want: 0, quiet: 0 };
  }
  function bed(name, target) {
    const b = beds[name]; if (!b) return; b.want = target;
    b.g.gain.setTargetAtTime(target, ctx.currentTime, name.startsWith('mus') ? 2.5 : 1.2);
    if (target > 0.001) { b.quiet = 0; if (b.el.paused && !document.hidden) b.el.play().catch(() => {}); }
    else if (!b.el.paused && ++b.quiet > 32) b.el.pause();   // faded out for ~8 s: stop streaming it
  }
  let oneT = 3, drumT = 0, acc = 0;
  function tick(dt) {
    const z = scene.zone, n = scene.night, town = z === 'town' && scene.inTown, wild = z === 'town' && !scene.inTown, day = 1 - n, t = ctx.currentTime;
    bus.send.cave.gain.setTargetAtTime(z === 'cave' ? 0.6 : 0, t, 0.3); bus.send.hall.gain.setTargetAtTime(z === 'tavern' ? 0.5 : 0, t, 0.3); bus.send.open.gain.setTargetAtTime(z === 'town' || z === 'glacier' ? 0.4 : 0, t, 0.3);
    bed('amb_birds', z === 'town' ? (town ? 0.35 : 0.55) * day * day : 0);
    bed('amb_wind', z === 'town' ? (wild ? 0.45 : 0.18) * (1 + 0.4 * n) : z === 'glacier' ? 0.75 : 0);   // the glacier: a cold wind that never drops
    bed('amb_crickets', z === 'town' ? 0.5 * Math.max(0, n * 1.4 - 0.4) : 0);
    bed('amb_cave', z === 'cave' ? 0.8 : 0);
    bed('amb_fire', z === 'tavern' ? 0.55 : 0);
    const mk = z === 'cave' ? 'mus_cave' : wild || z === 'glacier' ? 'mus_wilds' : 'mus_town';
    for (const k of ['mus_town', 'mus_wilds', 'mus_cave']) bed(k, k === mk ? (scene.boss ? 0.8 : 0.55) : 0);
    // now and then: gulls over the town by day, a far-off howl in the wilds at night
    if ((oneT -= dt) <= 0) { oneT = rnd(5, 12);
      if (town && n < 0.5 && Math.random() < 0.6) voice('gull', bus.amb, { gain: rnd(0.5, 1), pan: rnd(-0.8, 0.8), rate: rnd(0.9, 1.1) });
      else if (wild && n > 0.6 && Math.random() < 0.3) voice('howl', bus.amb, { gain: rnd(0.25, 0.45), pan: rnd(-0.8, 0.8), rate: rnd(0.85, 1) }); }
    // drums under the boss fight
    if (scene.boss && (drumT -= dt) <= 0) { drumT = 1.5; voice('drum', bus.music, { gain: 0.6 }); voice('drum', bus.music, { gain: 0.4, at: 0.375, rate: 1.2 }); voice('drum', bus.music, { gain: 0.5, at: 0.75 }); }
  }

  const save = () => { try { localStorage.setItem('rh-sound', JSON.stringify(vol)); } catch {} };
  return {
    unlock,
    get ready() { return ready; }, get ctx() { return ctx; }, get bus() { return bus; }, get voices() { return voices; }, get beds() { return beds; },   // for tests and debugging
    vol,
    setVolume(k, v) { vol[k] = v; save(); if (bus[k]) bus[k].gain.setTargetAtTime(v, ctx.currentTime, 0.05); },
    setLocator(fn) { locate = fn; },   // main.js: where a world point is, as [pan -1..1, distance from the camera's focus in m]
    setScene(s) { Object.assign(scene, s); },
    tick(dt) { if (!ctx || !ready) return; acc += dt; if (acc >= 0.25) { tick(acc); acc = 0; } },
    // a sound in the world: quieter with distance (silent beyond `far` m) and panned by where it is on screen
    play(name, p, o = {}) {
      if (!ready) return; let gain = o.gain ?? 1, pan = 0;
      if (p) { const [px, d] = locate(p.x, p.z), far = o.far || 30; if (d > far) return; gain *= Math.pow(1 - d / far, 1.4); pan = Math.max(-0.85, Math.min(0.85, px)); }
      voice(name, bus.sfx, { gain, pan, rate: o.rate || 1, at: o.at || 0 });
    },
    ui(name, o = {}) { if (ready) voice(name, bus.sfx, { gain: o.gain ?? 1, rate: o.rate || 1 }); },
  };
}
