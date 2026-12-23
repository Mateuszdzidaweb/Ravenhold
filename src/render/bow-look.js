// Bows and crossbows by rarity. Applied to the archer's held weapon (meshy-hero/bow-model.js), the character window's
// figure and bows lying on the ground (src/game/loot.js). The models stay the same Meshy / Blender ones; each look
// builds on the one below:
//   Normal     as it comes
//   Rare       lacquered wood (richer, glossier), its metal fittings polished, a faint gold string
// Unique dark-stained wood, an edge glow and a glowing string in the rarity's orange (or its set's colour), a light
//              running along the limbs, a gem set in the grip, ribbons at the limb tips
//   Legendary  near-black wood with glowing veins that breathe, a bright gem, the same in its own colour: Emberheart's
// fire, Glacierbreaker's frost, Sorrowmaker's lightning (red-gold for any other); and its particles drifting
//              off it (src/main.js, the shared particle pool)
// Cost: own copies of the bow's materials (shared shader programs), a gem and two ribbons (shared shapes), a few lines
// of shader. Nothing per frame on the CPU but one shared time uniform.
import * as THREE from 'three';
import { THEME } from '../theme.js';

// seconds; set each frame by any archer (meshy-hero.js) or the loot (loot.js)
export const BOW_T = { value: 0 };

const THEMES = {
  emberheart: { col: 0xff7a2a, fx: [1, 0.6, 0.25, 1] },
  glacierbreaker: { col: 0x8fd8ff, fx: [0.75, 0.92, 1, 1] },
  sorrowmaker: { col: 0xa8ccff, fx: [0.8, 0.88, 1, 1] },
  hunter: { col: 0x6fd36f },
  rime: { col: 0x7fd4f0 }, // the sets' own bows (Huntsman's Longbow, Rimewalker's Arbalest)
  // black feathers and violet runes, not wood: no brown stain, and less edge glow, which would light every feather
  shadowbow: { col: 0x7edab1, stain: 0, rim: 0.1 },
  blackstorm: { col: 0xc870ff, stain: 0, rim: 0.1 },
};

const RAR_COL = [0xffffff, 0xf2d24a, 0xe08a3a, 0xff5a3a];

//            stain  sat   lacquer metalShine rim  sweep veins string
const LOOK = [
  null,
  { stain: 0.0, sat: 1.15, rough: 0.38, shine: 0.85, rim: 0.0, sweep: 0.0, veins: 0.0, string: 0.35 },
  { stain: 0.35, sat: 1.1, rough: 0.34, shine: 1.0, rim: 0.32, sweep: 0.55, veins: 0.0, string: 1.4 },
  { stain: 0.62, sat: 1.0, rough: 0.3, shine: 1.0, rim: 0.55, sweep: 0.7, veins: 1.0, string: 2.6 },
];

export function bowTheme(rarity, wl) {
  const theme = THEMES[wl];
  return { col: new THREE.Color(theme?.col ?? RAR_COL[rarity] ?? 0xffffff), fx: theme?.fx || null };
}

function bowMat(src, L, U) {
  const material = src.clone();
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vBo = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      uniform float uBT, uStain, uSat, uRough, uShine, uRim, uSweep, uVeins; uniform vec3 uBCol; varying vec3 vBo;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      float bMetal; { vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), sat = (mx - mn) / max(mx, 1e-4), l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        bMetal = max(smoothstep(0.35, 0.6, sat) * step(c.b, c.g) * smoothstep(0.55, 0.75, c.g / max(c.r, 1e-4)) * smoothstep(0.08, 0.18, l), (1.0 - smoothstep(0.08, 0.18, sat)) * smoothstep(0.12, 0.25, l));
        vec3 w = mix(c, vec3(l) * vec3(0.62, 0.5, 0.46), uStain);   // the wood stained darker
        w = max(mix(vec3(dot(w, vec3(0.2126, 0.7152, 0.0722))), w, uSat), 0.0);
        diffuseColor.rgb = mix(w, c, bMetal); }`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
      metalnessFactor = mix(metalnessFactor, 0.92, bMetal * uShine);
      roughnessFactor = mix(min(roughnessFactor, uRough), 0.22, bMetal * uShine);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
      { float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.4) * uRim;
        float band = uSweep * smoothstep(0.07, 0.0, abs(vBo.y - (fract(uBT * 0.32) * 1.8 - 0.9)));
        float vein = uVeins * (1.0 - smoothstep(0.0, 0.09, abs(sin(vBo.y * 36.0 + sin(vBo.x * 71.0) * 1.8 + sin(vBo.z * 63.0) * 1.4)))) * (1.0 - bMetal) * (0.55 + 0.45 * sin(uBT * 2.3 + vBo.y * 5.0));
        totalEmissiveRadiance += uBCol * (rim + band * (0.4 + bMetal) + vein * 0.9 + bMetal * uRim * 0.2); }`,
      );
  };
  material.customProgramCacheKey = () => (src.customProgramCacheKey?.() || '') + '|bowlook';
  return material;
}

// Where the gem is set, in metres, measured on each model so that half of it stands out of the wood: on a bow's back
// just above his hand, on top of a crossbow's stock. A model that isn't listed gets no gem.
const GEM_PLACES = {
  bow_m0: [-0.008, 0.1, 0],
  bow_m1: [-0.03, 0.1, 0],
  bow_m2: [-0.044, 0.1, 0],
  bow_m3: [-0.017, 0.1, 0],
  bow_m4: [-0.027, 0.1, 0],
  runebound_bow: [-0.039, 0.1, 0],
  raven_bow: [-0.024, 0.1, 0],
  blackstorm_bow: [-0.004, 0.08, 0],
  shadowbow_bow: [-0.027, 0.09, 0],
  crossbow_v0: [-0.02, 0.1, 0.02],
  crossbow_v1: [0.007, 0.1, 0.02],
  crossbow_v2: [0, 0.1, 0.03],
};

// shared shapes; the ribbons, tied below the limb tips, sway in their shader
const GEM = new THREE.OctahedronGeometry(1, 0);
const RIBBON = new THREE.PlaneGeometry(0.022, 0.24, 1, 6).translate(0, -0.12, 0);

function ribbonMat(col, U) {
  const material = new THREE.MeshStandardMaterial({
    color: col,
    emissive: col,
    emissiveIntensity: 0.35,
    roughness: 0.6,
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uBT = U.uBT;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uBT;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n  float k = -position.y / 0.24; transformed.x += sin(uBT * 3.1 + position.y * 18.0) * 0.025 * k; transformed.z += cos(uBT * 2.3 + position.y * 11.0) * 0.018 * k;',
      );
  };
  material.customProgramCacheKey = () => 'bowribbon';
  return material;
}

// `root`: the item model (item-models.js).
function addGem(root, colour, isLegendary) {
  const place = GEM_PLACES[root.userData.modelId];
  if (!place || THEME.id !== 'dark') return;
  const material = new THREE.MeshStandardMaterial({
    color: colour,
    emissive: colour,
    emissiveIntensity: isLegendary ? 2.2 : 1.2,
    roughness: 0.15,
    metalness: 0.2,
    flatShading: true,
  });
  const gem = new THREE.Mesh(GEM, material);
  gem.scale.setScalar(isLegendary ? 0.03 : 0.022);
  gem.position.fromArray(place);
  gem.userData.shared = true;
  root.add(gem);
}

// dress a bow or crossbow model (already in its holder group) for its rarity (0-3) and Legendary or set id. Returns
// { col, fx } (fx: its particle colour, Legendary only) or null when there's nothing to do (Normal)
// opts: crossbow, root (the item model inside a holder, for the gem and ribbons)
export function dressBow(model, rarity, wl, opts = {}) {
  const L = LOOK[rarity];
  if (!model || !L) return null;
  const th = bowTheme(rarity, wl);
  const lin = th.col.clone().convertSRGBToLinear();
  const U = {
    uBT: BOW_T,
    uBCol: { value: lin },
    uStain: { value: THEMES[wl]?.stain ?? L.stain },
    uSat: { value: L.sat },
    uRough: { value: L.rough },
    uShine: { value: L.shine },
    uRim: { value: (THEMES[wl]?.rim ?? L.rim) * (opts.crossbow ? 0.5 : 1) },
    uSweep: { value: L.sweep },
    uVeins: { value: L.veins * (opts.crossbow ? 0.6 : 1) },
  }; // a crossbow is mostly steel and broad: less edge glow
  model.traverse(part => {
    if (part.isMesh && part.material) {
      part.material = Array.isArray(part.material)
        ? part.material.map(mm => bowMat(mm, L, U))
        : bowMat(part.material, L, U);
    }
  });
  if (rarity >= 2) {
    const root = opts.root || model;
    addGem(root, th.col, rarity >= 3);
    const top = root.getObjectByName('nock_top');
    const bot = root.getObjectByName('nock_bot');
    if (top && bot && !opts.noRibbons) {
      const rm = ribbonMat(th.col, U);
      for (const n of [top, bot]) {
        const mesh = new THREE.Mesh(RIBBON, rm);
        mesh.position.copy(n.position).multiplyScalar(0.86);
        mesh.position.x -= 0.02;
        if (n === bot) mesh.rotation.z = Math.PI;
        mesh.userData.shared = true;
        root.add(mesh);
      }
    }
  }
  return {
    col: th.col,
    string: L.string,
    fx: rarity >= 3 ? th.fx || [lin.r * 1.6, lin.g * 1.6, lin.b * 1.6, 1] : null,
  };
}
