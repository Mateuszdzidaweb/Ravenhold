// Dark fantasy characters: sculpted procedural humanoids (lathe-turned limbs and torso, a real face,
// hands, boots, split tunic skirts that move with the legs, a simulated cape), rim lighting so they
// read against the ground, and a keyframed animation system: stride-matched walk and run, combat
// stance, weapon-specific attack combos, every skill, dodge roll, leap, hit reactions and death.
// Same joint hierarchy as the older figures (hips → torso → neck → head, shoulder → elbow → hand,
// hip → knee → ankle), so armour.js and the rest of the game work unchanged.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { THEME } from '../theme.js';
import { LOOKS } from './characters.js';
import { makeArmour } from './armour.js';
import { itemModel, variantOfCode, tierOfCode, hasModel, onItemModel, setItemMaterialHook } from './item-models.js';

const PI = Math.PI;
const TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = t => Math.max(0, Math.min(1, t));
const smooth = t => t * t * (3 - 2 * t);

// ---------------------------------------------------------------- rim light (silhouettes read on dark ground)
export const RIM = { color: { value: new THREE.Color(0xb7b2a7).multiplyScalar(0.065) }, power: { value: 2.4 } };

export function addRim(material) {
  if (material.userData.rim) return material;
  material.userData.rim = true;
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, r) => {
    prev?.call(material, shader, r);
    shader.uniforms.uRimC = RIM.color;
    shader.uniforms.uRimP = RIM.power;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRimC; uniform float uRimP;')
      .replace(
        '#include <opaque_fragment>',
        'outgoingLight += uRimC * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), uRimP);\n#include <opaque_fragment>',
      );
  };
  const key = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => (key ? key() : '') + '|rim';
  return material;
}

setItemMaterialHook(m => addRim(m));

// ---------------------------------------------------------------- small detail normal maps (cloth weave, leather
// grain)
const texCache = {};

function detailNormal(kind) {
  if (texCache[kind]) return texCache[kind];
  const N = 128;
  const h = new Float32Array(N * N);
  const hash = (x, y) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const noise = (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const w = (a, b) => hash(((a % 32) + 32) % 32, ((b % 32) + 32) % 32);
    return lerp(lerp(w(xi, yi), w(xi + 1, yi), u), lerp(w(xi, yi + 1), w(xi + 1, yi + 1), u), v);
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let v;
      if (kind === 'cloth') {
        const over = ((x >> 2) + (y >> 2)) & 1;
        v = over ? Math.sin(((x % 4) / 4) * PI) : Math.sin(((y % 4) / 4) * PI);
        v = v * 0.7 + noise(x / 8, y / 8) * 0.3;
      } else {
        v = noise(x / 6, y / 6) * 0.6 + noise(x / 2.5, y / 2.5) * 0.3 + (noise(x / 16, y / 16) > 0.62 ? -0.25 : 0);
      }
      h[y * N + x] = v;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const context = canvas.getContext('2d');
  const img = context.createImageData(N, N);
  const s = kind === 'cloth' ? 2.2 : 3.0;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = (h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)]) * s;
      const dy = (h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]) * s;
      const distance = Math.hypot(dx, dy, 1);
      const i = (y * N + x) * 4;
      img.data[i] = ((-dx / distance) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((-dy / distance) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / distance) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  context.putImageData(img, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(kind === 'cloth' ? 9 : 2, kind === 'cloth' ? 9 : 2);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 4;
  return (texCache[kind] = texture);
}

let blobTex = null;

function blobTexture() {
  if (blobTex) return blobTex;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const radialGradient = context.createRadialGradient(32, 32, 2, 32, 32, 31);
  radialGradient.addColorStop(0, 'rgba(255,255,255,1)');
  radialGradient.addColorStop(0.5, 'rgba(255,255,255,0.55)');
  radialGradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = radialGradient;
  context.fillRect(0, 0, 64, 64);
  blobTex = new THREE.CanvasTexture(canvas);
  blobTex.colorSpace = THREE.SRGBColorSpace;
  return blobTex;
}

// ---------------------------------------------------------------- geometry helpers
// lathe from a top-to-bottom profile [[radius, y], ...]; closeTop/closeBottom add a pole so the shape is solid
function turned(profile, seg = 14, { close = true, phiStart = 0, phiLength = TAU } = {}) {
  let pts = [...profile].sort((a, b) => a[1] - b[1]);
  if (close) {
    pts = [[0.0005, pts[0][1] - 0.002], ...pts, [0.0005, pts[pts.length - 1][1] + 0.002]];
  }
  return new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
    phiStart,
    phiLength,
  );
}

const sphere = (r, w = 14, h = 10, ...a) => new THREE.SphereGeometry(r, w, h, ...a);
const capsule = (r, len, cs = 4, rs = 10) => new THREE.CapsuleGeometry(r, len, cs, rs);

// merge the static meshes of one joint into a single mesh per material (keeps draw calls down)
function compact(group) {
  const byMat = new Map();
  for (const child of [...group.children]) {
    if (!child.isMesh || child.userData.keep || child.userData.hood || child.userData.beard) {
      continue;
    }
    if (!byMat.has(child.material)) byMat.set(child.material, []);
    byMat.get(child.material).push(child);
  }
  for (const [mat, list] of byMat) {
    if (list.length < 2) continue;
    const geos = list.map(m => {
      m.updateMatrix();
      const geometry = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      geometry.applyMatrix4(m.matrix);
      for (const key of Object.keys(geometry.attributes)) {
        if (!['position', 'normal', 'uv'].includes(key)) geometry.deleteAttribute(key);
      }
      return geometry;
    });
    const merged = mergeGeometries(geos);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    for (const m of list) {
      group.remove(m);
      m.geometry.dispose();
    }
    group.add(mesh);
  }
}

// ---------------------------------------------------------------- the character
export function makeHero(lookId) {
  const look = LOOKS[lookId] || LOOKS.hero0;
  const isHero = /^(warrior|archer|hero)/.test(lookId);
  const desatK = THEME.desat || 0;
  const allMats = [];
  const std = (o, desat = 1) => {
    const m = addRim(new THREE.MeshStandardMaterial(o));
    if (desatK && desat) {
      const h = {};
      m.color.getHSL(h);
      m.color.setHSL(h.h, h.s * (1 - desatK * desat), h.l * lerp(1, 0.92, desat));
    }
    allMats.push(m);
    return m;
  };
  const cloth = detailNormal('cloth');
  const leatherN = detailNormal('leather');
  const M = {
    coat: std({ color: look.coat, roughness: 0.88, normalMap: cloth, normalScale: new THREE.Vector2(0.28, 0.28) }),
    trim: std({ color: look.trim, roughness: 0.42, metalness: 0.55 }),
    pants: std({ color: look.pants, roughness: 0.9, normalMap: cloth, normalScale: new THREE.Vector2(0.25, 0.25) }),
    skin: std({ color: look.skin, roughness: 0.62 }, 0.25),
    lip: std({ color: new THREE.Color(look.skin).multiplyScalar(0.72).getHex(), roughness: 0.6 }, 0.25),
    boot: std({ color: 0x2a1c12, roughness: 0.55, normalMap: leatherN, normalScale: new THREE.Vector2(0.6, 0.6) }),
    leather: std({ color: 0x4a2e1a, roughness: 0.58, normalMap: leatherN, normalScale: new THREE.Vector2(0.5, 0.5) }),
    hair: std({ color: look.hair, roughness: 0.82 }),
    hat: std({
      color: look.hatC || 0x111111,
      roughness: 0.8,
      metalness: look.hat === 'morion' ? 0.8 : 0,
      normalMap: look.hat === 'morion' ? null : cloth,
      normalScale: new THREE.Vector2(0.4, 0.4),
    }),
    steel: std({ color: 0x9a9ea4, roughness: 0.3, metalness: 0.95 }),
    shirt: std({ color: 0xd8d0bc, roughness: 0.9, normalMap: cloth }),
    dark: std({ color: 0x0a0807, roughness: 0.5 }),
    eye: std({ color: 0x1a1410, roughness: 0.2 }, 0),
  };
  const coatSide = M.coat.clone();
  coatSide.side = THREE.DoubleSide;
  addRim(coatSide);
  allMats.push(coatSide);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.scale.setScalar(look.scale || 1);
  // soft contact shadow: the sun's shadow falls to the side, this keeps the feet planted on the ground
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: blobTexture(),
      color: 0x000000,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    }),
  );
  blob.rotation.x = -PI / 2;
  blob.position.y = 0.012;
  blob.scale.setScalar(0.95 * (look.scale || 1));
  blob.renderOrder = 1;
  root.add(blob);
  const G = (parent, x = 0, y = 0, z = 0) => {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    parent.add(group);
    return group;
  };
  const add = (parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const HIPY = 0.94;
  const hips = G(body, 0, HIPY, 0);
  const torso = G(hips);
  // ---- pelvis and legs
  add(
    hips,
    turned(
      [
        [0.15, 0.08],
        [0.155, 0.02],
        [0.148, -0.05],
        [0.12, -0.11],
        [0.05, -0.14],
      ],
      16,
    ),
    M.pants,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    0.74,
  );
  const legs = [];
  for (const sx of [-1, 1]) {
    const hip = G(hips, sx * 0.093, -0.04, 0);
    add(
      hip,
      turned(
        [
          [0.086, 0.05],
          [0.09, -0.05],
          [0.083, -0.18],
          [0.068, -0.33],
          [0.056, -0.44],
        ],
        12,
      ),
      M.pants,
      0,
      0,
      0,
      0,
      0,
      0,
      1,
      1,
      0.92,
    );
    const knee = G(hip, 0, -0.44, 0);
    add(knee, sphere(0.058, 10, 8), M.pants, 0, 0.0, 0.006);
    add(
      knee,
      turned(
        [
          [0.057, 0.02],
          [0.063, -0.07],
          [0.058, -0.16],
          [0.045, -0.3],
          [0.04, -0.4],
        ],
        12,
      ),
      M.pants,
    );
    // tall boot with a turned cuff
    add(
      knee,
      turned(
        [
          [0.07, -0.07],
          [0.069, -0.14],
          [0.062, -0.24],
          [0.053, -0.34],
          [0.05, -0.41],
        ],
        12,
        { close: false },
      ),
      M.boot,
    );
    add(knee, new THREE.TorusGeometry(0.07, 0.012, 5, 16), M.boot, 0, -0.07, 0, PI / 2);
    const ankle = G(knee, 0, -0.4, 0);
    add(ankle, capsule(0.048, 0.1, 4, 8), M.boot, 0, -0.03, 0.045, PI / 2, 0, 0, 1, 0.75, 1);
    add(ankle, sphere(0.052, 10, 8), M.boot, 0, -0.03, -0.005, 0, 0, 0, 1, 0.8, 1);
    add(ankle, new THREE.BoxGeometry(0.1, 0.016, 0.24), M.dark, 0, -0.064, 0.04);
    legs.push({ hip, knee, ankle });
  }

  // ---- torso: turned chest/waist profile, flattened front-to-back
  add(
    torso,
    turned(
      [
        [0.152, 0.0],
        [0.156, 0.07],
        [0.146, 0.16],
        [0.164, 0.29],
        [0.176, 0.39],
        [0.175, 0.47],
        [0.152, 0.54],
        [0.09, 0.59],
        [0.05, 0.61],
      ],
      18,
    ),
    M.coat,
    0,
    0,
    0.005,
    0,
    0,
    0,
    1,
    1,
    0.66,
  );
  // trapezius slope
  add(torso, new THREE.CylinderGeometry(0.06, 0.168, 0.1, 14), M.coat, 0, 0.555, -0.008, 0, 0, 0, 1, 1, 0.55);
  // chest
  for (const sx of [-1, 1]) {
    add(torso, sphere(0.068, 10, 8), M.coat, sx * 0.068, 0.405, 0.062, 0, 0, 0, 1, 0.78, 0.5);
  }
  // front placket, belt with buckle and pouch
  add(torso, new THREE.BoxGeometry(0.03, 0.46, 0.012), M.trim, 0, 0.3, 0.108, -0.05);
  add(torso, new THREE.CylinderGeometry(0.159, 0.159, 0.05, 18), M.leather, 0, 0.065, 0.004, 0, 0, 0, 1, 1, 0.7);
  add(torso, new THREE.BoxGeometry(0.05, 0.045, 0.014), M.trim, 0, 0.065, 0.116);
  add(torso, new THREE.BoxGeometry(0.06, 0.07, 0.04), M.leather, -0.12, 0.03, 0.06, 0, 0.5, 0);
  add(torso, new THREE.TorusGeometry(0.066, 0.016, 6, 16), M.shirt, 0, 0.6, 0.0, PI / 2, 0, 0, 1, 0.8, 1); // collar
  if (look.apron) add(torso, new THREE.BoxGeometry(0.26, 0.66, 0.016), M.shirt, 0, 0.12, 0.118);
  // scabbard
  if (look.sword && !isHero) {
    add(hips, new THREE.CylinderGeometry(0.02, 0.012, 0.75, 6), M.leather, -0.2, -0.25, -0.06, 0.45, 0, -0.15);
  }

  // ---- skirts: front and back panels that swing with the legs (a long dress is one piece)
  const skirts = [];
  let len;
  if (look.dress) {
    len = 0.84;
  } else if (look.short) {
    len = 0.2;
  } else if (isHero) {
    len = 0.34;
  } else {
    len = 0.5;
  }
  if (look.dress) {
    add(
      hips,
      turned(
        [
          [0.16, 0.06],
          [0.2, -0.2],
          [0.27, -0.5],
          [0.33, -len],
        ],
        18,
        { close: false },
      ),
      coatSide,
    );
  } else {
    for (const back of [0, 1]) {
      const panel = G(hips, 0, 0.02, 0);
      add(
        panel,
        turned(
          [
            [0.158, 0.04],
            [0.172, -0.06],
            [0.2, -0.2],
            [0.226, -len],
          ],
          10,
          { close: false, phiStart: back ? PI - 1.22 : -1.22, phiLength: 2.44 },
        ),
        coatSide,
        0,
        0,
        0,
        0,
        0,
        0,
        1,
        1,
        0.82,
      );
      skirts.push({ g: panel, back });
    }
  }

  // ---- arms
  const arms = [];
  for (const sx of [-1, 1]) {
    const sh = G(torso, sx * 0.205, 0.515, 0);
    add(sh, sphere(0.068, 12, 10), M.coat, 0, -0.012, 0, 0, 0, 0, 1.0, 0.88, 1.0);
    add(
      sh,
      turned(
        [
          [0.064, 0.0],
          [0.062, -0.1],
          [0.054, -0.2],
          [0.047, -0.3],
        ],
        12,
      ),
      M.coat,
    );
    const el = G(sh, 0, -0.3, 0);
    add(el, sphere(0.047, 10, 8), M.coat);
    add(
      el,
      turned(
        [
          [0.047, 0.0],
          [0.05, -0.06],
          [0.043, -0.15],
          [0.036, -0.25],
        ],
        12,
      ),
      M.coat,
    );
    add(
      el,
      turned(
        [
          [0.053, -0.09],
          [0.05, -0.16],
          [0.043, -0.245],
        ],
        12,
        { close: false },
      ),
      M.leather,
    ); // bracer
    add(el, new THREE.TorusGeometry(0.052, 0.007, 4, 14), M.trim, 0, -0.09, 0, PI / 2);
    const hand = G(el, 0, -0.27, 0);
    add(hand, sphere(0.034, 10, 8), M.skin, 0, 0.0, 0.004, 0, 0, 0, 1, 1.22, 0.7); // palm
    add(hand, capsule(0.017, 0.044, 3, 8), M.skin, 0, -0.03, 0.018, 0, 0, PI / 2); // curled fingers
    add(hand, capsule(0.012, 0.026, 3, 6), M.skin, -sx * 0.026, -0.002, 0.024, 0.3, 0, -sx * 0.5); // thumb
    arms.push({ sh, el, hand });
  }

  // ---- neck and head
  const neck = G(torso, 0, 0.6, 0);
  add(neck, new THREE.CylinderGeometry(0.046, 0.054, 0.11, 10), M.skin, 0, 0.03, 0);
  const head = G(neck, 0, 0.15, 0);
  add(head, sphere(0.1, 20, 16), M.skin, 0, 0.012, -0.006, 0, 0, 0, 0.9, 1.04, 1.0); // cranium
  add(head, sphere(0.08, 16, 12), M.skin, 0, -0.045, 0.02, 0, 0, 0, 0.86, 0.86, 0.95); // jaw and cheeks
  add(head, new THREE.BoxGeometry(0.112, 0.02, 0.03), M.skin, 0, 0.026, 0.08, -0.15); // brow
  for (const sx of [-1, 1]) {
    add(head, sphere(0.013, 8, 6), M.eye, sx * 0.033, 0.008, 0.083);
    add(head, sphere(0.022, 8, 6), M.skin, sx * 0.089, 0.0, -0.006, 0, 0, 0, 0.4, 1, 0.7); // ears
  }
  // nose
  add(head, new THREE.ConeGeometry(0.017, 0.05, 4), M.skin, 0, -0.014, 0.099, PI / 2 + 0.35, PI / 4, 0, 0.8, 1, 1);
  add(head, new THREE.BoxGeometry(0.036, 0.007, 0.012), M.lip, 0, -0.06, 0.082); // mouth
  // hair: cropped cap with volume at the back, a queue for long-haired looks
  if (look.hat !== 'morion') {
    add(head, sphere(0.106, 16, 10, 0, TAU, 0, PI * 0.5), M.hair, 0, 0.024, -0.02, -0.62, 0, 0, 0.93, 1.02, 1.04);
    add(head, sphere(0.086, 12, 8), M.hair, 0, -0.008, -0.05, 0, 0, 0, 0.98, 0.95, 0.82);
    if (!look.short && !look.dress) add(head, capsule(0.026, 0.08), M.hair, 0, -0.1, -0.085, 0.4);
    if (look.dress) add(head, sphere(0.06, 10, 8), M.hair, 0, -0.03, -0.1, 0, 0, 0, 1, 1.4, 0.8);
  }
  if (look.beard) {
    const b1 = add(
      head,
      sphere(0.074, 12, 10, -PI * 0.05, PI * 1.1, PI * 0.58, PI * 0.42),
      M.hair,
      0,
      -0.035,
      0.018,
      0,
      0,
      0,
      0.92,
      1.05,
      0.98,
    );
    b1.userData.beard = true;
    const b2 = add(head, new THREE.BoxGeometry(0.052, 0.01, 0.014), M.hair, 0, -0.047, 0.088, 0.1);
    b2.userData.beard = true;
  }
  // ---- hats (same set as the older figures)
  if (look.hat === 'tricorne') {
    add(head, new THREE.CylinderGeometry(0.2, 0.21, 0.035, 3), M.hat, 0, 0.09, 0, 0, PI / 6 + PI, 0);
    add(head, new THREE.CylinderGeometry(0.095, 0.11, 0.1, 12), M.hat, 0, 0.125, -0.005);
    add(head, new THREE.TorusGeometry(0.17, 0.012, 4, 3), M.trim, 0, 0.105, 0, PI / 2, 0, PI / 6 + (PI / 2) * 0);
  } else if (look.hat === 'wide') {
    add(head, new THREE.CylinderGeometry(0.25, 0.25, 0.02, 18), M.hat, 0, 0.085, 0, -0.12);
    add(head, new THREE.CylinderGeometry(0.1, 0.115, 0.14, 12), M.hat, 0, 0.145, 0);
    add(head, new THREE.CylinderGeometry(0.117, 0.117, 0.03, 12), M.trim, 0, 0.105, 0);
    if (look.feather) {
      add(
        head,
        sphere(0.05, 6, 6),
        std({ color: look.feather, roughness: 1 }),
        0.1,
        0.18,
        -0.06,
        0.4,
        0,
        0.6,
        0.6,
        2.8,
        0.3,
      );
    }
  } else if (look.hat === 'bandana') {
    add(head, sphere(0.114, 12, 8, 0, TAU, 0, PI * 0.5), M.hat, 0, 0.015, 0);
    add(head, new THREE.ConeGeometry(0.04, 0.12, 4), M.hat, 0, 0.0, -0.13, -1.2);
  } else if (look.hat === 'cap') {
    add(head, sphere(0.114, 12, 8, 0, TAU, 0, PI * 0.45), M.hat, 0, 0.025, -0.01, -0.2, 0, 0, 1, 1.15, 1);
  } else if (look.hat === 'hood') {
    const h1 = add(
      head,
      sphere(0.134, 16, 12, 0, TAU, 0, PI * 0.64),
      M.hat,
      0,
      0.004,
      -0.024,
      -0.38,
      0,
      0,
      1,
      1.06,
      1.12,
    );
    h1.userData.hood = true;
    const h2 = add(head, new THREE.ConeGeometry(0.05, 0.1, 6), M.hat, 0, 0.03, -0.15, -1.9);
    h2.userData.hood = true;
    const h3 = add(neck, new THREE.CylinderGeometry(0.15, 0.24, 0.16, 16), M.hat, 0, -0.02, -0.012, 0, 0, 0, 1, 1, 0.8);
    h3.userData.hood = true;
  } else if (look.hat === 'coif') {
    add(head, sphere(0.12, 12, 8, 0, TAU, 0, PI * 0.6), M.hat, 0, 0.0, -0.015, -0.3);
  } else if (look.hat === 'morion') {
    add(head, sphere(0.122, 14, 8, 0, TAU, 0, PI * 0.5), M.hat, 0, 0.035, 0);
    add(head, new THREE.TorusGeometry(0.16, 0.025, 4, 18), M.hat, 0, 0.045, 0, PI / 2, 0, 0, 1, 1.5, 1);
    add(head, new THREE.BoxGeometry(0.015, 0.08, 0.2), M.hat, 0, 0.145, 0);
  }
  if (look.halberd) {
    const pole = G(arms[1].hand);
    pole.rotation.x = -PI / 2 + 0.1;
    add(pole, new THREE.CylinderGeometry(0.018, 0.018, 2.2, 6), M.leather, 0, 0.55, 0);
    add(pole, new THREE.BoxGeometry(0.02, 0.24, 0.18), M.steel, 0, 1.55, 0.05);
    add(pole, new THREE.ConeGeometry(0.025, 0.3, 4), M.steel, 0, 1.78, 0);
  }
  // pistol (for NPCs that fire one; hidden until used)
  const pistol = G(arms[0].hand);
  pistol.visible = false;
  pistol.rotation.x = PI / 2;
  add(pistol, new THREE.BoxGeometry(0.03, 0.11, 0.05), M.leather, 0, -0.01, 0);
  add(pistol, new THREE.CylinderGeometry(0.012, 0.014, 0.28, 8), M.steel, 0, 0.12, 0.02);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.27, 0.02);
  pistol.add(muzzle);

  // fewer draw calls: merge each joint's static pieces
  [
    hips,
    torso,
    neck,
    head,
    ...legs.flatMap(leg => [leg.hip, leg.knee, leg.ankle]),
    ...arms.flatMap(a => [a.sh, a.el, a.hand]),
    ...skirts.map(skirt => skirt.g),
  ].forEach(compact);

  // ---- cape (heroes): a cloth strip simulated each frame from speed, lean and leg swing
  let cape = null;
  if (isHero || look.cape) {
    const cols = 6;
    const rows = 10;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(cols * rows * 3);
    const uv = new Float32Array(cols * rows * 2);
    const idx = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        uv[i * 2] = c / (cols - 1);
        uv[i * 2 + 1] = 1 - r / (rows - 1);
        if (r < rows - 1 && c < cols - 1) idx.push(i, i + cols, i + 1, i + 1, i + cols, i + cols + 1);
      }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const capeCol = new THREE.Color(look.capeC ?? look.coat).multiplyScalar(0.62);
    const mat = std({
      color: capeCol,
      roughness: 0.92,
      normalMap: cloth,
      normalScale: new THREE.Vector2(0.5, 0.5),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const anchor = G(torso, 0, 0.555, -0.1);
    anchor.add(mesh);
    add(torso, new THREE.CylinderGeometry(0.018, 0.018, 0.3, 6), M.trim, 0, 0.555, -0.085, 0, 0, PI / 2); // clasp bar
    cape = { geo, pos, cols, rows, a: 0.1, va: 0, len: look.short ? 0.86 : 0.98, w0: 0.3, w1: 0.5 };
  }

  // ---- weapons and shield (rebuilt when the server reports a different loadout)
  const gear = G(arms[1].hand);
  const offG = G(arms[0].hand);
  const wood = std({ color: 0x4a3020, roughness: 0.75, normalMap: leatherN, normalScale: new THREE.Vector2(0.3, 0.3) });
  const iron = std({ color: 0x3a3a3e, roughness: 0.42, metalness: 0.85 });
  const blade = std({ color: 0x80848a, roughness: 0.32, metalness: 1.0 }, 0);
  const grip = std({ color: 0x2a1a10, roughness: 0.7, normalMap: leatherN });
  const shieldFace = std({
    color: look.shieldC ?? (isHero ? look.coat : 0x5a3a24),
    roughness: 0.75,
    normalMap: leatherN,
    normalScale: new THREE.Vector2(0.4, 0.4),
  });
  const marks = { base: new THREE.Object3D(), tip: new THREE.Object3D(), on: false };
  const swordGeo = (len, w) => {
    // tapered blade with a point and a fuller
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(w * 0.42, len * 0.86);
    shape.lineTo(0, len);
    shape.lineTo(-w * 0.42, len * 0.86);
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: 0.006,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 1,
    });
    geometry.translate(0, 0, -0.003);
    return geometry;
  };
  function buildWeapon(kind, shield, wq = 0, sq = 0) {
    // models from Blender are shared between characters, so only our own procedural geometry is disposed
    for (const g of [gear, offG]) {
      for (const child of [...g.children]) {
        g.remove(child);
        child.traverse?.(part => {
          if (!part.userData.shared) part.geometry?.dispose();
        });
      }
    }
    marks.on = false;
    marks.base = new THREE.Object3D();
    marks.tip = new THREE.Object3D();
    const object = kind ? itemModel(kind, variantOfCode(wq), tierOfCode(wq)) : null;
    if (object) {
      object.traverse(part => {
        part.userData.shared = true;
      });
      if (kind === 'bow') {
        gear.rotation.set(0, 0, 0);
        offG.rotation.set(0, PI / 2, 0);
        offG.add(object);
      } else {
        gear.rotation.set(kind === 'crossbow' ? PI / 2 : PI / 2 - 0.2, 0, 0);
        gear.add(object);
      }
      const objectByName = object.getObjectByName('trail_base');
      const t = object.getObjectByName('trail_tip');
      if (objectByName && t && kind !== 'bow' && kind !== 'crossbow') {
        marks.base = objectByName;
        marks.tip = t;
        marks.on = true;
      }
    } else if (kind === 'sword1' || kind === 'sword2') {
      const big = kind === 'sword2';
      const len = big ? 1.05 : 0.74;
      const w = big ? 0.06 : 0.045;
      const hilt = big ? 0.24 : 0.12;
      gear.rotation.set(PI / 2 - 0.2, 0, 0);
      add(gear, new THREE.CylinderGeometry(0.017, 0.019, hilt, 8), grip, 0, hilt / 2 - 0.06, 0);
      add(gear, sphere(0.026, 8, 6), M.trim, 0, -0.07, 0); // pommel
      add(gear, new THREE.BoxGeometry(big ? 0.3 : 0.19, 0.024, 0.036), M.trim, 0, hilt - 0.05, 0); // cross-guard
      for (const s of [-1, 1]) {
        add(gear, sphere(0.017, 6, 5), M.trim, s * (big ? 0.15 : 0.095), hilt - 0.05, 0);
      }
      add(gear, swordGeo(len, w), blade, 0, hilt - 0.04, 0);
      add(gear, new THREE.BoxGeometry(0.008, len * 0.7, 0.014), iron, 0, hilt - 0.04 + len * 0.38, 0); // fuller
      marks.base.position.set(0, hilt + 0.1, 0);
      marks.tip.position.set(0, hilt + len - 0.06, 0);
      gear.add(marks.base, marks.tip);
      marks.on = true;
    } else if (kind === 'hammer') {
      gear.rotation.set(PI / 2 - 0.2, 0, 0);
      add(gear, new THREE.CylinderGeometry(0.022, 0.026, 1.12, 8), wood, 0, 0.34, 0);
      for (let k = 0; k < 3; k++) {
        add(gear, new THREE.CylinderGeometry(0.028, 0.028, 0.05, 8), grip, 0, -0.05 + k * 0.08, 0);
      }
      add(gear, new THREE.BoxGeometry(0.28, 0.15, 0.15), iron, 0, 0.9, 0);
      for (const s of [-1, 1]) {
        add(gear, new THREE.CylinderGeometry(0.09, 0.075, 0.05, 8), iron, s * 0.16, 0.9, 0, 0, 0, PI / 2);
      }
      add(gear, new THREE.ConeGeometry(0.035, 0.14, 6), iron, 0, 1.03, 0);
      add(gear, new THREE.BoxGeometry(0.3, 0.025, 0.16), M.trim, 0, 0.83, 0);
      marks.base.position.set(0, 0.75, 0);
      marks.tip.position.set(0, 1.0, 0);
      gear.add(marks.base, marks.tip);
      marks.on = true;
    } else if (kind === 'bow') {
      gear.rotation.set(0, 0, 0);
      offG.rotation.set(0, PI / 2, 0);
      const curve = new THREE.CatmullRomCurve3(
        [
          [0.06, 0.66],
          [-0.02, 0.5],
          [-0.09, 0.24],
          [-0.1, 0],
          [-0.09, -0.24],
          [-0.02, -0.5],
          [0.06, -0.66],
        ].map(([x, y]) => new THREE.Vector3(x, y, 0)),
      );
      add(offG, new THREE.TubeGeometry(curve, 24, 0.013, 6), wood, 0, 0, 0);
      add(offG, new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8), grip, -0.1, 0, 0);
      add(
        offG,
        new THREE.CylinderGeometry(0.0025, 0.0025, 1.32, 3),
        std({ color: 0xd8d0b8, roughness: 0.6 }),
        0.06,
        0,
        0,
      );
    } else if (kind === 'crossbow') {
      gear.rotation.set(PI / 2, 0, 0);
      add(gear, new THREE.BoxGeometry(0.05, 0.66, 0.07), wood, 0, 0.16, 0);
      add(gear, new THREE.BoxGeometry(0.03, 0.4, 0.02), iron, 0, 0.3, 0.04);
      const prod = new THREE.TorusGeometry(0.32, 0.016, 6, 16, PI * 0.78);
      prod.rotateZ(PI * 0.11);
      add(gear, prod, iron, 0, 0.3, 0.0, PI / 2, 0, 0);
      add(gear, new THREE.TorusGeometry(0.05, 0.008, 4, 10), iron, 0, 0.52, 0, 0, PI / 2, 0); // stirrup
    }
    const sm = shield ? itemModel('shield', variantOfCode(sq), tierOfCode(sq)) : null;
    if (sm) {
      sm.traverse(part => {
        part.userData.shared = true;
      });
      const holder = G(offG, -0.07, 0.02, 0.02);
      holder.rotation.set(0, -PI / 2, 0);
      holder.add(sm);
    } else if (shield) {
      // procedural stand-in while the model loads: heater shield with a painted cross, rim and boss
      const shape = new THREE.Shape();
      shape.moveTo(-0.24, 0.26);
      shape.lineTo(0.24, 0.26);
      shape.quadraticCurveTo(0.25, -0.1, 0, -0.34);
      shape.quadraticCurveTo(-0.25, -0.1, -0.24, 0.26);
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: 0.035,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.014,
        bevelSegments: 2,
        curveSegments: 10,
      });
      const holder = G(offG, -0.07, 0.02, 0.02);
      holder.rotation.set(0, -PI / 2, 0);
      add(holder, geometry, shieldFace, 0, 0, -0.02);
      add(holder, new THREE.BoxGeometry(0.06, 0.5, 0.012), M.trim, 0, -0.02, 0.03);
      add(holder, new THREE.BoxGeometry(0.4, 0.06, 0.012), M.trim, 0, 0.1, 0.03);
      add(holder, sphere(0.05, 10, 6, 0, TAU, 0, PI / 2), M.steel, 0, 0.06, 0.03, PI / 2);
    }
    api.weapon = kind;
    api.shield = !!shield;
    api.wq = wq;
    api.sq = sq;
    api.modelled = (!kind || !hasModel(kind) || !!object) && (!shield || !!sm);
  }
  if (look.quiver) {
    const q = G(torso, 0.09, 0.3, -0.17);
    q.rotation.set(0.35, 0, -0.35);
    add(q, new THREE.CylinderGeometry(0.055, 0.048, 0.5, 10), M.leather, 0, 0, 0);
    add(q, new THREE.TorusGeometry(0.056, 0.008, 4, 12), M.trim, 0, 0.24, 0, PI / 2);
    for (let k = 0; k < 6; k++) {
      add(
        q,
        new THREE.CylinderGeometry(0.005, 0.005, 0.6, 3),
        wood,
        -0.025 + (k % 3) * 0.025,
        0.1,
        -0.015 + ((k >> 1) & 1) * 0.03,
      );
      add(
        q,
        new THREE.ConeGeometry(0.014, 0.05, 3),
        M.shirt,
        -0.025 + (k % 3) * 0.025,
        0.42,
        -0.015 + ((k >> 1) & 1) * 0.03,
      );
    }
  }

  const api = animate({
    root,
    body,
    hips,
    torso,
    head,
    legs,
    arms,
    skirts,
    cape,
    pistol,
    muzzle,
    allMats,
    marks,
    HIPY,
    blob,
  });
  api.setGear = (kind, shield, wq = 0, sq = 0) => {
    if (kind !== api.weapon || !!shield !== api.shield || (wq | 0) !== (api.wq | 0) || (sq | 0) !== (api.sq | 0)) {
      buildWeapon(kind, shield, wq | 0, sq | 0);
    }
  };
  // swap in the Blender model once it arrives
  onItemModel(() => {
    if (api.modelled === false) buildWeapon(api.weapon, api.shield, api.wq, api.sq);
  });
  const joints = {
    head,
    torso,
    sh_n: arms[0].sh,
    sh_p: arms[1].sh,
    el_n: arms[0].el,
    el_p: arms[1].el,
    hand_n: arms[0].hand,
    hand_p: arms[1].hand,
    knee_n: legs[0].knee,
    knee_p: legs[1].knee,
    ankle_n: legs[0].ankle,
    ankle_p: legs[1].ankle,
    skirt_f: skirts.find(skirt => !skirt.back)?.g,
    skirt_b: skirts.find(skirt => skirt.back)?.g,
  };
  const armour = makeArmour({ head, torso, arms, legs, allMats, joints });
  for (const allMat of allMats) {
    addRim(allMat);
  }
  api.setArmour = ar => {
    armour.set(ar);
    for (const allMat of allMats) {
      addRim(allMat);
    }
  };
  return api;
}

// ================================================================ animation
// A pose is a flat set of joint angles. Locomotion builds the base pose every frame; clips (attacks,
// skills, roll...) are keyframed poses blended on top. Keys: hips (hy height, hx pitch, hw yaw, hz roll),
// torso (tx, ty, tz), head (nx, ny), weapon arm W and off arm O (sx/sy/sz shoulder, ex elbow, wx/wy/wz wrist),
// legs on the weapon side (wl, wk, wa = hip, knee, ankle; wlz splay) and off side (ol, ok, oa, olz),
// whole body (bx pitch with a pivot, by height, bz forward, byaw spin).
const KEYS = [
  'hy',
  'hx',
  'hw',
  'hz',
  'tx',
  'ty',
  'tz',
  'nx',
  'ny',
  'wsx',
  'wsy',
  'wsz',
  'wex',
  'wwx',
  'wwy',
  'wwz',
  'osx',
  'osy',
  'osz',
  'oex',
  'owx',
  'owy',
  'owz',
  'wl',
  'wk',
  'wa',
  'wlz',
  'ol',
  'ok',
  'oa',
  'olz',
  'bx',
  'by',
  'bz',
  'byaw',
  'broll',
];

const zero = () => Object.fromEntries(KEYS.map(key => [key, 0]));

// keyframed clips; times are fractions of the clip's duration. Before the first key the clip fades in,
// after the last key it fades back to the base pose. `trail` is when the weapon leaves a streak.
const CLIPS = {
  slash1: {
    dur: 0.42,
    trail: [0.3, 0.66],
    keys: [
      [
        0.3,
        { wsx: -2.5, wsz: 0.75, wex: -1.5, wwx: -0.4, ty: 0.55, tx: -0.05, hw: 0.15, osx: -0.4, osz: -0.3, oex: -1.2 },
      ],
      [
        0.46,
        {
          wsx: -1.0,
          wsz: -0.55,
          wex: -0.15,
          wwx: 0.2,
          ty: -0.55,
          tx: 0.15,
          hw: -0.25,
          hy: -0.06,
          osx: -0.3,
          osz: -0.2,
          oex: -1.0,
          wl: -0.45,
          wk: 0.35,
          ol: 0.25,
        },
        'in',
      ],
      [
        0.64,
        {
          wsx: -0.5,
          wsz: -0.8,
          wex: -0.3,
          wwx: 0.5,
          ty: -0.7,
          tx: 0.18,
          hw: -0.3,
          hy: -0.07,
          osx: -0.3,
          osz: -0.2,
          oex: -1.0,
          wl: -0.45,
          wk: 0.35,
          ol: 0.25,
        },
      ],
    ],
  },
  slash2: {
    dur: 0.42,
    trail: [0.28, 0.66],
    keys: [
      [
        0.28,
        { wsx: -1.3, wsz: -0.9, wex: -1.7, wwx: -0.6, wwy: 0.5, ty: -0.6, hw: -0.2, tx: 0.05, osx: -0.3, oex: -1.0 },
      ],
      [
        0.46,
        {
          wsx: -1.5,
          wsz: 1.1,
          wex: -0.15,
          wwx: -0.2,
          ty: 0.5,
          hw: 0.2,
          tx: 0.12,
          hy: -0.05,
          ol: -0.35,
          ok: 0.3,
          wl: 0.2,
        },
        'in',
      ],
      [
        0.64,
        {
          wsx: -1.2,
          wsz: 1.4,
          wex: -0.3,
          wwx: 0.2,
          ty: 0.65,
          hw: 0.25,
          tx: 0.12,
          hy: -0.05,
          ol: -0.35,
          ok: 0.3,
          wl: 0.2,
        },
      ],
    ],
  },
  over2: {
    dur: 0.52,
    trail: [0.32, 0.68],
    keys: [
      [0.34, { wsx: -2.9, wsz: 0.3, wex: -1.3, wwx: -0.6, tx: -0.25, ty: 0.35 }],
      [
        0.5,
        {
          wsx: -0.6,
          wsz: -0.2,
          wex: -0.1,
          wwx: 0.4,
          tx: 0.45,
          ty: -0.3,
          hy: -0.14,
          wl: -0.6,
          wk: 0.5,
          ol: 0.3,
          ok: 0.2,
        },
        'in',
      ],
      [
        0.68,
        {
          wsx: -0.2,
          wsz: -0.25,
          wex: -0.2,
          wwx: 0.7,
          tx: 0.5,
          ty: -0.35,
          hy: -0.15,
          wl: -0.6,
          wk: 0.5,
          ol: 0.3,
          ok: 0.2,
        },
      ],
    ],
  },
  sweep2: {
    dur: 0.52,
    trail: [0.3, 0.68],
    keys: [
      [0.32, { wsx: -1.2, wsz: 1.3, wex: -0.6, wwx: -0.4, ty: 0.9, hw: 0.25, tx: 0.05 }],
      [
        0.5,
        { wsx: -1.3, wsz: -0.9, wex: -0.2, wwx: -0.1, ty: -0.9, hw: -0.3, tx: 0.15, hy: -0.1, wl: -0.4, wk: 0.3 },
        'in',
      ],
      [
        0.68,
        { wsx: -1.2, wsz: -1.1, wex: -0.25, wwx: 0.1, ty: -1.05, hw: -0.35, tx: 0.16, hy: -0.1, wl: -0.4, wk: 0.3 },
      ],
    ],
  },
  heavy: {
    dur: 0.6,
    trail: [0.38, 0.72],
    keys: [
      [
        0.38,
        {
          wsx: -3.0,
          wsz: 0.2,
          wex: -1.5,
          wwx: -0.7,
          osx: -0.6,
          osz: -0.6,
          oex: -0.8,
          tx: -0.3,
          ty: 0.3,
          hy: 0.02,
          ol: -0.2,
        },
      ],
      [
        0.52,
        {
          wsx: -0.5,
          wsz: -0.1,
          wex: -0.05,
          wwx: 0.5,
          osx: 0.3,
          osz: -0.5,
          oex: -0.6,
          tx: 0.5,
          ty: -0.25,
          hy: -0.18,
          wl: -0.7,
          wk: 0.6,
          ol: 0.35,
          ok: 0.3,
        },
        'in',
      ],
      [
        0.72,
        {
          wsx: -0.4,
          wsz: -0.1,
          wex: -0.1,
          wwx: 0.6,
          osx: 0.3,
          osz: -0.5,
          oex: -0.6,
          tx: 0.5,
          ty: -0.25,
          hy: -0.18,
          wl: -0.7,
          wk: 0.6,
          ol: 0.35,
          ok: 0.3,
        },
      ],
    ],
  },
  cleave: {
    dur: 0.55,
    trail: [0.3, 0.72],
    keys: [
      [
        0.3,
        {
          wsx: -1.3,
          wsz: 1.45,
          wex: -0.5,
          wwx: -0.3,
          ty: 1.0,
          hw: 0.3,
          tx: 0.05,
          osx: -0.5,
          osz: -0.6,
          oex: -1.0,
          hy: -0.04,
        },
      ],
      [
        0.5,
        {
          wsx: -1.35,
          wsz: -1.0,
          wex: -0.1,
          wwx: -0.1,
          ty: -0.95,
          hw: -0.35,
          tx: 0.15,
          hy: -0.1,
          ol: -0.4,
          ok: 0.35,
          wl: 0.25,
        },
        'in',
      ],
      [
        0.7,
        {
          wsx: -1.2,
          wsz: -1.25,
          wex: -0.2,
          wwx: 0.0,
          ty: -1.1,
          hw: -0.4,
          tx: 0.18,
          hy: -0.1,
          ol: -0.4,
          ok: 0.35,
          wl: 0.25,
        },
      ],
    ],
  },
  slam: {
    dur: 0.6,
    trail: [0.34, 0.6],
    keys: [
      [0.36, { wsx: -3.0, wsz: 0.15, wex: -1.0, wwx: -0.5, tx: -0.3, hy: 0.02, by: 0.12, wl: -0.2, ol: -0.2 }],
      [
        0.5,
        {
          wsx: -0.35,
          wsz: -0.05,
          wex: -0.05,
          wwx: 0.6,
          tx: 0.6,
          hy: -0.3,
          by: 0,
          wl: -0.9,
          wk: 1.2,
          wa: 0.3,
          ol: 0.5,
          ok: 0.9,
          oa: 0.1,
        },
        'in',
      ],
      [
        0.76,
        {
          wsx: -0.35,
          wsz: -0.05,
          wex: -0.05,
          wwx: 0.6,
          tx: 0.6,
          hy: -0.3,
          wl: -0.9,
          wk: 1.2,
          wa: 0.3,
          ol: 0.5,
          ok: 0.9,
          oa: 0.1,
        },
      ],
    ],
  },
  spin: {
    dur: 0.85,
    trail: [0.05, 0.95],
    keys: [
      [
        0.1,
        {
          wsx: -1.45,
          wsz: 1.25,
          wex: -0.1,
          wwx: -0.5,
          osx: -1.2,
          osz: -1.1,
          oex: -0.3,
          tx: 0.1,
          hy: -0.12,
          wk: 0.35,
          ok: 0.35,
          wlz: 0.1,
          olz: -0.1,
        },
      ],
      [
        0.9,
        {
          wsx: -1.45,
          wsz: 1.25,
          wex: -0.1,
          wwx: -0.5,
          osx: -1.2,
          osz: -1.1,
          oex: -0.3,
          tx: 0.1,
          hy: -0.12,
          wk: 0.35,
          ok: 0.35,
          wlz: 0.1,
          olz: -0.1,
        },
      ],
    ],
    fn: (t, P) => {
      P.byaw = smooth(clamp01(t / 0.95)) * TAU * 3;
    },
  },
  cry: {
    dur: 0.75,
    keys: [
      [
        0.2,
        {
          tx: 0.35,
          hy: -0.1,
          wsx: 0.3,
          wsz: 0.2,
          wex: -1.6,
          osx: 0.3,
          osz: -0.2,
          oex: -1.6,
          nx: 0.3,
          wk: 0.3,
          ok: 0.3,
        },
      ],
      [
        0.42,
        {
          tx: -0.35,
          nx: -0.55,
          hy: 0.02,
          wsx: -0.6,
          wsz: 1.3,
          wex: -1.0,
          osx: -0.6,
          osz: -1.3,
          oex: -1.0,
          olz: -0.12,
          wlz: 0.12,
        },
        'in',
      ],
      [
        0.82,
        {
          tx: -0.35,
          nx: -0.55,
          hy: 0.02,
          wsx: -0.6,
          wsz: 1.3,
          wex: -1.0,
          osx: -0.6,
          osz: -1.3,
          oex: -1.0,
          olz: -0.12,
          wlz: 0.12,
        },
      ],
    ],
    fn: (t, P) => {
      if (t > 0.42 && t < 0.82) {
        const s = Math.sin(t * 90) * 0.025;
        P.tx += s;
        P.nx += s;
      }
    },
  },
  leap: {
    dur: 0.5,
    keys: [
      [0.3, { hy: -0.22, tx: 0.45, wsx: 0.7, osx: 0.7, wk: 1.1, ok: 1.1, wl: -0.5, ol: -0.5, wa: 0.5, oa: 0.5 }],
      [
        0.6,
        { hy: 0.05, tx: -0.1, wsx: -2.8, osx: -2.6, wex: -0.6, oex: -0.6, wk: 0.1, ok: 0.2, wl: 0.1, ol: 0.2 },
        'out',
      ],
    ],
  },
  land: {
    dur: 0.5,
    trail: [0.0, 0.2],
    keys: [
      [
        0.1,
        { hy: -0.32, tx: 0.55, wsx: -0.3, wsz: 0, wex: -0.05, wwx: 0.6, wl: -0.9, wk: 1.3, wa: 0.4, ol: 0.4, ok: 1.0 },
        'in',
      ],
      [
        0.45,
        { hy: -0.3, tx: 0.5, wsx: -0.3, wsz: 0, wex: -0.05, wwx: 0.6, wl: -0.9, wk: 1.3, wa: 0.4, ol: 0.4, ok: 1.0 },
      ],
    ],
  },
  bow: {
    dur: 0.5,
    keys: [
      [
        0.2,
        { ty: 0.5, tx: -0.02, hw: 0.2, osx: -1.5, osz: -0.5, oex: -0.05, wsx: -1.45, wsz: -0.75, wex: -0.6, ny: -0.4 },
      ],
      [0.55, { ty: 0.5, tx: -0.02, hw: 0.2, osx: -1.52, osz: -0.5, oex: 0, wsx: -1.5, wsz: -0.4, wex: -2.3, ny: -0.4 }],
      [
        0.62,
        { ty: 0.5, tx: -0.02, hw: 0.2, osx: -1.52, osz: -0.5, oex: 0, wsx: -1.3, wsz: 0.5, wex: -1.3, ny: -0.4 },
        'in',
      ],
      [0.8, { ty: 0.5, tx: -0.02, hw: 0.2, osx: -1.5, osz: -0.5, oex: 0, wsx: -1.3, wsz: 0.5, wex: -1.3, ny: -0.4 }],
    ],
  },
  // kneeling to pick something up off the ground (quest items): hips drop, knees bend, the free hand reaches down
  pickup: {
    dur: 0.75,
    keys: [
      [
        0.3,
        {
          tx: 0.75,
          hy: -0.32,
          wl: -0.95,
          wk: 1.3,
          wa: 0.3,
          ol: 0.55,
          ok: 1.0,
          oa: 0.1,
          osx: -1.2,
          osz: -0.2,
          oex: -0.15,
          wsx: -0.4,
          wex: -0.6,
          nx: 0.3,
        },
        'in',
      ],
      [
        0.62,
        {
          tx: 0.75,
          hy: -0.32,
          wl: -0.95,
          wk: 1.3,
          wa: 0.3,
          ol: 0.55,
          ok: 1.0,
          oa: 0.1,
          osx: -1.0,
          osz: -0.2,
          oex: -1.2,
          wsx: -0.4,
          wex: -0.6,
          nx: 0.2,
        },
      ],
      [0.95, { tx: 0.1, hy: -0.04, wl: -0.1, wk: 0.15, ol: 0.05, ok: 0.1, osx: -0.6, oex: -1.4, wsx: -0.2, wex: -0.3 }],
    ],
  },
  bowUp: {
    dur: 0.55,
    keys: [
      [
        0.2,
        {
          ty: 0.5,
          tx: -0.3,
          hw: 0.2,
          osx: -2.3,
          osz: -0.5,
          oex: -0.05,
          wsx: -2.2,
          wsz: -0.75,
          wex: -0.6,
          ny: -0.4,
          nx: -0.4,
        },
      ],
      [
        0.55,
        {
          ty: 0.5,
          tx: -0.3,
          hw: 0.2,
          osx: -2.3,
          osz: -0.5,
          oex: 0,
          wsx: -2.2,
          wsz: -0.4,
          wex: -2.3,
          ny: -0.4,
          nx: -0.4,
        },
      ],
      [
        0.62,
        {
          ty: 0.5,
          tx: -0.3,
          hw: 0.2,
          osx: -2.3,
          osz: -0.5,
          oex: 0,
          wsx: -2.0,
          wsz: 0.5,
          wex: -1.3,
          ny: -0.4,
          nx: -0.4,
        },
        'in',
      ],
      [
        0.8,
        {
          ty: 0.5,
          tx: -0.3,
          hw: 0.2,
          osx: -2.3,
          osz: -0.5,
          oex: 0,
          wsx: -2.0,
          wsz: 0.5,
          wex: -1.3,
          ny: -0.4,
          nx: -0.4,
        },
      ],
    ],
  },
  focus: {
    dur: 0.7,
    keys: [
      [0.3, { osx: -1.0, osz: -0.3, oex: -0.9, wsx: -1.0, wsz: -0.4, wex: -1.6, nx: 0.35, tx: 0.15, hy: -0.03 }],
      [0.75, { osx: -1.0, osz: -0.3, oex: -0.9, wsx: -1.0, wsz: -0.4, wex: -1.6, nx: 0.35, tx: 0.15, hy: -0.03 }],
    ],
  },
  xbow: {
    dur: 0.45,
    keys: [
      [0.25, { wsx: -1.45, wsz: -0.25, wex: -0.25, osx: -1.5, osz: 0.35, oex: -0.45, tx: -0.02, nx: 0.1, ty: 0.1 }],
      [
        0.4,
        { wsx: -1.75, wsz: -0.25, wex: -0.25, osx: -1.8, osz: 0.35, oex: -0.45, tx: -0.14, nx: 0.0, ty: 0.12 },
        'in',
      ],
      [0.7, { wsx: -1.45, wsz: -0.25, wex: -0.25, osx: -1.5, osz: 0.35, oex: -0.45, tx: -0.02, nx: 0.1, ty: 0.1 }],
    ],
  },
  roll: {
    dur: 0.42,
    keys: [[0.0001, {}]],
    fn: (t, P, w) => {
      const sine = Math.sin(t * PI);
      P.bx = smooth(t) * TAU;
      P.hy = -0.4 * sine;
      P.tx = 1.15 * sine;
      P.wl = P.ol = -2.1 * sine;
      P.wk = P.ok = 2.4 * sine;
      P.wa = P.oa = 0.5 * sine;
      P.nx = 0.7 * sine;
      P.wsx = P.osx = -1.2 * sine;
      P.wex = P.oex = -1.6 * sine;
      P.wsz = 0.2 * sine;
      P.osz = -0.2 * sine;
    },
  },
  shot: {
    dur: 0.7,
    keys: [
      [0.2, { osx: -PI / 2, oex: 0, ty: 0.35 }],
      [0.32, { osx: -PI / 2 - 0.4, oex: 0, ty: 0.35 }, 'in'],
      [0.6, { osx: -PI / 2, oex: 0, ty: 0.35 }],
    ],
  },
};

const EASE = { in: t => t * t * t, out: t => 1 - (1 - t) ** 3, s: smooth };

function sampleClip(C, t, out) {
  const keys = C.keys;
  let w = 1;
  if (t <= keys[0][0]) {
    w = smooth(clamp01(t / keys[0][0]));
    Object.assign(out, keys[0][1]);
  } else if (t >= keys[keys.length - 1][0]) {
    const t0 = keys[keys.length - 1][0];
    w = 1 - smooth(clamp01((t - t0) / Math.max(0.0001, 1 - t0)));
    Object.assign(out, keys[keys.length - 1][1]);
  } else {
    let i = 0;
    while (keys[i + 1][0] < t) {
      i++;
    }
    const [ta, A] = keys[i];
    const [tb, B, ease] = keys[i + 1];
    const k = (EASE[ease] || EASE.s)((t - ta) / (tb - ta));
    for (const key in B) {
      out[key] = lerp(A[key] ?? 0, B[key], k);
    }
    for (const key in A) {
      if (!(key in B)) out[key] = A[key];
    }
  }
  return w;
}

function animate(rig) {
  const { root, body, hips, torso, head, legs, arms, skirts, cape, pistol, muzzle, allMats, marks, HIPY, blob } = rig;
  let sceneRef = null;
  const W = arms[1];
  const O = arms[0];
  const lW = legs[1];
  const lO = legs[0];
  const state = {
    phase: 0,
    idleT: Math.random() * 10,
    speed: 0,
    combat: 0,
    hitT: 0,
    hitK: 0,
    dead: false,
    deadT: 0,
    sit: false,
    lift: 0,
    style: 'melee1',
    clip: null,
    clipT: 0,
    clipDur: 1,
    combo: 0,
    lastYaw: null,
    turn: 0,
    trailT: 0,
    stepSide: 0,
  };
  const P = zero();
  const Q = {};
  // weapon trail: a ribbon from blade base to tip over the last few frames
  const TN = 14;
  const tPos = new Float32Array(TN * 2 * 3);
  const tA = new Float32Array(TN * 2);
  const samples = [];
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
  tGeo.setAttribute('a', new THREE.BufferAttribute(tA, 1));
  const tIdx = [];
  for (let index = 0; index < TN - 1; index++) {
    const a = index * 2;
    tIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  tGeo.setIndex(tIdx);
  const tMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uC: { value: new THREE.Color(1.6, 1.35, 1.0) } },
    vertexShader:
      'attribute float a; varying float vA; void main(){ vA = a; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uC; varying float vA; void main(){ gl_FragColor = vec4(uC * vA, vA); }',
  });
  const trail = new THREE.Mesh(tGeo, tMat);
  trail.frustumCulled = false;
  trail.visible = false;
  trail.renderOrder = 5;
  const vB = new THREE.Vector3();
  const vT = new THREE.Vector3();

  const twoHand = () => api.weapon === 'sword2' || api.weapon === 'hammer';
  const ranged = () => api.weapon === 'bow' || api.weapon === 'crossbow';
  function start(name, dur) {
    const clip = CLIPS[name];
    if (!clip) return false;
    state.clip = clip;
    state.clipName = name;
    state.clipT = 0;
    state.clipDur = dur || clip.dur;
    state.combat = 4;
    return true;
  }

  const api = {
    root,
    body,
    mats: allMats,
    muzzle,
    state,
    weapon: null,
    shield: false,
    swing() {
      if (ranged()) return start('bow');
      const weapon = api.weapon;
      state.combo = (state.combo + 1) % 2;
      if (weapon === 'hammer') {
        start('over2', 0.6);
      } else if (weapon === 'sword2') start(state.combo ? 'over2' : 'sweep2');
      else start(state.combo ? 'slash1' : 'slash2');
    },
    play(name, dur) {
      if (name === 'bow' || name === 'xbow') return start(name, dur);
      if (name === 'slam') return start(dur && dur < 0.45 ? 'land' : 'slam', dur);
      return start(name, dur);
    },
    // skill-specific animation; returns false if this figure has none (caller falls back to swing)
    skill(name) {
      const map = {
        heavy: twoHand() ? 'over2' : 'heavy',
        cleave: twoHand() ? 'sweep2' : 'cleave',
        leap: 'leap',
        land: 'land',
        rain: 'bowUp',
        focus: 'focus',
        power: api.weapon === 'crossbow' ? 'xbow' : 'bow',
      };
      const n = map[name];
      if (!n) return false;
      return start(n, name === 'power' ? 0.7 : name === 'heavy' && twoHand() ? 0.62 : undefined);
    },
    setStyle(st) {
      state.style = st;
    },
    setLift(y) {
      state.lift = y;
    },
    shoot() {
      start('shot');
      pistol.visible = true;
      setTimeout(() => (pistol.visible = false), 700);
    },
    hurt() {
      state.hitT = 0.28;
      state.combat = 4;
    },
    setDead(d) {
      if (d && !state.dead) state.deadT = 0;
      state.dead = d;
    },
    setSit(v) {
      state.sit = v;
    },
    onStep: null,
    update(dt, speed) {
      dt = Math.max(1e-4, Math.min(dt || 0, 0.05)); // a zero-length frame must not divide by zero (turn lean)
      state.speed += (speed - state.speed) * Math.min(1, dt * 8);
      const sp = state.speed;
      const walkW = smooth(clamp01((sp - 0.15) / 0.9));
      const run = smooth(clamp01((sp - 2.2) / 2.0));
      const stride = lerp(1.3, 2.3, run);
      const prevPh = state.phase;
      state.phase += ((sp * dt) / stride) * TAU;
      state.idleT += dt;
      state.combat = Math.max(0, state.combat - dt);
      const phase = state.phase;
      const idleT = state.idleT;
      const cf = smooth(clamp01(state.combat));
      // turning lean from the change of heading
      const yaw = root.rotation.y;
      if (state.lastYaw == null) state.lastYaw = yaw;
      let dy = yaw - state.lastYaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      state.lastYaw = yaw;
      state.turn = lerp(state.turn, clamp01(Math.abs(dy) / dt / 8) * Math.sign(dy), Math.min(1, dt * 6));
      const two = twoHand();
      const rng = ranged();

      // ---------------- base pose
      for (const key of KEYS) {
        P[key] = 0;
      }
      if (state.sit) {
        P.hy = -0.42;
        P.wl = P.ol = -PI / 2;
        P.wk = P.ok = PI / 2;
        P.tx = 0.08 + Math.sin(idleT * 1.1) * 0.02;
        P.osx = -0.7;
        P.osz = 0.1;
        P.oex = -0.9;
        P.wsx = -0.5 + Math.sin(idleT * 0.8) * 0.15;
        P.wex = -1.2;
        P.ny = Math.sin(idleT * 0.5) * 0.4;
        P.nx = Math.sin(idleT * 0.33) * 0.08;
      } else {
        // idle: breathing, a slow weight shift, a look around
        const sine = Math.sin(idleT * 1.7);
        const shift = Math.sin(idleT * 0.45);
        const idle = {
          tx: 0.02 + sine * 0.012,
          hz: shift * 0.03,
          hy: -0.005 + sine * 0.003,
          wlz: 0.05 + shift * 0.02,
          olz: -0.05 + shift * 0.02,
          wk: 0.04 + Math.max(0, shift) * 0.08,
          ok: 0.04 + Math.max(0, -shift) * 0.08,
          ny: Math.sin(idleT * 0.3) * 0.22 + Math.sin(idleT * 0.71) * 0.06,
          nx: Math.sin(idleT * 0.23) * 0.05,
          wsx: 0.05,
          wsz: 0.1 + sine * 0.01,
          wex: -0.3,
          wwx: rng ? 0 : 1.0,
          osx: 0.05,
          osz: -0.1 - sine * 0.01,
          oex: -0.25,
        };
        if (two && !rng) {
          Object.assign(idle, { wsx: -0.25, wsz: 0.05, wex: -0.9, wwx: 1.3, osx: -0.35, osz: 0.45, oex: -0.9 });
        }
        if (api.weapon === 'crossbow') {
          Object.assign(idle, { wsx: -0.2, wex: -1.3, wwx: 0.2, osx: -0.35, osz: 0.3, oex: -1.1 });
        }
        // combat stance: knees bent, weapon up, shield forward
        const stance = {
          tx: 0.1,
          hy: -0.06,
          wk: 0.3,
          ok: 0.3,
          wl: -0.15,
          ol: 0.12,
          wa: 0.15,
          oa: -0.05,
          wlz: 0.08,
          olz: -0.08,
          ty: api.shield ? -0.2 : 0.1,
          nx: 0.05,
          wsx: -0.65,
          wsz: 0.25,
          wex: -1.2,
          wwx: -0.25,
          osx: api.shield ? -0.75 : -0.3,
          osz: api.shield ? -0.2 : -0.25,
          oex: api.shield ? -1.6 : -0.8,
          owz: api.shield ? 0.4 : 0,
        };
        if (two) {
          Object.assign(stance, {
            wsx: -0.75,
            wsz: -0.1,
            wex: -1.1,
            wwx: -0.3,
            osx: -0.8,
            osz: 0.35,
            oex: -1.15,
            ty: 0.25,
          });
        }
        if (rng) {
          Object.assign(stance, {
            wsx: -0.1,
            wsz: 0.1,
            wex: -0.7,
            wwx: 0,
            osx: -0.35,
            osz: -0.15,
            oex: -0.4,
            ty: 0.15,
          });
        }
        if (api.weapon === 'crossbow') {
          Object.assign(stance, { wsx: -0.6, wex: -1.2, osx: -0.75, osz: 0.35, oex: -1.0 });
        }
        for (const key in idle) {
          P[key] += idle[key] * (1 - cf);
        }
        for (const key in stance) {
          P[key] += stance[key] * cf;
        }
        // locomotion, stride-matched so the feet don't slide
        if (walkW > 0.001) {
          const sine = Math.sin(phase);
          const cosine = Math.cos(phase);
          const w = walkW;
          const amp = lerp(0.42, 0.72, run);
          const kSwing = lerp(0.95, 1.75, run);
          const kPlant = lerp(0.12, 0.35, run);
          const leg = sgn => {
            const ss = sine * sgn;
            const cc = cosine * sgn;
            const hip = -ss * amp;
            const knee = Math.max(0, cc) * kSwing + kPlant * (1 - Math.abs(ss)) * 0.5 + run * 0.25;
            return [hip, knee, -(hip + knee) * 0.65 + Math.max(0, -cc) * ss * 0.3 * sgn];
          };
          const [h0, k0, a0] = leg(1);
          const [h1, k1, a1] = leg(-1);
          const mix = (k, v) => {
            P[k] = lerp(P[k], v, w);
          };
          mix('wl', h0);
          mix('wk', k0);
          mix('wa', a0);
          mix('ol', h1);
          mix('ok', k1);
          mix('oa', a1);
          mix('wlz', 0.02);
          mix('olz', -0.02);
          const bob = lerp(0.028, 0.05, run);
          P.hy = lerp(
            P.hy,
            -0.02 -
              run * 0.05 +
              (run > 0.5 ? Math.abs(sine) * bob - bob * 0.5 : (1 - Math.abs(sine)) * bob - bob * 0.5),
            w,
          );
          mix('hw', sine * lerp(0.12, 0.18, run));
          mix('hz', cosine * 0.035 * (1 - run));
          P.tx = lerp(P.tx, 0.05 + run * 0.24 + cf * 0.05, w);
          P.ty = lerp(P.ty, -sine * lerp(0.14, 0.2, run) + (cf ? P.ty : 0), w);
          P.ny = lerp(P.ny, sine * 0.1, w);
          P.nx = lerp(P.nx, -run * 0.12, w);
          const armAmp = lerp(0.45, 0.8, run);
          const elb = lerp(-0.3, -1.4, run);
          let wArm;
          if (two || api.weapon === 'crossbow') {
            wArm = 0.25;
          } else if (rng) {
            wArm = 1;
          } else {
            wArm = 0.7;
          }
          P.osx = lerp(P.osx, -sine * armAmp * (api.shield && cf > 0.5 ? 0.3 : 1) + (cf ? P.osx * 0.6 : 0), w);
          P.oex = lerp(P.oex, elb - Math.max(0, -sine) * 0.4 + (cf ? P.oex * 0.4 : 0), w);
          P.wsx = lerp(P.wsx, sine * armAmp * wArm + (two ? -0.3 : 0) + (cf ? P.wsx * 0.6 : 0), w);
          P.wex = lerp(P.wex, elb - Math.max(0, sine) * 0.4 + (two ? -0.6 : 0) + (cf ? P.wex * 0.4 : 0), w);
          // footstep events (for dust)
          if (api.onStep && run > 0.3 && Math.floor(prevPh / PI) !== Math.floor(phase / PI)) {
            state.stepSide ^= 1;
            api.onStep(state.stepSide);
          }
        }
        P.broll = -state.turn * 0.12 * clamp01(sp / 3);
      }

      // ---------------- clip on top
      let trailOn = false;
      if (state.clip) {
        state.clipT += dt / state.clipDur;
        const t = Math.min(1, state.clipT);
        const clip = state.clip;
        for (const key in Q) {
          delete Q[key];
        }
        const w = sampleClip(clip, t, Q);
        if (two) {
          for (const [o, s] of [
            ['osx', 'wsx'],
            ['oex', 'wex'],
          ]) {
            if (!(o in Q) && s in Q) Q[o] = Q[s] * (o === 'oex' ? 1 : 0.95) - (o === 'oex' ? 0.25 : 0);
          }
          if (!('osz' in Q) && 'wsz' in Q) Q.osz = Q.wsz + 0.45;
        }
        for (const key in Q) {
          P[key] = lerp(P[key], Q[key], w);
        }
        if (clip.fn) clip.fn(t, P, w);
        if (clip.trail && t >= clip.trail[0] && t <= clip.trail[1]) trailOn = true;
        if (state.clipT >= 1) state.clip = null;
      }
      // airborne (leap): tucked with the weapon raised, weighted by height
      if (state.lift > 0.02) {
        const a = clamp01(state.lift * 2.5);
        const air = {
          tx: 0.25,
          hy: 0.02,
          wsx: -2.9,
          wex: -1.2,
          wwx: -0.4,
          osx: -2.4,
          oex: -0.8,
          wl: -1.0,
          wk: 1.5,
          ol: -0.5,
          ok: 1.2,
          wa: 0.3,
          oa: 0.3,
        };
        for (const key in air) {
          P[key] = lerp(P[key], air[key], a);
        }
      }
      // hit reaction: a sharp flinch back that eases out
      if (state.hitT > 0) {
        state.hitT -= dt;
        const sine = Math.sin(clamp01(state.hitT / 0.28) * PI);
        P.tx -= 0.3 * sine;
        P.nx -= 0.35 * sine;
        P.hy -= 0.03 * sine;
        P.wsx += 0.25 * sine;
        P.osx += 0.25 * sine;
        P.ty += 0.15 * sine;
        for (const allMat of allMats) {
          allMat.emissive?.setRGB(state.hitT * 3, state.hitT * 0.3, 0);
        }
        if (state.hitT <= 0) {
          for (const allMat of allMats) {
            allMat.emissive?.setRGB(0, 0, 0);
          }
        }
      }
      // death: stagger, knees buckle, fall back
      if (state.dead) {
        state.deadT = Math.min(1, state.deadT + dt * 1.6);
        const deadT = state.deadT;
        const stag = smooth(clamp01(deadT / 0.25));
        const buck = smooth(clamp01((deadT - 0.15) / 0.35));
        const fall = EASE.in(clamp01((deadT - 0.35) / 0.55));
        Object.assign(P, {
          tx: -0.3 * stag + 0.4 * buck - 0.5 * fall,
          nx: -0.4 * stag + 0.3 * buck,
          hy: -0.45 * buck * (1 - fall) - 0.1 * fall,
          wk: 1.4 * buck * (1 - fall * 0.7),
          ok: 1.6 * buck * (1 - fall * 0.7),
          wl: -0.6 * buck * (1 - fall),
          ol: -0.4 * buck * (1 - fall),
          wsx: -0.6 * stag - 2.2 * fall,
          osx: -0.4 * stag - 2.4 * fall,
          wsz: 0.6 * fall,
          osz: -0.7 * fall,
          wex: -0.3,
          oex: -0.4,
          by: 0.1 * fall,
          bx: -1.45 * fall,
          ty: 0.2 * stag,
        });
        P.bx += Math.sin(clamp01((deadT - 0.9) / 0.1) * PI) * 0.05; // small bounce
      }
      if (state.lift) P.by += state.lift;

      // ---------------- write the pose to the joints
      hips.position.y = HIPY + P.hy;
      hips.rotation.set(P.hx, P.hw, P.hz);
      torso.rotation.set(P.tx, P.ty, P.tz);
      head.rotation.set(P.nx, P.ny, 0);
      W.sh.rotation.set(P.wsx, P.wsy, P.wsz);
      W.el.rotation.set(P.wex, 0, 0);
      W.hand.rotation.set(P.wwx, P.wwy, P.wwz);
      O.sh.rotation.set(P.osx, P.osy, P.osz);
      O.el.rotation.set(P.oex, 0, 0);
      O.hand.rotation.set(P.owx, P.owy, P.owz);
      lW.hip.rotation.set(P.wl, 0, P.wlz);
      lW.knee.rotation.x = P.wk;
      lW.ankle.rotation.x = P.wa;
      lO.hip.rotation.set(P.ol, 0, P.olz);
      lO.knee.rotation.x = P.ok;
      lO.ankle.rotation.x = P.oa;
      const pv = state.dead ? 0 : 0.36; // roll pivots around the curled-up body, death around the feet
      body.rotation.set(P.bx, P.byaw, P.broll);
      body.position.set(0, P.by + pv - pv * Math.cos(P.bx), P.bz - pv * Math.sin(P.bx));
      // skirt panels follow the legs so they never cut through them
      for (const skirt of skirts) {
        const fwd = Math.min(P.wl, P.ol);
        const back = Math.max(P.wl, P.ol);
        skirt.g.rotation.x = skirt.back ? Math.max(0, back) * 0.75 + 0.03 : Math.min(0, fwd) * 0.8 - 0.02 - run * 0.1;
      }
      // cape
      if (cape) {
        const legBack = Math.max(0, P.wl, P.ol);
        const tilt = P.tx + P.hx + (state.dead ? P.bx : 0);
        const target = 0.08 + clamp01(sp / 5.5) * 0.85 + (state.lift > 0.02 ? 0.6 : 0);
        cape.va += ((target - cape.a) * 30 - cape.va * 7) * dt;
        cape.a += cape.va * dt;
        const { pos, cols, rows, len } = cape;
        const seg = len / (rows - 1);
        let y = 0;
        let z = 0;
        for (let r = 0; r < rows; r++) {
          const f = r / (rows - 1);
          let ang =
            0.06 +
            cape.a * Math.pow(f, 1.25) +
            Math.sin(idleT * 6.5 + r * 0.9) * (0.02 + sp * 0.012) * f -
            tilt * Math.min(1, f * 3);
          ang = Math.max(ang, legBack * 0.55 * f + 0.05 * f);
          if (r > 0) {
            y -= Math.cos(ang) * seg;
            z -= Math.sin(ang) * seg;
          }
          const wdt = lerp(cape.w0, cape.w1, f);
          for (let c = 0; c < cols; c++) {
            const u = c / (cols - 1) - 0.5;
            const i = (r * cols + c) * 3;
            pos[i] = u * wdt;
            pos[i + 1] = y;
            pos[i + 2] =
              z - (1 - (u * 2) ** 2) * 0.035 * (0.4 + f) + Math.sin(idleT * 4 + c + r) * 0.006 * f * (1 + sp * 0.3);
          }
        }
        cape.geo.attributes.position.needsUpdate = true;
        cape.geo.computeVertexNormals();
      }
      // contact shadow shrinks and fades while airborne or lying down
      if (blob) {
        const up = state.lift + Math.max(0, P.by) * 0.5;
        blob.scale.setScalar(0.95 * Math.max(0.45, 1 - up * 0.35));
        blob.material.opacity = 0.6 * Math.max(0.3, 1 - up * 0.4);
        blob.position.z = state.dead ? -0.45 * clamp01(state.deadT * 1.5) : 0;
      }
      if (!sceneRef) {
        let s = root;
        while (s.parent) {
          s = s.parent;
        }
        if (s.isScene) {
          sceneRef = s;
          (s.userData.noAO ||= []).push(blob, trail);
        }
      }
      // weapon trail
      state.trailT = trailOn ? 0.12 : Math.max(0, state.trailT - dt);
      if (marks.on && (trailOn || samples.length)) {
        if (!trail.parent && sceneRef) sceneRef.add(trail);
        if (trailOn) {
          marks.base.getWorldPosition(vB);
          marks.tip.getWorldPosition(vT);
          samples.unshift([vB.clone(), vT.clone(), 1]);
        }
        for (const sample of samples) {
          sample[2] -= dt * (trailOn ? 3 : 7);
        }
        while (samples.length > TN || (samples.length && samples[samples.length - 1][2] <= 0)) {
          samples.pop();
        }
        const n = samples.length;
        for (let index = 0; index < TN; index++) {
          const sample = samples[Math.min(index, n - 1)];
          if (!sample) break;
          tPos.set([sample[0].x, sample[0].y, sample[0].z], index * 6);
          tPos.set([sample[1].x, sample[1].y, sample[1].z], index * 6 + 3);
          const a = index < n ? Math.max(0, sample[2]) * (1 - index / TN) : 0;
          tA[index * 2] = a * 0.12;
          tA[index * 2 + 1] = a * 0.95;
        }
        trail.visible = n > 1 && root.visible !== false;
        tGeo.attributes.position.needsUpdate = true;
        tGeo.attributes.a.needsUpdate = true;
      } else {
        trail.visible = false;
      }
    },
  };
  return api;
}
