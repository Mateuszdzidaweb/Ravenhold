// Loads Meshy/Blender GLBs listed in /models/index.json. Anything missing falls back to the
// procedural versions, so the game always runs while assets are being produced.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { THEME } from '../theme.js';
import { createCombatMotion } from './enemy-motion.js';
import { BUILDINGS } from '../../shared/world.js';
import { sharpable } from './sharp-textures.js';

const loader = new GLTFLoader();
// one Draco decoder (its worker and WebAssembly) for every model loader in the game: since 14 Dec 2026 nearly all the
// models' shapes are Draco-compressed (tools/compress-models.mjs), the armour, items and Meshy heroes' too
const draco = new DRACOLoader(); draco.setDecoderPath('/draco/'); loader.setDRACOLoader(draco);
export const gltfLoader = () => new GLTFLoader().setDRACOLoader(draco);

export const MODELS = { characters: {}, props: {}, buildings: {}, ph: {}, phTree: {} };

// The building kit's surfaces (3 Dec 2026, the user: the buildings could look better). tools/building_textures_2k.py makes, from the
// same Poly Haven scans and grade as the kit's own textures: each surface's AO/roughness map (every preset) and 2048 px colour and
// normal maps (the High preset only), swapped into buildings.glb's materials here, before anything is drawn, so the kit isn't rebuilt.
// AO strength per surface: the maps' averages differ a lot (stone 0.45, plaster 0.96), so each takes about 15% off on average.
// The shader adds what the scans can't know: damp, darker feet to the walls, and broad stains over the limewash (plaster).
const KIT_SURF = { stone: { ao: 0.27 }, plaster: { ao: 1 }, timber: { ao: 1 }, wood: { ao: 0.55 }, roof: { ao: 0.3, ns: 1.5 }, slate: { ao: 0.49, ns: 1.3 } };
const WALLS = new Set(['stone', 'plaster', 'timber', 'wood']);
const KIT_FRAG = `
  float kitH(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float kitN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(kitH(i), kitH(i + vec3(1, 0, 0)), f.x), mix(kitH(i + vec3(0, 1, 0)), kitH(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(kitH(i + vec3(0, 0, 1)), kitH(i + vec3(1, 0, 1)), f.x), mix(kitH(i + vec3(0, 1, 1)), kitH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
// (5 Dec 2026, the user: more with the textures) moss: green in the damp at the foot of the walls and climbing a little way up,
// and patches on the roofs, most on the north-facing slopes (the shaded side, away from the sun's path); and dew: from dusk to dawn the buildings darken a little and
// turn glossier, most at the walls' feet. KIT_WET is one uniform shared by every kit material, set by src/game/lighting.js
export const KIT_WET = { value: 0 };
export function kitShader(m, key) {
  const wall = WALLS.has(key), plaster = key === 'plaster', roof = key === 'roof' || key === 'slate';
  m.onBeforeCompile = s => {
    s.uniforms.uKitWet = KIT_WET;
    s.vertexShader = 'varying vec3 vKitW, vKitN;\n' + s.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vKitW = (modelMatrix * vec4(transformed, 1.0)).xyz; vKitN = normalize(mat3(modelMatrix) * objectNormal);');
    s.fragmentShader = 'varying vec3 vKitW, vKitN; uniform float uKitWet; float kitWetM = 1.0;\n' + KIT_FRAG + '\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      ${wall ? `float foot = 1.0 - smoothstep(0.05, 1.1 + kitN(vKitW * 1.7) * 0.5, vKitW.y);   // rising damp and splashed mud at the foot of the walls
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.58, 0.52), foot);
      float moss = (1.0 - smoothstep(0.1, 1.7 + kitN(vKitW * 0.9) * 0.8, vKitW.y)) * smoothstep(0.42, 0.7, kitN(vKitW * 1.9) * 0.7 + kitN(vKitW * 6.0) * 0.3);   // moss creeping up from the damp foot
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.11, 0.04), moss * 0.75);
      kitWetM = 0.45 + foot * 0.55;` : ''}
      ${plaster ? `float st = kitN(vKitW * vec3(0.7, 0.35, 0.7)) * 0.65 + kitN(vKitW * 2.3) * 0.35;   // broad weather stains, taller than wide
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.8, 0.76, 0.68), smoothstep(0.5, 0.85, st));` : ''}
      ${roof ? `float rm = mix(0.55, 1.0, smoothstep(0.05, 0.45, -vKitN.z)) * smoothstep(0.5, 0.76, kitN(vKitW * 0.8) * 0.6 + kitN(vKitW * 3.3) * 0.4);   // moss in patches, most on the north slopes
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.1, 0.035), rm * 0.8);` : ''}
      diffuseColor.rgb *= 1.0 - uKitWet * 0.12 * kitWetM;`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor *= 1.0 - uKitWet * 0.6 * kitWetM;`);
  };
  m.customProgramCacheKey = () => 'kit-' + key;
}
// Roof and wall variants (5 Dec 2026, the user: roof textures and brick walls for some variation; tools/building_variants.py):
// a building's own copy of a kit material wearing another Poly Haven scan, at about the scan's real size (the kit's UVs run one
// unit per SCALE metres of its own surface). 1024 px on every preset; each variant's three maps are loaded once, the first time
// a building asks for it. Their colours are the scans' own: no per-building tint
const KIT_SCALE = { roof: 3.0, plaster: 2.0, stone: 2.5, wood: 1.6, timber: 1.6, slate: 2.4 };
const KIT_VAR = { roof2: { surf: 'roof', size: 3.2, ao: 0.5, ns: 1.6 }, roof3: { surf: 'roof', size: 3.2, ao: 0.45, ns: 1.6 },   // (tiles shown a little over real size, like the kit's own roof_09)
  thatch: { surf: 'roof', size: 2.2, ao: 0.8, ns: 2.0 }, brick: { surf: 'plaster', size: 2.0, ao: 0.6, ns: 1.2 }, brick2: { surf: 'stone', size: 1.5, ao: 0.35, ns: 1.2 },
  planks: { surf: 'plaster', size: 1.8, ao: 0.7, ns: 1.5 },
  ashlar: { surf: 'stone', size: 2.2, ao: 0.6, ns: 1.3 }, paint: { surf: 'wood', size: 1.5, ao: 0.6, ns: 1.2 },
  cracked: { surf: 'plaster', size: 1.85, ao: 0.6, ns: 1.3 }, slate2: { surf: 'slate', size: 3.0, ao: 0.45, ns: 1.3 },
  mossy: { surf: 'plaster', size: 2.2, ao: 0.6, ns: 1.2 },
  fort: { surf: 'stone', size: 2.0, ao: 0.5, ns: 1.2 },
  // the farm and the woodcutter's hut (9 Dec 2026, the user: Poly Haven textures on the farm and its buildings)
  daub: { surf: 'plaster', size: 2.0, ao: 0.7, ns: 1.3 }, reed: { surf: 'roof', size: 2.2, ao: 0.8, ns: 1.8 },
  barnwood: { surf: 'plaster', size: 1.9, ao: 0.7, ns: 1.4 }, fieldst: { surf: 'stone', size: 1.5, ao: 0.6, ns: 1.3 },
  logs: { surf: 'plaster', size: 1.4, ao: 0.7, ns: 1.4 }, weath: { surf: 'timber', size: 2.0, ao: 0.6, ns: 1.3 } };   // (the town walls' fortress stones, on the watch post outside the town; 9 Dec 2026)
const varTex = new Map();
export function kitVariant(src, key) {
  const V = KIT_VAR[key]; if (!V) return null;
  let T = varTex.get(key);
  if (!T) { const tl = new THREE.TextureLoader(), r = KIT_SCALE[V.surf] / V.size, like = src.map;
    const ld = (f, srgb) => { const t = tl.load(`/img/buildings/${key}_${f}.webp`); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.channel = like?.channel ?? 0; t.repeat.set(r * (like?.repeat.x ?? 1), r * (like?.repeat.y ?? 1)); return t; };
    T = { c: ld('c', true), n: ld('n'), arm: ld('arm') }; varTex.set(key, T); }
  const m = src.clone(); m.name = src.name + ':' + key;
  m.map = T.c; m.normalMap = T.n; m.aoMap = T.arm; m.roughnessMap = T.arm; m.roughness = 1; m.aoMapIntensity = V.ao; m.color.set(0xffffff);
  m.normalScale.set(Math.sign(src.normalScale.x || 1) * V.ns, Math.sign(src.normalScale.y || 1) * V.ns);
  kitShader(m, V.surf === 'roof' || V.surf === 'slate' ? V.surf : 'stone');   // (walls: damp at the foot like the others, no limewash stains)
  return m;
}
async function upgradeKit(scene) {
  const mats = new Map(); scene.traverse(o => { if (o.isMesh && KIT_SURF[o.material.name]) mats.set(o.material.name, o.material); });
  const tl = new THREE.TextureLoader(), load = (url, like, srgb) => tl.loadAsync(url).then(t => {
    t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8;
    if (like) { t.wrapS = like.wrapS; t.wrapT = like.wrapT; t.repeat.copy(like.repeat); t.offset.copy(like.offset); t.rotation = like.rotation; t.channel = like.channel; }
    else t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t; }).catch(() => null);
  await Promise.all([...mats].map(async ([key, m]) => {
    const arm = await load(`/img/buildings/${key}_arm.webp`, m.map);
    // the 2048 px colour and normal maps go into the glb's own textures when the graphics allow (src/render/sharp-textures.js, 14 Dec 2026)
    if (m.map) sharpable(m.map, `/img/buildings/${key}_c_2k.webp`); if (m.normalMap) sharpable(m.normalMap, `/img/buildings/${key}_n_2k.webp`);
    if (arm) { m.aoMap = arm; m.aoMapIntensity = KIT_SURF[key].ao; m.roughnessMap = arm; m.roughness = 1; }
    if (KIT_SURF[key].ns) m.normalScale.multiplyScalar(KIT_SURF[key].ns);
    if (key === 'stone') m.color.multiply(new THREE.Color(1.0, 0.95, 0.88));   // the scan's grey reads blue next to the warm plaster and timber
    kitShader(m, key); m.needsUpdate = true;
  }));
}

export async function loadModels(onProgress) {
  let index;
  try { const r = await fetch('/models/index.json', { cache: 'no-cache' }); if (!r.ok) return MODELS; index = await r.json(); } catch { return MODELS; }
  const jobs = [];
  for (const kind of ['characters', 'props']) for (const [id, e] of Object.entries(index[kind] || {})) {
    jobs.push(loader.loadAsync(e.file).then(g => {
      g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material.map) o.material.map.anisotropy = 8; } });
      // normalise to real-world height, feet on the ground
      const box = new THREE.Box3().setFromObject(g.scene), h = box.max.y - box.min.y;
      MODELS[kind][id] = { ...e, gltf: g, scale: h > 0 ? e.height / h : 1, minY: box.min.y };
      onProgress?.(id);
    }).catch(err => console.warn('model failed', id, err)));
  }
  // town buildings (Blender kit, Dark fantasy only): one file, a top-level node per building id
  if (index.buildings && THEME.id === 'dark') jobs.push(loader.loadAsync(index.buildings.file).then(async g => {
    await upgradeKit(g.scene);
    for (const o of g.scene.children) {
      o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; if (m.material.map) m.material.map.anisotropy = 8; } });
      MODELS.buildings[o.name.replace(/\.\d+$/, '')] = o;
    }
    // a building with its own model file (town.json "model"; 18 Nov 2026: the Meshy-made houseM) instead of the kit's
    await Promise.all(BUILDINGS.filter(b => b.model).map(b => loader.loadAsync(`/models/${b.model}.glb`).then(h => {
      const n = h.scene.children[0];
      n.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; if (m.material.map) m.material.map.anisotropy = 8; } });
      MODELS.buildings[b.id] = n;
    }).catch(err => console.warn('building model failed', b.id, err))));
    onProgress?.('buildings');
  }).catch(err => console.warn('buildings failed', err)));
  // Poly Haven's scanned rocks, stumps, a dead trunk and small town clutter (CC0; cut down by tools/polyhaven_props.py, 4 Dec 2026),
  // Dark fantasy only: MODELS.ph[id] = the model's parts, each { name, geo, mat, size } with its node's transform baked in,
  // the model centred on x/z and standing on y = 0 (each rock of a rock set on its own), so world.js can merge copies of them into its batches
  if (THEME.id === 'dark') for (const id of PH_MODELS) jobs.push(loader.loadAsync(`/models/ph/${id}.glb`).then(g => {
    g.scene.updateMatrixWorld(true); const parts = [], all = new THREE.Box3(), split = id.startsWith('rock_moss_set');   // (a rock set's parts are separate rocks: each centred on its own)
    g.scene.traverse(o => { if (!o.isMesh) return;
      const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); geo.computeBoundingBox(); all.union(geo.boundingBox);
      const mat = o.material; if (mat.map) mat.map.anisotropy = 8;
      parts.push({ name: o.name, geo, mat });
    });
    for (const p of parts) { const b = split ? p.geo.boundingBox : all; p.geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); }
    for (const p of parts) { p.geo.computeBoundingBox(); p.size = (split ? p.geo.boundingBox : all).getSize(new THREE.Vector3()); }   // (a whole model's parts share its size)
    MODELS.ph[id] = parts; onProgress?.(id);
  }).catch(err => console.warn('ph model failed', id, err)));
  // Poly Haven's trees baked into leaf cards (tools/polyhaven_trees.py, 4 Dec 2026), Dark fantasy only: MODELS.phTree[tag] =
  // { wood: [{ geo, mat }], cards, atlas, h }, the trunk's foot at the origin; nature.js makeTree builds the trees from them
  if (THEME.id === 'dark') for (const tag of PH_TREES) jobs.push(Promise.all([loader.loadAsync(`/models/phtrees/${tag}.glb`), new THREE.TextureLoader().loadAsync(`/models/phtrees/${tag}.webp`)]).then(([g, atlas]) => {
    g.scene.updateMatrixWorld(true); const wood = []; let cards = null; const all = new THREE.Box3();
    g.scene.traverse(o => { if (!o.isMesh) return; const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); geo.computeBoundingBox(); all.union(geo.boundingBox);
      if (o.material.name.endsWith('_cards')) cards = geo; else { if (o.material.map) o.material.map.anisotropy = 8; wood.push({ geo, mat: o.material }); } });
    // the trunk's foot: the middle of the wood's lowest 30 cm
    let fx = 0, fz = 0, n = 0;
    for (const w of wood) { const p = w.geo.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < all.min.y + 0.3) { fx += p.getX(i); fz += p.getZ(i); n++; } }
    if (n) { fx /= n; fz /= n; }
    for (const q of [...wood.map(w => w.geo), cards]) q?.translate(-fx, -all.min.y, -fz);
    if (cards?.attributes.color?.itemSize === 4) {   // rgb only, like the other leaf cards
      const c4 = cards.attributes.color, c3 = new Float32Array(c4.count * 3); for (let i = 0; i < c4.count; i++) { c3[i * 3] = c4.getX(i); c3[i * 3 + 1] = c4.getY(i); c3[i * 3 + 2] = c4.getZ(i); }
      cards.setAttribute('color', new THREE.BufferAttribute(c3, 3));
    }
    if (cards) {   // every card lit as if facing out of the crown (normals from the crown's middle, leaning up), as the code-built crowns are
      cards.computeBoundingBox(); const ctr = cards.boundingBox.getCenter(new THREE.Vector3()), p = cards.attributes.position, nrm = cards.attributes.normal, v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).sub(ctr).normalize().lerp(up, 0.3).normalize(); nrm.setXYZ(i, v.x, v.y, v.z); }
      const ix = cards.index; for (let t = 0; t < ix.count; t += 3) { const a = ix.getX(t + 1); ix.setX(t + 1, ix.getX(t + 2)); ix.setX(t + 2, a); }   // (the bake winds them the other way round: the outside is the front)
    }
    atlas.flipY = false; atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4;
    MODELS.phTree[tag] = { wood, cards, atlas, h: all.max.y - all.min.y }; onProgress?.(tag);
  }).catch(err => console.warn('ph tree failed', tag, err)));
  await Promise.all(jobs);
  return MODELS;
}
const PH_TREES = ['island_tree_01', 'island_tree_02', 'tree_small_02'];
const PH_MODELS = ['rock_moss_set_01', 'rock_moss_set_02', 'boulder_01', 'tree_stump_01', 'tree_stump_02', 'dead_tree_trunk',
  'wicker_basket_01', 'wicker_basket_02', 'jug_01', 'ceramic_pot', 'vintage_oil_lamp', 'kite_shield',
  'coast_rocks_03', 'coast_rocks_05', 'dutch_ship_large_01', 'dutch_ship_medium', 'modular_wooden_pier',
  'wooden_crate_01', 'wooden_crate_02', 'wine_barrel_01', 'wooden_bucket_01', 'wooden_lantern_01', 'hatchet',
  'large_castle_door', 'gothic_statue', 'round_wooden_table_01', 'WoodenTable_01', 'wooden_candlestick', 'wooden_bowl_01', 'marble_bust_01', 'ornate_medieval_mace', 'ornate_war_hammer', 'ornate_medieval_dagger',
  // outside the town and in the farmhouse (9 Dec 2026): big rocks, a standing-stone circle, the camp's fire pit and axe, the farm kitchen
  'namaqualand_boulder_02', 'namaqualand_boulders_01', 'rock_face_01', 'stone_fire_pit', 'wooden_axe_03', 'painted_wooden_table', 'painted_wooden_chair_01', 'wooden_bookshelf_worn',
  // round the lake, the pond and the bog (9 Dec 2026)
  'moss_01', 'nettle_plant', 'dead_tree_trunk_02', 'dead_quiver_trunk', 'root_cluster_01', 'fern_02', 'namaqualand_boulder_05', 'dry_branches_medium_01'];

// static prop instance (shares geometry/materials)
export function propInstance(type, x, z, rotY = 0, scaleMul = 1) {
  const m = MODELS.props[type]; if (!m) return null;
  const o = m.gltf.scene.clone(true); const s = m.scale * scaleMul;
  o.scale.setScalar(s); o.position.set(x, -m.minY * s, z); o.rotation.y = rotY + (m.yaw || 0);
  return o;
}

// accumulated scale from `stop` down to `o` (bones in Meshy rigs often carry 0.01 scales)
function worldScale(o, stop) { let s = 1; for (let p = o; p && p !== stop; p = p.parent) s *= p.scale.x; return s; }

// Skinned character with the same interface as the procedural makeCharacter()
// stand-ins until a dedicated model exists: [base model, size multiplier, colour tint]
// (a tint can be [r, g, b] above 1 to lighten the base texture)
const STAND_INS = {
  captain: ['bandit', 1.12, 0x8a7a70],
  goblin_chief: ['goblin', 1.25, [0.78, 0.72, 0.62]],   // (9 Dec 2026: a bigger, browner goblin; the Grave Knight has its own body now)
  // the main story's named elites (15 Dec 2026, shared/sim/common.js): bigger, recoloured versions of their kin
  gristle: ['goblin', 1.45, [0.95, 0.66, 0.48]],          // Gristle, the goblins' boss at Haldane Farm: big and rust-brown
  bellringer: ['skeleton_knight', 1.2, [0.72, 0.62, 0.5]],   // the burned hamlet's Bell-ringer: sooty, scorched mail
  mire_mother: ['cultist', 1.22, [0.6, 0.95, 0.55]],      // Mother Mire: a bigger cultist, green from the mire's fire
  grave_herald: ['pale_cultist', 1.3, 'herald'],          // the Grave Herald: the Pale Herald's look, larger
  // first-map animals: two Blender-made bases, variants by size and coat colour
  wolf_black: ['wolf', 1.05, [0.42, 0.4, 0.4]],
  dire_wolf: ['wolf', 1.38, [0.62, 0.56, 0.5]],
  pack_leader: ['wolf', 1.52, [1.75, 1.75, 1.8]],
  bear_black: ['bear', 1.0, [0.3, 0.29, 0.3]],
  cave_bear: ['bear', 1.32, [1.35, 1.38, 1.3]],
  // the deep wilds: the same bases, sized and coloured for their element
  blight_wolf: ['wolf', 1.15, [0.62, 0.7, 0.36]],
  frost_wolf: ['wolf', 1.22, [1.55, 1.7, 1.85]],
  ash_bear: ['bear', 1.12, [0.26, 0.23, 0.22]],
  storm_bear: ['bear', 1.48, [0.5, 0.56, 0.7]],
  // the Hollow Deep (shared/dungeon.js): pale, blind-looking cave wolves, cultists in black and purple, and its master
  cave_wolf: ['wolf', 1.12, [0.78, 0.8, 0.9]],
  hollow_king: ['bear', 2.1, [0.78, 0.66, 0.72]],
  // Frostfang Glacier (shared/glacier.js): one Meshy ice golem (14 Nov 2026) at three sizes: the shard golem small and
  // paler, the Glacial Colossus huge and deeper blue. If its file is missing, a bandit turned to ice stands in.
  ice_golem: ['bandit', 1.45, 'ice'],
  frozen_warrior: ['bandit', 1.0, 'ice'],
  // the glacier's guardians (milestone 2): the Crystal Matron a violet-glassy golem, the Bridge Warden a big dark-blue
  // one, the Pale Herald and his cultists pale masked men (no Meshy credits: existing models, tinted)
  crystal_matron: ['ice_golem', 1.25, [1.25, 1.0, 1.55]],
  bridge_warden: ['ice_golem', 1.4, [0.62, 0.74, 1.0]],
  pale_herald: ['pale_cultist', 1.2, 'herald'],   // (9 Dec 2026) the Pale Cultists' own body (the Meshy community's white-robed priest), bigger, glowing faintly violet
   // milestone 4: a figure of rime that throws ice shards   // the Frozen Shrine's statues: warriors caught in the ice mid-swing
  shard_golem: ['ice_golem', 0.62, [1.1, 1.2, 1.35]],
  frost_colossus: ['ice_golem', 1.9, [1.3, 1.4, 1.5]],   // paler, so he stands out on his hall's blue floor
};
// Meshy models that fight with their fists: no sabre in the right hand
const UNARMED = new Set(['candle_wraith', 'ice_golem', 'townswoman', 'labourer', 'townsman', 'smith', 'herbalist', 'harbourmaster', 'captain_hale', 'aldous', 'tanner', 'fenn', 'tamsin', 'corin', 'ysolde', 'bram', 'orla', 'jory', 'goblin', 'skeleton', 'skeleton_warden', 'skeleton_knight', 'wraith', 'cultist', 'pale_cultist', 'brute', 'warlord', 'rime_caster', 'zombie', 'skeleton_archer', 'sentinel']);   // (goblin, skeleton, the warden, the knight, the wraith: they carry their own club and sword, 9 Dec 2026)   // no sword in the hand: the golems, the townsfolk, the quest people and vendors
// what to use when a stand-in's own base isn't there either (the golem sizes before the Meshy golem exists)
const STAND_BACKUP = { shard_golem: ['bandit', 0.95, 'ice'], frost_colossus: ['bandit', 2.4, 'ice'] };

// opts.hold: 'hammer' puts a smith's hammer in the right hand (Oswin at his anvil)
export function modelCharacter(id, opts = {}) {
  let m = MODELS.characters[id], mul = 1, tint = null, baseId = id;
  if (!m && STAND_INS[id] && MODELS.characters[STAND_INS[id][0]]) { baseId = STAND_INS[id][0]; m = MODELS.characters[baseId]; mul = STAND_INS[id][1]; tint = STAND_INS[id][2]; }
  if (!m && STAND_BACKUP[id] && MODELS.characters[STAND_BACKUP[id][0]]) { baseId = STAND_BACKUP[id][0]; m = MODELS.characters[baseId]; mul = STAND_BACKUP[id][1]; tint = STAND_BACKUP[id][2]; }
  const iceLook = tint === 'ice', paleLook = tint === 'pale' || (tint === 'herald' && baseId === 'bandit'), tintC = tint == null || iceLook || paleLook || tint === 'herald' ? null : Array.isArray(tint) ? new THREE.Color(...tint) : new THREE.Color(tint);
  if (!m) return null;
  const root = new THREE.Group(); const body = cloneSkinned(m.gltf.scene);
  body.scale.setScalar(m.scale); root.scale.setScalar(mul); body.position.y = -m.minY * m.scale; body.rotation.y = m.yaw || 0; root.add(body);
  const mats = [];
  body.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); if (tintC) o.material.color.multiply(tintC);
    if (iceLook) Object.assign(o.material, { map: null, roughness: 0.2, metalness: 0.1, flatShading: true }), o.material.color.set(0xa8d4ea), o.material.emissive?.set(0x163e58), o.material.needsUpdate = true;   // a figure of glacier ice (stand-in until the Meshy golem)
    if (paleLook) Object.assign(o.material, { map: null, roughness: 0.85, metalness: 0 }), o.material.color.set(tint === 'herald' ? 0xe4e0e8 : 0xcdc8be), o.material.emissive?.set(tint === 'herald' ? 0x3a1c58 : 0x000000), o.material.needsUpdate = true;   // the Pale King's servants
    if (tint === 'herald' && !paleLook) o.material.emissive?.set(0x2a1240), o.material.needsUpdate = true;   // the Herald on the priest's own body: its texture kept, a faint violet glow
    if ((baseId === 'sentinel' || baseId === 'candle_wraith') && o.material.map) Object.assign(o.material, { emissiveMap: o.material.map }), o.material.emissive.set(0xffffff), o.material.emissiveIntensity = baseId === 'sentinel' ? 0.55 : 0.8, o.material.needsUpdate = true;   // (9 Dec 2026) the Hooded Sentinel's blue-veined armour glows a little (its own texture lit: the black stays black)
    mats.push(o.material); o.frustumCulled = false; } });
  // clips that walk away from where they started (Meshy's carry walks: the hips travel forward through the clip and snap back
  // when it loops): the forward travel is taken out once per model, and the clip's own ground speed kept (m.inPlace, m/s), so
  // the walk can be played at the rate the figure really moves (9 Dec 2026, the farm workers slid; the speed used is the
  // planted foot's, stride() below, when it can be measured)
  if (!m.inPlace) { m.inPlace = {};
    let hips = null; m.gltf.scene.traverse(o => { if (!hips && o.isBone && /hips/i.test(o.name)) hips = o; });
    const ps = new THREE.Vector3(); if (hips?.parent) { m.gltf.scene.updateMatrixWorld(true); hips.parent.getWorldScale(ps); }
    for (const clip of m.gltf.animations) { const tr = hips && clip.tracks.find(t => t.name === hips.name + '.position'); if (!tr) continue;
      const v = tr.values, n = v.length / 3, T = tr.times, dur = T[n - 1] - T[0]; if (n < 2 || dur <= 0) continue;
      const dx = v[(n - 1) * 3] - v[0], dz = v[(n - 1) * 3 + 2] - v[2], d = Math.hypot(dx, dz) * ps.x * m.scale;
      if (d < 0.5) continue;   // (half a metre or more: a walk that travels; the rest only shift their weight)
      for (let i = 0; i < n; i++) { const k = (T[i] - T[0]) / dur; v[i * 3] -= dx * k; v[i * 3 + 2] -= dz * k; }
      m.inPlace[clip.name] = d / dur; } }
  // the ground speed a walk clip is made for, measured once per model and clip from the clip itself: how fast a planted foot moves
  // back under the body (m/s). Walkers that pass opts.strideFit (the townsfolk and the farm's people) play their walk at the
  // rate that matches how fast they really move, so their feet stay planted (9 Dec 2026: at the assumed 1.6 m/s they slid)
  const stride = n => { m.stride ||= {}; if (n in m.stride) return m.stride[n];
    const clip = m.gltf.animations.find(c => c.name === n); let v = 0;
    if (clip) { const sc = m.gltf.scene, mx = new THREE.AnimationMixer(sc), act = mx.clipAction(clip); act.play();
      const feet = []; sc.traverse(o => { if (o.isBone && /^(left|right)foot$/i.test(o.name)) feet.push(o); });
      const N = Math.max(20, Math.round(clip.duration * 60)), dt = clip.duration / N, P = feet.map(() => []), w = new THREE.Vector3();
      for (let k = 0; k <= N; k++) { mx.setTime(k * dt); sc.updateMatrixWorld(true); feet.forEach((f, j) => { f.getWorldPosition(w); P[j].push([w.x * m.scale, w.y * m.scale, w.z * m.scale]); }); }
      act.stop(); mx.uncacheRoot(sc); sc.updateMatrixWorld(true);
      let d = 0, t = 0; for (const q of P) { const lo = Math.min(...q.map(p => p[1]));
        for (let k = 1; k < q.length; k++) if (q[k][1] < lo + 0.02 && q[k - 1][1] < lo + 0.02) { d += Math.hypot(q[k][0] - q[k - 1][0], q[k][2] - q[k - 1][2]); t += dt; } }
      v = t > 0 ? d / t : 0; }
    return (m.stride[n] = v > 0.2 && v < 4 ? v : 0); };
  const mixer = new THREE.AnimationMixer(body); const A = {};
  for (const clip of m.gltf.animations) A[clip.name] = mixer.clipAction(clip);
  const has = n => !!A[n];
  for (const n of ['attack', 'hit', 'death']) if (A[n]) { A[n].setLoop(THREE.LoopOnce, 1); A[n].clampWhenFinished = n === 'death'; }
  // muzzle at the left hand bone (fallback: chest height in front)
  let hand = null; body.traverse(o => { if (!hand && o.isBone && /hand/i.test(o.name) && /left|_l$|\.l$/i.test(o.name)) hand = o; });
  const muzzle = new THREE.Object3D(); (hand || root).add(muzzle); if (!hand) muzzle.position.set(0, 1.35, 0.5);
  // sabre in the right hand (Meshy characters come empty-handed)
  let rHand = null; body.traverse(o => { if (!rHand && o.isBone && /hand/i.test(o.name) && /right|_r$|\.r$/i.test(o.name)) rHand = o; });
  if (rHand && !UNARMED.has(baseId)) {
    const steel = new THREE.MeshStandardMaterial({ color: 0xd0d4d8, roughness: 0.25, metalness: 0.95 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xb08a3a, roughness: 0.35, metalness: 0.9 });
    const grip = new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.6 });
    const sword = new THREE.Group(); const inv = 1 / (m.scale * worldScale(rHand, body)); sword.scale.setScalar(inv);
    const part = (g, mat, y) => { const me = new THREE.Mesh(g, mat); me.position.y = y; me.castShadow = true; me.userData.ownGeo = true; sword.add(me); };
    part(new THREE.CylinderGeometry(0.016, 0.018, 0.12, 6), grip, 0);
    part(new THREE.BoxGeometry(0.13, 0.016, 0.03), brass, 0.065);
    const blade = new THREE.BoxGeometry(0.028, 0.78, 0.006); blade.translate(0, 0.46, 0); part(blade, steel, 0);
    const o = m.sword || { pos: [0, 0.08, 0.02], rot: [Math.PI / 2, 0, 0] };
    sword.position.set(...o.pos).multiplyScalar(inv); sword.rotation.set(...o.rot);
    rHand.add(sword);
  }
  if (rHand && opts.hold === 'hammer') {   // a smith's hammer: ash handle, iron head (a few shared-size boxes; freed with the figure)
    const iron = new THREE.MeshStandardMaterial({ color: 0x4a4a4e, roughness: 0.5, metalness: 0.8 }), ash = new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.7 });
    const ham = new THREE.Group(), inv = 1 / (m.scale * worldScale(rHand, body)); ham.scale.setScalar(inv);
    const part = (g, mat) => { const me = new THREE.Mesh(g, mat); me.castShadow = true; me.userData.ownGeo = true; ham.add(me); return me; };
    part(new THREE.CylinderGeometry(0.016, 0.02, 0.42, 6).translate(0, 0.12, 0), ash);
    part(new THREE.BoxGeometry(0.15, 0.065, 0.065).translate(0, 0.33, 0), iron);
    ham.position.set(0, 0.08, 0.02).multiplyScalar(inv); ham.rotation.set(Math.PI / 2, 0, 0); rHand.add(ham);
  }

  let base = null, oneShot = null, dead = false, hitT = 0, speedS = 0, idleAs = null, walkAs = null;   // idleAs / walkAs: a clip played instead of idle while standing (talk, work) / of walk (the farm workers carrying)
  // natural ground speed of each gait at 1x (from the creature build; humans keep the old values)
  const gWalk = (m.gait?.walk || (opts.strideFit && !m.gait && stride('walk')) || 1.6) * mul, gRun = (m.gait?.run || 5.2) * mul;
  const runAt = m.gait ? gWalk + (gRun - gWalk) * 0.35 : 3.2;
  const playBase = n => {
    if (!has(n) || base === A[n]) return;
    const next = A[n]; next.reset().setEffectiveWeight(1).fadeIn(0.2).play(); if (base) base.fadeOut(0.2); base = next;
  };
  const shot = (n, timeScale = 1) => {
    if (!has(n) || dead) return; const a = A[n]; a.reset(); a.timeScale = timeScale; a.setEffectiveWeight(1).fadeIn(0.08).play(); oneShot = a;
  };
  mixer.addEventListener('finished', e => { if (e.action === oneShot && !dead) { oneShot.fadeOut(0.15); oneShot = null; } });
  playBase(has('idle') ? 'idle' : Object.keys(A)[0]);

  // fight motion, laid over the clips (13 Nov 2026: "they look like they are just standing"): while a creature fights,
  // it crouches and leans in, shifts its weight and watches you; each attack winds up, lunges forward and comes back;
  // each hit knocks it back a little. Pure maths on the body's position and rotation: no extra clips, nothing allocated.
  const four = !!m.gait, H = m.height || 1.7, y0 = body.position.y, yaw0 = body.rotation.y;
  const ATK = (A.attack?.getClip().duration || 0.8) / 1.25, LUNGE = (four ? 0.38 : 0.22) * H, seed = Math.random() * 20;
  let fightW = 0, lungeT = -1, lungeDur = ATK, flinchT = 0, clock = 0, whiteT = 0;
  const motion = createCombatMotion();

  return {
    root, body, mats, muzzle, state: { phase: 0 }, skinned: true,
    // when the creature leaves the scene: free what this copy made for itself (its materials, sword, the skeleton's bone
    // data and the mixer's caches); the model's shared shapes and textures stay. Dungeon copies make new creatures every run
    dispose() { mixer.stopAllAction(); mixer.uncacheRoot(body);
      root.traverse(o => { if (o.isSkinnedMesh) o.skeleton?.dispose(); if (o.isMesh) { if (o.userData.ownGeo) o.geometry.dispose(); if (!o.userData.sharedMat) o.material.dispose(); } }); },
    prepareAttack: motion.begin,
    cancelAttack: motion.clear,
    swing(event) {
      shot('attack', 1.25);
      lungeT = 0;
      lungeDur = ATK;
      if (event?.contact) {
        motion.begin(event);
        lungeDur = event.contact / 0.42;
      }
    },
    roar() { shot('roar', 1.1); },   // bears rear up and roar when they spot you
    shoot() { shot('attack', 1.6); },
    hurt() { hitT = 0.18; flinchT = 0.22; if (!oneShot) shot('hit', 1.2); },
    flash() { whiteT = 0.14; },   // a killing blow: a white flash (held through the hit-stop: update(0) doesn't count it down)
    setDead(d) {
      if (d && !dead) {
        motion.clear();
        lungeT = -1;
      }
      if (d && !dead) { dead = true; if (oneShot) oneShot.stop(); oneShot = null; if (has('death')) { base?.fadeOut(0.1); A.death.reset().fadeIn(0.1).play(); base = A.death; } else body.rotation.x = -Math.PI / 2; }
      else if (!d && dead) { dead = false; A.death?.stop(); body.rotation.x = 0; base = null; playBase('idle'); }
    },
    setSit() {},
    setIdle(n) { idleAs = n && has(n) ? n : null; },
    setWalk(n) { walkAs = n && has(n) ? n : null; },
    clipLen(n) { return A[n]?.getClip().duration || 0; },
    update(dt, speed, fight = false) {
      speedS += (speed - speedS) * Math.min(1, dt * 10); clock += dt;
      if (!dead) {
        const n = speedS > runAt && has('run') ? 'run' : speedS > 0.4 && has('walk') ? 'walk' : idleAs || 'idle';
        if (n === 'walk' && walkAs) { playBase(walkAs); A[walkAs].timeScale = THREE.MathUtils.clamp(speedS / ((stride(walkAs) || m.inPlace[walkAs]) * mul || gWalk), 0.5, 2.5); }   // (at its own ground speed: the feet don't slide)
        else playBase(n);
        // play each gait at the rate it was built for, so planted feet don't slide (bigger variants take longer strides)
        if (n === 'run') A.run.timeScale = THREE.MathUtils.clamp(speedS / gRun, 0.6, 1.5);
        if (n === 'walk') A.walk.timeScale = THREE.MathUtils.clamp(speedS / gWalk, 0.5, 2.0);
        if (n === 'idle') A.idle.timeScale = 1 + fightW * 0.9;   // breathing hard in a fight
      }
      // the fight motion (see above)
      fightW += ((fight && !dead && speedS < 0.8 ? 1 : 0) - fightW) * Math.min(1, dt * 6);
      let fz = 0, rx = 0, rz = 0, ry = 0, py = 0;
      if (!dead) {
        if (fightW > 0.005) {
          const t = clock + seed;
          rx += fightW * ((four ? 0.07 : 0.11) + 0.035 * Math.sin(t * 3.3));    // lean in, heaving
          rz += fightW * 0.07 * Math.sin(t * 2.1);                               // weight from foot to foot
          ry += fightW * 0.16 * Math.sin(t * 1.3) * Math.sin(t * 0.7 + 1);       // watching, ready to turn
          py -= fightW * H * (0.05 + 0.025 * (0.5 + 0.5 * Math.sin(t * 4.2)));   // crouched, bobbing
          fz += fightW * H * 0.05 * Math.sin(t * 1.9);                           // edging in and out
        }
        if (lungeT >= 0) {
          lungeT += dt; const u = lungeT / lungeDur;
          if (u >= 1) lungeT = -1;
          else if (u < 0.22) { const k = u / 0.22; fz -= LUNGE * 0.35 * k; rx -= 0.12 * k; py -= H * 0.04 * k; }        // wind up: rock back, gather
          else if (u < 0.42) { const k = (u - 0.22) / 0.2; fz += LUNGE * (-0.35 + 1.35 * k); rx += -0.12 + 0.34 * k; }  // strike: lunge in
          else { const k = 1 - (u - 0.42) / 0.58, e = k * k; fz += LUNGE * e; rx += 0.22 * e; }                       // recover
        }
        if (flinchT > 0) { flinchT -= dt; const k = Math.max(0, flinchT / 0.22); fz -= H * 0.07 * k; rx -= 0.14 * k; }
      }
      if (!dead || body.rotation.x !== -Math.PI / 2) { body.position.z = fz; body.position.y = y0 + py; body.rotation.x = dead ? body.rotation.x : rx; body.rotation.z = rz; body.rotation.y = yaw0 + ry; }
      if (!dead) motion.update(body, H, dt, four);
      if (whiteT > 0) { whiteT -= dt; const w = Math.max(0, whiteT) / 0.14 * 2.2; for (const mm of mats) mm.emissive?.setRGB(w, w, w); }
      else if (hitT > 0) { hitT -= dt; for (const mm of mats) mm.emissive?.setRGB(Math.max(0, hitT) * 3, 0, 0); }
      mixer.update(dt);
    },
  };
}
