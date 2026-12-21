// Procedural, rigged-by-hierarchy humanoids with code-driven animation.
// Later: replace with skinned glTF characters + mocap clips; the interface stays the same.
import * as THREE from 'three';
import { THEME } from '../theme.js';
import { makeArmour } from './armour.js';
import { makeHero } from './hero.js';
import { makeMeshyHero } from './meshy-hero.js';
import { makeMeshyWarrior } from './meshy-warrior.js'; // the Meshy warrior

const PI = Math.PI;
const std = o => new THREE.MeshStandardMaterial(o);

export const LOOKS = {
  hero0: {
    coat: 0x7a1f1f,
    trim: 0xc9a24a,
    pants: 0x2a2a30,
    hat: 'tricorne',
    hatC: 0x1a1612,
    skin: 0xd9a77f,
    hair: 0x2a1a10,
    sword: true,
  },
  hero1: {
    coat: 0x1f3a6a,
    trim: 0xd8d0b8,
    pants: 0x3a3226,
    hat: 'tricorne',
    hatC: 0x1a1612,
    skin: 0xe0b48e,
    hair: 0x6a4a2a,
    sword: true,
  },
  hero2: {
    coat: 0x2f4a2a,
    trim: 0xb08a3a,
    pants: 0x2a2420,
    hat: 'wide',
    hatC: 0x2a1e14,
    skin: 0xc48e66,
    hair: 0x111111,
    sword: true,
    feather: 0xe8e0d0,
  },
  hero3: { coat: 0x3a2a3e, trim: 0xb8b8c0, pants: 0x1e1e22, hat: 'none', skin: 0xf0c8a0, hair: 0xa8742e, sword: true },
  bandit: {
    coat: 0x5a4a32,
    trim: 0x3a2e20,
    pants: 0x3e3326,
    hat: 'bandana',
    hatC: 0x8a1e1e,
    skin: 0xc8956a,
    hair: 0x1a120a,
    sword: true,
    beard: true,
    short: true,
  },
  captain: {
    coat: 0x241a14,
    trim: 0xb08a3a,
    pants: 0x2a2420,
    hat: 'wide',
    hatC: 0x140f0c,
    skin: 0xb88660,
    hair: 0x0a0a0a,
    sword: true,
    beard: true,
    feather: 0x9a1a1a,
    scale: 1.12,
  },
  barkeep: {
    coat: 0xe6dcc6,
    trim: 0x5a3a22,
    pants: 0x3a2e22,
    hat: 'none',
    skin: 0xd8a07a,
    hair: 0x5a3a20,
    apron: true,
    beard: true,
  },
  sailor: {
    coat: 0x2a3a5a,
    trim: 0xe0e0e0,
    pants: 0xcfc6a8,
    hat: 'cap',
    hatC: 0x6a1e1e,
    skin: 0xc8956a,
    hair: 0x3a2412,
    short: true,
    beard: true,
  },
  sailor2: {
    coat: 0xb8ad90,
    trim: 0x2a2a2a,
    pants: 0x3a4a5a,
    hat: 'bandana',
    hatC: 0x2a4a7a,
    skin: 0x9a6a4a,
    hair: 0x111111,
    short: true,
  },
  merchant: {
    coat: 0x5a2a5a,
    trim: 0xc9a24a,
    pants: 0x2a2420,
    hat: 'wide',
    hatC: 0x2a1e14,
    skin: 0xe0b48e,
    hair: 0x8a8a8a,
    beard: true,
  },
  noble: {
    coat: 0x1a3a3a,
    trim: 0xe8d8a0,
    pants: 0x1a1a1a,
    hat: 'wide',
    hatC: 0x111111,
    skin: 0xf0c8a0,
    hair: 0xd8d0c0,
    feather: 0xffffff,
  },
  woman: {
    coat: 0x7a3a2a,
    trim: 0xe8dcc0,
    pants: 0x5a2a20,
    hat: 'coif',
    hatC: 0xf0ead8,
    skin: 0xf0c8a0,
    hair: 0x6a3a1a,
    dress: true,
  },
  smith: {
    coat: 0x5a3a22,
    trim: 0x2a1a10,
    pants: 0x2a2420,
    hat: 'none',
    skin: 0xc8956a,
    hair: 0x1a120a,
    apron: true,
    beard: true,
  },
  harbour: {
    coat: 0x2a3440,
    trim: 0xb8a070,
    pants: 0x2a2620,
    hat: 'wide',
    hatC: 0x1a1612,
    skin: 0xc8956a,
    hair: 0x8a8070,
    beard: true,
    feather: 0x1a1a1a,
  },
  guard: {
    coat: 0x7a1d1d,
    trim: 0xb8b8c0,
    pants: 0x2a2a30,
    hat: 'morion',
    hatC: 0xa8a8b0,
    skin: 0xd8a07a,
    hair: 0x2a1a10,
    halberd: true,
    beard: true,
  },
};

// dark theme: heroes in worn leather and blackened steel tones
if (THEME.id === 'dark') {
  Object.assign(LOOKS, {
    hero0: { ...LOOKS.hero0, coat: 0x4a1a16, trim: 0x8a6a3a, pants: 0x221e1c, hatC: 0x141210 },
    hero1: { ...LOOKS.hero1, coat: 0x23303e, trim: 0x8a8a88, pants: 0x2a2620 },
    hero2: { ...LOOKS.hero2, coat: 0x2e3428, trim: 0x7a6a40, pants: 0x221e1a },
    hero3: { ...LOOKS.hero3, coat: 0x2a2228, trim: 0x8a8a90, pants: 0x18181a, hat: 'hood', hatC: 0x2a2228 },
  });
}

// class variants of the four hero looks: warriors bare-headed, archers hooded with a quiver
for (let index = 0; index < 4; index++) {
  LOOKS['warrior' + index] = { ...LOOKS['hero' + index], hat: 'none', beard: index % 2 === 0 };
  LOOKS['archer' + index] = {
    ...LOOKS['hero' + index],
    hat: 'hood',
    hatC: LOOKS['hero' + index].coat,
    quiver: true,
    short: true,
  };
}

const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10);

export function makeCharacter(lookId) {
  // warriors: the Meshy warrior (meshy-warrior.js) once loaded; // archers: the Meshy body (meshy-hero.js) once loaded
  // // Dark fantasy has its own sculpted figure and animation (hero.js)
  if (THEME.id === 'dark') {
    return makeMeshyWarrior(lookId) || makeMeshyHero(lookId) || makeHero(lookId);
  }
  const look = LOOKS[lookId] || LOOKS.hero0;
  const M = {
    coat: std({ color: look.coat, roughness: 0.85 }),
    trim: std({ color: look.trim, roughness: 0.5, metalness: 0.3 }),
    pants: std({ color: look.pants, roughness: 0.9 }),
    skin: std({ color: look.skin, roughness: 0.7 }),
    boot: std({ color: 0x1e140e, roughness: 0.55 }),
    hair: std({ color: look.hair, roughness: 0.9 }),
    hat: std({ color: look.hatC || 0x111111, roughness: 0.8, metalness: look.hat === 'morion' ? 0.8 : 0 }),
    steel: std({ color: 0xd0d4d8, roughness: 0.25, metalness: 0.95 }),
    leather: std({ color: 0x3a2414, roughness: 0.6 }),
    shirt: std({ color: 0xece4d0, roughness: 0.9 }),
    dark: std({ color: 0x0a0807, roughness: 0.5 }),
  };
  const allMats = Object.values(M);
  if (THEME.desat) {
    for (const allMat of allMats) {
      const h = {};
      allMat.color.getHSL(h);
      allMat.color.setHSL(h.h, h.s * (1 - THEME.desat), h.l * 0.92);
    }
  }
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const scale = look.scale || 1;
  body.scale.setScalar(scale);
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

  const hips = new THREE.Group();
  hips.position.y = 0.94;
  body.add(hips);
  const torso = new THREE.Group();
  hips.add(torso);
  // legs
  const legs = [];
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(sx * 0.1, 0, 0);
    hips.add(hip);
    add(hip, capsule(0.075, 0.3), M.pants, 0, -0.21, 0);
    const knee = new THREE.Group();
    knee.position.y = -0.44;
    hip.add(knee);
    add(knee, capsule(0.062, 0.22), M.boot, 0, -0.2, 0);
    add(knee, new THREE.CylinderGeometry(0.085, 0.07, 0.14, 10), M.boot, 0, -0.06, 0.0); // boot cuff
    add(knee, new THREE.BoxGeometry(0.11, 0.07, 0.24), M.boot, 0, -0.44, 0.04);
    legs.push({ hip, knee });
  }
  // torso / coat
  add(torso, new THREE.CylinderGeometry(0.17, 0.15, 0.56, 12), M.coat, 0, 0.3, 0, 0, 0, 0, 1, 1, 0.72);
  add(torso, new THREE.CylinderGeometry(0.06, 0.11, 0.5, 8), M.shirt, 0, 0.32, 0.075, 0, 0, 0, 1, 1, 0.3);
  add(torso, new THREE.CylinderGeometry(0.16, 0.16, 0.06, 12), M.leather, 0, 0.06, 0, 0, 0, 0, 1, 1, 0.75);
  add(torso, new THREE.BoxGeometry(0.06, 0.05, 0.02), M.trim, 0, 0.06, 0.12);
  if (look.dress) {
    add(torso, new THREE.CylinderGeometry(0.17, 0.32, 0.9, 14, 1, true), M.coat, 0, -0.42, 0, 0, 0, 0, 1, 1, 0.8);
  } else if (!look.short) {
    add(torso, new THREE.CylinderGeometry(0.165, 0.25, 0.5, 12, 1, true), M.coat, 0, -0.2, -0.01, 0, 0, 0, 1, 1, 0.74);
  } else {
    add(torso, new THREE.CylinderGeometry(0.165, 0.2, 0.2, 12, 1, true), M.coat, 0, -0.05, 0, 0, 0, 0, 1, 1, 0.74);
  }
  if (look.apron) add(torso, new THREE.BoxGeometry(0.26, 0.6, 0.02), M.shirt, 0, -0.1, 0.13);
  // cuffs/trim lines
  if (!look.dress) {
    for (const sx of [-1, 1]) {
      add(torso, new THREE.BoxGeometry(0.025, 0.5, 0.02), M.trim, sx * 0.05, 0.3, 0.12);
    }
  }
  // sash / baldric
  if (look.sword) {
    add(torso, new THREE.BoxGeometry(0.05, 0.62, 0.02), M.leather, 0, 0.3, 0.115, 0, 0, 0.6);
  }
  // shoulders + head
  const neck = new THREE.Group();
  neck.position.y = 0.6;
  torso.add(neck);
  add(neck, new THREE.CylinderGeometry(0.045, 0.05, 0.08, 8), M.skin, 0, 0.02, 0);
  const head = new THREE.Group();
  head.position.y = 0.15;
  neck.add(head);
  add(head, new THREE.SphereGeometry(0.105, 16, 12), M.skin, 0, 0, 0, 0, 0, 0, 0.92, 1.05, 1);
  add(head, new THREE.SphereGeometry(0.108, 14, 10, 0, PI * 2, 0, PI * 0.55), M.hair, 0, 0.012, -0.012, -0.25);
  add(head, new THREE.SphereGeometry(0.015, 6, 4), M.dark, -0.035, 0.015, 0.093);
  add(head, new THREE.SphereGeometry(0.015, 6, 4), M.dark, 0.035, 0.015, 0.093);
  add(head, new THREE.ConeGeometry(0.018, 0.05, 5), M.skin, 0, -0.01, 0.105, PI / 2);
  if (look.beard) {
    add(
      head,
      new THREE.SphereGeometry(0.075, 10, 8, 0, PI * 2, PI * 0.45, PI * 0.55),
      M.hair,
      0,
      -0.035,
      0.03,
      0,
      0,
      0,
      1,
      1.1,
      1,
    ).userData.beard = true;
  }
  // queue
  if (!look.short && !look.dress && look.hat !== 'morion') {
    add(head, capsule(0.03, 0.08), M.hair, 0, -0.1, -0.08, 0.4);
  }
  // hats
  if (look.hat === 'tricorne') {
    add(head, new THREE.CylinderGeometry(0.2, 0.21, 0.035, 3), M.hat, 0, 0.085, 0, 0, PI / 6 + PI, 0);
    add(head, new THREE.CylinderGeometry(0.095, 0.11, 0.1, 12), M.hat, 0, 0.12, -0.005);
    add(head, new THREE.TorusGeometry(0.17, 0.012, 4, 3), M.trim, 0, 0.1, 0, PI / 2, 0, PI / 6 + (PI / 2) * 0);
  } else if (look.hat === 'wide') {
    add(head, new THREE.CylinderGeometry(0.25, 0.25, 0.02, 18), M.hat, 0, 0.08, 0, -0.12);
    add(head, new THREE.CylinderGeometry(0.1, 0.115, 0.14, 12), M.hat, 0, 0.14, 0);
    add(head, new THREE.CylinderGeometry(0.117, 0.117, 0.03, 12), M.trim, 0, 0.1, 0);
    if (look.feather) {
      add(
        head,
        new THREE.SphereGeometry(0.05, 6, 6),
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
    add(head, new THREE.SphereGeometry(0.113, 12, 8, 0, PI * 2, 0, PI * 0.5), M.hat, 0, 0.01, 0);
    add(head, new THREE.ConeGeometry(0.04, 0.12, 4), M.hat, 0, 0.0, -0.13, -1.2);
  } else if (look.hat === 'cap') {
    add(
      head,
      new THREE.SphereGeometry(0.112, 12, 8, 0, PI * 2, 0, PI * 0.45),
      M.hat,
      0,
      0.02,
      -0.01,
      -0.2,
      0,
      0,
      1,
      1.15,
      1,
    );
  } else if (look.hat === 'hood') {
    add(
      head,
      new THREE.SphereGeometry(0.13, 14, 10, 0, PI * 2, 0, PI * 0.62),
      M.hat,
      0,
      0.0,
      -0.02,
      -0.35,
      0,
      0,
      1,
      1.05,
      1.1,
    ).userData.hood = true;
    add(neck, new THREE.CylinderGeometry(0.16, 0.22, 0.14, 12), M.hat, 0, -0.02, -0.01).userData.hood = true;
  } else if (look.hat === 'coif') {
    add(head, new THREE.SphereGeometry(0.118, 12, 8, 0, PI * 2, 0, PI * 0.6), M.hat, 0, 0.0, -0.015, -0.3);
  } else if (look.hat === 'morion') {
    add(head, new THREE.SphereGeometry(0.12, 14, 8, 0, PI * 2, 0, PI * 0.5), M.hat, 0, 0.03, 0);
    add(head, new THREE.TorusGeometry(0.16, 0.025, 4, 18), M.hat, 0, 0.04, 0, PI / 2, 0, 0, 1, 1.5, 1);
    add(head, new THREE.BoxGeometry(0.015, 0.08, 0.2), M.hat, 0, 0.14, 0);
  }
  // arms
  const arms = [];
  for (const sx of [-1, 1]) {
    const group = new THREE.Group();
    group.position.set(sx * 0.2, 0.52, 0);
    torso.add(group);
    add(group, new THREE.SphereGeometry(0.07, 10, 8), M.coat, 0, 0, 0);
    add(group, capsule(0.055, 0.2), M.coat, 0, -0.15, 0);
    const el = new THREE.Group();
    el.position.y = -0.3;
    group.add(el);
    add(el, capsule(0.048, 0.18), M.coat, 0, -0.12, 0);
    add(el, new THREE.CylinderGeometry(0.065, 0.055, 0.07, 10), M.trim, 0, -0.2, 0);
    const hand = new THREE.Group();
    hand.position.y = -0.27;
    el.add(hand);
    add(hand, new THREE.SphereGeometry(0.045, 8, 6), M.skin, 0, 0, 0, 0, 0, 0, 1, 1.2, 0.9);
    arms.push({ sh: group, el, hand });
  }
  // weapons
  let sword = null;
  let pistol = null;
  let muzzle = new THREE.Object3D();
  if (look.sword) {
    sword = new THREE.Group();
    arms[1].hand.add(sword);
    sword.rotation.x = PI / 2 - 0.2;
    add(sword, new THREE.CylinderGeometry(0.018, 0.02, 0.12, 6), M.leather, 0, 0, 0);
    add(sword, new THREE.TorusGeometry(0.055, 0.009, 4, 10, PI), M.trim, 0.0, 0.06, 0.02, 0, PI / 2, 0);
    add(sword, new THREE.BoxGeometry(0.12, 0.015, 0.03), M.trim, 0, 0.07, 0);
    const blade = add(
      sword,
      new THREE.BoxGeometry(0.028, lookId === 'bandit' ? 0.62 : 0.78, 0.006),
      M.steel,
      0,
      lookId === 'bandit' ? 0.38 : 0.46,
      0.0,
      0,
      0,
      0.0,
    );
    blade.geometry.translate(0, 0, 0);
    // scabbard at hip
    add(hips, new THREE.CylinderGeometry(0.02, 0.012, 0.75, 6), M.leather, -0.2, -0.25, -0.06, 0.45, 0, -0.15);
  }
  if (look.halberd) {
    const pole = new THREE.Group();
    arms[1].hand.add(pole);
    pole.rotation.x = 0.0;
    add(pole, new THREE.CylinderGeometry(0.018, 0.018, 2.2, 6), M.leather, 0, 0.55, 0);
    add(pole, new THREE.BoxGeometry(0.02, 0.24, 0.18), M.steel, 0, 1.55, 0.05);
    add(pole, new THREE.ConeGeometry(0.025, 0.3, 4), M.steel, 0, 1.78, 0);
    pole.rotation.x = -PI / 2 + 0.1;
  }
  // pistol (left hand, hidden until fired) + holstered copy
  {
    pistol = new THREE.Group();
    arms[0].hand.add(pistol);
    pistol.visible = false;
    pistol.rotation.x = PI / 2;
    add(pistol, new THREE.BoxGeometry(0.03, 0.11, 0.05), M.leather, 0, -0.01, 0.0);
    add(pistol, new THREE.CylinderGeometry(0.012, 0.014, 0.28, 8), M.iron || M.steel, 0, 0.12, 0.02);
    muzzle.position.set(0, 0.27, 0.02);
    pistol.add(muzzle);
    if (lookId.startsWith('hero')) {
      add(hips, new THREE.BoxGeometry(0.04, 0.18, 0.05), M.leather, 0.17, 0.0, 0.1, 0.3);
    }
  }

  // ---- equipment visuals (rebuilt when the server reports a different weapon / shield)
  const gear = new THREE.Group();
  arms[1].hand.add(gear);
  const offG = new THREE.Group();
  arms[0].hand.add(offG);
  const wood = std({ color: 0x4a3020, roughness: 0.8 });
  const dark = std({ color: 0x2a2a2c, roughness: 0.5, metalness: 0.8 });
  allMats.push(wood, dark);
  function buildWeapon(kind, shield) {
    gear.clear();
    offG.clear();
    if (sword) sword.visible = !kind;
    if (kind === 'sword1' || kind === 'sword2') {
      const len = kind === 'sword2' ? 1.15 : 0.78;
      const w = kind === 'sword2' ? 0.05 : 0.032;
      gear.rotation.set(PI / 2 - 0.2, 0, 0);
      add(gear, new THREE.CylinderGeometry(0.018, 0.02, kind === 'sword2' ? 0.26 : 0.13, 6), M.leather, 0, 0, 0);
      add(gear, new THREE.BoxGeometry(kind === 'sword2' ? 0.3 : 0.16, 0.025, 0.035), M.trim, 0, 0.08, 0);
      const geometry = new THREE.BoxGeometry(w, len, 0.008);
      geometry.translate(0, len / 2 + 0.09, 0);
      add(gear, geometry, M.steel, 0, 0, 0);
    } else if (kind === 'hammer') {
      gear.rotation.set(PI / 2 - 0.2, 0, 0);
      add(gear, new THREE.CylinderGeometry(0.022, 0.025, 1.1, 6), wood, 0, 0.35, 0);
      add(gear, new THREE.BoxGeometry(0.34, 0.2, 0.2), dark, 0, 0.92, 0);
      add(gear, new THREE.BoxGeometry(0.06, 0.24, 0.24), dark, 0.18, 0.92, 0);
    } else if (kind === 'bow') {
      gear.rotation.set(0, 0, 0);
      offG.rotation.set(0, PI / 2, 0);
      const arc = new THREE.TorusGeometry(0.62, 0.016, 5, 20, PI * 0.9);
      arc.rotateZ(PI / 2 - PI * 0.45);
      add(offG, arc, wood, -0.45, 0, 0);
      add(offG, new THREE.CylinderGeometry(0.003, 0.003, 1.14, 3), std({ color: 0xddd6c0 }), 0.09, 0, 0);
    } else if (kind === 'crossbow') {
      gear.rotation.set(PI / 2, 0, 0);
      add(gear, new THREE.BoxGeometry(0.06, 0.62, 0.08), wood, 0, 0.18, 0);
      const lim = new THREE.TorusGeometry(0.32, 0.018, 5, 14, PI * 0.8);
      lim.rotateZ(PI * 0.1);
      add(gear, lim, dark, 0, 0.36, 0.0, PI / 2, 0, 0);
    }
    if (shield) {
      const geometry = new THREE.CylinderGeometry(0.32, 0.32, 0.05, 16);
      add(offG, geometry, std({ color: 0x5a3a24, roughness: 0.7 }), 0.02, -0.05, 0.06, 0, 0, PI / 2);
      add(offG, new THREE.TorusGeometry(0.32, 0.025, 5, 20), M.steel, 0.05, -0.05, 0.06, 0, PI / 2, 0);
      add(offG, new THREE.SphereGeometry(0.07, 8, 6), M.steel, 0.06, -0.05, 0.06);
      offG.rotation.set(0, 0, 0);
    }
    api.weapon = kind;
    api.shield = !!shield;
  }
  if (lookId === 'archer' || look.quiver) {
    const group = new THREE.Group();
    torso.add(group);
    group.position.set(0.08, 0.32, -0.16);
    group.rotation.set(0.35, 0, -0.35);
    add(group, new THREE.CylinderGeometry(0.06, 0.05, 0.5, 8), M.leather, 0, 0, 0);
    for (let k = 0; k < 5; k++) {
      add(group, new THREE.CylinderGeometry(0.006, 0.006, 0.6, 3), wood, -0.03 + k * 0.015, 0.1, 0.02 * (k % 2));
    }
  }
  const api = rigApi({ root, body, hips, torso, head, legs, arms, pistol, muzzle, allMats });
  api.setGear = (kind, shield) => {
    if (kind !== api.weapon || !!shield !== api.shield) buildWeapon(kind, shield);
  };
  const armour = makeArmour({ head, torso, arms, legs, allMats });
  api.setArmour = ar => armour.set(ar);
  return api;
}

// Shared code-driven animation for every hierarchy-rigged humanoid (classic + fantasy bodies).
// rig.extra: optional per-frame callbacks (capes, glowing staves...)
export function rigApi(rig) {
  const { root, body, hips, torso, head, legs, arms, pistol, muzzle, allMats } = rig;
  const extra = rig.extra || [];
  const HIPY = rig.hipY || 0.94;
  const state = {
    phase: 0,
    atkT: -1,
    shotT: -1,
    hitT: 0,
    deadT: 0,
    dead: false,
    sit: false,
    speed: 0,
    anim: null,
    animT: 0,
    animDur: 1,
    style: 'melee1',
    lift: 0,
  };
  const api = {
    root,
    body,
    mats: allMats,
    muzzle,
    state,
    swing() {
      state.atkT = 0;
    },
    play(name, dur) {
      state.anim = name;
      state.animT = 0;
      state.animDur = dur;
    },
    setStyle(st) {
      state.style = st;
    },
    setLift(y) {
      state.lift = y;
    },
    shoot() {
      state.shotT = 0;
    },
    hurt() {
      state.hitT = 0.18;
    },
    setDead(d) {
      if (d && !state.dead) state.deadT = 0;
      state.dead = d;
    },
    setSit(v) {
      state.sit = v;
    },
    update(dt, speed) {
      state.speed += (speed - state.speed) * Math.min(1, dt * 10);
      const sp = state.speed;
      const moving = sp > 0.3;
      state.phase += dt * (moving ? 2.2 + sp * 1.45 : 1.6);
      const phase = state.phase;
      const run = Math.min(1, sp / 5);
      // reset
      hips.position.y = HIPY;
      hips.rotation.set(0, 0, 0);
      torso.rotation.set(0, 0, 0);
      body.rotation.set(0, 0, 0);
      body.position.y = 0;
      head.rotation.set(0, 0, 0);
      if (state.sit) {
        hips.position.y = 0.52;
        for (const leg of legs) {
          leg.hip.rotation.x = -PI / 2;
          leg.knee.rotation.x = PI / 2;
        }
        torso.rotation.x = 0.08 + Math.sin(phase * 0.7) * 0.02;
        arms[0].sh.rotation.set(-0.7, 0, 0.1);
        arms[0].el.rotation.set(-0.9, 0, 0);
        arms[1].sh.rotation.set(-0.5 + Math.sin(phase * 0.5) * 0.15, 0, -0.1);
        arms[1].el.rotation.set(-1.2, 0, 0);
        head.rotation.y = Math.sin(phase * 0.3) * 0.4;
        head.rotation.x = Math.sin(phase * 0.21) * 0.08;
      } else if (moving) {
        const sine = Math.sin(phase);
        const amp = 0.35 + run * 0.45;
        legs[0].hip.rotation.x = sine * amp;
        legs[1].hip.rotation.x = -sine * amp;
        legs[0].knee.rotation.x = Math.max(0, -Math.cos(phase)) * (0.6 + run * 0.8);
        legs[1].knee.rotation.x = Math.max(0, Math.cos(phase)) * (0.6 + run * 0.8);
        hips.position.y = HIPY - 0.02 + Math.abs(Math.cos(phase)) * 0.05 * (0.5 + run);
        torso.rotation.x = 0.05 + run * 0.12;
        torso.rotation.y = sine * 0.12;
        arms[0].sh.rotation.set(-sine * amp * 0.9, 0, 0.1);
        arms[0].el.rotation.set(-0.3 - run * 0.6, 0, 0);
        arms[1].sh.rotation.set(sine * amp * 0.6 - 0.2, 0, -0.1);
        arms[1].el.rotation.set(-0.5 - run * 0.4, 0, 0);
      } else {
        for (const leg of legs) {
          leg.hip.rotation.x = 0;
          leg.knee.rotation.x = 0;
        }
        legs[0].hip.rotation.z = 0.04;
        legs[1].hip.rotation.z = -0.04;
        const sine = Math.sin(phase * 1.2);
        torso.rotation.x = sine * 0.015;
        hips.position.y = HIPY + sine * 0.004;
        arms[0].sh.rotation.set(0.05, 0, 0.12 + sine * 0.02);
        arms[0].el.rotation.set(-0.15, 0, 0);
        arms[1].sh.rotation.set(-0.35, 0, -0.15);
        arms[1].el.rotation.set(-0.6, 0, 0);
        head.rotation.y = Math.sin(phase * 0.25) * 0.25;
      }
      // special animations (bow / crossbow shots, roll, spin, slam, war cry)
      if (state.anim) {
        state.animT += dt;
        const t = Math.min(1, state.animT / state.animDur);
        const anim = state.anim;
        if (anim === 'bow') {
          const draw = Math.min(1, t / 0.45);
          const rel = t > 0.55 ? (t - 0.55) / 0.45 : 0;
          arms[0].sh.rotation.set(-PI / 2, 0, 0.15);
          arms[0].el.rotation.set(0, 0, 0);
          arms[1].sh.rotation.set(-PI / 2 + 0.1, 0, -0.5 * draw * (1 - rel));
          arms[1].el.rotation.set(-1.6 * draw * (1 - rel), 0, 0);
          torso.rotation.y = 0.5;
        } else if (anim === 'xbow') {
          const k = t < 0.2 ? t / 0.2 : 1;
          const kick = t > 0.3 && t < 0.45 ? 0.3 : 0;
          arms[0].sh.rotation.set((-PI / 2) * k - kick, 0, -0.2);
          arms[1].sh.rotation.set((-PI / 2) * k - kick, 0, 0.1);
          arms[1].el.rotation.set(-0.2, 0, 0);
          arms[0].el.rotation.set(-0.5, 0, 0);
        } else if (anim === 'roll') {
          body.rotation.x = t * PI * 2;
          body.position.y = Math.sin(t * PI) * 0.35;
          hips.position.y = HIPY - 0.35 * Math.sin(t * PI);
          for (const leg of legs) {
            leg.hip.rotation.x = -1.4 * Math.sin(t * PI);
            leg.knee.rotation.x = 2 * Math.sin(t * PI);
          }
          arms[0].sh.rotation.set(-1.2, 0, 0.3);
          arms[1].sh.rotation.set(-1.2, 0, -0.3);
        } else if (anim === 'spin') {
          body.rotation.y = t * PI * 6;
          arms[1].sh.rotation.set(-PI / 2, 0, -1.2);
          arms[0].sh.rotation.set(-0.4, 0, 1.0);
        } else if (anim === 'slam') {
          const up = t < 0.45 ? t / 0.45 : 1;
          const dn = t > 0.45 ? Math.min(1, (t - 0.45) / 0.2) : 0;
          for (const a of arms) {
            a.sh.rotation.set(-PI * 0.95 * up + 2.4 * dn, 0, 0);
            a.el.rotation.set(-0.3, 0, 0);
          }
          torso.rotation.x = -0.2 * up + 0.5 * dn;
          hips.position.y = HIPY - 0.15 * dn;
        } else if (anim === 'cry') {
          arms[0].sh.rotation.set(-0.6, 0, 1.2);
          arms[1].sh.rotation.set(-0.6, 0, -1.2);
          torso.rotation.x = -0.25;
          head.rotation.x = -0.4;
        }
        if (t >= 1) state.anim = null;
      }
      if (state.lift) body.position.y += state.lift;
      // melee swing
      if (state.atkT >= 0) {
        state.atkT += dt / 0.42;
        const atkT = state.atkT;
        if (atkT >= 1) {
          state.atkT = -1;
        } else {
          const wind = atkT < 0.35 ? atkT / 0.35 : 1;
          const strike = atkT < 0.35 ? 0 : Math.min(1, (atkT - 0.35) / 0.3);
          const rec = atkT > 0.7 ? (atkT - 0.7) / 0.3 : 0;
          const a = -2.6 * wind + 3.4 * strike - 0.8 * strike * 0 + rec * 0.6;
          arms[1].sh.rotation.set(a * (1 - rec) - 0.35 * rec, 0, -0.5 * wind * (1 - strike) - 0.1);
          arms[1].el.rotation.set(-0.3 + 0.2 * strike, 0, 0);
          if (state.style === 'melee2') {
            arms[0].sh.rotation.copy(arms[1].sh.rotation);
            arms[0].sh.rotation.z = 0.3;
            arms[0].el.rotation.set(-0.6, 0, 0);
          }
          torso.rotation.y = 0.5 * wind - 0.9 * strike * (1 - rec);
          hips.rotation.y = -0.2 * strike;
        }
      }
      // pistol shot
      if (state.shotT >= 0) {
        state.shotT += dt / 0.7;
        const shotT = state.shotT;
        pistol.visible = shotT < 1;
        if (shotT >= 1) {
          state.shotT = -1;
        } else {
          const raise = Math.min(1, shotT / 0.2);
          const kick = shotT > 0.25 && shotT < 0.4 ? Math.sin(((shotT - 0.25) / 0.15) * PI) : 0;
          arms[0].sh.rotation.set((-PI / 2) * raise - kick * 0.4, 0, 0.0);
          arms[0].el.rotation.set(0, 0, 0);
          torso.rotation.y = 0.35 * raise;
        }
      }
      // hit flinch
      if (state.hitT > 0) {
        state.hitT -= dt;
        torso.rotation.x -= state.hitT * 1.5;
        for (const allMat of allMats) {
          allMat.emissive.setRGB(state.hitT * 4, 0, 0);
        }
        if (state.hitT <= 0) {
          for (const allMat of allMats) {
            allMat.emissive.setRGB(0, 0, 0);
          }
        }
      }
      for (const f of extra) {
        f(dt, sp, phase, state);
      }
      // death
      if (state.dead) {
        state.deadT = Math.min(1, state.deadT + dt * 2.2);
        const t = 1 - (1 - state.deadT) ** 3;
        body.rotation.x = (-PI / 2) * t;
        body.position.y = 0.12 * t;
        hips.position.y = HIPY;
        for (const leg of legs) {
          leg.hip.rotation.x = 0.1;
          leg.knee.rotation.x = 0.2;
        }
        arms[0].sh.rotation.set(-2.6 * t, 0, 0.4);
        arms[1].sh.rotation.set(-2.8 * t, 0, -0.5);
      }
    },
  };
  return api;
}
