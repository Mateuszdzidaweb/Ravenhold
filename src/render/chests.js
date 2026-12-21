// Treasure chests in the world (shared/chests.js has the rules). Each chest is a box and a lid hinged at the back: the
// Meshy model when it's there (public/models/<chest_wood|chest_iron>_box/_lid.glb, cut in Blender), or a small built
// one until then. A slow golden glint shows an unopened chest from a distance; opening swings the lid back and lets the
// light out (reworked it was one flat lit rectangle): a soft pool of light on the floor of the chest, brightest in the
// middle, a haze of light rising out of the opening and fading as it goes up, and a few gold motes drifting up through
// it. It swells as the lid opens, flickers like candlelight, then dies down over a few seconds, as an emptied chest
// should. No real lights; shared geometry and materials; nothing allocated per frame.
import * as THREE from 'three';
import { MODELS } from './models.js';

const R = (a, b) => a + Math.random() * (b - a);
// the built chest, in metres: box W×H×D, a barrel lid on top
const SIZE = { wood: { w: 0.78, h: 0.36, d: 0.5, lid: 0.16 }, iron: { w: 0.9, h: 0.42, d: 0.58, lid: 0.14 } };

const M = {
  wood: new THREE.MeshStandardMaterial({ color: 0x5a3a20, roughness: 0.85 }),
  oak: new THREE.MeshStandardMaterial({ color: 0x3c2614, roughness: 0.8 }),
  iron: new THREE.MeshStandardMaterial({ color: 0x4a4c50, roughness: 0.45, metalness: 0.85 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xb08a3a, roughness: 0.35, metalness: 0.9 }),
};

// the pool of light on the chest's floor: an oval, bright and pale in the middle, deep amber at the rim, gone at the
// edge
const poolTex = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  const radialGradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  radialGradient.addColorStop(0, 'rgba(255,236,180,1)');
  radialGradient.addColorStop(0.35, 'rgba(255,190,90,.75)');
  radialGradient.addColorStop(0.7, 'rgba(230,120,40,.25)');
  radialGradient.addColorStop(1, 'rgba(200,90,20,0)');
  context.fillStyle = radialGradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
})();

M.inside = new THREE.MeshBasicMaterial({
  map: poolTex,
  color: 0xffffff,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

// the light rising out: an open, flaring tube whose faces glow most where they face the camera (the middle of the
// haze) and least at its outline, and fade from the rim upwards
const HAZE = new THREE.CylinderGeometry(0.7, 0.42, 1, 20, 1, true);
HAZE.translate(0, 0.5, 0);

const hazeMat = () =>
  new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0 }, uT: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader:
      'varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uA, uT; varying vec2 vUv; varying vec3 vN, vV;
    void main() { float face = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float up = pow(1.0 - vUv.y, 2.2);
      float shimmer = 0.85 + 0.15 * sin(vUv.x * 37.0 + uT * 2.3) * sin(vUv.y * 9.0 - uT * 1.7);
      gl_FragColor = vec4(vec3(1.0, 0.74, 0.4) * shimmer, clamp(uA * face * up * 1.6, 0.0, 1.0)); }`,
  });

let FX = null; // the effects (main.js), for the motes
export function setChestFx(fx) {
  FX = fx;
}

// a throwaway haze for renderer.compile at load, so the first chest opened doesn't stall while its shader compiles
export function chestWarmup() {
  const mesh = new THREE.Mesh(HAZE, hazeMat());
  mesh.position.y = -50;
  mesh.frustumCulled = false;
  mesh.userData.dispose = () => mesh.material.dispose();
  return mesh;
}

const glintTex = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const radialGradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  radialGradient.addColorStop(0, 'rgba(255,240,200,1)');
  radialGradient.addColorStop(0.25, 'rgba(255,200,110,.55)');
  radialGradient.addColorStop(1, 'rgba(255,170,60,0)');
  context.fillStyle = radialGradient;
  context.fillRect(0, 0, 64, 64);
  context.globalCompositeOperation = 'lighter';
  context.fillStyle = 'rgba(255,240,210,.9)';
  context.fillRect(31, 4, 2, 56);
  context.fillRect(4, 31, 56, 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
})();

const GLINT = new THREE.SpriteMaterial({
  map: glintTex,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  opacity: 0,
});

const GEO = {};
const GLOW = {};

function built(kind) {
  const S = SIZE[kind];
  const key = kind;
  if (!GEO[key]) {
    const box = new THREE.BoxGeometry(S.w, S.h, S.d);
    box.translate(0, S.h / 2, 0);
    // hinge line at z = 0
    const lid = new THREE.CylinderGeometry(S.d / 2, S.d / 2, S.w, 14, 1, false, 0, Math.PI);
    lid.rotateZ(Math.PI / 2);
    lid.rotateX(-Math.PI / 2);
    lid.scale(1, S.lid / (S.d / 2), 1);
    lid.translate(0, 0, S.d / 2);
    const band = new THREE.BoxGeometry(0.05, S.h + 0.01, S.d + 0.02);
    band.translate(0, S.h / 2, 0);
    const lidBand = new THREE.CylinderGeometry(S.d / 2 + 0.012, S.d / 2 + 0.012, 0.05, 14, 1, false, 0, Math.PI);
    lidBand.rotateZ(Math.PI / 2);
    lidBand.rotateX(-Math.PI / 2);
    lidBand.scale(1, (S.lid + 0.012) / (S.d / 2 + 0.012), 1);
    lidBand.translate(0, 0, S.d / 2);
    const lock = new THREE.BoxGeometry(0.1, 0.13, 0.04);
    const glow = new THREE.PlaneGeometry(S.w * 0.92, S.d * 0.88);
    glow.rotateX(-Math.PI / 2);
    GEO[key] = { box, lid, band, lidBand, lock, glow };
  }
  const G = GEO[key];
  const body = new THREE.Group();
  const lid = new THREE.Group();
  const mesh = (g, m) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = true;
    return mesh;
  };
  body.add(mesh(G.box, kind === 'iron' ? M.oak : M.wood));
  for (const x of kind === 'iron' ? [-0.33, 0, 0.33] : [-0.3, 0.3]) {
    const b = mesh(G.band, M.iron);
    b.position.x = x * S.w;
    body.add(b);
  }
  const lk = mesh(G.lock, kind === 'iron' ? M.iron : M.brass);
  lk.position.set(0, S.h - 0.02, S.d / 2 + 0.02);
  body.add(lk);
  const lidMesh = mesh(G.lid, kind === 'iron' ? M.oak : M.wood);
  lid.add(lidMesh);
  for (const x of kind === 'iron' ? [-0.33, 0, 0.33] : [-0.3, 0.3]) {
    const b = mesh(G.lidBand, M.iron);
    b.position.x = x * S.w;
    lid.add(b);
  }
  lid.position.set(0, S.h, -S.d / 2); // hinged along the back edge
  const glow = new THREE.Mesh(G.glow, M.inside.clone());
  glow.position.y = S.h - 0.06;
  glow.renderOrder = 3;
  return { body, lid, glow, h: S.h, size: S };
}

// the Meshy chest (public/models/chest_<kind>.glb, cut into a 'box' and a 'lid' node by tools/blender_chest.py, the
// lid's origin on its hinge); null until it's there
function meshy(kind) {
  const m = MODELS.props?.[`chest_${kind}`];
  if (!m?.gltf) return null;
  const root = m.gltf.scene.clone(true);
  const scale = m.scale;
  root.scale.setScalar(scale);
  root.position.y = -m.minY * scale;
  const lid = root.getObjectByName('lid');
  const boxN = root.getObjectByName('box');
  if (!lid || !boxN) return null;
  root.traverse(part => {
    if (part.isMesh) part.castShadow = true;
  });
  // the inside walls show once it's open
  boxN.traverse(part => {
    if (part.isMesh && !part.material.userData.chestSide) {
      part.material = part.material.clone();
      part.material.side = THREE.DoubleSide;
      part.material.userData.chestSide = true;
    }
  });
  const body = new THREE.Group();
  body.add(root);
  root.remove(lid);
  // the lid goes in its own group at the hinge, in metres, so the opening code is the same as the built chest's
  const hinge = new THREE.Group();
  hinge.position.set(lid.position.x * scale, lid.position.y * scale + root.position.y, lid.position.z * scale);
  lid.position.set(0, 0, 0);
  lid.scale.multiplyScalar(scale);
  hinge.add(lid);
  // the warm light inside, sized to this model's box (one plane per kind)
  if (!GLOW[kind]) {
    root.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(boxN);
    GLOW[kind] = {
      geo: new THREE.PlaneGeometry((b.max.x - b.min.x) * 0.82, (b.max.z - b.min.z) * 0.78).rotateX(-Math.PI / 2),
      w: b.max.x - b.min.x,
      d: b.max.z - b.min.z,
    };
  }
  const glow = new THREE.Mesh(GLOW[kind].geo, M.inside.clone());
  glow.position.y = hinge.position.y - 0.09;
  glow.renderOrder = 3;
  return { body, lid: hinge, glow, h: hinge.position.y, size: { ...SIZE[kind], w: GLOW[kind].w, d: GLOW[kind].d } };
}

export function makeChest(d) {
  const parts = meshy(d.k) || built(d.k);
  const group = new THREE.Group();
  group.add(parts.body, parts.lid, parts.glow);
  group.position.set(d.x, 0, d.z);
  group.rotation.y = d.r;
  const glint = new THREE.Sprite(GLINT.clone());
  glint.scale.setScalar(0.7);
  glint.position.set(0, parts.h + 0.35, 0);
  group.add(glint);
  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(parts.size.w + 0.5, 1.1, parts.size.d + 0.5),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hit.position.y = 0.5;
  group.add(hit);
  const v = {
    id: d.id,
    zn: d.zn,
    x: d.x,
    z: d.z,
    k: d.k,
    g: group,
    hit,
    open: !!d.o,
    a: d.o ? 1 : 0,
    t: Math.random() * 10,
    fade: 1,
    gone: false,
    lid: parts.lid,
    glow: parts.glow,
    glint,
    lit: d.o ? 99 : 0,
    haze: null,
    moteT: 0,
  };
  hit.userData.chest = v;
  if (v.open) {
    parts.lid.rotation.x = -1.95;
    glint.visible = false;
  }
  v.openNow = () => {
    if (v.open) return;
    v.open = true;
    v.a = 0;
    v.lit = 0;
    if (!v.haze) {
      v.haze = new THREE.Mesh(HAZE, hazeMat());
      v.haze.position.y = parts.h - 0.07;
      v.haze.scale.set(parts.size.w * 0.62, 1.15, parts.size.d * 0.62);
      v.haze.renderOrder = 4;
      group.add(v.haze);
    }
  };
  // how bright the light is, s after the lid starts to open: swells with the lid, holds, then dies down by ~7 s
  const level = s => {
    if (s < 0.45) return s / 0.45;
    return s < 2.2 ? 1 : Math.max(0, 1 - (s - 2.2) / 4.8);
  };
  const wp = new THREE.Vector3();
  v.update = dt => {
    v.t += dt;
    if (!v.open) {
      const p = (Math.sin(v.t * 1.3) + 1) / 2;
      const flick = p > 0.92 ? (p - 0.92) / 0.08 : 0;
      v.glint.material.opacity = 0.18 + 0.67 * flick;
      v.glint.material.rotation = v.t * 0.4;
      return;
    }
    v.glint.visible = false;
    if (v.a < 1) {
      v.a = Math.min(1, v.a + dt / 0.55);
      const e = 1 - Math.pow(1 - v.a, 3);
      const over = Math.sin(v.a * Math.PI) * 0.18;
      v.lid.rotation.x = -(1.95 * e + over);
    }
    // candle-like
    v.lit += dt;
    const L = level(v.lit);
    const flick = 0.88 + 0.08 * Math.sin(v.t * 13.1) + 0.05 * Math.sin(v.t * 31.7 + 1.3);
    v.glow.material.opacity = 0.85 * L * flick;
    v.glow.visible = L > 0.003;
    if (v.haze) {
      v.haze.material.uniforms.uA.value = 0.55 * L * flick;
      v.haze.material.uniforms.uT.value = v.t;
      v.haze.visible = L > 0.003;
      v.haze.scale.y = 1.15 * (0.75 + 0.25 * Math.min(1, v.lit / 0.6));
    }
    // gold motes drifting up through the light while it's bright
    if (FX && L > 0.25 && (v.moteT -= dt) <= 0) {
      v.moteT = 0.09 / L;
      group.getWorldPosition(wp);
      const s = group.scale.x;
      FX.add.spawn(
        wp.x + R(-0.22, 0.22) * s,
        wp.y + parts.h * 0.9,
        wp.z + R(-0.16, 0.16) * s,
        R(-0.06, 0.06),
        R(0.25, 0.55),
        R(-0.06, 0.06),
        R(1.2, 2.2),
        R(0.03, 0.06),
        0.01,
        [1, 0.9, 0.6, 0.9],
        [1, 0.65, 0.25, 0],
      );
    }
    if (v.gone) {
      v.fade -= dt * 1.5;
      v.g.scale.setScalar(Math.max(0.01, v.fade));
    }
  };
  v.dispose = () => {
    hit.geometry.dispose();
    hit.material.dispose();
    glint.material.dispose();
    parts.glow.material.dispose();
    v.haze?.material.dispose();
  };
  return v;
}

// the lid flying back: warm sparks and a few motes rising out of the chest
export function chestBurst(fx, x, z) {
  // a puff of sparks as the lid comes free (fewer and slower than before; the light does the rest)
  for (let index = 0; index < 16; index++) {
    fx.add.spawn(
      x + R(-0.2, 0.2),
      0.5,
      z + R(-0.15, 0.15),
      R(-0.7, 0.7),
      R(1.2, 2.6),
      R(-0.7, 0.7),
      R(0.5, 0.9),
      R(0.04, 0.08),
      0.02,
      [1, 0.9, 0.6, 1],
      [1, 0.55, 0.15, 0],
      3,
    );
  }
  // the scene's one flash light, warm and low over the chest, so the ground and the lid catch the glow for a moment
  fx.flash.color.set(0xffa850);
  fx.flash.position.set(x, 0.75, z);
  fx.flash.intensity = Math.max(fx.flash.intensity, 12);
}
