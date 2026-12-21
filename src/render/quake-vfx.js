// Earthbreaker's particles and molten cracks (the warrior's third way, Dark fantasy), with three.quarks (MIT, npm
// three.quarks 0.16.0: the newest that works with three 0.170). Started on Titan's Fall as a prototype, then given to
// all six the same day.
// impact(pos, r, preset) a blow on the ground: smoke rolling out (a 4 × 4 flipbook painted here), sparks, embers
// rising, a shockwave
//                           ring and molten cracks that flow and cool. Presets: titan, tremor, erupt, echo, rift
// line(from, dir, len, w) Fault Line: a molten crack opening along the line, dust and sparks thrown up at its tip as it
// runs
//   roar(pos)               Bedrock Roar: a ring of dust driven out, gold grit rising, a shockwave
//   wave(pos, r, reach)     Spire Wave: a ring of dust and grit rolling out with the spikes
//   follow(obj)             embers shed by a moving thing (the falling maul)
// and the rest of the warrior's blows, Dark fantasy:
// strike(pos, dir, kind) a weapon landing: sparks sprayed along the blow, a flare, blood or grit, a puff. Kinds:
// STRIKE_K
// arc(pos, rot, r, arc, dur) Cleave: sparks thrown off the blade's edge as it sweeps round (the emitter walks the arc)
//   spin(pos, r, dur)       Whirlwind: a ring of sparks and dust riding with him while he spins
// rally(pos, kind) the shouts and stances: dust driven out, motes rising round him, a ring, sparks thrown up. Kinds:
// RALLY_K
//   track(pos, dur)         Shield Charge: dust and grit kicked up behind him as he runs
// and the archer's poison way (the same request: Venom Shot, Contagion Shot, Toxic Rain, Gas Arrow, Leeching Venom,
// Plague Swarm):
// venom(pos, dir, kind) an arrow's poison splashing off what it hits: acid sprayed on along the shot, sick mist,
// spores. Kinds: VENOM_K
// miasma(pos, r, kind) poison bursting over the ground: a ring of green smoke rolling out, acid thrown up, spores, a
// soft ring
// cloud(pos, r, dur, y, drips) a lasting cloud (Gas Arrow's on the ground, Toxic Rain's in the sky, dripping): returns
// stop
// flies(obj, dur)         Plague Swarm's flies circling round obj (its zone: x, z read every frame): returns stop
// and the archer's fire, frost and lightning (the same request; on top of fire.js, frost.js and lightning.js, which
// stay):
// elem(pos, dir, el, heavy) an element arrow landing: embers and soot, ice chips and cold mist, or blue-white sparks,
// and a flare. ELEM_K
// blast(pos, r, kind) a big one on the ground: smoke or mist rolling out, sparks or glints, motes rising, a ring.
// Kinds: BLAST_K
// and the archer's other casts: rally kinds kindle, ward, storm, mark; blast kinds vault, rod, trap Performance: every
// system is built once (a few of each kind, pooled and restarted per use) in one BatchedRenderer; the textures are
// painted at load (canvas, no filters); a crack decal's material is per use (its uniforms), the program kept alive by a
// keeper. No lights. Per-use settings (counts, speeds, sizes) are swapped on the pooled systems, not rebuilt.
import * as THREE from 'three';
import {
  BatchedRenderer,
  ParticleSystem,
  RenderMode,
  ConstantValue,
  IntervalValue,
  ConstantColor,
  ColorRange,
  Gradient,
  PiecewiseBezier,
  Bezier,
  SizeOverLife,
  ColorOverLife,
  FrameOverLife,
  RotationOverLife,
  ApplyForce,
  OrbitOverLife,
  LimitSpeedOverLife,
  CircleEmitter,
  HemisphereEmitter,
  PointEmitter,
  SphereEmitter,
  ConeEmitter,
  EmitterMode,
  Vector3 as QV3,
  Vector4 as QV4,
} from 'three.quarks';

const R = (a, b) => a + Math.random() * (b - a);

// ---- textures, painted once
// smoke: 16 frames of a puff that swells and thins (clusters of soft circles, each frame drawn from the same cluster)
function smokeSheet() {
  const N = 512;
  const T = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const context = canvas.getContext('2d');
  const blobs = [];
  for (let index = 0; index < 18; index++) {
    const a = Math.random() * Math.PI * 2;
    const d = Math.sqrt(Math.random()) * 0.28;
    blobs.push([Math.cos(a) * d, Math.sin(a) * d, R(0.14, 0.3), R(0.5, 1), R(-0.4, 0.4), R(-0.4, 0.4)]);
  }
  for (let f = 0; f < 16; f++) {
    const ox = (f % 4) * T + T / 2;
    const oy = Math.floor(f / 4) * T + T / 2;
    const k = f / 15;
    const spread = 0.7 + 0.6 * k;
    const fade = 1 - 0.55 * k;
    for (const [x, y, r, a, dx, dy] of blobs) {
      const cx = ox + (x * spread + dx * 0.12 * k) * T;
      const cy = oy + (y * spread + dy * 0.12 * k) * T;
      const rr = r * T * (0.8 + 0.5 * k);
      const radialGradient = context.createRadialGradient(cx, cy, 0, cx, cy, rr);
      const al = 0.42 * a * fade;
      radialGradient.addColorStop(0, `rgba(255,255,255,${al})`);
      radialGradient.addColorStop(0.55, `rgba(235,235,235,${al * 0.55})`);
      radialGradient.addColorStop(1, 'rgba(220,220,220,0)');
      context.fillStyle = radialGradient;
      context.beginPath();
      context.arc(cx, cy, rr, 0, Math.PI * 2);
      context.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function glowDot() {
  // a soft round glow (sparks, embers)
  const N = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const context = canvas.getContext('2d');
  const radialGradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  radialGradient.addColorStop(0, 'rgba(255,255,255,1)');
  radialGradient.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  radialGradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = radialGradient;
  context.fillRect(0, 0, N, N);
  return new THREE.CanvasTexture(canvas);
}

function ringTex() {
  // a shockwave ring, soft on both sides
  const N = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const context = canvas.getContext('2d');
  const radialGradient = context.createRadialGradient(128, 128, 60, 128, 128, 128);
  radialGradient.addColorStop(0, 'rgba(255,255,255,0)');
  radialGradient.addColorStop(0.7, 'rgba(255,255,255,0.15)');
  radialGradient.addColorStop(0.9, 'rgba(255,255,255,1)');
  radialGradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = radialGradient;
  context.fillRect(0, 0, N, N);
  return new THREE.CanvasTexture(canvas);
}

// the crater's cracks: white lines on transparent (red: the line, green: its glow halo), radiating and branching
function crackStar() {
  const N = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const context = canvas.getContext('2d');
  context.translate(N / 2, N / 2);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  const paths = [];
  const todo = [];
  for (let index = 0; index < 9; index++) {
    todo.push([R(-6, 6), R(-6, 6), (index / 9) * Math.PI * 2 + R(-0.25, 0.25), N * R(0.28, 0.45), 6, 2]);
  }
  while (todo.length) {
    let [x, y, a, len, w, depth] = todo.pop();
    const pts = [[x, y]];
    for (let index = 1; index <= 7; index++) {
      a += R(-0.4, 0.4);
      x += (Math.cos(a) * len) / 7;
      y += (Math.sin(a) * len) / 7;
      pts.push([x, y]);
      if (depth > 0 && index === 3 && Math.random() < 0.8) {
        todo.push([x, y, a + (Math.random() < 0.5 ? 0.7 : -0.7), len * 0.5, w * 0.6, depth - 1]);
      }
    }
    paths.push([pts, w]);
  }
  const stroke = (col, wk) => {
    context.strokeStyle = col;
    for (const [pts, w] of paths) {
      for (let index = 1; index < pts.length; index++) {
        context.lineWidth = Math.max(1, w * wk * (1 - index / 9));
        context.beginPath();
        context.moveTo(...pts[index - 1]);
        context.lineTo(...pts[index]);
        context.stroke();
      }
    }
  };
  // green halo, red+green line
  stroke('rgba(0,255,0,0.3)', 3.2);
  stroke('rgba(0,255,0,0.55)', 1.8);
  stroke('rgba(255,255,0,1)', 0.75);
  // blue: the crater's hot heart
  const rad = context.createRadialGradient(0, 0, 0, 0, 0, N * 0.1);
  rad.addColorStop(0, 'rgba(0,0,255,1)');
  rad.addColorStop(1, 'rgba(0,0,255,0)');
  context.globalCompositeOperation = 'lighter';
  context.fillStyle = rad;
  context.fillRect(-N / 2, -N / 2, N, N);
  return new THREE.CanvasTexture(canvas);
}

// Fault Line's crack along its length (64 × 512): the same channels as crackStar (red the line, green its halo), no
// heart
function crackRun() {
  const W = 64;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const context = canvas.getContext('2d');
  context.lineCap = 'round';
  context.lineJoin = 'round';
  const pts = [];
  let x = W / 2;
  for (let y = 0; y <= H; y += 14) {
    x = Math.max(W * 0.3, Math.min(W * 0.7, x + R(-6, 6)));
    pts.push([x, y]);
  }
  const branches = [];
  for (let index = 2; index < pts.length - 2; index += 3) {
    let [bx, by] = pts[index];
    let a = (Math.random() < 0.5 ? -1 : 1) * R(0.5, 1.1);
    const b = [[bx, by]];
    for (let j = 0; j < 3; j++) {
      a += R(-0.3, 0.3);
      bx += Math.sin(a) * 6;
      by += Math.cos(a) * 6;
      b.push([Math.max(1, Math.min(W - 1, bx)), by]);
    }
    branches.push(b);
  }
  const stroke = (col, w, bw) => {
    context.strokeStyle = col;
    context.lineWidth = w;
    context.beginPath();
    pts.forEach(([px, py], index) => (index ? context.lineTo(px, py) : context.moveTo(px, py)));
    context.stroke();
    context.lineWidth = bw;
    for (const branch of branches) {
      context.beginPath();
      branch.forEach(([px, py], index) => (index ? context.lineTo(px, py) : context.moveTo(px, py)));
      context.stroke();
    }
  };
  stroke('rgba(0,255,0,0.3)', 16, 5);
  stroke('rgba(0,255,0,0.55)', 8, 3);
  stroke('rgba(255,255,0,1)', 3, 1.3);
  return new THREE.CanvasTexture(canvas);
}

// molten cracks: dark scorched lines with lava inside that flows and cools over uAge 0 → 1. uOpen reveals them:
// radially for a crater (uLine 0), along the length for Fault Line (uLine 1), with a white-hot front where they're
// opening
const LAVA_VERT =
  'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

const LAVA_FRAG = `uniform sampler2D uMap; uniform float uAge, uTime, uOpen, uLine, uHot; varying vec2 vUv;
  float n2(vec2 p) { return sin(p.x * 1.7 + sin(p.y * 2.3 + uTime * 1.3)) * sin(p.y * 1.9 + sin(p.x * 1.4 - uTime * 1.1)); }
  void main() { vec4 t = texture2D(uMap, vUv); float line = t.r, halo = t.g, heart = t.b;
    float along = uLine > 0.5 ? 1.0 - vUv.y : length(vUv - 0.5) * 2.0;
    if (along > uOpen) discard;
    float front = uOpen < 0.999 ? smoothstep(uOpen - 0.08, uOpen, along) : 0.0;
    vec2 q = (uLine > 0.5 ? vec2(vUv.x * 2.0, vUv.y * 30.0) : (vUv - 0.5) * 18.0); float flow = 0.6 + 0.4 * n2(q + vec2(uTime * 0.8, -uTime * 0.6));
    float heat = clamp(1.0 - uAge * 1.35, 0.0, 1.0) * uHot;
    vec3 hot = mix(vec3(0.9, 0.16, 0.02), vec3(1.0, 0.55, 0.12), flow * heat);
    vec3 lava = hot * (1.25 * heat * flow + 0.2 * heat) + vec3(1.0, 0.75, 0.4) * front * 1.4;
    vec3 scar = vec3(0.05, 0.03, 0.02);
    float a = max(line, halo * 0.4) * (1.0 - smoothstep(0.75, 1.0, uAge));
    vec3 col = mix(scar, lava, line * (0.35 + 0.65 * max(heat, front))) + vec3(0.8, 0.22, 0.03) * halo * heat * 0.35 + vec3(1.0, 0.4, 0.08) * heart * heat * heat * 0.9;
    gl_FragColor = vec4(col, max(a, heart * heat * heat * 0.35)); }`;

const UP = new QV3(0, 1, 0);
const DOWN = new QV3(0, -1, 0);

const fade = (a0 = 1) =>
  new Gradient(
    [
      [new QV3(1, 1, 1), 0],
      [new QV3(1, 1, 1), 1],
    ],
    [
      [a0, 0],
      [a0, 0.15],
      [0, 1],
    ],
  );

const curve = (a, b, c, d) => new PiecewiseBezier([[new Bezier(a, b, c, d), 0]]);
const burst = n => [{ time: 0, count: new ConstantValue(n), cycle: 1, interval: 0.01, probability: 1 }];

const SPARK_COL = new Gradient(
  [
    [new QV3(1, 0.95, 0.8), 0],
    [new QV3(1, 0.55, 0.15), 0.5],
    [new QV3(0.8, 0.2, 0.05), 1],
  ],
  [
    [1, 0],
    [1, 0.6],
    [0, 1],
  ],
);

const GRIT_COL = new Gradient(
  [
    [new QV3(1, 1, 1), 0],
    [new QV3(1, 1, 1), 1],
  ],
  [
    [1, 0],
    [1, 0.7],
    [0, 1],
  ],
);

const iv = (a, b) => new IntervalValue(a, b);
const cv = v => new ConstantValue(v);
const c4 = (r, g, b, a) => new ConstantColor(new QV4(r, g, b, a));
const DUST = [new QV4(0.24, 0.2, 0.17, 0.7), new QV4(0.34, 0.29, 0.24, 0.55)];
const SOOT = [new QV4(0.12, 0.1, 0.09, 0.75), new QV4(0.2, 0.17, 0.15, 0.6)];

// a blow's look by kind (r: the blow's radius in metres; counts at r 5)
// smoke [count, speed, size, colours], sparks [count, speed], embers [per second, seconds], ring [size × r], lava
// [seconds, size × r] or null, hot (0: cold cracks)
const PRESET = {
  titan: {
    smoke: [24, [5, 11], [1.8, 3.0], DUST],
    sparks: [80, [7, 17]],
    embers: [55, 1.6],
    ring: 0.45,
    lava: [3.2, 2.0],
  },
  tremor: {
    smoke: [14, [3, 7], [1.3, 2.2], DUST],
    sparks: [30, [5, 11]],
    embers: [20, 0.8],
    ring: 0.4,
    lava: [1.6, 1.8],
  },
  erupt: {
    smoke: [16, [3, 8], [1.4, 2.4], DUST],
    sparks: [45, [8, 15]],
    embers: [25, 0.8],
    ring: 0.4,
    lava: [1.4, 1.6],
  },
  echo: { smoke: [7, [2, 4], [1.0, 1.6], DUST], sparks: [14, [4, 9]], embers: [0, 0], ring: 0.35, lava: null },
  rift: { smoke: [14, [2, 6], [1.4, 2.4], SOOT], sparks: [70, [6, 14]], embers: [60, 4.5], ring: 0.45, lava: [5, 2.1] },
  slam: {
    smoke: [16, [3, 8], [1.3, 2.2], DUST],
    sparks: [36, [5, 12]],
    embers: [0, 0],
    ring: 0.45,
    lava: [2.4, 1.7],
    hot: 0,
  }, // Ground Slam (Bulwark): dust and stone, cracks with no fire in them
  leap: {
    smoke: [14, [3, 7], [1.2, 2.0], DUST],
    sparks: [44, [6, 13]],
    embers: [18, 0.6],
    ring: 0.4,
    lava: [1.3, 1.5],
  }, // Leap Slam (Fury): the weapon driven in red-hot
  // Leap Slam's take-off: dust kicked from under him
  hop: { smoke: [9, [1.5, 3.5], [0.9, 1.5], DUST], sparks: [0, [1, 2]], embers: [0, 0], ring: 0.25, lava: null },
};

// a weapon landing, by kind: sparks [count, speed, colour], flare [size, colour], drops [count, colour] (blood, grit)
// or null, puff (dust) count
const STRIKE_K = {
  heavy: {
    sparks: [60, [6, 14], [1.3, 0.75, 0.35]],
    flare: [1.5, [0.9, 0.5, 0.2]],
    drops: [14, [0.32, 0.27, 0.22]],
    puff: 6,
  },
  execute: {
    sparks: [50, [5, 12], [1.4, 0.35, 0.18]],
    flare: [1.6, [0.9, 0.15, 0.06]],
    drops: [30, [0.3, 0.01, 0.01]],
    puff: 0,
  },
  bash: { sparks: [60, [5, 12], [0.95, 1.05, 1.3]], flare: [1.1, [0.35, 0.5, 0.8]], drops: null, puff: 5 },
  riposte: { sparks: [40, [6, 13], [1.1, 1.1, 1.25]], flare: [0.9, [0.5, 0.55, 0.7]], drops: null, puff: 0 },
  charge: { sparks: [55, [5, 11], [0.95, 1.05, 1.3]], flare: [1.1, [0.35, 0.5, 0.8]], drops: null, puff: 14 },
};

// a shout or stance, by kind: motes [colour, per second, seconds], dust [count, colours] or null, ring [size, colour],
// burst [count, colour]
const RALLY_K = {
  warcry: {
    motes: [[1.3, 0.45, 0.15], 55, 1.0],
    dust: [16, DUST],
    ring: [1.6, [1.0, 0.35, 0.12]],
    burst: [40, [1.3, 0.5, 0.18]],
  },
  berserk: {
    motes: [[1.4, 0.18, 0.08], 85, 1.4],
    dust: [22, SOOT],
    ring: [1.9, [1.0, 0.15, 0.06]],
    burst: [70, [1.4, 0.3, 0.12]],
  },
  wall: { motes: [[0.6, 0.8, 1.2], 45, 1.0], dust: [8, DUST], ring: [1.1, [0.3, 0.42, 0.6]], burst: [0] },
  riposte: {
    motes: [[0.95, 1.0, 1.15], 30, 0.8],
    dust: null,
    ring: [0.9, [0.45, 0.48, 0.55]],
    burst: [18, [1.0, 1.05, 1.2]],
  },
  unbreakable: {
    motes: [[1.25, 0.95, 0.5], 60, 1.3],
    dust: [22, DUST],
    ring: [1.8, [1.0, 0.8, 0.4]],
    burst: [36, [1.2, 0.9, 0.45]],
  },
};

// poison: an arrow's splash by kind: drops [count, speed] (acid, sprayed on along the shot), mist count, spores count,
// flare size
const VENOM_K = {
  venom: { drops: [48, [2.5, 6]], mist: 6, spores: 14, flare: 1.0 },
  contagion: { drops: [56, [3, 7]], mist: 10, spores: 28, flare: 1.3 },
  swarm: { drops: [14, [1.5, 4]], mist: 7, spores: 30, flare: 1.0 },
};

// the ground bursting with poison by kind: smoke [count, speed], drops count, spores count, ring (size × r)
const MIASMA_K = {
  gas: { smoke: [26, [2.5, 5]], drops: 26, spores: 22, ring: 0.45 },
  rain: { smoke: [10, [1, 2.5]], drops: 24, spores: 10, ring: 0.42 },
  small: { smoke: [12, [1.5, 3]], drops: 16, spores: 14, ring: 0.5 },
};

const MIST = [new QV4(0.2, 0.28, 0.07, 0.6), new QV4(0.3, 0.38, 0.11, 0.5)];
const ACID = c4(0.55, 1.0, 0.2, 1);

RALLY_K.leech = {
  motes: [[0.55, 1.0, 0.25], 45, 1.2],
  dust: [14, MIST],
  ring: [1.3, [0.35, 0.6, 0.1]],
  burst: [30, [0.6, 1.0, 0.25]],
}; // Leeching Venom

// fire, frost, lightning: an arrow's hit by element: sparks [count, speed, colour], flare [size, colour], drops [count,
// colour] (soot, ice chips) or null, puff [count, colours] or null
const COLD = [new QV4(0.5, 0.58, 0.66, 0.55), new QV4(0.68, 0.76, 0.84, 0.45)];

const ELEM_K = {
  fire: {
    sparks: [34, [3, 9], [1.45, 0.55, 0.14]],
    flare: [1.1, [0.9, 0.32, 0.06]],
    drops: [8, [0.09, 0.07, 0.06]],
    puff: [3, SOOT],
  },
  frost: {
    sparks: [26, [3, 8], [0.7, 0.92, 1.4]],
    flare: [0.9, [0.3, 0.5, 0.8]],
    drops: [18, [0.72, 0.86, 1.0]],
    puff: [4, COLD],
  },
  lightning: { sparks: [40, [7, 15], [0.85, 0.95, 1.6]], flare: [1.2, [0.4, 0.5, 1.0]], drops: null, puff: null },
};

// the big ones on the ground: smoke [count, speed, colours] or null, sparks [count, speed, colour], motes [colour, per
// second, seconds], ring [size × r, colour] or null (none: flat rings read as stickers), lava [seconds, size × r] or
// null
const BLAST_K = {
  meteor: {
    smoke: [20, [4, 9], SOOT],
    sparks: [90, [7, 16], [1.45, 0.55, 0.14]],
    motes: [[1.3, 0.45, 0.1], 60, 1.2],
    ring: null,
    lava: [2.8, 1.8],
  },
  phoenix: {
    smoke: [8, [2, 5], SOOT],
    sparks: [60, [5, 12], [1.45, 0.6, 0.16]],
    motes: [[1.3, 0.5, 0.12], 45, 0.8],
    ring: null,
    lava: null,
  },
  nova: {
    smoke: [22, [5, 10], COLD],
    sparks: [70, [5, 12], [0.7, 0.92, 1.4]],
    motes: [[0.75, 0.9, 1.2], 40, 0.9],
    ring: null,
    lava: null,
  },
  blizzard: {
    smoke: [18, [4, 8], COLD],
    sparks: [30, [3, 7], [0.75, 0.92, 1.3]],
    motes: [[0.8, 0.9, 1.1], 30, 1.0],
    ring: null,
    lava: null,
  },
  orb: {
    smoke: null,
    sparks: [90, [8, 18], [0.85, 0.95, 1.6]],
    motes: [[0.7, 0.8, 1.4], 40, 0.6],
    ring: null,
    lava: null,
  },
  // the archer's mid-tier casts: Flame Vault's take-off, Storm Rod and Frost Trap landing
  vault: {
    smoke: [10, [2, 5], SOOT],
    sparks: [40, [4, 10], [1.45, 0.55, 0.14]],
    motes: [[1.3, 0.45, 0.1], 40, 0.5],
    ring: null,
    lava: null,
  },
  rod: {
    smoke: [6, [1.5, 3.5], DUST],
    sparks: [70, [7, 16], [0.85, 0.95, 1.6]],
    motes: [[0.7, 0.8, 1.4], 30, 0.8],
    ring: null,
    lava: null,
  },
  trap: {
    smoke: [8, [1.5, 3.5], COLD],
    sparks: [26, [3, 7], [0.7, 0.92, 1.4]],
    motes: [[0.75, 0.9, 1.2], 20, 0.6],
    ring: null,
    lava: null,
  },
};

// the archer's buffs and Conductive Mark as rallies (ring null: flat rings read as stickers)
// Kindle: embers rising round him, soot, sparks thrown up
RALLY_K.kindle = { motes: [[1.4, 0.5, 0.12], 70, 1.2], dust: [12, SOOT], ring: null, burst: [46, [1.45, 0.6, 0.16]] };
// Frost Ward: cold mist driven out, glints rising
RALLY_K.ward = { motes: [[0.75, 0.9, 1.25], 40, 1.0], dust: [14, COLD], ring: null, burst: [34, [0.8, 0.95, 1.35]] };
// Stormcaller: the bolt's sparks and dust, charge rising off him
RALLY_K.storm = { motes: [[0.7, 0.8, 1.5], 55, 1.0], dust: [10, DUST], ring: null, burst: [60, [0.85, 0.95, 1.6]] };
// Conductive Mark: sparks and charge rising off the marked enemy
RALLY_K.mark = { motes: [[0.6, 0.7, 1.4], 30, 0.8], dust: null, ring: null, burst: [24, [0.85, 0.95, 1.6]] };
const AIM = new THREE.Vector3();
const UPV = new THREE.Vector3(0, 1, 0);

export class QuakeVFX {
  constructor(scene) {
    this.scene = scene;
    this.batch = new BatchedRenderer();
    this.batch.renderOrder = 6;
    scene.add(this.batch);
    (scene.userData.noAO ||= []).push(this.batch);
    this.tex = { smoke: smokeSheet(), dot: glowDot(), ring: ringTex(), crack: crackStar(), run: crackRun() };
    const M = (map, add) =>
      new THREE.MeshBasicMaterial({
        map,
        transparent: true,
        depthWrite: false,
        blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
        side: THREE.DoubleSide,
      });
    this.mats = {
      smoke: M(this.tex.smoke, false),
      spark: M(this.tex.dot, true),
      ring: M(this.tex.ring, true),
      grit: M(this.tex.dot, false),
    };
    this.pools = {
      impact: [0, 1, 2, 3, 4].map(() => this.makeImpact()),
      line: [0, 1, 2].map(() => this.makeLine()),
      roar: [this.makeRoar()],
      wave: [0, 1].map(() => this.makeWave()),
      trail: [0, 1].map(() => this.makeTrail()),
      strike: [0, 1, 2].map(() => this.makeStrike()),
      arc: [0, 1].map(() => this.makeArc()),
      spin: [this.makeSpin()],
      rally: [0, 1].map(() => this.makeRally()),
      track: [this.makeTrack()],
      elem: [0, 1, 2, 3].map(() => this.makeStrike()),
      blast: [0, 1].map(() => this.makeBlast()),
      venom: [0, 1, 2].map(() => this.makeVenom()),
      miasma: [0, 1, 2].map(() => this.makeMiasma()),
      cloud: [0, 1, 2].map(() => this.makeCloud()),
      flies: [0, 1].map(() => this.makeFlies()),
    };
    this.turn = {};
    this.moving = [];
    this.lava = [];
    this.time = 0;
    this.lavaGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.runGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    // keeper: the lava shader compiles at load
    this.keep = new THREE.Mesh(this.lavaGeo, this.lavaMat(this.tex.crack));
    this.keep.position.y = -500;
    this.keep.scale.setScalar(0.001);
    scene.add(this.keep);
  }

  sys(o) {
    const particleSystem = new ParticleSystem({
      looping: false,
      worldSpace: true,
      autoDestroy: false,
      emissionOverTime: cv(0),
      ...o,
    });
    this.batch.addSystem(particleSystem);
    this.scene.add(particleSystem.emitter);
    particleSystem.pause();
    return particleSystem;
  }

  take(kind) {
    const pool = this.pools[kind];
    const i = (this.turn[kind] = ((this.turn[kind] ?? -1) + 1) % pool.length);
    return pool[i];
  }

  // (quarks emits along its emitter's +z: turned so a circle lies on the ground and a hemisphere opens upward)
  static flat(e) {
    e.rotation.x = -Math.PI / 2;
    return e;
  }

  smoke(o = {}) {
    return this.sys({
      duration: 0.2,
      shape: new CircleEmitter({ radius: 1.2, thickness: 1 }),
      startLife: iv(1.6, 2.6),
      startSpeed: iv(5, 11),
      startSize: iv(1.8, 3),
      startRotation: iv(0, 6.28),
      startColor: new ColorRange(...DUST),
      emissionBursts: burst(24),
      material: this.mats.smoke,
      renderMode: RenderMode.BillBoard,
      uTileCount: 4,
      vTileCount: 4,
      startTileIndex: cv(0),
      behaviors: [
        new LimitSpeedOverLife(curve(1, 0.35, 0.1, 0), 0.92),
        new SizeOverLife(curve(0.6, 1.2, 1.7, 2.1)),
        new ColorOverLife(fade(1)),
        new FrameOverLife(curve(0, 5, 10, 15)),
        new RotationOverLife(iv(-0.6, 0.6)),
        new ApplyForce(UP, cv(0.9)),
      ],
      ...o,
    });
  }

  sparks(o = {}) {
    return this.sys({
      duration: 0.1,
      shape: new HemisphereEmitter({ radius: 1.0 }),
      startLife: iv(0.45, 1.1),
      startSpeed: iv(7, 17),
      startSize: iv(0.08, 0.16),
      startColor: c4(1.2, 0.7, 0.3, 1),
      emissionBursts: burst(80),
      material: this.mats.spark,
      renderMode: RenderMode.StretchedBillBoard,
      rendererEmitterSettings: { speedFactor: 0.06, lengthFactor: 0 },
      behaviors: [new ApplyForce(DOWN, cv(18)), new ColorOverLife(SPARK_COL)],
      ...o,
    });
  }

  makeImpact() {
    const smoke = this.smoke();
    QuakeVFX.flat(smoke.emitter);
    const sparks = this.sparks();
    QuakeVFX.flat(sparks.emitter);
    const embers = this.sys({
      duration: 1.6,
      shape: new CircleEmitter({ radius: 4, thickness: 0.9 }),
      startLife: iv(0.9, 1.8),
      startSpeed: iv(0.1, 0.6),
      startSize: iv(0.07, 0.14),
      startColor: c4(1.1, 0.4, 0.1, 1),
      material: this.mats.spark,
      renderMode: RenderMode.BillBoard,
      behaviors: [new ApplyForce(UP, cv(1.8)), new ColorOverLife(fade(1)), new SizeOverLife(curve(1, 0.9, 0.6, 0.2))],
    });
    QuakeVFX.flat(embers.emitter);
    const ring = this.sys({
      duration: 0.05,
      shape: new PointEmitter(),
      startLife: cv(0.55),
      startSpeed: cv(0),
      startSize: cv(2),
      startColor: c4(0.9, 0.5, 0.18, 0.6),
      emissionBursts: burst(1),
      material: this.mats.ring,
      renderMode: RenderMode.HorizontalBillBoard,
      behaviors: [new SizeOverLife(curve(1, 3.5, 5.5, 6.5)), new ColorOverLife(fade(1))],
    });
    return { smoke, sparks, embers, ring };
  }

  makeLine() {
    // carried along the crack by update: dust and sparks thrown up at its running tip
    const dust = this.smoke({
      duration: 1,
      looping: true,
      shape: new SphereEmitter({ radius: 0.4 }),
      startLife: iv(0.9, 1.5),
      startSpeed: iv(0.5, 2),
      startSize: iv(0.9, 1.5),
      emissionBursts: [],
      emissionOverTime: cv(0),
    });
    const sparks = this.sparks({
      duration: 1,
      looping: true,
      shape: new HemisphereEmitter({ radius: 0.4 }),
      startLife: iv(0.3, 0.7),
      startSpeed: iv(4, 9),
      startSize: iv(0.06, 0.12),
      emissionBursts: [],
      emissionOverTime: cv(0),
    });
    QuakeVFX.flat(sparks.emitter);
    const grit = this.sys({
      duration: 1,
      looping: true,
      shape: new HemisphereEmitter({ radius: 0.5 }),
      startLife: iv(0.5, 0.9),
      startSpeed: iv(3, 6),
      startSize: iv(0.06, 0.12),
      startColor: c4(0.3, 0.26, 0.22, 1),
      material: this.mats.grit,
      renderMode: RenderMode.BillBoard,
      behaviors: [new ApplyForce(DOWN, cv(16)), new ColorOverLife(GRIT_COL)],
    });
    QuakeVFX.flat(grit.emitter);
    return { dust, sparks, grit };
  }

  makeRoar() {
    const dust = this.smoke({
      duration: 0.2,
      shape: new CircleEmitter({ radius: 0.6, thickness: 1 }),
      startLife: iv(1.1, 1.7),
      startSpeed: iv(6, 10),
      startSize: iv(1, 1.7),
      emissionBursts: burst(22),
    });
    QuakeVFX.flat(dust.emitter);
    const motes = this.sys({
      duration: 1.2,
      shape: new CircleEmitter({ radius: 2.4, thickness: 1 }),
      startLife: iv(1, 1.8),
      startSpeed: iv(0.1, 0.5),
      startSize: iv(0.06, 0.12),
      startColor: c4(1.1, 0.8, 0.35, 1),
      emissionOverTime: cv(45),
      material: this.mats.spark,
      renderMode: RenderMode.BillBoard,
      behaviors: [new ApplyForce(UP, cv(2.2)), new ColorOverLife(fade(1)), new SizeOverLife(curve(1, 1, 0.7, 0.2))],
    });
    QuakeVFX.flat(motes.emitter);
    const ring = this.sys({
      duration: 0.05,
      shape: new PointEmitter(),
      startLife: cv(0.6),
      startSpeed: cv(0),
      startSize: cv(1.6),
      startColor: c4(1.0, 0.75, 0.35, 0.7),
      emissionBursts: burst(1),
      material: this.mats.ring,
      renderMode: RenderMode.HorizontalBillBoard,
      behaviors: [new SizeOverLife(curve(1, 3, 4.5, 5)), new ColorOverLife(fade(1))],
    });
    return { dust, motes, ring };
  }

  makeWave() {
    // a ring of dust and grit, its emitter widened by update as the spikes run out
    const dust = this.smoke({
      duration: 1,
      looping: true,
      shape: new CircleEmitter({ radius: 1, thickness: 0.05 }),
      startLife: iv(1.0, 1.6),
      startSpeed: iv(1.5, 3.5),
      startSize: iv(1.2, 2.0),
      emissionBursts: [],
    });
    QuakeVFX.flat(dust.emitter);
    const grit = this.sys({
      duration: 1,
      looping: true,
      shape: new CircleEmitter({ radius: 1, thickness: 0.05 }),
      startLife: iv(0.4, 0.8),
      startSpeed: iv(1, 3),
      startSize: iv(0.06, 0.12),
      startColor: c4(0.32, 0.27, 0.22, 1),
      material: this.mats.grit,
      renderMode: RenderMode.BillBoard,
      behaviors: [new ApplyForce(UP, cv(9)), new ApplyForce(DOWN, cv(22)), new ColorOverLife(GRIT_COL)],
    });
    QuakeVFX.flat(grit.emitter);
    return { dust, grit };
  }

  makeTrail() {
    // embers shed by the falling maul (per metre it travels)
    return this.sys({
      duration: 5,
      looping: true,
      shape: new HemisphereEmitter({ radius: 0.9 }),
      startLife: iv(0.3, 0.7),
      startSpeed: iv(0.2, 1.2),
      startSize: iv(0.12, 0.3),
      startColor: new ColorRange(new QV4(1.1, 0.6, 0.2, 1), new QV4(0.9, 0.3, 0.06, 1)),
      emissionOverDistance: cv(9),
      material: this.mats.spark,
      renderMode: RenderMode.BillBoard,
      behaviors: [new ColorOverLife(fade(1)), new SizeOverLife(curve(1, 0.8, 0.5, 0.1))],
    });
  }

  lavaMat(map, line = 0, hot = 1) {
    return new THREE.ShaderMaterial({
      vertexShader: LAVA_VERT,
      fragmentShader: LAVA_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uMap: { value: map },
        uAge: { value: 0 },
        uTime: { value: 0 },
        uOpen: { value: 0 },
        uLine: { value: line },
        uHot: { value: hot },
      },
    });
  }

  place(ps, x, y, z) {
    ps.emitter.position.set(x, y, z);
    ps.emitter.updateMatrixWorld(true);
  }

  go(...list) {
    for (const ps of list) {
      ps.restart();
      ps.play();
    }
  }

  addLava(object, dur, open) {
    object.renderOrder = 3;
    this.scene.add(object);
    (this.scene.userData.noAO ||= []).push(object);
    this.lava.push({ m: object, t: 0, dur, open });
  }

  // a trail of embers following `obj` (the maul) until the returned stop is called
  follow(obj) {
    const t = this.take('trail');
    t.emitter.removeFromParent();
    obj.add(t.emitter);
    t.emitter.position.set(0, 0, 0);
    t.restart();
    t.play();
    // (endEmit: the embers already shed burn out)
    let done = false;
    return () => {
      if (done) return;
      done = true;
      t.endEmit();
      obj.remove(t.emitter);
      this.scene.add(t.emitter);
    };
  }

  // a blow on the ground at `pos`, `r` m across, in the look of PRESET[kind]
  impact(pos, r, kind = 'titan') {
    const P = PRESET[kind];
    const S = this.take('impact');
    const k = r / 5;
    this.place(S.smoke, pos.x, 0.4, pos.z);
    this.place(S.sparks, pos.x, 0.25, pos.z);
    this.place(S.embers, pos.x, 0.25, pos.z);
    this.place(S.ring, pos.x, 0.08, pos.z);
    const [sn, ssp, ssz, scol] = P.smoke;
    S.smoke.emissionBursts = burst(Math.round(sn * Math.max(0.6, k)));
    S.smoke.startSpeed = iv(ssp[0] * k, ssp[1] * k);
    S.smoke.startSize = iv(ssz[0], ssz[1]);
    S.smoke.startColor = new ColorRange(...scol);
    S.smoke.emitterShape.radius = Math.max(0.6, r * 0.24);
    S.sparks.emissionBursts = burst(P.sparks[0]);
    S.sparks.startSpeed = iv(...P.sparks[1]);
    S.embers.emitterShape.radius = r * 0.8;
    S.embers.emissionOverTime = cv(P.embers[0]);
    S.embers.duration = Math.max(0.05, P.embers[1]);
    S.ring.startSize = cv(r * P.ring);
    this.go(S.smoke, S.sparks, S.ring);
    if (P.embers[0]) this.go(S.embers);
    if (P.lava) {
      const mesh = new THREE.Mesh(this.lavaGeo, this.lavaMat(this.tex.crack, 0, P.hot ?? 1));
      mesh.position.set(pos.x, 0.05 + Math.random() * 0.004, pos.z);
      mesh.rotation.y = Math.random() * 6.28;
      mesh.scale.setScalar(r * P.lava[1]);
      this.addLava(mesh, P.lava[0], 0.12);
    }
  }

  // Fault Line: from `from` along `dir` (unit, on the ground) for `len` m, `w` m wide, its tip running at `speed` m/s
  line(from, dir, len, w = 1.2, speed = 36) {
    const S = this.take('line');
    const open = len / speed;
    const mesh = new THREE.Mesh(this.runGeo, this.lavaMat(this.tex.run, 1));
    mesh.position.set(from.x, 0.045 + Math.random() * 0.004, from.z);
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    mesh.scale.set(w * 2.2, 1, len);
    this.addLava(mesh, open + 1.8, open);
    for (const ps of [S.dust, S.sparks, S.grit]) {
      this.place(ps, from.x, 0.2, from.z);
    }
    S.dust.emissionOverTime = cv((len * 1.6) / open);
    S.sparks.emissionOverTime = cv((len * 3.5) / open);
    S.grit.emissionOverTime = cv((len * 3) / open);
    this.go(S.dust, S.sparks, S.grit);
    this.moving.push({ S, from, dir, len, open, t: 0, kind: 'line' });
  }

  // Bedrock Roar at `pos`
  roar(pos) {
    const S = this.take('roar');
    this.place(S.dust, pos.x, 0.3, pos.z);
    this.place(S.motes, pos.x, 0.2, pos.z);
    this.place(S.ring, pos.x, 0.08, pos.z);
    this.go(S.dust, S.motes, S.ring);
  }

  // Spire Wave: dust and grit rolling out from `pos` to `r` m in `reach` s
  wave(pos, r, reach = 0.5) {
    const S = this.take('wave');
    for (const ps of [S.dust, S.grit]) {
      this.place(ps, pos.x, 0.25, pos.z);
      ps.emitterShape.radius = 0.5;
    }
    S.dust.emissionOverTime = cv((r * 5) / reach);
    S.grit.emissionOverTime = cv((r * 10) / reach);
    this.go(S.dust, S.grit);
    this.moving.push({ S, r, reach, t: 0, kind: 'wave' });
  }

  // ---- the warrior's other blows
  makeStrike() {
    const sparks = this.sparks({
      shape: new ConeEmitter({ radius: 0.15, angle: 0.75, thickness: 1 }),
      startLife: iv(0.3, 0.7),
      startSize: iv(0.08, 0.17),
      behaviors: [new ApplyForce(DOWN, cv(14)), new ColorOverLife(fade(1))],
    });
    const flare = this.sys({
      duration: 0.05,
      shape: new PointEmitter(),
      startLife: cv(0.16),
      startSpeed: cv(0),
      startSize: cv(1.6),
      startColor: c4(1, 0.6, 0.25, 1),
      emissionBursts: burst(1),
      material: this.mats.spark,
      renderMode: RenderMode.BillBoard,
      behaviors: [new SizeOverLife(curve(0.6, 1.1, 1.0, 0.7)), new ColorOverLife(fade(1))],
    });
    const drops = this.sys({
      duration: 0.05,
      shape: new ConeEmitter({ radius: 0.12, angle: 0.9, thickness: 1 }),
      startLife: iv(0.5, 0.9),
      startSpeed: iv(2.5, 6),
      startSize: iv(0.05, 0.11),
      startColor: c4(0.3, 0.26, 0.22, 1),
      emissionBursts: burst(10),
      material: this.mats.grit,
      renderMode: RenderMode.BillBoard,
      behaviors: [new ApplyForce(DOWN, cv(16)), new ColorOverLife(GRIT_COL)],
    });
    const puff = this.smoke({
      duration: 0.1,
      shape: new SphereEmitter({ radius: 0.3 }),
      startLife: iv(0.7, 1.2),
      startSpeed: iv(0.8, 2.2),
      startSize: iv(0.7, 1.2),
      emissionBursts: burst(5),
    });
    return { sparks, flare, drops, puff };
  }

  makeArc() {
    // the emitter walks its arc (Loop mode) over the sweep's time, so the sparks leave the blade where it is
    const sparks = this.sparks({
      duration: 0.3,
      shape: new CircleEmitter({ radius: 2, thickness: 0.25, arc: 2, mode: EmitterMode.Loop, speed: cv(3) }),
      startLife: iv(0.35, 0.8),
      startSpeed: iv(3, 8),
      startSize: iv(0.1, 0.2),
      emissionBursts: [],
      emissionOverTime: cv(0),
      behaviors: [new ApplyForce(DOWN, cv(10)), new ColorOverLife(fade(1))],
    });
    QuakeVFX.flat(sparks.emitter);
    const dust = this.smoke({
      duration: 0.3,
      shape: new CircleEmitter({ radius: 2, thickness: 0.3, arc: 2, mode: EmitterMode.Loop, speed: cv(3) }),
      startLife: iv(0.6, 1.0),
      startSpeed: iv(1, 2.5),
      startSize: iv(0.8, 1.3),
      emissionBursts: [],
      emissionOverTime: cv(0),
    });
    QuakeVFX.flat(dust.emitter); // (the reach of the sweep, low on the ground)
    return { sparks, dust };
  }

  makeSpin() {
    const sparks = this.sparks({
      duration: 1,
      looping: true,
      shape: new CircleEmitter({ radius: 3, thickness: 0.15 }),
      startLife: iv(0.25, 0.55),
      startSpeed: iv(3, 8),
      startSize: iv(0.1, 0.2),
      startColor: c4(1.3, 0.5, 0.2, 1),
      emissionBursts: [],
      emissionOverTime: cv(0),
      behaviors: [new ApplyForce(DOWN, cv(8)), new ColorOverLife(fade(1))],
    });
    QuakeVFX.flat(sparks.emitter);
    const dust = this.smoke({
      duration: 1,
      looping: true,
      shape: new CircleEmitter({ radius: 1.2, thickness: 1 }),
      startLife: iv(0.7, 1.2),
      startSpeed: iv(1.5, 3.5),
      startSize: iv(0.8, 1.4),
      emissionBursts: [],
      emissionOverTime: cv(0),
    });
    QuakeVFX.flat(dust.emitter);
    return { sparks, dust };
  }

  makeRally() {
    const roar = this.makeRoar();
    roar.burst = this.sparks({
      shape: new HemisphereEmitter({ radius: 0.6 }),
      startLife: iv(0.5, 1.0),
      startSpeed: iv(4, 9),
      startSize: iv(0.05, 0.1),
      behaviors: [new ApplyForce(DOWN, cv(9)), new ColorOverLife(fade(1))],
    });
    QuakeVFX.flat(roar.burst.emitter);
    roar.motes.emitterShape.radius = 0.9;
    return roar;
  }

  makeTrack() {
    // shed per metre he runs
    const dust = this.smoke({
      duration: 5,
      looping: true,
      shape: new SphereEmitter({ radius: 0.35 }),
      startLife: iv(0.6, 1.1),
      startSpeed: iv(0.3, 1.2),
      startSize: iv(0.7, 1.2),
      emissionBursts: [],
      emissionOverDistance: cv(4),
    });
    const grit = this.sys({
      duration: 5,
      looping: true,
      shape: new HemisphereEmitter({ radius: 0.4 }),
      startLife: iv(0.4, 0.7),
      startSpeed: iv(2, 4),
      startSize: iv(0.05, 0.1),
      startColor: c4(0.3, 0.26, 0.22, 1),
      emissionOverDistance: cv(8),
      material: this.mats.grit,
      renderMode: RenderMode.BillBoard,
      behaviors: [new ApplyForce(DOWN, cv(16)), new ColorOverLife(GRIT_COL)],
    });
    QuakeVFX.flat(grit.emitter);
    return { dust, grit };
  }

  // a weapon landing at `pos` (the blow's height), driven along `dir` (unit; tipped up a little here)
  strike(pos, dir, kind = 'heavy') {
    const P = STRIKE_K[kind] || STRIKE_K.heavy;
    const S = this.take('strike');
    AIM.set(pos.x + dir.x, pos.y + 0.35, pos.z + dir.z);
    for (const ps of [S.sparks, S.drops]) {
      ps.emitter.position.copy(pos);
      ps.emitter.lookAt(AIM);
      ps.emitter.updateMatrixWorld(true);
    }
    this.place(S.flare, pos.x, pos.y, pos.z);
    this.place(S.puff, pos.x, Math.max(0.3, pos.y - 0.7), pos.z);
    S.sparks.emissionBursts = burst(P.sparks[0]);
    S.sparks.startSpeed = iv(...P.sparks[1]);
    S.sparks.startColor = c4(...P.sparks[2], 1);
    S.flare.startSize = cv(P.flare[0]);
    S.flare.startColor = c4(...P.flare[1], 1);
    this.go(S.sparks, S.flare);
    if (P.drops) {
      S.drops.emissionBursts = burst(P.drops[0]);
      S.drops.startColor = c4(...P.drops[1], 1);
      this.go(S.drops);
    }
    if (P.puff) {
      S.puff.emissionBursts = burst(P.puff);
      this.go(S.puff);
    }
  }

  // Cleave: sparks off the edge of a sweep `arc` radians wide about the facing `rot`, `r` m out, at height `y`, swept
  // over `dur` s
  arc(pos, rot, r, arc = 1.5, dur = 0.3, col = [1.3, 0.5, 0.2], n = 110, y = 1.0) {
    const S = this.take('arc');
    for (const [ps, h, k] of [
      [S.sparks, y, n],
      [S.dust, 0.3, Math.round(n * 0.25)],
    ]) {
      const emitter = ps.emitter;
      const emitterShape = ps.emitterShape;
      // (the emitter's angle θ lands at the world's rot - π/2 + θ: the arc centred on the facing)
      emitter.position.set(pos.x, h, pos.z);
      emitter.rotation.set(-Math.PI / 2, 0, rot - Math.PI / 2 - arc / 2);
      emitter.updateMatrixWorld(true);
      emitterShape.radius = r * 0.85;
      emitterShape.arc = arc;
      emitterShape.currentValue = 0;
      emitterShape.speed = cv(1 / dur);
      ps.duration = dur;
      ps.emissionOverTime = cv(k / dur);
    }
    S.sparks.startColor = c4(...col, 1);
    this.go(S.sparks, S.dust);
  }

  // Whirlwind: sparks off a ring `r` m round `pos` (his position, read every frame) and dust at his feet, for `dur` s
  spin(pos, r, dur) {
    const S = this.take('spin');
    S.sparks.emitterShape.radius = r * 0.9;
    S.dust.emitterShape.radius = r * 0.55;
    S.sparks.emissionOverTime = cv(280);
    S.dust.emissionOverTime = cv(30);
    this.place(S.sparks, pos.x, 1.0, pos.z);
    this.place(S.dust, pos.x, 0.3, pos.z);
    this.go(S.sparks, S.dust);
    this.moving.push({ S, pos, t: 0, dur, kind: 'spin' });
  }

  // a shout or stance at `pos`, in the look of RALLY_K[kind]
  rally(pos, kind) {
    const P = RALLY_K[kind];
    const S = this.take('rally');
    this.place(S.dust, pos.x, 0.3, pos.z);
    this.place(S.motes, pos.x, 0.2, pos.z);
    this.place(S.ring, pos.x, 0.08, pos.z);
    this.place(S.burst, pos.x, 1.0, pos.z);
    S.motes.startColor = c4(...P.motes[0], 1);
    S.motes.emissionOverTime = cv(P.motes[1]);
    S.motes.duration = P.motes[2];
    this.go(S.motes);
    if (P.ring) {
      S.ring.startSize = cv(P.ring[0]);
      S.ring.startColor = c4(...P.ring[1], 0.7);
      this.go(S.ring);
    }
    if (P.dust) {
      S.dust.emissionBursts = burst(P.dust[0]);
      S.dust.startColor = new ColorRange(...P.dust[1]);
      this.go(S.dust);
    }
    if (P.burst[0]) {
      S.burst.emissionBursts = burst(P.burst[0]);
      S.burst.startColor = c4(...P.burst[1], 1);
      this.go(S.burst);
    }
  }

  // Shield Charge: dust and grit behind `pos` (his position, read every frame) for `dur` s
  track(pos, dur) {
    const S = this.take('track');
    this.place(S.dust, pos.x, 0.3, pos.z);
    this.place(S.grit, pos.x, 0.2, pos.z);
    this.go(S.dust, S.grit);
    this.moving.push({ S, pos, t: 0, dur, kind: 'track' });
  }

  // ---- the archer's poison
  acid(o = {}) {
    return this.sys({
      duration: 0.05,
      shape: new ConeEmitter({ radius: 0.12, angle: 0.8, thickness: 1 }),
      startLife: iv(0.45, 0.9),
      startSpeed: iv(2.5, 6),
      startSize: iv(0.09, 0.17),
      startColor: ACID,
      emissionBursts: burst(20),
      material: this.mats.spark,
      renderMode: RenderMode.StretchedBillBoard,
      rendererEmitterSettings: { speedFactor: 0.05, lengthFactor: 0 },
      behaviors: [new ApplyForce(DOWN, cv(14)), new ColorOverLife(fade(1))],
      ...o,
    });
  }

  spores(o = {}) {
    return this.sys({
      duration: 0.05,
      shape: new SphereEmitter({ radius: 0.5 }),
      startLife: iv(0.9, 1.8),
      startSpeed: iv(0.2, 0.9),
      startSize: iv(0.06, 0.12),
      startColor: c4(0.6, 0.95, 0.3, 1),
      emissionBursts: burst(12),
      material: this.mats.spark,
      renderMode: RenderMode.BillBoard,
      behaviors: [new ApplyForce(UP, cv(0.6)), new ColorOverLife(fade(1)), new SizeOverLife(curve(1, 1, 0.7, 0.2))],
      ...o,
    });
  }

  makeVenom() {
    const drops = this.acid();
    const spores = this.spores();
    const mist = this.smoke({
      duration: 0.1,
      shape: new SphereEmitter({ radius: 0.35 }),
      startLife: iv(0.9, 1.5),
      startSpeed: iv(0.4, 1.4),
      startSize: iv(0.8, 1.3),
      startColor: new ColorRange(...MIST),
      emissionBursts: burst(5),
    });
    const flare = this.sys({
      duration: 0.05,
      shape: new PointEmitter(),
      startLife: cv(0.18),
      startSpeed: cv(0),
      startSize: cv(1),
      startColor: c4(0.35, 0.6, 0.1, 1),
      emissionBursts: burst(1),
      material: this.mats.spark,
      renderMode: RenderMode.BillBoard,
      behaviors: [new SizeOverLife(curve(0.6, 1.1, 1.0, 0.7)), new ColorOverLife(fade(1))],
    });
    return { drops, spores, mist, flare };
  }

  makeMiasma() {
    const smoke = this.smoke({
      shape: new CircleEmitter({ radius: 0.8, thickness: 1 }),
      startLife: iv(1.4, 2.2),
      startColor: new ColorRange(...MIST),
    });
    QuakeVFX.flat(smoke.emitter);
    const drops = this.acid({ shape: new HemisphereEmitter({ radius: 1 }), startSpeed: iv(2, 5) });
    QuakeVFX.flat(drops.emitter);
    const spores = this.spores({ shape: new CircleEmitter({ radius: 2, thickness: 1 }) });
    QuakeVFX.flat(spores.emitter);
    const ring = this.sys({
      duration: 0.05,
      shape: new PointEmitter(),
      startLife: cv(0.6),
      startSpeed: cv(0),
      startSize: cv(2),
      startColor: c4(0.3, 0.55, 0.08, 0.6),
      emissionBursts: burst(1),
      material: this.mats.ring,
      renderMode: RenderMode.HorizontalBillBoard,
      behaviors: [new SizeOverLife(curve(1, 3, 4.5, 5)), new ColorOverLife(fade(1))],
    });
    return { smoke, drops, spores, ring };
  }

  makeCloud() {
    // a looping cloud: thick puffs rolling in it, spores drifting, and (Toxic Rain's) acid dripping from it
    const smoke = this.smoke({
      duration: 1,
      looping: true,
      shape: new CircleEmitter({ radius: 3, thickness: 1 }),
      startLife: iv(1.6, 2.6),
      startSpeed: iv(0.1, 0.5),
      startSize: iv(1.6, 2.6),
      startColor: new ColorRange(...MIST),
      emissionBursts: [],
      emissionOverTime: cv(0),
      behaviors: [
        new SizeOverLife(curve(0.5, 1, 1.2, 1.3)),
        new ColorOverLife(fade(0.9)),
        new FrameOverLife(curve(0, 5, 10, 15)),
        new RotationOverLife(iv(-0.4, 0.4)),
        new ApplyForce(UP, cv(0.12)),
      ],
    });
    QuakeVFX.flat(smoke.emitter);
    const spores = this.spores({
      duration: 1,
      looping: true,
      shape: new CircleEmitter({ radius: 3, thickness: 1 }),
      emissionBursts: [],
      emissionOverTime: cv(0),
    });
    QuakeVFX.flat(spores.emitter);
    const drips = this.acid({
      duration: 1,
      looping: true,
      shape: new CircleEmitter({ radius: 3, thickness: 1 }),
      startSpeed: iv(0, 0.3),
      startLife: iv(0.6, 0.9),
      emissionBursts: [],
      emissionOverTime: cv(0),
    });
    QuakeVFX.flat(drips.emitter);
    return { smoke, spores, drips };
  }

  makeFlies() {
    // in the emitter's own space (worldSpace off), so they orbit it as it moves
    return this.sys({
      duration: 1,
      looping: true,
      worldSpace: false,
      shape: new SphereEmitter({ radius: 0.6, thickness: 0.6 }),
      startLife: iv(0.5, 1.0),
      startSpeed: iv(0, 0.4),
      startSize: iv(0.1, 0.16),
      startColor: c4(0.2, 0.25, 0.07, 1),
      emissionOverTime: cv(0),
      material: this.mats.grit,
      renderMode: RenderMode.BillBoard,
      behaviors: [new OrbitOverLife(iv(7, 13)), new ColorOverLife(GRIT_COL)],
    });
  }

  // an arrow's poison splashing at `pos` (where it hit), the shot along `dir` (unit)
  venom(pos, dir, kind = 'venom') {
    const P = VENOM_K[kind] || VENOM_K.venom;
    const S = this.take('venom');
    AIM.set(pos.x + dir.x, pos.y + 0.5, pos.z + dir.z);
    S.drops.emitter.position.copy(pos);
    S.drops.emitter.lookAt(AIM);
    S.drops.emitter.updateMatrixWorld(true);
    this.place(S.spores, pos.x, pos.y, pos.z);
    this.place(S.mist, pos.x, pos.y - 0.2, pos.z);
    this.place(S.flare, pos.x, pos.y, pos.z);
    S.drops.emissionBursts = burst(P.drops[0]);
    S.drops.startSpeed = iv(...P.drops[1]);
    S.spores.emissionBursts = burst(P.spores);
    S.mist.emissionBursts = burst(P.mist);
    S.flare.startSize = cv(P.flare);
    this.go(S.drops, S.spores, S.mist, S.flare);
  }

  // poison bursting over the ground at `pos`, `r` m across
  miasma(pos, r, kind = 'gas') {
    const P = MIASMA_K[kind] || MIASMA_K.gas;
    const S = this.take('miasma');
    const k = Math.max(0.5, r / 3.5);
    this.place(S.smoke, pos.x, 0.4, pos.z);
    this.place(S.drops, pos.x, 0.15, pos.z);
    this.place(S.spores, pos.x, 0.3, pos.z);
    this.place(S.ring, pos.x, 0.08, pos.z);
    S.smoke.emissionBursts = burst(Math.round(P.smoke[0] * k));
    S.smoke.startSpeed = iv(P.smoke[1][0] * k, P.smoke[1][1] * k);
    S.smoke.emitterShape.radius = Math.max(0.5, r * 0.2);
    S.drops.emissionBursts = burst(P.drops);
    S.drops.emitterShape.radius = Math.max(0.5, r * 0.5);
    S.spores.emissionBursts = burst(P.spores);
    S.spores.emitterShape.radius = r * 0.7;
    S.ring.startSize = cv(r * P.ring);
    this.go(S.smoke, S.drops, S.spores, S.ring);
  }

  // a cloud `r` m across at `pos`, `y` m up, for `dur` s (or until stop); drips: acid falling from it
  cloud(pos, r, dur, y = 0.5, drips = false) {
    const S = this.take('cloud');
    const k = (r * r) / 12;
    for (const ps of [S.smoke, S.spores, S.drips]) {
      this.place(ps, pos.x, ps === S.smoke ? y + 0.2 : y, pos.z);
      ps.emitterShape.radius = r * (ps === S.smoke ? 0.75 : 0.9);
    }
    S.smoke.emissionOverTime = cv(Math.min(16, 10 * k));
    S.spores.emissionOverTime = cv(Math.min(16, 8 * k));
    S.drips.emissionOverTime = cv(drips ? 30 : 0);
    this.go(S.smoke, S.spores);
    if (drips) this.go(S.drips);
    const M = { S, t: 0, dur, kind: 'cloud', list: drips ? [S.smoke, S.spores, S.drips] : [S.smoke, S.spores] };
    this.moving.push(M);
    return () => {
      M.t = M.dur;
    };
  }

  // Plague Swarm's flies round `obj` (x, z read every frame), for `dur` s (or until stop)
  flies(obj, dur) {
    const ps = this.take('flies');
    this.place(ps, obj.x, 1.0, obj.z);
    ps.emissionOverTime = cv(120);
    this.go(ps);
    const M = { S: { ps }, pos: obj, t: 0, dur, kind: 'flies' };
    this.moving.push(M);
    return () => {
      M.t = M.dur;
    };
  }

  // ---- the archer's fire, frost and lightning
  makeBlast() {
    // as an impact, but colours taken per use (sparks fade, no orange tint), and motes for the embers
    const impact = this.makeImpact();
    impact.sparks.behaviors[1] = new ColorOverLife(fade(1));
    return impact;
  }

  // an element arrow landing at `pos`, the shot along `dir` (unit; null: straight up)
  elem(pos, dir, el, heavy = false) {
    const P = ELEM_K[el];
    if (!P) return;
    const S = this.take('elem');
    const k = heavy ? 1.5 : 1;
    const d = dir || UPV;
    AIM.set(pos.x + d.x, pos.y + 0.45, pos.z + d.z);
    for (const ps of [S.sparks, S.drops]) {
      ps.emitter.position.copy(pos);
      ps.emitter.lookAt(AIM);
      ps.emitter.updateMatrixWorld(true);
    }
    this.place(S.flare, pos.x, pos.y, pos.z);
    this.place(S.puff, pos.x, Math.max(0.3, pos.y - 0.3), pos.z);
    S.sparks.emissionBursts = burst(Math.round(P.sparks[0] * k));
    S.sparks.startSpeed = iv(...P.sparks[1]);
    S.sparks.startColor = c4(...P.sparks[2], 1);
    S.flare.startSize = cv(P.flare[0] * (heavy ? 1.3 : 1));
    S.flare.startColor = c4(...P.flare[1], 1);
    this.go(S.sparks, S.flare);
    if (P.drops) {
      S.drops.emissionBursts = burst(Math.round(P.drops[0] * k));
      S.drops.startColor = c4(...P.drops[1], 1);
      this.go(S.drops);
    }
    if (P.puff) {
      S.puff.emissionBursts = burst(Math.round(P.puff[0] * k));
      S.puff.startColor = new ColorRange(...P.puff[1]);
      this.go(S.puff);
    }
  }

  // a big fire, frost or lightning blow on the ground at `pos`, `r` m across (y: the sparks' height)
  blast(pos, r, kind, y = 0.25) {
    const P = BLAST_K[kind];
    const S = this.take('blast');
    const k = r / 4;
    this.place(S.smoke, pos.x, 0.4, pos.z);
    this.place(S.sparks, pos.x, y, pos.z);
    this.place(S.embers, pos.x, 0.25, pos.z);
    this.place(S.ring, pos.x, 0.08, pos.z);
    if (P.smoke) {
      const [n, sp, col] = P.smoke;
      S.smoke.emissionBursts = burst(Math.round(n * Math.max(0.6, k)));
      S.smoke.startSpeed = iv(sp[0] * k, sp[1] * k);
      S.smoke.startSize = iv(1.3, 2.2);
      S.smoke.startColor = new ColorRange(...col);
      S.smoke.emitterShape.radius = Math.max(0.6, r * 0.24);
      this.go(S.smoke);
    }
    S.sparks.emissionBursts = burst(P.sparks[0]);
    S.sparks.startSpeed = iv(...P.sparks[1]);
    S.sparks.startColor = c4(...P.sparks[2], 1);
    S.embers.emitterShape.radius = r * 0.8;
    S.embers.startColor = c4(...P.motes[0], 1);
    S.embers.emissionOverTime = cv(P.motes[1]);
    S.embers.duration = P.motes[2];
    this.go(S.sparks, S.embers);
    if (P.ring) {
      S.ring.startSize = cv(r * P.ring[0]);
      S.ring.startColor = c4(...P.ring[1], 0.6);
      this.go(S.ring);
    }
    if (P.lava) {
      const mesh = new THREE.Mesh(this.lavaGeo, this.lavaMat(this.tex.crack, 0, 1));
      mesh.position.set(pos.x, 0.05 + Math.random() * 0.004, pos.z);
      mesh.rotation.y = Math.random() * 6.28;
      mesh.scale.setScalar(r * P.lava[1]);
      this.addLava(mesh, P.lava[0], 0.12);
    }
  }

  update(dt) {
    this.time += dt;
    for (let index = this.moving.length - 1; index >= 0; index--) {
      const M = this.moving[index];
      M.t += dt;
      if (M.kind === 'line') {
        const e = Math.min(1, M.t / M.open);
        const x = M.from.x + M.dir.x * M.len * e;
        const z = M.from.z + M.dir.z * M.len * e;
        for (const ps of [M.S.dust, M.S.sparks, M.S.grit]) {
          this.place(ps, x, 0.2, z);
        }
        if (e >= 1) {
          M.S.dust.endEmit();
          M.S.sparks.endEmit();
          M.S.grit.endEmit();
          this.moving.splice(index, 1);
        }
      } else if (M.kind === 'cloud') {
        if (M.t >= M.dur) {
          for (const ps of M.list) {
            ps.endEmit();
          }
          this.moving.splice(index, 1);
        }
      } else if (M.kind === 'flies') {
        this.place(M.S.ps, M.pos.x, 1.0 + 0.15 * Math.sin(M.t * 5), M.pos.z);
        if (M.t >= M.dur) {
          M.S.ps.endEmit();
          this.moving.splice(index, 1);
        }
      } else if (M.kind === 'spin' || M.kind === 'track') {
        const L =
          M.kind === 'spin'
            ? [
                [M.S.sparks, 1.0],
                [M.S.dust, 0.3],
              ]
            : [
                [M.S.dust, 0.3],
                [M.S.grit, 0.2],
              ];
        for (const [ps, y] of L) {
          this.place(ps, M.pos.x, y, M.pos.z);
        }
        if (M.t >= M.dur) {
          for (const [ps] of L) {
            ps.endEmit();
          }
          this.moving.splice(index, 1);
        }
      } else {
        const e = Math.min(1, M.t / M.reach);
        for (const ps of [M.S.dust, M.S.grit]) {
          ps.emitterShape.radius = Math.max(0.5, M.r * e);
        }
        if (e >= 1) {
          M.S.dust.endEmit();
          M.S.grit.endEmit();
          this.moving.splice(index, 1);
        }
      }
    }
    this.batch.update(dt);
    for (let index = this.lava.length - 1; index >= 0; index--) {
      const L = this.lava[index];
      L.t += dt;
      const uniforms = L.m.material.uniforms;
      uniforms.uAge.value = L.t / L.dur;
      uniforms.uTime.value = this.time;
      const g = Math.min(1, L.t / L.open);
      uniforms.uOpen.value = L.m.material.uniforms.uLine.value ? g : 0.3 + 0.7 * (1 - (1 - g) ** 2) + (g >= 1 ? 1 : 0);
      if (L.t >= L.dur) {
        this.scene.remove(L.m);
        L.m.material.dispose();
        const noAO = this.scene.userData.noAO;
        const k = noAO.indexOf(L.m);
        if (k >= 0) noAO.splice(k, 1);
        this.lava.splice(index, 1);
      }
    }
  }
}
