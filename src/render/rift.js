// Rift Stones (rules in shared/rift.js): a dark standing stone split by glowing veins, its rift's colour different on
// every map. It stands in for a character model (main.js makeView), like the Crystal Matron's pillars. Animations, all
// cheap: the veins breathe, and widen as the stone loses life (it cracks open); five shards circle it, faster as it
// weakens; a rune ring turns on the ground under a soft glow; motes rise off it; a hit flashes and jolts it; each wave
// it lets out bursts it; when it breaks, the stone sinks and its shards fly off.
// Cost: one mesh (Meshy shape, 4,000 triangles) + 5 shards + 2 ground planes per stone, no lights; at most 4 in the
// wilds.
import * as THREE from 'three';
import { MODELS } from './models.js';

export const RIFT_COLOUR = { town: 0xa8ff3a, cave: 0xb050ff, glacier: 0x50d8ff };
const TAU = Math.PI * 2;
const R = (a, b) => a + Math.random() * (b - a);

// shared geometry and textures (made once)
const SHARD = new THREE.OctahedronGeometry(0.17, 0).scale(0.7, 1.7, 0.7);
const RING = new THREE.RingGeometry(1.6, 1.9, 48, 1).rotateX(-Math.PI / 2);
const DISC = new THREE.PlaneGeometry(5, 5).rotateX(-Math.PI / 2);
// until the model has loaded
const STAND_IN = new THREE.DodecahedronGeometry(0.62, 0).scale(0.75, 1.75, 0.65).translate(0, 1.05, 0);
let glowTex = null;
let runeTex = null;

function textures() {
  if (glowTex) return;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const x = canvas.getContext('2d');
  const radialGradient = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  radialGradient.addColorStop(0, 'rgba(255,255,255,0.9)');
  radialGradient.addColorStop(0.45, 'rgba(255,255,255,0.3)');
  radialGradient.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = radialGradient;
  x.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(canvas);
  // the rune ring: a band of angular marks, drawn once in white (tinted by each material)
  const r = document.createElement('canvas');
  r.width = 256;
  r.height = 32;
  const y = r.getContext('2d');
  y.strokeStyle = '#fff';
  y.lineWidth = 2.5;
  y.lineCap = 'round';
  y.beginPath();
  y.moveTo(0, 3);
  y.lineTo(256, 3);
  y.moveTo(0, 29);
  y.lineTo(256, 29);
  y.stroke();
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let index = 0; index < 16; index++) {
    const x0 = index * 16 + 3;
    y.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = [x0 + rnd() * 10, 8 + rnd() * 16];
      const b = [x0 + rnd() * 10, 8 + rnd() * 16];
      y.moveTo(a[0], a[1]);
      y.lineTo(b[0], b[1]);
    }
    y.stroke();
  }
  runeTex = new THREE.CanvasTexture(r);
  runeTex.wrapS = THREE.RepeatWrapping;
}

// glowing veins worked out per pixel from the stone's own coordinates (no texture): thin lines of noise, that widen
// with uCrack
function veined(mat, uGlow, uCrack, col) {
  mat.customProgramCacheKey = () => 'riftstone';
  mat.onBeforeCompile = shader => {
    shader.uniforms.uGlow = uGlow;
    shader.uniforms.uCrack = uCrack;
    shader.uniforms.uVein = { value: new THREE.Color(col) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      varying vec3 vOp; uniform float uGlow, uCrack; uniform vec3 uVein;
      float rH(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float rN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(rH(i), rH(i + vec3(1,0,0)), f.x), mix(rH(i + vec3(0,1,0)), rH(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(rH(i + vec3(0,0,1)), rH(i + vec3(1,0,1)), f.x), mix(rH(i + vec3(0,1,1)), rH(i + vec3(1,1,1)), f.x), f.y), f.z); }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
      { vec3 q = vOp * vec3(2.6, 1.5, 2.6); float n = rN(q) * 0.65 + rN(q * 2.3 + 7.0) * 0.35;
        float w = 0.022 + uCrack * 0.035, v = smoothstep(w, 0.0, abs(n - 0.5));
        float low = smoothstep(1.4, 0.0, vOp.y) * 0.35;   // a glow welling up from its foot
        float top = smoothstep(1.55, 2.3, vOp.y);          // the crystal spikes bursting out of its top glow through
        totalEmissiveRadiance = uVein * (v * (0.7 + uGlow * 1.1) + low * uGlow * 0.25 + top * (0.5 + uGlow * 0.8)); }`,
      );
  };
  return mat;
}

export function riftView(zone, fx) {
  textures();
  const col = RIFT_COLOUR[zone] || RIFT_COLOUR.town;
  const colour = new THREE.Color(col);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const uGlow = { value: 0.5 };
  const uCrack = { value: 0 };
  const mat = veined(
    new THREE.MeshStandardMaterial({
      color: 0x4e4a54,
      roughness: 0.85,
      metalness: 0.05,
      flatShading: true,
      emissive: 0xffffff,
    }),
    uGlow,
    uCrack,
    col,
  );
  const model = MODELS.props.rift_stone;
  const geo = model ? model.gltf.scene.getObjectByProperty('isMesh', true).geometry : STAND_IN;
  // the Meshy shape: a cracked boulder 3.1 x 2.4 m, 2.4 m tall -> 2.6 m across
  const stone = new THREE.Mesh(geo, mat);
  stone.scale.setScalar(0.85);
  stone.castShadow = true;
  body.add(stone);
  // on the ground: a soft glow and a turning ring of runes
  const glowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: col,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glow = new THREE.Mesh(DISC, glowMat);
  glow.position.y = 0.04;
  root.add(glow);
  const ringMat = new THREE.MeshBasicMaterial({
    map: runeTex,
    color: col,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ring = new THREE.Mesh(RING, ringMat);
  ring.position.y = 0.06;
  root.add(ring);
  // the shards that circle it
  const shardMat = new THREE.MeshStandardMaterial({
    color: 0x2a282c,
    emissive: col,
    emissiveIntensity: 0.6,
    roughness: 0.4,
    flatShading: true,
  });
  const shards = Array.from({ length: 5 }, (_, i) => {
    const mesh = new THREE.Mesh(SHARD, shardMat);
    body.add(mesh);
    return {
      m: mesh,
      a: (i / 5) * TAU,
      r: R(1.65, 2.0),
      h: R(0.8, 2.4),
      s: R(0.8, 1.3),
      ph: R(0, TAU),
      vx: 0,
      vy: 0,
      vz: 0,
    };
  });
  let t = R(0, 9);
  let flash = 0;
  let jolt = 0;
  let burst = 0;
  let dead = false;
  let deadT = 0;
  let life = 1;
  let moteT = 0;
  const P = new THREE.Vector3();
  return {
    root,
    mats: [mat],
    muzzle: new THREE.Object3D(),
    skinned: false,
    rift: true,
    // life: its share of life left (main.js passes it every frame)
    setLife(f) {
      life = f;
    },
    update(dt) {
      t += dt;
      flash = Math.max(0, flash - dt * 4);
      jolt = Math.max(0, jolt - dt * 3);
      burst = Math.max(0, burst - dt * 1.2);
      if (dead) {
        // breaking: the stone sinks into the ground, the glow dies, the shards fly off and fall
        deadT += dt;
        const k = Math.min(1, deadT / 1.6);
        stone.position.y = -k * k * 2.2;
        stone.rotation.z = k * 0.25;
        uGlow.value = Math.max(0, 1.2 - k * 1.5);
        glowMat.opacity = 0.2 * (1 - k);
        ringMat.opacity = 0.5 * (1 - k);
        for (const shard of shards) {
          shard.vy -= 9 * dt;
          shard.m.position.x += shard.vx * dt;
          shard.m.position.y = Math.max(0.1, shard.m.position.y + shard.vy * dt);
          shard.m.position.z += shard.vz * dt;
          shard.m.rotation.x += dt * 6;
        }
        shardMat.emissiveIntensity = 0.6 * (1 - k);
        return;
      }
      const hurtK = 1 - life; // the weaker it gets, the wider the veins, the faster the shards, the stronger the pulse
      uCrack.value += (hurtK - uCrack.value) * Math.min(1, dt * 3);
      const pulse = 0.5 + 0.5 * Math.sin(t * (1.6 + hurtK * 3));
      uGlow.value = 0.3 + pulse * (0.3 + hurtK * 0.4) + flash * 1.2 + burst * 1.5;
      glowMat.opacity = 0.12 + pulse * 0.08 + burst * 0.3;
      ringMat.opacity = 0.3 + pulse * 0.2 + burst * 0.4;
      ring.rotation.y += dt * (0.25 + hurtK * 0.6);
      ring.scale.setScalar(1 + burst * 0.6);
      body.position.set(Math.sin(t * 61) * jolt * 0.08, jolt * 0.06, Math.cos(t * 53) * jolt * 0.08);
      const sp = 0.6 + hurtK * 1.6 + burst * 3;
      for (const shard of shards) {
        shard.a += (dt * sp) / shard.r;
        const bob = Math.sin(t * 1.7 + shard.ph) * 0.18;
        const r = shard.r + burst * 0.8;
        shard.m.position.set(Math.cos(shard.a) * r, shard.h + bob, Math.sin(shard.a) * r);
        shard.m.rotation.set(t * 0.9 + shard.ph, shard.a * 2, 0.3);
        shard.m.scale.setScalar(shard.s);
      }
      // motes drifting up off it (fewer when far: the fx pools are shared)
      if (fx && (moteT -= dt) <= 0) {
        moteT = 0.16 - hurtK * 0.08;
        root.getWorldPosition(P);
        const a = R(0, TAU);
        const d = R(0.3, 1.1);
        fx.add.spawn(
          P.x + Math.cos(a) * d,
          R(0.2, 1.8),
          P.z + Math.sin(a) * d,
          0,
          R(0.6, 1.3),
          0,
          R(1.2, 2),
          R(0.1, 0.18),
          0.02,
          [colour.r, colour.g, colour.b, 0.9],
          [colour.r, colour.g, colour.b, 0],
          -0.2,
        );
      }
    },
    hurt() {
      flash = 1;
      jolt = Math.max(jolt, 0.5);
    },
    // a wave pours out of it
    wave() {
      burst = 1;
      jolt = 1;
      root.getWorldPosition(P);
      if (fx) {
        fx.shock(P, 4.5, col);
        fx.aura(P, col);
      }
    },
    setDead(d) {
      if (d && !dead) {
        dead = true;
        deadT = 0;
        root.getWorldPosition(P);
        for (const shard of shards) {
          const angle = Math.atan2(shard.m.position.z, shard.m.position.x);
          shard.vx = Math.cos(angle) * R(3, 6);
          shard.vz = Math.sin(angle) * R(3, 6);
          shard.vy = R(3, 6);
        }
        if (fx) {
          fx.boom(P, col);
          fx.sparkle(P, col);
          fx.dustBurst(P, 1.5);
        }
      } else if (!d && dead) {
        dead = false;
        stone.position.y = 0;
        stone.rotation.z = 0;
      }
    },
    swing() {},
    roar() {},
    shoot() {},
    play() {},
    setSit() {},
    dispose() {
      mat.dispose();
      shardMat.dispose();
      glowMat.dispose();
      ringMat.dispose();
    },
  };
}
