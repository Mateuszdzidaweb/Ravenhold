// Dark fantasy player archer made with Meshy (public/models/player_archer.glb): a skinned body with
// motion-captured clips from Meshy's library. Same interface as the procedural hero (hero.js), so the
// game drives it the same way: swing / play / skill / hurt / setDead / setGear / update.
// The library clips are long (a full "Archery Shot" is 5 s), so each game move plays a trimmed piece
// of one, rescaled so the string is released when the game fires the arrow (220 ms after the event).
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { createCapeMotion } from './sentinel-cape.js';
import { createForgeGlints } from './forge-glints.js';
import { MODELS, gltfLoader } from './models.js';
import { addRim } from './hero/rim-light.js';
import { dressBow, BOW_T } from './bow-look.js';
import { ARCHER_TIER_MODELS } from '../../shared/gear-models.js';
import { itemModel, variantOfCode, tierOfCode, hasModel, onItemModel } from './item-models.js';
import { makeArmour } from './armour.js';
import { fitArmourJoints } from './meshy-armour.js';
import { attachArmourDetails, removeArmour } from './armour-details.js';
import { LOOKS } from './looks.js';

const PI = Math.PI;
export const MESHY_HEROES = { archer: 'player_archer' };

// pieces of the library clips: [clip, from s, to s]
const SEG = {
  draw: ['shot2', 0.55, 1.0], // arrow from the waist up to full draw
  hold: ['multi', 0.0, 0.5], // holding at full draw
  release: ['shot', 3.9, 4.65], // string hand drops away after the shot
  powerDraw: ['power', 3.3, 4.3], // the slow, heavy last part of a deep draw
  powerRelease: ['power', 6.75, 7.6],
  quiver: ['shot', 0.3, 1.1], // reaching back over the shoulder for an arrow
  rainUp: ['rain', 1.45, 2.55], // both arms thrown up at the sky
  focus: ['rain', 0.55, 1.45], // crouched, gathering
  nova: ['rain', 0.3, 0.75], // arms thrown up, then slammed down into a crouch (Frost Nova)
  // the dodge roll: the clip from the dive (its first 0.45 s are a run-up, which looked like gliding upright at the
  // roll's speed) to the bottom of the roll, timed to the roll's movement; then rising to one knee, which is cut short
  // if he runs off (cutRoll). It used to be one 0.1-1.75 s piece over 0.76 s, so he crouched and knelt for half a
  // second after the roll had ended, gliding along if he moved on
  roll: ['roll', 0.45, 1.05],
  rise: ['roll', 1.05, 1.5],
  // everyday moments (Meshy library clips added): picking up loot (the bend and grab of #276; the rest of it is
  // standing), a fist pump on a level (#403), talking with open hands to traders and quest givers (#313), and two ways
  // of breathing and looking round while he stands about (#336, #338)
  pickup: ['pickup', 0.5, 2.6],
  cheer: ['cheer', 0.0, 1.5],
  talk: ['talk', 0.2, 2.8],
  fidget: ['fidget', 0.0, 5.5],
  fidget2: ['fidget2', 0.0, 4.5],
  hit: ['hit', 0.0, 1.25],
  drink: ['drink', 2.0, 4.8],
  // the Frost skills' own casts (Meshy library clips added)
  // Frost Nova: fist raised, then driven into the ground (the burst at about a third of the way)
  slam: ['slam', 1.1, 2.7],
  sweep: ['sweep', 0.0, 1.04], // Frost Ward: arms flung out and up, then a crouch as the dome closes over him
  throwT: ['throw', 0.3, 1.9], // Frost Trap: a crouch and a throw along the ground (release about 60% in)
  hurl: ['hurl', 2.4, 4.4], // Blizzard: both arms hurl the orb at the sky (halfway in)
  // the Lightning skills' own casts (Meshy library clips added better lightning skill animations; picked from the
  // library's preview GIFs). Measured on the skeleton: the javelin's throwing hand passes straight ahead about 0.58 s
  // in (0.38 rad to his right, so AIM_YAW turns him back); the push has both arms out straight ahead at 1.1 s; the
  // summon's right hand is straight up 0.8-1.0 s in, his chest turned 0.4 rad right
  rodThrow: ['javelin', 0.1, 1.3], // Storm Rod: arm cocked back, a lunge and an overhand throw (release 40% in)
  orbPush: ['push', 0.45, 1.6], // Ball Lightning: hands drawn in, then a lunge pushing both out (arms out 57% in)
  stormCall: ['summon', 0.15, 1.3], // Stormcaller: the right hand thrust up at the sky (top about 60% in)
};

// bones that make up the upper body: shots play on these alone while walking, so the legs keep stepping
const UPPER =
  /^(Spine|Spine01|Spine02|neck|Head|head_end|headfront|LeftShoulder|LeftArm|LeftForeArm|LeftHand|RightShoulder|RightArm|RightForeArm|RightHand)\./;

// Meshy's archery clips stand side-on and aim off the left shoulder: how far to turn so the shot points ahead
const AIM_YAW = { bow: -1.43, aim: -1.45, power: -0.9, rain: -0.5, rod: 0.38, orb: 0, storm: 0.4, barrage: -1.43 };
// moments that aren't fighting: they don't take the bow off his back or put him in his combat stance, and they stop as
// soon as he walks off (their legs would otherwise stand still under him)
const AMBIENT = new Set(['pickup', 'cheer', 'talk', 'fidget']);
// Bending for an item: the server stops the walk as he takes it (shared/sim.js), so the clip plays with the whole body
// and is given time to come to a halt before a step cuts it short.
const STOP_TO_PLAY = new Set(['pickup']);
const SETTLE_TIME = 0.45; // s a STOP_TO_PLAY clip runs before walking on ends it (the others: 0.1)
const walkOffAfter = kind => (STOP_TO_PLAY.has(kind) ? SETTLE_TIME : 0.1);
// s standing still out of a fight before he breathes and looks round (each time a new wait in this range)
const FIDGET_AFTER = [9, 16];
const SPINE = ['Spine02', 'Spine01', 'Spine'];
// three.js averages overlapping clips by weight: a heavy weight lets a move override the loop beneath it
// (on the bones it animates; while walking, shots animate only the upper body so the legs keep the walk)
const ONESHOT_W = 40;

const STRING_MAT = new THREE.LineBasicMaterial({ color: 0xcfc6b0 });

// On/off for the archer's fitted, skinned armour pieces and for hiding his body under them. (Both were briefly off
// while a Chrome GPU crash was traced; the cause was elsewhere: blurred ground-mask drawing in world.js.)
export const FITTED_ARMOUR = true;
export const HIDE_UNDER_ARMOUR = true;
const ARCHER_SLOTS = ['helmet', 'body', 'gloves', 'boots', 'legs'];
const pieceLoader = gltfLoader();
const pieceCache = new Map();
let pieceIndex = null;

const archerIndex = () =>
  (pieceIndex ||= !FITTED_ARMOUR
    ? Promise.resolve({})
    : fetch('/models/archer/index.json', { cache: 'no-cache' })
        .then(response => (response.ok ? response.json() : {}))
        .catch(() => ({})));

const archerPiece = (key, v) => {
  if (!pieceCache.has(key)) {
    pieceCache.set(
      key,
      pieceLoader
        .loadAsync(`/models/archer/${key}.glb${v ? '?v=' + v : ''}`)
        .then(g => g.scene)
        .catch(() => null),
    );
  }
  return pieceCache.get(key);
};

const prepared = new WeakMap();

// trimmed clips are shared by every archer on screen
function prepare(m) {
  if (prepared.has(m)) return prepared.get(m);
  const src = Object.fromEntries(m.gltf.animations.map(animation => [animation.name, animation]));
  // the roll and the fall travel across the floor; the game moves the player itself, so keep the hips in place
  for (const n of ['roll', 'death']) {
    const track = src[n]?.tracks.find(track => track.name === 'Hips.position');
    if (!track) continue;
    const v = track.values;
    for (let index = 3; index < v.length; index += 3) {
      v[index] = v[0];
      v[index + 2] = v[2];
    }
  }
  const sub = (name, [clip, a, b], upper) => {
    const c = src[clip];
    if (!c) return null;
    const s = THREE.AnimationUtils.subclip(c, name, Math.round(a * 30), Math.round(b * 30), 30);
    if (upper) s.tracks = s.tracks.filter(track => UPPER.test(track.name));
    return s;
  };
  const P = { full: {}, upper: {}, src, hands: {} };
  for (const [key, value] of Object.entries(SEG)) {
    P.full[key] = sub(key, value, false);
    P.upper[key] = sub(key + '_u', value, true);
  }
  // close his hands (once: every archer on screen shares this geometry)
  const skinned = [];
  m.gltf.scene.updateMatrixWorld(true);
  m.gltf.scene.traverse(part => {
    if (part.isSkinnedMesh) skinned.push(part);
  });
  for (const name of Object.keys(CURL)) {
    const bone = skinned[0]?.skeleton.bones.find(bone => bone.name === name);
    if (!bone) continue;
    const unit = new THREE.Vector3().setFromMatrixScale(bone.matrixWorld).x * m.scale; // metres per bone unit
    let best = null;
    for (const sm of skinned) {
      const hv = handVerts(sm, bone);
      if (hv && (!best || hv.verts.length > best.verts.length)) best = hv;
    }
    if (!best || best.verts.length < 60) continue;
    const fr = (P.hands[name] = handFrame(best.verts, unit));
    for (const sm of skinned) {
      curlFingers(sm, bone, fr, CURL[name]);
    }
  }
  prepared.set(m, P);
  return P;
}

// ---- hands. Meshy's archer has no finger bones: his hands are open in every clip, so a bow across the palm looked
// like it floated there. Once per model the fingers are bent round in the bind pose (a fist on the bow hand, half
// closed on the string hand), and the weapon sits in the hollow of the fist (fistPose). The hand's frame is read off
// the mesh itself: Y runs down the fingers (the bone's axis), K along the row of fingers towards the thumb, P out of
// the palm (the way the fingertips already curl). Worn gloves are bent the same way when they're put on.
// bend radius of the fingers, metres
export const CURL = { LeftHand: 0.032, RightHand: 0.055 };
const THUMB = 0.035; // a vertex this far out of the palm (m) is the thumb: left alone

// a skinned mesh's vertices that the bone moves, in the bone's bind frame
function handVerts(mesh, bone) {
  const skeleton = mesh.skeleton;
  const bi = skeleton.bones.indexOf(bone);
  if (bi < 0) return null;
  const M = new THREE.Matrix4().multiplyMatrices(skeleton.boneInverses[bi], mesh.bindMatrix);
  const geometry = mesh.geometry;
  const pos = geometry.attributes.position;
  const skinIndex = geometry.attributes.skinIndex;
  const skinWeight = geometry.attributes.skinWeight;
  const verts = [];
  const v = new THREE.Vector3();
  for (let index = 0; index < pos.count; index++) {
    let w = 0;
    for (let k = 0; k < 4; k++) {
      if (skinIndex.getComponent(index, k) === bi) w += skinWeight.getComponent(index, k);
    }
    if (w >= 0.5) {
      verts.push({ i: index, p: v.fromBufferAttribute(pos, index).applyMatrix4(M).clone() });
    }
  }
  return { M, verts };
}

function handFrame(verts, unit) {
  let ymax = -Infinity;
  for (const vertex of verts) {
    ymax = Math.max(ymax, vertex.p.y);
  }
  const band = (a, b) => verts.filter(vertex => vertex.p.y > ymax - a / unit && vertex.p.y <= ymax - b / unit);
  const mean = (vs, f) => vs.reduce((s, v) => s + f(v.p), 0) / Math.max(1, vs.length);
  // the fingers' row: the long axis of the fingertips' spread (the thumb ends lower down)
  const tip = band(0.065, 0.035);
  const cx = mean(tip, p => p.x);
  const cz = mean(tip, p => p.z);
  let sxx = 0;
  let szz = 0;
  let sxz = 0;
  for (const { p } of tip) {
    sxx += (p.x - cx) ** 2;
    szz += (p.z - cz) ** 2;
    sxz += (p.x - cx) * (p.z - cz);
  }
  const th = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  const K = new THREE.Vector3(Math.cos(th), 0, Math.sin(th));
  const Pn = new THREE.Vector3(-K.z, 0, K.x);
  const F = new THREE.Vector3(cx, 0, cz);
  const rel = (p, a) => (p.x - F.x) * a.x + (p.z - F.z) * a.z;
  // P points the way the very tips bend; K points at the thumb
  const end = band(0.035, 0);
  if (mean(end, p => rel(p, Pn)) - mean(tip, p => rel(p, Pn)) < 0) Pn.negate();
  const y0 = ymax - 0.105 / unit;
  const thumb = verts.filter(
    vertex => vertex.p.y > y0 - 0.05 / unit && vertex.p.y < y0 + 0.05 / unit && rel(vertex.p, Pn) > THUMB / unit,
  );
  if (thumb.length && mean(thumb, p => rel(p, K)) < 0) K.negate();
  return { K, P: Pn, F, y0, unit };
}

function curlFingers(mesh, bone, fr, r) {
  const geometry = mesh.geometry;
  geometry.userData.curled ||= {};
  if (geometry.userData.curled[bone.name]) return;
  geometry.userData.curled[bone.name] = true;
  const hv = handVerts(mesh, bone);
  if (!hv) return;
  const { K, P: Pn, F, y0, unit } = fr;
  const R = r / unit;
  const Minv = hv.M.clone().invert();
  const rot = new THREE.Matrix3().setFromMatrix4(hv.M);
  const rotInv = new THREE.Matrix3().setFromMatrix4(Minv);
  const pos = geometry.attributes.position;
  const attrs = [geometry.attributes.normal, geometry.attributes.tangent].filter(Boolean);
  // bend axis: turns Y towards P
  const Cx = F.x + Pn.x * R;
  const Cz = F.z + Pn.z * R;
  const A = new THREE.Vector3(Pn.z, 0, -Pn.x);
  const rotation = new THREE.Quaternion();
  const n = new THREE.Vector3();
  const out = new THREE.Vector3();
  for (const { i, p } of hv.verts) {
    const u = p.y - y0;
    if (u <= 0) continue;
    const d = (p.x - F.x) * Pn.x + (p.z - F.z) * Pn.z;
    if (d > THUMB / unit && u < 0.05 / unit) continue;
    const k = (p.x - F.x) * K.x + (p.z - F.z) * K.z;
    const rho = R - d;
    const phi = Math.min(u / R, 3.4);
    const extra = u - R * phi;
    const cosine = Math.cos(phi);
    const sine = Math.sin(phi);
    out.set(
      Cx - Pn.x * rho * cosine + K.x * k + Pn.x * extra * sine,
      y0 + rho * sine + extra * cosine,
      Cz - Pn.z * rho * cosine + K.z * k + Pn.z * extra * sine,
    );
    pos.setXYZ(i, ...out.applyMatrix4(Minv).toArray());
    rotation.setFromAxisAngle(A, phi);
    for (const attr of attrs) {
      n.fromBufferAttribute(attr, i).applyMatrix3(rot).applyQuaternion(rotation).applyMatrix3(rotInv).normalize();
      attr.setXYZ(i, n.x, n.y, n.z);
    }
  }
  pos.needsUpdate = true;
  for (const attr of attrs) {
    attr.needsUpdate = true;
  }
  geometry.computeBoundingSphere?.();
  geometry.boundingBox = null;
}

// where a weapon sits in the closed left hand: the bow's stave stands in the hollow of the fist along the fingers' row,
// string towards the palm side (the archer); a crossbow hangs by its grip through the fist, stock resting on the index
// finger
function fistPose(fr, kind) {
  const { K, P: Pn, F, y0, unit } = fr;
  const Y = new THREE.Vector3(0, 1, 0);
  const C = new THREE.Vector3(F.x, y0, F.z).multiplyScalar(unit).addScaledVector(Pn, CURL.LeftHand);
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const e3 = new THREE.Vector3();
  const pos = C.clone();
  const tweak = kind === 'crossbow' ? XBOW_TWEAK : BOW_TWEAK;
  if (kind === 'crossbow') {
    e2.copy(Y);
    e3.copy(K).negate();
    e1.crossVectors(e2, e3);
    pos.addScaledVector(Y, 0.03).addScaledVector(K, 0.04);
  } else {
    e2.copy(K);
    e1.copy(Pn);
    e3.crossVectors(e1, e2);
  }
  pos.addScaledVector(Pn, tweak[0]).addScaledVector(Y, tweak[1]).addScaledVector(K, tweak[2]);
  return { pos, quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(e1, e2, e3)) };
}

// ---- the four looks: his shirt, sleeves and shoulder mantle (the grey-blue cloth in the texture) take the
// look's coat colour; skin, leather, hair and trousers keep their own. Cloth is picked out in the shader by
// colour: low saturation and not too dark.
const CLOTH_LUM = 0.066; // average brightness of that cloth (linear), kept so the folds still read

function clothTint(hex) {
  if (hex == null) return null;
  const colour = new THREE.Color(hex);
  const l = colour.r * 0.2126 + colour.g * 0.7152 + colour.b * 0.0722;
  colour.multiplyScalar(CLOTH_LUM / Math.max(l, 1e-3)); // same brightness as the cloth it replaces
  // a touch greyer: dyed wool, not paint
  const g = CLOTH_LUM;
  colour.lerp(new THREE.Color(g, g, g), 0.2);
  return colour;
}

function tintCloth(material, tint) {
  if (!tint) return material;
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, r) => {
    prev?.call(material, shader, r);
    shader.uniforms.uClothTint = { value: tint };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uClothTint;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        { vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
          float sat = (mx - mn) / max(mx, 1e-4), lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
          float k = (1.0 - smoothstep(0.32, 0.45, sat)) * smoothstep(0.03, 0.045, lum) * smoothstep(-0.01, 0.01, c.b - c.r);
          diffuseColor.rgb = mix(c, uClothTint * (lum / ${CLOTH_LUM.toFixed(3)}), k); }`,
      );
  };
  const key = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => (key ? key() : '') + '|cloth';
  return material;
}

// ---- the look pass. Meshy's relief
// maps on the archer and his armour are nearly blank (a spread of 1-3 in 255), so he read flat; and its hood textures
// carry near-black patches and near-white bits (which bloomed into a glowing tip). Now each of his materials:
//  - takes its colour texture as a bump map too: three.js works the relief out from it per pixel, so seams, straps,
//    folds and quilting stand out under the light (the blank normal map is dropped: one texture fewer to sample);
//  - runs its colours through a curve: a touch more saturation, the near-black patches lifted, the near-white kept from
//    blooming (a soft knee), so the hoods read as cloth and he stands out from the ground.
// Applied after the look's cloth tint (it picks cloth out by colour). Cost: a few lines per pixel of the hero only.
// floor: the darkest a texel may be (linear), raised keeping its hue; hoods get more (their painted patches)
export const POLISH = { bump: 2.2, sat: 1.14, floor: 0.012, hoodFloor: 0.032, knee: 0.36, soft: 1.8 };

function polish(material, floor = POLISH.floor) {
  if (!material || material.userData.polish || !material.map) return material;
  material.userData.polish = true;
  material.normalMap = null;
  material.bumpMap = material.map;
  material.bumpScale = POLISH.bump;
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, r) => {
    prev?.call(material, shader, r);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `{ vec3 c = diffuseColor.rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = max(mix(vec3(l), c, ${POLISH.sat.toFixed(2)}), 0.0);
        float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = l2 > 1e-4 ? c * max(1.0, min(4.0, ${floor.toFixed(
          3,
        )} / l2)) : vec3(${(floor * 0.8).toFixed(3)}, ${(floor * 0.9).toFixed(3)}, ${floor.toFixed(
        3,
      )});   // the darkest patches raised to the floor, keeping their hue
        c = c / (1.0 + max(c - ${POLISH.knee.toFixed(2)}, 0.0) * ${POLISH.soft.toFixed(1)});
        diffuseColor.rgb = c; }
      #include <color_fragment>`,
    );
  };
  const key = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => (key ? key() : '') + '|polish' + floor;
  material.needsUpdate = true;
  return material;
}

const ARMOUR_DYES = [
  [0.94, 0.75, 0.55],
  [0.78, 1.05, 0.84],
  [0.65, 0.88, 1.35],
  [1.28, 0.58, 0.49],
  [0.74, 0.68, 0.96],
];

const ARMOUR_TRIM = [
  [0.86, 0.68, 0.49],
  [0.93, 1.08, 1.18],
  [1.6, 1.05, 0.43],
  [1.65, 0.62, 0.31],
];

function finishArmour(material, code) {
  const rarity = (code - 1) % 4;
  const tier = Math.min(ARMOUR_DYES.length - 1, Math.floor((code - 1) / 4));
  material.bumpScale = 0.48;
  material.side = THREE.DoubleSide;
  material.emissiveMap = null;
  material.emissive?.setRGB(0, 0, 0);
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => previousKey() + '|armourFinish';
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.armourDye = { value: new THREE.Color(...ARMOUR_DYES[tier]) };
    shader.uniforms.armourTrim = { value: new THREE.Color(...ARMOUR_TRIM[rarity]) };
    shader.uniforms.armourGrade = { value: rarity / 3 };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 armourDye;
        uniform vec3 armourTrim;
        uniform float armourGrade;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 baseGear = diffuseColor.rgb;
        float brightness = dot(baseGear, vec3(0.2126, 0.7152, 0.0722));
        float peak = max(baseGear.r, max(baseGear.g, baseGear.b));
        float saturation = 1.0 - min(baseGear.r, min(baseGear.g, baseGear.b)) / max(peak, 0.0001);
        float steel = 1.0 - smoothstep(0.14, 0.4, saturation);
        float brass = step(baseGear.b, baseGear.g) * smoothstep(0.55, 0.8, baseGear.g / max(baseGear.r, 0.0001));
        float trim = max(steel, brass) * smoothstep(0.045, 0.2, brightness);
        vec3 dyed = mix(baseGear, vec3(brightness), 0.34) * armourDye;
        diffuseColor.rgb = mix(dyed, brightness * armourTrim, trim);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = trim * (0.18 + 0.36 * armourGrade);
        roughnessFactor = mix(0.78, 0.59 - 0.16 * armourGrade, trim);`,
      );
  };
}

function dressPiece(objects, slot, code, materials, tailored) {
  const floor = slot === 'helmet' ? POLISH.hoodFloor : POLISH.floor;
  for (const object of objects) {
    object.traverse(mesh => {
      if (!mesh.isMesh) return;
      const material = polish(mesh.material.clone(), floor);
      if (tailored) material.side = THREE.DoubleSide;
      else finishArmour(material, code);
      mesh.material = addRim(material);
      materials.push(material);
    });
  }
}

// his head a little bigger than life: the game's camera looks down from high up, where a true-size head (in a hood)
// shrank to a dot; heroes in this kind of game are drawn the same way. Set on the bone after each animation frame
const HEAD_SCALE = 1.07;

// parts of the body covered by the archer's own armour stop drawing while it's worn (aZone: 1 chest, 2 hair, 3 shins
// and feet; set up in meshy-armour.js), so his jerkin straps and hair can't poke through a vest or a cap
// Full armour covers more (aCover: see coverOf in meshy-armour.js): U2.x dyes the sleeves and collar black, U2.y hides
// the hips and thighs, U2.z the hands, U2.w his own trousers. Skin is too bright to take the sleeves' dye. Hands and
// trousers can be dyed as black leather instead of hidden, for a set without gloves or trousers of its own.
const HIDDEN = 1;
const LEATHER = 2;
const NOTHING_COVERED = { value: new THREE.Vector4(0, 0, 0, 0) }; // (a bare Vector4 has w = 1)
const HEAD_SHOWN = { value: 0 };

const SLEEVE_DYE = `if (uCover.x > 0.5 && vCover.x > 0.5) {
    float clothLight = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    vec3 dyed = clothLight * vec3(0.36, 0.34, 0.4);
    diffuseColor.rgb = mix(dyed, diffuseColor.rgb, smoothstep(0.2, 0.3, clothLight));
  }`;

const LEATHER_DYE = `if ((uCover.z > 1.5 && vCover.z > 0.5) || (uCover.w > 1.5 && vCover.w > 0.5)) {
    diffuseColor.rgb = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) * vec3(0.09, 0.08, 0.08);
  }`;

const DISCARD_COVERED = `
  bool underChest = uHide.x > 0.5 && vZone > 0.5 && vZone < 1.5;
  bool underHelm = uHide.y > 0.5 && vZone > 1.5 && vZone < 2.5;
  bool underBoots = uHide.z > 0.5 && vZone > 2.5;
  if (underChest || underHelm || underBoots) discard;
  bool hipsHidden = uCover.y > 0.5 && vCover.y > 0.5;
  bool handsHidden = uCover.z > 0.5 && uCover.z < 1.5 && vCover.z > 0.5;
  bool trousersHidden = uCover.w > 0.5 && uCover.w < 1.5 && vCover.w > 0.5;
  if (hipsHidden || handsHidden || trousersHidden) discard;
  if (uHeadHidden > 0.5 && vHead > 0.5) discard;`;

// The value for uCover, from the `covers` lists of everything worn.
export function coverValues(covered) {
  const howCovered = part => {
    if (covered.includes(part)) return HIDDEN;
    return covered.includes(part + 'Leather') ? LEATHER : 0;
  };
  return ['arms', 'hips', 'hands', 'trousers'].map(howCovered);
}

// headHidden: 1 while a closed helm is worn (the face and beard would poke through it)
function hideZones(material, U, U2 = NOTHING_COVERED, headHidden = HEAD_SHOWN) {
  if (!HIDE_UNDER_ARMOUR) return material;
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, r) => {
    prev?.call(material, shader, r);
    shader.uniforms.uHide = U;
    shader.uniforms.uCover = U2;
    shader.uniforms.uHeadHidden = headHidden;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aZone;\nvarying float vZone;\nattribute vec4 aCover;\nvarying vec4 vCover;\nattribute float aHead;\nvarying float vHead;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvZone = aZone;\nvCover = aCover;\nvHead = aHead;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uHide;\nvarying float vZone;\nuniform vec4 uCover;\nvarying vec4 vCover;\nuniform float uHeadHidden;\nvarying float vHead;',
      )
      .replace('#include <color_fragment>', SLEEVE_DYE + LEATHER_DYE + '\n#include <color_fragment>')
      .replace(
        'void main() {',
        'void main() {\n' + DISCARD_COVERED,
      );
  };
  const key = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => (key ? key() : '') + '|zones';
  return material;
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

// accumulated scale from `stop` down to `o` (Meshy bones carry 0.01 scales)
function worldScale(o, stop) {
  let s = 1;
  for (let p = o; p && p !== stop; p = p.parent) {
    s *= p.scale.x;
  }
  return s;
}

export function makeMeshyHero(lookId) {
  const cls = /^archer/.test(lookId) ? 'archer' : null;
  const m = cls && MODELS.characters[MESHY_HEROES[cls]];
  if (!m) return null;
  const P = prepare(m);

  const root = new THREE.Group();
  const body = cloneSkinned(m.gltf.scene);
  body.scale.setScalar(m.scale);
  body.position.y = -m.minY * m.scale;
  root.add(body);
  const mats = [];
  const tint = clothTint(LOOKS[lookId]?.coat);
  const hideU = { value: new THREE.Vector3(0, 0, 0) };
  const coverU = { value: new THREE.Vector4(0, 0, 0, 0) };
  body.traverse(part => {
    if (part.isMesh) {
      part.material = addRim(polish(hideZones(tintCloth(part.material.clone(), tint), hideU, coverU)));
      mats.push(part.material);
      part.frustumCulled = false;
      part.castShadow = true;
      part.receiveShadow = true;
    }
  });
  const headBone = body.getObjectByName('Head');
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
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
  blob.renderOrder = 1;
  root.add(blob);

  const bone = n => {
    let b = null;
    body.traverse(part => {
      if (!b && part.isBone && part.name === n) b = part;
    });
    return b;
  };
  const lHand = bone('LeftHand');
  const rHand = bone('RightHand');
  const spine = SPINE.map(bone).filter(Boolean);
  const twistQ = new THREE.Quaternion();
  const UPV = new THREE.Vector3(0, 1, 0);
  let yaw = 0;
  // holders in metres, whatever the bone's own scale
  const holder = (b, name) => {
    const group = new THREE.Group();
    group.name = name;
    if (b) {
      group.scale.setScalar(1 / (m.scale * worldScale(b, body)));
      b.add(group);
    } else {
      root.add(group);
    }
    return group;
  };
  const bowG = holder(lHand, 'bow');
  const mainG = holder(rHand, 'main');
  const muzzle = new THREE.Object3D();
  bowG.add(muzzle);

  const mixer = new THREE.AnimationMixer(body);
  const act = clip => (clip ? mixer.clipAction(clip) : null);
  const A = {
    idle: act(P.src.idle),
    aim: act(P.src.aim),
    walk: act(P.src.walk),
    run: act(P.src.run),
    death: act(P.src.death),
  };
  A.death.setLoop(THREE.LoopOnce, 1);
  A.death.clampWhenFinished = true;
  // ground speed of the walk and run clips at 1x (measured from the planted foot)
  const GAIT_WALK = 1.1;
  const GAIT_RUN = 3.5;

  const state = { combat: 0, dead: false, lift: 0, sit: false };
  let base = null;
  let speedS = 0;
  let hitT = 0;
  let gait = 'idle';
  let idleT = 0;
  let fidgetAt = FIDGET_AFTER[0] + Math.random() * (FIDGET_AFTER[1] - FIDGET_AFTER[0]);
  let bowString = null;
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vH = new THREE.Vector3();
  const vM = new THREE.Vector3();
  // one-shot sequence: [{ seg, dur }] played back to back over the base loop
  let seq = null;
  let segI = 0;
  let segT = 0;
  let cur = null;
  let seqStart = 0;
  let clock = 0;
  let upperOnly = false;
  const fadeBase = n => {
    const next = A[n];
    if (!next || base === next) return;
    next.reset().setEffectiveWeight(1).fadeIn(0.22).play();
    if (base) base.fadeOut(0.22);
    base = next;
  };
  fadeBase('idle');
  function startSeg() {
    const s = seq[segI];
    const clip = (upperOnly ? P.upper : P.full)[s.seg];
    if (!clip) {
      endSeq();
      return;
    }
    const a = mixer.clipAction(clip);
    a.reset();
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
    a.timeScale = clip.duration / Math.max(0.05, s.dur);
    a.setEffectiveWeight(ONESHOT_W)
      .fadeIn(segI ? 0.06 : 0.1)
      .play();
    if (cur && cur !== a) cur.fadeOut(0.08);
    cur = a;
    segT = 0;
  }
  function endSeq(fade = 0.22) {
    if (cur) cur.fadeOut(fade);
    cur = null;
    seq = null;
  }
  function play(list, kind) {
    if (state.dead) return true;
    const ambient = AMBIENT.has(kind);
    // a shot or a skill: the weapon off his back at once
    if (kind !== 'roll' && kind !== 'drink' && !ambient) {
      sheath.to = 0;
      sheath.delay = 0;
    }
    if (kind !== 'drink' && !ambient) sheath.calm = 0;
    // a roll is always the whole body (rolling from a run only moved his arms; the legs kept running)
    upperOnly = kind !== 'roll' && !STOP_TO_PLAY.has(kind) && speedS > 0.4;
    seq = list;
    segI = 0;
    seqStart = clock;
    seq.kind = kind;
    startSeg();
    if (!ambient) state.combat = 4;
    idleT = 0;
    return true;
  }
  const bowShot = (dur = 0.5) => {
    // rapid fire (Barrage): still at full draw from the last arrow, so just loose again
    if (seq?.kind === 'bow' && clock - seqStart < 0.32) {
      return play(
        [
          { seg: 'hold', dur: 0.1 },
          { seg: 'release', dur: 0.3 },
        ],
        'bow',
      );
    }
    return play(
      [
        { seg: 'draw', dur: 0.2 },
        { seg: 'hold', dur: 0.06 },
        { seg: 'release', dur: Math.max(0.3, dur * 0.8) },
      ],
      'bow',
    );
  };

  // ---- weapons: the bow sits in the left hand (Meshy's archery clips hold the bow left, draw right)
  function buildWeapon(kind, wq, wl) {
    for (const g of [bowG, mainG, backG]) {
      for (const child of [...g.children]) {
        if (child !== muzzle) {
          g.remove(child);
          child.traverse?.(part => {
            if (!part.userData.shared) part.geometry?.dispose();
          });
        }
      }
    }
    bowString = null;
    held = null;
    const object = kind ? itemModel(kind, variantOfCode(wq), tierOfCode(wq)) : null;
    if (object) {
      object.traverse(part => {
        part.userData.shared = true;
      });
    }
    if (kind === 'bow' || kind === 'crossbow') {
      const group = new THREE.Group();
      bowG.add(group);
      // in the hollow of the closed hand (fistPose); the fixed constants are the fallback for a model whose hands
      // weren't read
      if (P.hands.LeftHand) {
        const fp = fistPose(P.hands.LeftHand, kind);
        group.position.copy(fp.pos);
        group.quaternion.copy(fp.quat);
        held = { g: group, kind, pos: fp.pos.clone(), q: fp.quat.clone() };
      } else if (kind === 'crossbow') {
        group.rotation.set(...XBOW_ROT);
        group.position.set(...XBOW_POS);
      } else {
        group.rotation.set(...BOW_ROT);
        group.position.set(...BOW_POS);
      }
      if (object) group.add(object);
      // its rarity (and Legendary or set) on it (bow-look.js)
      const look = object ? dressBow(object, ((wq | 0) - 1) % 4, wl, { crossbow: kind === 'crossbow' }) : null;
      api.bowFx = look?.fx || null;
      // bows that come without a string (the Meshy ones) mark their nocks: draw a live string between them
      const top = object?.getObjectByName('nock_top');
      const bot = object?.getObjectByName('nock_bot');
      if (top && bot) {
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]),
          look
            ? new THREE.LineBasicMaterial({
                color: new THREE.Color(0xcfc6b0)
                  .lerp(look.col, Math.min(1, look.string * 0.5))
                  .multiplyScalar(1 + look.string * 0.6),
              })
            : STRING_MAT,
        ); // a rarer bow's string glows in its colour
        line.frustumCulled = false;
        group.add(line);
        bowString = { line, top, bot, g: group, pull: 0 };
      }
      if (!object && kind === 'bow') {
        const wood = addRim(new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.75 }));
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
        const limb = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.013, 6), wood);
        limb.position.x = 0.1;
        limb.castShadow = true;
        group.add(limb);
        const str = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0025, 0.0025, 1.32, 3),
          new THREE.MeshStandardMaterial({ color: 0xd8d0b8 }),
        );
        str.position.x = 0.16;
        group.add(str);
      }
      muzzle.position.copy(group.position);
    } else if (object) {
      const group = new THREE.Group();
      group.rotation.set(PI / 2 - 0.2, 0, 0);
      group.add(object);
      mainG.add(group);
    }
    api.weapon = kind;
    api.wq = wq;
    api.wl = wl || null;
    api.modelled = !kind || !hasModel(kind) || !!object;
    if (!(kind === 'bow' || kind === 'crossbow') || !object) api.bowFx = null;
  }

  // the clips were animated for an open hand, so the fist's hollow (and the weapon in it) tips about as the arm moves.
  // Each frame the wrist is turned (by up to WRIST) so the bow stands upright, string away from the way he faces; a
  // crossbow is also pointed the way he faces, level. The whole hand turns, so the grip stays in the fist.
  let held = null;
  const WRIST = 1.1;
  const YV = new THREE.Vector3(0, 1, 0);
  const rotation = new THREE.Quaternion();
  const pq = new THREE.Quaternion();
  const cq = new THREE.Quaternion();
  const q1 = new THREE.Quaternion();
  const IDQ = new THREE.Quaternion();
  const kw = new THREE.Vector3();
  const fw = new THREE.Vector3();
  const sd = new THREE.Vector3();
  const t1 = new THREE.Vector3();
  const t2 = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const matrix = new THREE.Matrix4();
  function holdWeapon() {
    const fr = P.hands.LeftHand;
    lHand.parent.updateWorldMatrix(true, false);
    lHand.parent.getWorldQuaternion(pq);
    rotation.multiplyQuaternions(pq, lHand.quaternion);
    fw.set(0, 0, 1).applyQuaternion(root.quaternion);
    if (held.kind === 'crossbow') {
      // the hand's (K, Y, K×Y) onto the world's (up, forward, up×forward)
      matrix.makeBasis(fr.K, YV, t1.crossVectors(fr.K, YV));
      basis.makeBasis(UPV, fw, t2.crossVectors(UPV, fw));
      cq.setFromRotationMatrix(basis.multiply(matrix.invert())).multiply(q1.copy(rotation).invert());
    } else {
      cq.setFromUnitVectors(kw.copy(fr.K).applyQuaternion(rotation), UPV);
    }
    const ang = 2 * Math.acos(Math.min(1, Math.abs(cq.w)));
    if (ang > WRIST) cq.slerp(IDQ, 1 - WRIST / ang);
    lHand.quaternion.premultiply(q1.copy(pq).invert().multiply(cq).multiply(pq));
    if (held.kind !== 'crossbow') {
      // roll the bow in the fist so the string faces away from where he's looking
      rotation.multiplyQuaternions(pq, lHand.quaternion);
      kw.copy(fr.K).applyQuaternion(rotation);
      sd.copy(fw).negate();
      sd.addScaledVector(kw, -sd.dot(kw));
      if (sd.lengthSq() < 1e-4) return;
      sd.normalize().applyQuaternion(q1.copy(rotation).invert());
      held.q.setFromRotationMatrix(basis.makeBasis(sd, fr.K, t1.crossVectors(sd, fr.K)));
    }
  }

  // ---- the weapon on his back.
  // SHEATHE_AFTER s after his last shot, skill, roll or hit he reaches back over his shoulder (the upper body only, so
  // he can keep walking) while the weapon swings in an arc from his hand onto his back, slung across it. His next shot
  // or skill swings it back into his hand in TO_HAND s, under the draw, so the arrow isn't held back. On his back it
  // rides the upper spine.
  const SHEATHE_AFTER = 5;
  const TO_BACK = 0.45;
  const TO_HAND = 0.16;
  const TILT = 0.45;
  const backG = new THREE.Group();
  backG.name = 'back';
  root.add(backG);
  // t: 0 in the hand, 1 on the back; calm: seconds since he last fought
  const sheath = { t: 1, to: 1, delay: 0, calm: SHEATHE_AFTER };
  const DIAG = new THREE.Vector3(Math.sin(TILT), Math.cos(TILT), 0);
  const FWD = new THREE.Vector3(0, 0, 1);
  const crossbowBasis = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(DIAG, FWD), DIAG, FWD);
  const crossbowRotation = new THREE.Quaternion().setFromRotationMatrix(crossbowBasis);
  const crossbowOffset = new THREE.Vector3(-0.04, -0.12, -0.22);
  const handMatrix = new THREE.Matrix4();
  const gripMatrix = new THREE.Matrix4();
  const handPosition = new THREE.Vector3();
  const handRotation = new THREE.Quaternion();
  const handScale = new THREE.Vector3();
  const backPosition = new THREE.Vector3();
  const arcPeak = new THREE.Vector3();
  const unitScale = new THREE.Vector3(1, 1, 1);
  const quiverOffset = new THREE.Vector3(-0.09, 0.17, -0.265);
  const slingRotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.15, 0, -0.77));
  const spineRestInverse = spine[0]?.getWorldQuaternion(new THREE.Quaternion()).invert();
  const slingPose = new THREE.Quaternion();

  function backRotation() {
    const upperSpine = spine[0];
    upperSpine.getWorldPosition(backPosition);
    root.worldToLocal(backPosition);
    if (held.kind === 'crossbow') {
      backPosition.add(crossbowOffset);
      return crossbowRotation;
    }

    handMatrix.copy(root.matrixWorld).invert().multiply(upperSpine.matrixWorld);
    gripMatrix.extractRotation(handMatrix);
    slingPose.setFromRotationMatrix(gripMatrix).multiply(spineRestInverse);
    backPosition.add(arcPeak.copy(quiverOffset).applyQuaternion(slingPose));
    return slingPose.multiply(slingRotation);
  }

  function placeWeapon() {
    const weapon = held.g;
    const progress = sheath.t;
    if (progress <= 0) {
      if (weapon.parent !== bowG) bowG.add(weapon);
      weapon.position.copy(held.pos);
      weapon.quaternion.copy(held.q);
      weapon.scale.setScalar(1);
      return;
    }
    bowG.updateWorldMatrix(true, false);
    gripMatrix.compose(held.pos, held.q, unitScale);
    handMatrix.copy(root.matrixWorld).invert().multiply(bowG.matrixWorld).multiply(gripMatrix);
    handMatrix.decompose(handPosition, handRotation, handScale);
    const targetRotation = backRotation();
    const blend = THREE.MathUtils.smoothstep(progress, 0, 1);
    const remaining = 1 - blend;
    arcPeak.addVectors(handPosition, backPosition).multiplyScalar(0.5);
    arcPeak.y += 0.3;
    weapon.position.copy(handPosition).multiplyScalar(remaining * remaining);
    weapon.position.addScaledVector(arcPeak, 2 * remaining * blend);
    weapon.position.addScaledVector(backPosition, blend * blend);
    weapon.quaternion.slerpQuaternions(handRotation, targetRotation, blend);
    weapon.scale.copy(handScale);
    if (weapon.parent !== backG) backG.add(weapon);
  }
  function sheatheTick(dt) {
    // the character window's figure: always in hand (api.holdOut)
    if (sheath.keep) return;
    sheath.calm += dt;
    if (sheath.to === 0 && sheath.calm > SHEATHE_AFTER && !seq) {
      // put it away: reach back over the shoulder as it goes
      sheath.to = 1;
      sheath.delay = 0.12;
      upperOnly = true;
      seq = [{ seg: 'quiver', dur: 0.62 }];
      segI = 0;
      seqStart = clock;
      seq.kind = 'sheathe';
      startSeg();
    }
    if (sheath.delay > 0) {
      sheath.delay -= dt;
    } else if (sheath.t !== sheath.to) {
      sheath.t = sheath.to ? Math.min(1, sheath.t + dt / TO_BACK) : Math.max(0, sheath.t - dt / TO_HAND);
    }
  }

  // the string follows the drawing hand while an arrow is drawn or held, and snaps straight on release
  function updateString(dt) {
    const S = bowString;
    const g = S.g;
    g.updateWorldMatrix(true, false);
    S.top.updateWorldMatrix(true, false);
    S.bot.updateWorldMatrix(true, false);
    g.worldToLocal(S.top.getWorldPosition(vA));
    g.worldToLocal(S.bot.getWorldPosition(vB));
    vM.addVectors(vA, vB).multiplyScalar(0.5);
    const seg = seq?.[segI]?.seg;
    const drawing =
      seq &&
      (seq.kind === 'bow' || seq.kind === 'power' || seq.kind === 'barrage') &&
      ['draw', 'hold', 'powerDraw'].includes(seg);
    let want = 0;
    if (rHand && !state.dead && (drawing || (!seq && base === A.aim))) {
      rHand.updateWorldMatrix(true, false);
      g.worldToLocal(rHand.getWorldPosition(vH));
      const len = vA.distanceTo(vB);
      const back = vH.x - vM.x;
      // only when the hand is actually behind the string, between the nocks and within arm's reach of the bow
      if (back > 0.03 && Math.abs(vH.y - vM.y) < 0.4 * len && back < 0.8) {
        want = seg === 'draw' || seg === 'powerDraw' ? Math.min(1, (segT / Math.max(0.05, seq[segI].dur)) * 1.3) : 1;
      }
    }
    S.pull = want > 0 ? Math.min(want, S.pull + dt * 12) : 0;
    const pos = S.line.geometry.attributes.position;
    vH.lerpVectors(vM, vH, S.pull);
    pos.setXYZ(0, vA.x, vA.y, vA.z);
    pos.setXYZ(1, vH.x, vH.y, vH.z);
    pos.setXYZ(2, vB.x, vB.y, vB.z);
    pos.needsUpdate = true;
  }

  const glints = createForgeGlints(root, bone);
  const api = {
    setGlints: glints.setLevels,
    bowPos: new THREE.Vector3(),
    bowFx: null, // a Legendary bow's particles: where and what colour (src/main.js)
    root,
    body,
    mats,
    muzzle,
    state,
    weapon: null,
    shield: false,
    skinned: true,
    meshy: true,
    onStep: null,
    swing() {
      return bowShot(0.5);
    },
    play(name, dur) {
      if (name === 'bow' || name === 'xbow') return bowShot(dur);
      // the roll lasts as long as its movement (and the client's catch-up), then the rise
      if (name === 'roll') {
        return play(
          [
            { seg: 'roll', dur: (dur || 0.42) * 1.12 },
            { seg: 'rise', dur: 0.26 },
          ],
          'roll',
        );
      }
      if (name === 'drink') return play([{ seg: 'drink', dur: dur || 1.4 }], 'drink');
      if (name === 'pickup') return play([{ seg: 'pickup', dur: 1.15 }], 'pickup');
      if (name === 'cheer') return play([{ seg: 'cheer', dur: 1.5 }], 'cheer');
      if (name === 'talk') return play([{ seg: 'talk', dur: 2.6 }], 'talk');
      return false;
    },
    skill(name) {
      if (name === 'power') {
        return play(
          [
            { seg: 'powerDraw', dur: 0.2 },
            { seg: 'hold', dur: 0.06 },
            { seg: 'powerRelease', dur: 0.45 },
          ],
          'power',
        );
      }
      if (name === 'rain') return play([{ seg: 'rainUp', dur: 0.6 }], 'rain');
      if (name === 'focus') return play([{ seg: 'focus', dur: 0.7 }], 'focus');
      if (name === 'nova') return play([{ seg: 'slam', dur: 0.95 }], 'nova');
      if (name === 'ward') return play([{ seg: 'sweep', dur: 0.85 }], 'ward');
      if (name === 'trap') return play([{ seg: 'throwT', dur: 0.75 }], 'trap');
      if (name === 'blizzard') return play([{ seg: 'hurl', dur: 1.1 }], 'blizzard');
      // Hail Barrage: one draw, then the bow held at full draw while the six hailstones stream off it, then the release
      // (it used to restart the whole shot for each of the six)
      if (name === 'barrage') {
        return play(
          [
            { seg: 'draw', dur: 0.16 },
            { seg: 'hold', dur: 0.56 },
            { seg: 'release', dur: 0.3 },
          ],
          'barrage',
        );
      }
      // the Lightning skills (src/game/skill-fx.js times the effects to these: the rod leaves the hand 0.32 s in, the
      // orb 0.45 s in, the bolt meets the raised hand 0.5 s in)
      if (name === 'rod') return play([{ seg: 'rodThrow', dur: 0.8 }], 'rod');
      if (name === 'orb') return play([{ seg: 'orbPush', dur: 0.8 }], 'orb');
      if (name === 'storm') return play([{ seg: 'stormCall', dur: 0.85 }], 'storm');
      // Flame Vault (the server lifts him for 0.55 s): arms thrown up as he springs, landing in a crouch
      if (name === 'leap') {
        return play(
          [
            { seg: 'nova', dur: 0.5 },
            { seg: 'focus', dur: 0.3 },
          ],
          'leap',
        );
      }
      return false;
    },
    shoot() {
      return bowShot(0.5);
    },
    handR(out) {
      return rHand ? rHand.getWorldPosition(out) : null;
    }, // where his right (string) hand is: the Lightning casts leave from it
    // the bowstring's three points in the world: the top nock, where it's pulled to (his hand while he draws), the
    // bottom nock (the Lightning bow skills light it up while he draws); false for a bow with its own modelled string,
    // or none
    stringPts(top, mid, bot) {
      if (!bowString) return false;
      const S = bowString;
      const pos = S.line.geometry.attributes.position;
      S.g.updateWorldMatrix(true, false);
      top.fromBufferAttribute(pos, 0).applyMatrix4(S.g.matrixWorld);
      mid.fromBufferAttribute(pos, 1).applyMatrix4(S.g.matrixWorld);
      bot.fromBufferAttribute(pos, 2).applyMatrix4(S.g.matrixWorld);
      return true;
    },
    holdOut() {
      sheath.keep = true;
      sheath.t = sheath.to = 0;
    }, // never put the weapon away (the character window's figure)
    hurt() {
      hitT = 0.18;
      state.combat = 4;
      sheath.calm = 0;
      if (!seq && !state.dead) {
        upperOnly = true;
        seq = [{ seg: 'hit', dur: 0.6 }];
        segI = 0;
        seqStart = clock;
        seq.kind = 'hit';
        startSeg();
      }
    },
    setDead(d) {
      if (d && !state.dead) {
        state.dead = true;
        endSeq();
        if (base) base.fadeOut(0.12);
        A.death.reset().setEffectiveWeight(1).fadeIn(0.12).play();
        base = A.death;
      } else if (!d && state.dead) {
        state.dead = false;
        A.death.stop();
        base = null;
        fadeBase('idle');
      }
    },
    setSit(v) {
      state.sit = v;
    },
    setStyle() {},
    setWard,
    setLift(y) {
      state.lift = y;
    },
    setGear(kind, shield, wq = 0, sq, wl = null) {
      if (kind !== api.weapon || (wq | 0) !== (api.wq | 0) || (wl || null) !== api.wl) {
        buildWeapon(kind, wq | 0, wl || null);
      }
    }, // wl: the weapon's Legendary or set id
    setArmour(ar, force) {
      const key = String(ar || '');
      if (!force && key === wornKey) return;
      wornKey = key;
      lastAr = ar;
      const rest = [...(ar || [0, 0, 0, 0])];
      ARCHER_SLOTS.forEach((slot, index) => {
        const v = ar?.[index] | 0;
        const tier = Math.floor((v - 1) / 4);
        const tailored = FITTED_ARMOUR && ARCHER_TIER_MODELS[slot][tier];
        const standard = `${slot}_r${(v - 1) % 4}`;
        const fallback = pieceIdx?.[standard] ? standard : null;
        const pk = tailored || fallback;
        if (pk) rest[index] = 0;
        // the same piece at the same item level (the level changes its look too)
        if ((worn[slot]?.key ?? null) === pk && (!pk || worn[slot].v === v)) return;
        if (slot === 'body') hideU.value.x = 0;
        if (slot === 'helmet') hideU.value.y = 0;
        if (slot === 'boots') hideU.value.z = 0;
        removeArmour(worn[slot]?.objs, mats);
        const current = { key: pk, v, objs: [] };
        worn[slot] = current;
        coverBody();
        if (!pk) return;
        current.loading = archerPiece(pk, pieceIdx?.[pk]?.v).then(async model => {
          if (worn[slot] !== current) return;
          const useTailored = Boolean(tailored && model);
          const scene = !model && tailored && fallback ? await archerPiece(fallback, pieceIdx[fallback].v) : model;
          if (!scene || worn[slot] !== current) return;
          current.objs = fit.wear(slot, scene);
          const cloth = scene.getObjectByName('cape_sentinel');
          if (cloth) {
            const cape = current.objs.find(mesh => mesh.geometry === cloth.geometry);
            if (cape) current.moveCape = createCapeMotion(cape, root);
          }
          if (slot === 'gloves') {
            for (const object of worn[slot].objs) {
              for (const [n, b] of [
                ['LeftHand', lHand],
                ['RightHand', rHand],
              ]) {
                if (b && P.hands[n]) curlFingers(object, b, P.hands[n], CURL[n]);
              }
            }
          }
          // the hair stops drawing under any hood or helm (loose hoods used to leave it drawn, for the face opening,
          // but it poked through their tops as dark holes; the face reads fine without it)
          if (worn[slot].objs.length) {
            if (slot === 'body') hideU.value.x = 1;
            if (slot === 'helmet') hideU.value.y = 1;
            if (slot === 'boots') hideU.value.z = 1;
          }
          current.covers = pieceIdx?.[useTailored ? pk : standard]?.covers;
          coverBody();
          dressPiece(current.objs, slot, v, mats, useTailored);
          if (!useTailored) attachArmourDetails(fit, slot, v, true, current.objs, mats);
        });
      });
      armour.set(rest);
      for (const material of mats) {
        addRim(material);
      }
      // a Legendary piece worn: embers round him (src/main.js)
      api.legendary = (ar || []).some(v => v && (v - 1) % 4 === 3);
    },
    // the server says he's running again after a roll: drop the rise at once (src/main.js calls it while he runs)
    cutRoll() {
      if (seq?.kind === 'roll' && clock - seqStart > 0.3) endSeq(0.1);
    },
    update(dt, speed) {
      dt = Math.max(1e-4, Math.min(dt || 0, 0.05));
      clock += dt;
      speedS += (speed - speedS) * Math.min(1, dt * 10);
      state.combat = Math.max(0, state.combat - dt);
      if (!state.dead) {
        // gait with a margin either side of each switch, so a speed that hovers near a threshold doesn't flip
        // walk and run every few frames; the player's normal pace (2.64 m/s and up) is a run
        if (gait === 'run') {
          if (speedS < 1.5) {
            gait = 'walk';
          } else {
            gait = 'run';
          }
        } else if (speedS > 1.9) {
          gait = 'run';
        } else if (gait === 'walk') {
          if (speedS < 0.3) {
            gait = 'idle';
          } else {
            gait = 'walk';
          }
        } else if (speedS > 0.5) {
          gait = 'walk';
        } else {
          gait = 'idle';
        }
        let n;
        if (gait === 'idle') {
          if (state.combat > 0 && sheath.to === 0) {
            n = 'aim';
          } else {
            n = 'idle';
          }
        } else {
          // no aiming stance with the bow on his back
          n = gait;
        }
        fadeBase(n);
        if (n === 'run') A.run.timeScale = THREE.MathUtils.clamp(speedS / GAIT_RUN, 0.55, 1.6);
        if (n === 'walk') A.walk.timeScale = THREE.MathUtils.clamp(speedS / GAIT_WALK, 0.6, 2.2);
        // footsteps: two per cycle
        let g;
        if (n === 'run') {
          g = A.run;
        } else if (n === 'walk') {
          g = A.walk;
        } else {
          g = null;
        }
        if (g && api.onStep) {
          const ph = Math.floor((g.time / g.getClip().duration) * 2);
          if (ph !== api._ph) {
            api._ph = ph;
            api.onStep(ph & 1);
          }
        }
      }
      if (seq) {
        segT += dt;
        if (segT >= seq[segI].dur) {
          segI++;
          if (segI < seq.length) startSeg();
          else endSeq();
        }
      }
      // he walked off
      if (seq && AMBIENT.has(seq.kind) && !upperOnly && speedS > 0.8 && clock - seqStart > walkOffAfter(seq.kind)) {
        endSeq(0.15);
      }
      // standing about out of a fight: now and then he breathes and looks round
      if (!seq && !state.dead && gait === 'idle' && state.combat <= 0 && !state.sit) {
        idleT += dt;
        if (idleT > fidgetAt) {
          idleT = 0;
          fidgetAt = FIDGET_AFTER[0] + Math.random() * (FIDGET_AFTER[1] - FIDGET_AFTER[0]);
          const two = Math.random() < 0.5;
          play([{ seg: two ? 'fidget2' : 'fidget', dur: two ? 4.5 : 5.5 }], 'fidget');
        }
      } else if (!seq || seq.kind !== 'fidget') idleT = 0;
      body.position.y = -m.minY * m.scale + state.lift;
      // turn into the side-on archery stance: the whole body when standing, only the spine while walking
      let want;
      if (state.dead) {
        want = 0;
      } else if (seq) {
        want = AIM_YAW[seq.kind] ?? (seq.kind === 'hit' ? yaw : 0);
      } else if (base === A.aim) {
        want = AIM_YAW.aim;
      } else {
        want = 0;
      }
      yaw += (want - yaw) * Math.min(1, dt * 14);
      const stand = THREE.MathUtils.clamp(1 - (speedS - 0.4) / 0.8, 0, 1);
      body.rotation.y = (m.yaw || 0) + yaw * stand;
      if (hitT > 0) {
        hitT -= dt;
        for (const material of mats) {
          material.emissive?.setRGB(Math.max(0, hitT) * 3, 0, 0);
        }
      }
      worn.body?.moveCape?.(dt, speedS / GAIT_RUN, state.dead);
      mixer.update(dt);
      // (after the clips, which may key it)
      if (headBone) headBone.scale.setScalar(HEAD_SCALE);
      BOW_T.value = performance.now() * 0.001;
      if (api.bowFx && held) held.g.getWorldPosition(api.bowPos);
      const twist = yaw * (1 - stand);
      if (Math.abs(twist) > 1e-3) {
        twistQ.setFromAxisAngle(UPV, twist / spine.length);
        for (const object of spine) {
          object.quaternion.multiply(twistQ);
        }
      }
      if (!state.dead) api.townCast?.pose();
      if (held && !state.dead) {
        sheatheTick(dt);
        if (sheath.t < 1) holdWeapon();
      }
      if (held) placeWeapon();
      if (bowString) updateString(dt);
      glints.update(dt, state.dead, held?.g, null);
      tickWard(dt);
    },
  };
  // worn armour: the same sets as the code-built figure, hung on empties fitted to this skeleton (meshy-armour.js)
  // Frost Ward: a coat of ice over the whole body: the body's own skinned meshes drawn again, pushed out a little
  // along their normals, glassy and pale, brightest at the edges. Ice crystals turn slowly around him.
  const wardU = { a: { value: 0 }, push: { value: 0 } };
  const ward = { on: false, a: 0, shells: [], crystals: null };
  const wardMat = new THREE.MeshStandardMaterial({
    color: 0xd4ecf8,
    roughness: 0.06,
    metalness: 0.1,
    emissive: 0x2a5a78,
    emissiveIntensity: 0.6,
    transparent: true,
    depthWrite: false,
    flatShading: false,
  });
  wardMat.onBeforeCompile = shader => {
    shader.uniforms.uA = wardU.a;
    shader.uniforms.uPush = wardU.push;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uPush;')
      .replace(
        '#include <skinning_vertex>',
        '#include <skinning_vertex>\ntransformed += normalize(objectNormal) * uPush;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uA;')
      .replace(
        '#include <opaque_fragment>',
        'float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.6);\noutgoingLight += vec3(0.55, 0.8, 1.0) * fr * 0.9;\ndiffuseColor.a = uA * (0.18 + 0.7 * fr);\n#include <opaque_fragment>',
      );
  };
  wardMat.customProgramCacheKey = () => 'frostward';
  function setWard(on) {
    if (on === ward.on) return;
    ward.on = on;
    if (on && !ward.shells.length) {
      body.traverse(part => {
        if (!part.isSkinnedMesh || part.name.startsWith('archer_')) return;
        const mesh = new THREE.SkinnedMesh(part.geometry, wardMat);
        mesh.bind(part.skeleton, part.bindMatrix);
        mesh.frustumCulled = false;
        mesh.renderOrder = 6;
        part.parent.add(mesh);
        ward.shells.push(mesh);
      });
      // push out by ~1.8 cm in the mesh's own units (Meshy meshes are in centimetres under a 0.01 bone scale)
      let unit = 1;
      const objectByProperty = body.getObjectByProperty('isBone', true);
      if (objectByProperty) {
        unit =
          1 /
          Math.max(
            1e-6,
            (() => {
              let s = 1;
              for (let p = objectByProperty; p && p !== body; p = p.parent) {
                s *= p.scale.x;
              }
              return s;
            })(),
          );
      }
      wardU.push.value = 0.018 * unit;
      const group = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: 0xd8f0ff,
        roughness: 0.05,
        emissive: 0x4a88b0,
        emissiveIntensity: 0.8,
        transparent: true,
        opacity: 0.9,
        flatShading: true,
      });
      const facet = new THREE.OctahedronGeometry(1);
      mat.depthWrite = false;
      for (let plate = 0; plate < 6; plate++) {
        const crystal = new THREE.Mesh(facet, mat);
        crystal.userData.angle = (plate * Math.PI) / 3;
        group.add(crystal);
      }
      root.add(group);
      ward.crystals = group;
    }
  }
  function tickWard(dt) {
    ward.a += ((ward.on ? 1 : 0) - ward.a) * Math.min(1, dt * 6);
    wardU.a.value = ward.a;
    const show = ward.a > 0.01;
    for (const shell of ward.shells) {
      shell.visible = show;
    }
    if (!ward.crystals) return;
    ward.crystals.visible = show;
    if (!show) return;
    const pulse = Math.max(0, hitT / 0.18) ** 2;
    const radius = 0.72 + (1 - ward.a) * 0.32 + pulse * 0.18;
    const material = ward.crystals.children[0].material;
    material.emissiveIntensity = 0.65 + 1.8 * pulse;
    material.opacity = ward.a * (0.72 + 0.25 * pulse);
    for (const crystal of ward.crystals.children) {
      const angle = crystal.userData.angle + clock * 1.15;
      const height = 1.03 + Math.sin(angle * 3 + clock) * 0.23;
      crystal.position.set(Math.cos(angle) * radius, height * ward.a, Math.sin(angle) * radius);
      crystal.rotation.set(0, -angle, -0.16);
      crystal.scale.set(0.055, 0.24 + pulse * 0.16, 0.105 + pulse * 0.1).multiplyScalar(ward.a);
    }
  }
  const fit = fitArmourJoints(root, body);
  const armour = makeArmour({ ...fit, allMats: mats });
  const worn = {};
  let wornKey = null;
  let lastAr = null;
  let pieceIdx = null;
  // full armour says in its index entry what it covers ("covers": arms, hips, hands, trousers)
  function coverBody() {
    const covered = Object.values(worn).flatMap(piece => piece.covers || []);
    coverU.value.fromArray(coverValues(covered));
  }
  const indexReady = archerIndex().then(index => {
    pieceIdx = index;
    if (!lastAr) return;
    wornKey = null;
    api.setArmour(lastAr);
  });
  api.whenArmourReady = async () => {
    await indexReady;
    const pieces = Object.values(worn);
    await Promise.all(pieces.map(piece => piece.loading));
    return ARCHER_SLOTS.every((slot, index) => !lastAr?.[index] || worn[slot]?.objs.length > 0);
  };
  onItemModel(() => {
    if (api.modelled === false) buildWeapon(api.weapon, api.wq, api.wl);
  });
  api.debug = { mixer, P, A, lHand, bowG, backG, sheath };
  return api;
}

// by-eye nudges to fistPose, metres along the hand's P (out of the palm), Y (down the fingers) and K (along the
// fingers' row)
export const BOW_TWEAK = [0, 0, 0];
export const XBOW_TWEAK = [0, 0, 0];
// the old fixed placement (hand bone frame: +Y down the fingers), used only when a model's hands couldn't be read
export const BOW_ROT = [PI / 2, -PI / 2, 0];
export const BOW_POS = [0, 0.065, 0];
export const XBOW_ROT = [0, 0, 0];
export const XBOW_POS = [0, 0.05, 0];

// shared with the Meshy warrior (src/render/meshy-warrior.js): the hand fitting, the look passes and the small helpers
export {
  handVerts,
  handFrame,
  curlFingers,
  polish,
  dressPiece,
  hideZones,
  tintCloth,
  clothTint,
  blobTexture,
  worldScale,
  HEAD_SCALE,
  UPPER,
  ONESHOT_W,
  FIDGET_AFTER,
  AMBIENT,
  STOP_TO_PLAY,
  walkOffAfter,
  SPINE,
};
