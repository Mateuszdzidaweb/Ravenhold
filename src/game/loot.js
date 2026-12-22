// Loot and treasure chests on the ground (split out of src/main.js): item models and labels, the loot filter (Help
// panel; Alt shows everything), crafting stones, and the chests' models from the server's list.
import { STONES, RARITY, MATS } from '../../shared/items.js';
import { GEMS, SOCKETS } from '../../shared/gems.js';
import { makeChest } from '../render/chests.js';
import { ARMOUR_SLOTS, armourGroundModel, tierOf, groundModel, variantOf } from '../render/item-models.js';
import { dressBow } from '../render/bow-look.js';
import * as THREE from 'three';

let game; // src/main.js's shared state (see its `game`), set before anything here runs
export function initLoot(g) {
  game = g;
}

// loot lying on the ground: small item model + clickable label coloured by rarity
export const lootViews = new Map();
// the loot filter (chosen in the Help panel, remembered in this browser): gear below this rarity lies on the ground
// unseen (no label, no model, no drop sound); gold, potions, materials, stones and quest items always show. Alt shows
// it all.
const LOOT_MIN = { all: 0, rare: 1, unique: 2 };
export let lootMin = 0;
try {
  lootMin = LOOT_MIN[localStorage.getItem('rh-loot')] || 0;
} catch {}
let lootAll = false;
addEventListener('rh-loot', event => {
  lootMin = LOOT_MIN[event.detail] || 0;
});

addEventListener('keydown', event => {
  if (event.key === 'Alt') {
    lootAll = true;
    event.preventDefault();
  }
});

addEventListener('keyup', event => {
  if (event.key === 'Alt') lootAll = false;
});
addEventListener('blur', () => {
  lootAll = false;
});
// a skill gem's kind, from its base (shared/gems.js)
const gemOf = b => (b?.startsWith('gem_') ? GEMS[b.slice(4)] : null);
const bookOf = b => (b?.startsWith('book_') ? b.slice(5) : null); // the skill a skill book teaches (shared/books.js)
const isGearLoot = l =>
  !!l.b && !STONES[l.b] && !gemOf(l.b) && !SOCKETS[l.b] && !bookOf(l.b) && l.b !== 'hp_potion' && l.b !== 'mp_potion';
export const lootShown = v => !v.gear || lootAll || v.r >= lootMin;
// treasure chests (shared/chests.js, src/render/chests.js): the server sends the whole list when it changes
export const chestViews = new Map();

export function syncChests(list) {
  const seen = new Set();
  for (const d of list) {
    seen.add(d.id);
    let chestView = chestViews.get(d.id);
    if (!chestView) {
      chestView = makeChest(d);
      chestViews.set(d.id, chestView);
      game.scene.add(chestView.g);
    } else if (d.o && !chestView.open) chestView.openNow();
    chestView.zn = d.zn;
  }
  for (const [id, v] of chestViews) {
    if (!seen.has(id) && !v.gone) {
      v.gone = true;
      setTimeout(() => {
        game.scene.remove(v.g);
        v.dispose();
        chestViews.delete(id);
      }, 700);
    }
  }
}

// a channel change: every chest goes at once, so the new channel's (which may reuse the same ids) come in clean
export function clearChests() {
  for (const chestView of chestViews.values()) {
    game.scene.remove(chestView.g);
    if (!chestView.gone) chestView.dispose();
  }
  chestViews.clear();
}

const LOOT_MAT = RARITY.map(
  rarity =>
    new THREE.MeshStandardMaterial({
      color: 0x6a6258,
      roughness: 0.5,
      metalness: 0.6,
      emissive: new THREE.Color(rarity.color),
      emissiveIntensity: 0.25,
    }),
);

const COIN = new THREE.MeshStandardMaterial({ color: 0xe0b84a, metalness: 0.9, roughness: 0.3, emissive: 0x3a2a00 });

// a quest item on the ground (a pelt, a sample, a letter): a small sack with a faint gold beam, shared geometry and
// materials
const QI = {
  sack: new THREE.SphereGeometry(0.16, 10, 8),
  knot: new THREE.CylinderGeometry(0.05, 0.08, 0.1, 8),
  beam: new THREE.CylinderGeometry(0.05, 0.14, 2.6, 8, 1, true),
  cloth: new THREE.MeshStandardMaterial({
    color: 0x8a6a3a,
    roughness: 0.9,
    emissive: 0x3a2400,
    emissiveIntensity: 0.4,
  }),
  glow: new THREE.MeshBasicMaterial({
    color: 0xffd27a,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
};

const RUNE = {
  geo: new THREE.OctahedronGeometry(0.22, 0),
  mat: new THREE.MeshStandardMaterial({
    color: 0xbff2ff,
    emissive: 0x40b8ff,
    emissiveIntensity: 2,
    roughness: 0.2,
    flatShading: true,
  }),
  beam: new THREE.MeshBasicMaterial({
    color: 0x7fd4ff,
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
};

const MATM = {
  scrap: new THREE.MeshStandardMaterial({ color: 0x8a847a, roughness: 0.6, metalness: 0.7 }),
  gstone: new THREE.MeshStandardMaterial({
    color: 0xf2c84a,
    emissive: 0xb07a10,
    emissiveIntensity: 1.4,
    roughness: 0.25,
    flatShading: true,
  }),
  box: new THREE.BoxGeometry(0.16, 0.06, 0.1),
};

// a crafting stone on the ground: a dark pebble glowing in its stone's colour, in a beam of it (one geometry; a
// material pair per kind, made the first time one drops and kept)
const STONEM = { geo: new THREE.DodecahedronGeometry(0.11, 0), kinds: {} };
// a skill gem on the ground (shared shape; a material per kind)
const GEMM = { geo: new THREE.OctahedronGeometry(0.17, 0).scale(1, 1.4, 1), kinds: {} };

const gemMats = b =>
  (GEMM.kinds[b] ||= {
    mat: new THREE.MeshStandardMaterial({
      color: new THREE.Color(gemOf(b).col).multiplyScalar(0.7),
      emissive: gemOf(b).glow,
      emissiveIntensity: 0.7,
      roughness: 0.2,
      metalness: 0.1,
      flatShading: true,
    }),
    beam: new THREE.MeshBasicMaterial({
      color: new THREE.Color(gemOf(b).col),
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  });

const socketMats = b =>
  (GEMM.kinds[b] ||= {
    mat: new THREE.MeshStandardMaterial({
      color: 0x4a4a52,
      emissive: SOCKETS[b].glow,
      emissiveIntensity: 0.35,
      roughness: 0.6,
      flatShading: true,
    }),
    beam: new THREE.MeshBasicMaterial({
      color: new THREE.Color(SOCKETS[b].col),
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  });

const BOOKM = {
  geo: new THREE.BoxGeometry(1, 1, 1),
  cover: new THREE.MeshStandardMaterial({
    color: 0x5a1e16,
    roughness: 0.75,
    emissive: 0x3a1a04,
    emissiveIntensity: 0.5,
  }),
  pages: new THREE.MeshStandardMaterial({ color: 0xd8c8a0, roughness: 0.9 }),
};

const stoneMats = k =>
  (STONEM.kinds[k] ||= {
    mat: new THREE.MeshStandardMaterial({
      color: 0x3a3644,
      emissive: STONES[k]?.glow ?? 0x7a4cff,
      emissiveIntensity: 0.6,
      roughness: 0.7,
      flatShading: true,
    }),
    beam: new THREE.MeshBasicMaterial({
      color: new THREE.Color(STONES[k]?.col || '#b48cff'),
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  });

// a ring on the ground: a small band and its stone in the rarity's colour; one geometry each for every ring
const RINGM = { band: new THREE.TorusGeometry(0.075, 0.018, 6, 16), gem: new THREE.OctahedronGeometry(0.035, 0) };

// every other shape and material loot is drawn with, made once and shared: until then each gold pile made five coin
// geometries, each potion a sphere and a material, each stand-in and Unique beam their own, and none were freed when
// the loot went, so the GPU's geometry count grew with every kill until the page was reloaded. Nothing here is per drop
// now, so nothing needs freeing (the Blender models are clones that share their geometry and materials too)
const LG = {
  coin: new THREE.CylinderGeometry(0.07, 0.07, 0.02, 10),
  potion: new THREE.SphereGeometry(0.11, 10, 8),
  blade: new THREE.BoxGeometry(0.9, 0.04, 0.08),
  shield: new THREE.CylinderGeometry(0.3, 0.3, 0.05, 12),
  helmet: new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
  amulet: new THREE.TorusGeometry(0.12, 0.015, 4, 12),
  strap: new THREE.TorusGeometry(0.17, 0.03, 3, 14),
  buckle: new THREE.BoxGeometry(0.08, 0.03, 0.1),
  box: new THREE.BoxGeometry(0.4, 0.08, 0.32),
  beam: new THREE.CylinderGeometry(0.06, 0.18, 4, 8, 1, true),
};

const POTM = {
  hp_potion: new THREE.MeshStandardMaterial({ color: 0xc02020, emissive: 0x400000, roughness: 0.2 }),
  mp_potion: new THREE.MeshStandardMaterial({ color: 0x2040c0, emissive: 0x000840, roughness: 0.2 }),
};

const BEAMM = RARITY.map(
  rarity =>
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(rarity.color).multiplyScalar(1.4),
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
); // Unique and Legendary use theirs

const beaconMaterials = new Map();
const beaconPlane = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);

function beaconMaterial(rarity) {
  if (beaconMaterials.has(rarity)) return beaconMaterials.get(rarity);
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const brush = canvas.getContext('2d');
  const colour = rarity >= 3 ? '#ff5433' : '#ffb037';
  const glow = brush.createLinearGradient(0, 0, 128, 0);
  glow.addColorStop(0, colour + '00');
  glow.addColorStop(0.46, colour + '99');
  glow.addColorStop(0.5, '#fff4cb');
  glow.addColorStop(0.54, colour + '99');
  glow.addColorStop(1, colour + '00');
  brush.fillStyle = glow;
  brush.fillRect(0, 0, 128, 512);
  brush.globalCompositeOperation = 'destination-in';
  const fade = brush.createLinearGradient(0, 0, 0, 512);
  fade.addColorStop(0, 'transparent');
  fade.addColorStop(0.75, 'white');
  brush.fillStyle = fade;
  brush.fillRect(0, 0, 128, 512);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  beaconMaterials.set(rarity, material);
  return material;
}

function markTreasure(view) {
  const legendary = view.r >= 3;
  view.el.classList.add('treasure');
  view.el.dataset.tier = legendary ? 'Legendary' : 'Unique';
  view.beacon = new THREE.Mesh(beaconPlane, beaconMaterial(view.r));
  view.beacon.scale.set(1, legendary ? 5 : 3.8, 1);
  view.mesh.add(view.beacon);
}

const pools = new Map();
let poolShape;
let poolTexture;

function groundGlow(colour) {
  if (!poolTexture) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const context = canvas.getContext('2d');
    const light = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    light.addColorStop(0, '#fff');
    light.addColorStop(0.45, '#ffffff60');
    light.addColorStop(1, '#ffffff00');
    context.fillStyle = light;
    context.fillRect(0, 0, 64, 64);
    poolTexture = new THREE.CanvasTexture(canvas);
    poolShape = new THREE.PlaneGeometry(1.45, 1.45).rotateX(-Math.PI / 2);
  }
  if (!pools.has(colour)) {
    pools.set(
      colour,
      new THREE.MeshBasicMaterial({
        color: colour,
        map: poolTexture,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
  }
  const glow = new THREE.Mesh(poolShape, pools.get(colour));
  glow.position.y = 0.025;
  return glow;
}

function lootMesh(l) {
  const group = new THREE.Group();
  if (STONES[l.b]) {
    const M = stoneMats(l.b);
    const mesh = new THREE.Mesh(STONEM.geo, M.mat);
    mesh.scale.set(1.2, 0.75, 1);
    mesh.position.y = 0.08;
    mesh.castShadow = true;
    const b = new THREE.Mesh(QI.beam, M.beam);
    b.position.y = 1.3;
    group.add(mesh, b);
    return group;
  }
  // a skill gem: a glowing cut gem in its colour, in a beam of it
  if (gemOf(l.b)) {
    const M = gemMats(l.b);
    const mesh = new THREE.Mesh(GEMM.geo, M.mat);
    mesh.userData.sharedGeo = true;
    mesh.position.y = 0.22;
    mesh.rotation.y = Math.random() * 3;
    mesh.castShadow = true;
    const b = new THREE.Mesh(QI.beam, M.beam);
    b.position.y = 1.3;
    group.add(mesh, b);
    return group;
  }
  // a gem socket: a pale stone
  if (SOCKETS[l.b]) {
    const M = socketMats(l.b);
    const mesh = new THREE.Mesh(STONEM.geo, M.mat);
    mesh.scale.set(1.1, 0.7, 1.1);
    mesh.position.y = 0.08;
    mesh.castShadow = true;
    const b = new THREE.Mesh(QI.beam, M.beam);
    b.position.y = 1.3;
    group.add(mesh, b);
    return group;
  }
  // a skill book: a leather cover, pages, a gold beam
  if (bookOf(l.b)) {
    const mesh = new THREE.Mesh(BOOKM.geo, BOOKM.cover);
    const pg = new THREE.Mesh(BOOKM.geo, BOOKM.pages);
    const b = new THREE.Mesh(QI.beam, QI.glow);
    mesh.scale.set(0.34, 0.1, 0.44);
    mesh.position.y = 0.07;
    pg.scale.set(0.32, 0.07, 0.42);
    pg.position.set(0.02, 0.07, 0.015);
    mesh.castShadow = true;
    b.position.y = 1.3;
    group.add(mesh, pg, b);
    group.rotation.y = Math.random() * 6;
    return group;
  }
  // a Golden Stone: a glowing gold crystal in a beam
  if (l.m === 'gstone') {
    const mesh = new THREE.Mesh(RUNE.geo, MATM.gstone);
    mesh.userData.sharedGeo = true;
    mesh.scale.set(0.8, 1.3, 0.8);
    mesh.position.y = 0.3;
    const b = new THREE.Mesh(QI.beam, QI.glow);
    b.position.y = 1.3;
    group.add(mesh, b);
    return group;
  }
  // Iron Scrap: a few bits of metal
  if (l.m) {
    for (let index = 0; index < 4; index++) {
      const mesh = new THREE.Mesh(MATM.box, MATM.scrap);
      mesh.position.set((Math.random() - 0.5) * 0.25, 0.03 + (index > 2 ? 0.05 : 0), (Math.random() - 0.5) * 0.25);
      mesh.rotation.y = Math.random() * 3;
      mesh.castShadow = true;
      group.add(mesh);
    }
    return group;
  }
  // a Frost Rune: a glowing blue stone in a beam
  if (l.qi === 'Frost Rune') {
    const mesh = new THREE.Mesh(RUNE.geo, RUNE.mat);
    mesh.scale.y = 1.5;
    mesh.position.y = 0.45;
    const b = new THREE.Mesh(QI.beam, RUNE.beam);
    b.position.y = 1.3;
    group.add(mesh, b);
    return group;
  }
  if (l.qi) {
    const mesh = new THREE.Mesh(QI.sack, QI.cloth);
    mesh.scale.y = 0.8;
    mesh.position.y = 0.13;
    mesh.castShadow = true;
    const k = new THREE.Mesh(QI.knot, QI.cloth);
    k.position.y = 0.28;
    const b = new THREE.Mesh(QI.beam, QI.glow);
    b.position.y = 1.3;
    group.add(mesh, k, b);
    return group;
  }
  if (l.g) {
    for (let index = 0; index < 5; index++) {
      const mesh = new THREE.Mesh(LG.coin, COIN);
      mesh.position.set((Math.random() - 0.5) * 0.25, 0.02 + index * 0.012, (Math.random() - 0.5) * 0.25);
      mesh.rotation.set(Math.random() * 0.4, 0, Math.random() * 0.4);
      group.add(mesh);
    }
    return group;
  }
  // leather armour (a_<slot>) lies on the ground like its slot's piece
  const m = LOOT_MAT[l.r] || LOOT_MAT[0];
  const b = l.b?.startsWith('a_') ? l.b.slice(2) : l.b;
  const shownLevel = l.ll ?? l.lv; // a look from the glamourer (shared/looks.js) changes the model, not the item
  const model = ARMOUR_SLOTS.includes(b)
    ? armourGroundModel(b, tierOf(shownLevel))
    : groundModel(b, variantOf(shownLevel), tierOf(shownLevel)); // Blender model lying on the ground, when there is one
  // loot ids are strings: hash one into a stable angle
  if (model) {
    model.rotation.y = ([...String(l.id)].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 7) % 628) / 100;
    group.add(model);
  }
  // a rarer bow on the ground looks it too (bow-look.js; its own material copies, shared shapes)
  if (model && (b === 'bow' || b === 'crossbow') && l.r >= 1) {
    dressBow(model, l.r, null, { crossbow: b === 'crossbow', root: model.children[0]?.children[0] });
  }
  const add = (geo, x, y, z, rx = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, 0, rz);
    mesh.castShadow = true;
    group.add(mesh);
  };
  // a bigger bottle for a bigger potion
  if (b === 'hp_potion' || b === 'mp_potion') {
    let k;
    if (l.lv >= 30) {
      k = 1.45;
    } else if (l.lv >= 15) {
      k = 1.2;
    } else {
      k = 1;
    }
    const mesh = new THREE.Mesh(LG.potion, POTM[b]);
    mesh.scale.setScalar(k);
    mesh.position.y = 0.11 * k;
    group.add(mesh);
    return group;
  }
  if (model) {
    /* the Blender model is already in */
  } else if (['sword1', 'sword2', 'hammer', 'bow', 'crossbow'].includes(b)) {
    add(LG.blade, 0, 0.04, 0);
  } else if (b === 'shield') {
    add(LG.shield, 0, 0.03, 0);
  } else if (b === 'helmet') {
    add(LG.helmet, 0, 0, 0);
  } else if (b === 'amulet') {
    add(LG.amulet, 0, 0.02, 0, Math.PI / 2);
  } else if (b === 'ring') {
    add(RINGM.band, 0, 0.02, 0, Math.PI / 2);
    add(RINGM.gem, 0.075, 0.05, 0);
  } else if (b === 'legs') {
    // rolled trousers
    add(LG.strap, -0.09, 0.03, 0, Math.PI / 2);
    add(LG.strap, 0.09, 0.03, 0, Math.PI / 2);
  } else if (b === 'belt') {
    // a coiled strap and its buckle
    add(LG.strap, 0, 0.03, 0, Math.PI / 2);
    add(LG.buckle, 0.17, 0.05, 0);
  } else {
    add(LG.box, 0, 0.04, 0);
  }
  if (l.r >= 2 && !(game.DARK && isGearLoot(l))) {
    const beam = new THREE.Mesh(LG.beam, BEAMM[l.r] || BEAMM[2]);
    beam.position.y = 2;
    group.add(beam);
  }
  return group;
}

let firstSync = true; // what's already lying there when you arrive doesn't burst out of anything

export function syncLoot(list) {
  const seen = new Set();
  for (const l of list) {
    // someone else's quest item
    if (l.qi && l.o !== game.myId) continue;
    seen.add(l.id);
    if (lootViews.has(l.id)) continue;
    const mesh = lootMesh(l);
    mesh.position.set(l.x, 0, l.z);
    game.scene.add(mesh);
    const element = document.createElement('div');
    if (l.qi) {
      element.className = 'loot qitem';
    } else if (l.m) {
      element.className = 'loot mat ' + l.m;
    } else {
      element.className = 'loot r' + (l.g ? 0 : l.r);
    }
    element.style.color =
      l.qi === 'Frost Rune'
        ? '#9fdcff'
        : l.qi
        ? '#ffd27a'
        : l.g
        ? '#f2d24a'
        : l.m
        ? MATS[l.m].col
        : STONES[l.b]
        ? STONES[l.b].col
        : gemOf(l.b)
        ? gemOf(l.b).col
        : SOCKETS[l.b]
        ? SOCKETS[l.b].col
        : bookOf(l.b)
        ? '#ffcf7a'
        : RARITY[l.r].color;
    if (l.qi) {
      element.textContent = `◆ ${l.qi}`;
    } else if (l.g) {
      element.textContent = `${l.g} Gold`;
    } else if (l.m) {
      element.textContent = `${MATS[l.m].name} ×${l.mn}`;
    } else if (l.q > 1) {
      element.textContent = `${l.n} ×${l.q}`;
    } else {
      element.textContent = l.n;
    }
    if (game.DARK && (l.qi || l.r >= 1 || gemOf(l.b))) mesh.add(groundGlow(element.style.color));
    element.onclick = event => {
      event.stopPropagation();
      game.net?.send({ t: 'pickup', id: l.id });
    };
    element.onpointerdown = event => event.stopPropagation();
    game.$('labels').appendChild(element);
    const view = {
      mesh,
      el: element,
      pos: new THREE.Vector3(l.x, 0, l.z),
      lab: new THREE.Vector3(l.x, 0.55, l.z),
      vis: null,
      zn: l.zn,
      gear: isGearLoot(l),
      r: l.r | 0,
    }; // lab: where its label sits
    // a fresh drop bursts out of the body it came from (combat feel): from the nearest corpse within 3.5 m, an arc up
    // and over to where it lies (src/game/loot-motion.js moves it; the label shows once it lands)
    if (!firstSync && !l.qi && l.zn === game.myZone) {
      let best = null;
      let nearestDistance = 3.5;
      for (const entity of game.ents.values()) {
        if (entity.d.hp > 0 || entity.d.k === 'player' || entity.zone !== l.zn) continue;
        const distance = Math.hypot(entity.c.root.position.x - l.x, entity.c.root.position.z - l.z);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          best = entity;
        }
      }
      if (best) {
        view.arc = { t: 0, sx: best.c.root.position.x, sz: best.c.root.position.z, h: 0.9 + Math.random() * 0.6 };
        mesh.position.set(view.arc.sx, 0.3, view.arc.sz);
      }
    }
    if (game.DARK && view.gear && view.r >= 2) markTreasure(view);
    lootViews.set(l.id, view);
  }
  // all its shapes are shared: nothing to free
  for (const [id, v] of lootViews) {
    if (!seen.has(id)) {
      game.scene.remove(v.mesh);
      v.el.remove();
      lootViews.delete(id);
    }
  }
  firstSync = false;
}
