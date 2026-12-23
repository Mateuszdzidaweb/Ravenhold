// Fantasy bodies: plate-armoured knights, robed mages, hooded rangers, risen skeletons, the Grave Knight. Same joint
// hierarchy as the classic characters, so they share its motion (classic/motion.js).
import * as THREE from 'three';
import { createMotion } from './classic/motion.js';

const PI = Math.PI;
const std = o => new THREE.MeshStandardMaterial(o);
const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10);

export const F_LOOKS = {
  // heroes (start-screen choices 0..3)
  hero0: {
    name: 'Knight',
    outfit: 'plate',
    metal: 0xb8bcc4,
    cloth: 0x8a1a1a,
    under: 0x2a2226,
    helm: 'great',
    cape: 0x7a1414,
    weapon: 'longsword',
    skin: 0xd9a77f,
    hair: 0x2a1a10,
  },
  hero1: {
    name: 'Mage',
    outfit: 'robe',
    cloth: 0x2a2a6a,
    trim: 0xd8b860,
    under: 0x1a1a2a,
    helm: 'hood',
    weapon: 'staff',
    glow: 0x8a7aff,
    skin: 0xe0b48e,
    hair: 0xd8d0c0,
    beard: true,
  },
  hero2: {
    name: 'Ranger',
    outfit: 'leather',
    cloth: 0x2f4a2a,
    leather: 0x5a3a22,
    under: 0x2a2420,
    helm: 'hood',
    cape: 0x2a3a24,
    weapon: 'shortsword',
    skin: 0xc48e66,
    hair: 0x3a2412,
  },
  hero3: {
    name: 'Paladin',
    outfit: 'plate',
    metal: 0xd8c890,
    cloth: 0xe8e2d0,
    under: 0x2a3a6a,
    helm: 'circlet',
    cape: 0x1f3a7a,
    weapon: 'longsword',
    glow: 0xffd27a,
    skin: 0xf0c8a0,
    hair: 0xa8742e,
  },
  // enemies
  bandit: {
    name: 'Risen Skeleton',
    body: 'skeleton',
    outfit: 'rags',
    cloth: 0x3a3428,
    weapon: 'rustsword',
    eyes: 0x6aff9a,
  },
  captain: {
    name: 'Grave Knight',
    body: 'skeleton',
    outfit: 'darkplate',
    metal: 0x3a3634,
    cloth: 0x3a1010,
    helm: 'horned',
    cape: 0x2a0a0a,
    weapon: 'greatsword',
    eyes: 0xff4a2a,
    scale: 1.18,
  },
  // townsfolk
  barkeep: {
    outfit: 'tunic',
    cloth: 0x6a4a2a,
    under: 0x3a2e22,
    apron: true,
    skin: 0xd8a07a,
    hair: 0x5a3a20,
    beard: true,
  },
  sailor: {
    outfit: 'tunic',
    cloth: 0x2a4a5a,
    under: 0x3a3226,
    helm: 'hood',
    skin: 0xc8956a,
    hair: 0x3a2412,
    beard: true,
  },
  sailor2: { outfit: 'leather', cloth: 0x5a4a32, leather: 0x4a3020, under: 0x2a2420, skin: 0x9a6a4a, hair: 0x111111 },
  merchant: {
    outfit: 'robe',
    cloth: 0x5a2a5a,
    trim: 0xc9a24a,
    under: 0x2a1a2a,
    skin: 0xe0b48e,
    hair: 0x8a8a8a,
    beard: true,
  },
  noble: {
    outfit: 'robe',
    cloth: 0x1a3a4a,
    trim: 0xe8d8a0,
    under: 0x1a1a1a,
    helm: 'circlet',
    skin: 0xf0c8a0,
    hair: 0xd8d0c0,
  },
  woman: {
    outfit: 'robe',
    cloth: 0x7a3a2a,
    trim: 0xe8dcc0,
    under: 0x5a2a20,
    skin: 0xf0c8a0,
    hair: 0x8a4a1a,
    long: true,
  },
  smith: {
    outfit: 'tunic',
    cloth: 0x4a3a2a,
    under: 0x2a2420,
    apron: true,
    skin: 0xc8956a,
    hair: 0x1a120a,
    beard: true,
  },
  harbour: {
    outfit: 'robe',
    cloth: 0x2a3440,
    trim: 0xb8a070,
    under: 0x1a1a22,
    helm: 'hood',
    skin: 0xc8956a,
    hair: 0x8a8070,
    beard: true,
    weapon: 'staff',
    glow: 0x7ad0ff,
  },
  guard: {
    outfit: 'plate',
    metal: 0x8a8e94,
    cloth: 0x7a1d1d,
    under: 0x2a2a30,
    helm: 'great',
    weapon: 'spear',
    skin: 0xd8a07a,
    hair: 0x2a1a10,
    cape: 0x6a1a1a,
  },
};

export function makeFantasyCharacter(lookId) {
  const fLook = F_LOOKS[lookId] || F_LOOKS.hero0;
  const bone = fLook.body === 'skeleton';
  const M = {
    metal: std({
      color: fLook.metal || 0x9a9ea4,
      roughness: fLook.outfit === 'darkplate' ? 0.7 : 0.32,
      metalness: 0.9,
    }),
    cloth: std({ color: fLook.cloth || 0x5a4a3a, roughness: 0.9 }),
    under: std({ color: fLook.under || 0x2a2420, roughness: 0.9 }),
    trim: std({ color: fLook.trim || 0xc9a24a, roughness: 0.4, metalness: 0.7 }),
    leather: std({ color: fLook.leather || 0x4a3020, roughness: 0.7 }),
    skin: std({ color: fLook.skin || 0xd9a77f, roughness: 0.7 }),
    hair: std({ color: fLook.hair || 0x2a1a10, roughness: 0.9 }),
    boot: std({ color: 0x1e140e, roughness: 0.6 }),
    dark: std({ color: 0x050404, roughness: 0.6 }),
    bone: std({ color: 0xd6ccb4, roughness: 0.85 }),
    steel: std({ color: 0xd8dde4, roughness: 0.2, metalness: 1 }),
    rust: std({ color: 0x6a4a34, roughness: 0.9, metalness: 0.4 }),
    wood: std({ color: 0x4a3020, roughness: 0.8 }),
    cape: std({ color: fLook.cape || 0x5a1010, roughness: 0.95, side: THREE.DoubleSide }),
  };
  const allMats = Object.values(M);
  const glowCol = new THREE.Color(fLook.eyes || fLook.glow || 0x8a7aff);
  const glow = new THREE.MeshBasicMaterial({ color: glowCol.clone().multiplyScalar(2.2) }); // >1 so bloom picks it up
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.scale.setScalar(fLook.scale || 1);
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
  const plate = fLook.outfit === 'plate' || fLook.outfit === 'darkplate';
  const armor = plate ? M.metal : null;
  const extra = [];

  const hips = new THREE.Group();
  hips.position.y = 0.94;
  body.add(hips);
  const torso = new THREE.Group();
  hips.add(torso);

  // ---------------- legs
  const legs = [];
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(sx * 0.1, 0, 0);
    hips.add(hip);
    const knee = new THREE.Group();
    knee.position.y = -0.44;
    hip.add(knee);
    if (bone) {
      add(hip, new THREE.CylinderGeometry(0.022, 0.026, 0.42, 6), M.bone, 0, -0.22, 0);
      add(knee, new THREE.SphereGeometry(0.035, 8, 6), M.bone, 0, 0, 0);
      add(knee, new THREE.CylinderGeometry(0.018, 0.022, 0.4, 6), M.bone, 0.012, -0.2, 0);
      add(knee, new THREE.CylinderGeometry(0.012, 0.014, 0.38, 5), M.bone, -0.02, -0.2, 0);
      add(knee, new THREE.BoxGeometry(0.07, 0.04, 0.18), M.bone, 0, -0.42, 0.04);
      if (plate) {
        add(hip, capsule(0.07, 0.22), M.metal, 0, -0.2, 0.01);
        add(knee, new THREE.CylinderGeometry(0.06, 0.05, 0.3, 8), M.metal, 0, -0.2, 0);
      }
    } else {
      add(hip, capsule(0.075, 0.3), plate ? M.metal : M.under, 0, -0.21, 0);
      add(knee, capsule(0.064, 0.22), plate ? M.metal : M.boot, 0, -0.2, 0);
      // poleyn
      if (plate) {
        add(knee, new THREE.SphereGeometry(0.07, 8, 6), M.metal, 0, 0, 0.03, 0, 0, 0, 1, 1, 1.2);
      } else {
        add(knee, new THREE.CylinderGeometry(0.085, 0.07, 0.16, 10), M.boot, 0, -0.08, 0);
      }
      add(knee, new THREE.BoxGeometry(0.11, 0.08, 0.25), plate ? M.metal : M.boot, 0, -0.44, 0.04);
    }
    legs.push({ hip, knee });
  }

  // ---------------- torso
  if (bone) {
    add(torso, new THREE.TorusGeometry(0.1, 0.03, 6, 12), M.bone, 0, 0.02, 0, PI / 2, 0, 0, 1.2, 0.8, 1); // pelvis
    add(torso, new THREE.CylinderGeometry(0.022, 0.026, 0.6, 6), M.bone, 0, 0.32, -0.04); // spine
    for (let k = 0; k < 5; k++) {
      add(
        torso,
        new THREE.TorusGeometry(0.13 - k * 0.006 - (k > 3 ? 0.02 : 0), 0.013, 4, 14, PI * 1.5),
        M.bone,
        0,
        0.26 + k * 0.065,
        0,
        PI / 2,
        0,
        PI * 1.25,
        1,
        0.78,
        1,
      );
    }
    add(torso, new THREE.CylinderGeometry(0.014, 0.014, 0.36, 5), M.bone, 0, 0.56, 0.0, 0, 0, PI / 2); // collarbones
    if (fLook.outfit === 'rags') {
      add(torso, new THREE.CylinderGeometry(0.13, 0.2, 0.32, 8, 1, true), M.cloth, 0, -0.1, 0, 0, 0, 0, 1, 1, 0.75);
      add(torso, new THREE.BoxGeometry(0.05, 0.62, 0.015), M.cloth, 0.03, 0.3, 0.1, 0, 0, 0.5);
    }
    if (plate) {
      add(torso, new THREE.CylinderGeometry(0.17, 0.14, 0.42, 12), M.metal, 0, 0.36, 0, 0, 0, 0, 1, 1, 0.72);
      add(torso, new THREE.CylinderGeometry(0.16, 0.26, 0.4, 12, 1, true), M.cloth, 0, -0.12, 0, 0, 0, 0, 1, 1, 0.76);
      add(torso, new THREE.BoxGeometry(0.2, 0.08, 0.05), M.rust, 0, 0.08, 0.1);
    }
  } else {
    if (plate) {
      add(torso, new THREE.CylinderGeometry(0.18, 0.15, 0.56, 14), M.metal, 0, 0.3, 0, 0, 0, 0, 1, 1, 0.72);
      add(
        torso,
        new THREE.SphereGeometry(0.15, 12, 8, 0, PI * 2, 0, PI / 2),
        M.metal,
        0,
        0.42,
        0.04,
        -0.2,
        0,
        0,
        1,
        0.7,
        0.6,
      ); // breast plate swell
      // tabard skirt
      add(torso, new THREE.CylinderGeometry(0.17, 0.25, 0.42, 12, 1, true), M.cloth, 0, -0.18, 0, 0, 0, 0, 1, 1, 0.76);
      add(torso, new THREE.BoxGeometry(0.2, 0.5, 0.02), M.cloth, 0, 0.32, 0.135); // tabard
      // holy sigil
      if (fLook.glow) add(torso, new THREE.BoxGeometry(0.05, 0.16, 0.005), glow, 0, 0.36, 0.148);
      add(torso, new THREE.CylinderGeometry(0.165, 0.165, 0.06, 12), M.leather, 0, 0.06, 0, 0, 0, 0, 1, 1, 0.75);
    } else if (fLook.outfit === 'robe') {
      add(torso, new THREE.CylinderGeometry(0.16, 0.15, 0.56, 12), M.cloth, 0, 0.3, 0, 0, 0, 0, 1, 1, 0.72);
      add(torso, new THREE.CylinderGeometry(0.16, 0.33, 0.95, 16, 1, true), M.cloth, 0, -0.44, 0, 0, 0, 0, 1, 1, 0.82);
      add(torso, new THREE.BoxGeometry(0.04, 1.3, 0.01), M.trim, 0, -0.05, 0.13);
      add(torso, new THREE.CylinderGeometry(0.155, 0.155, 0.05, 12), M.trim, 0, 0.06, 0, 0, 0, 0, 1, 1, 0.75);
    } else {
      // leather / tunic
      add(
        torso,
        new THREE.CylinderGeometry(0.17, 0.15, 0.56, 12),
        fLook.outfit === 'leather' ? M.leather : M.cloth,
        0,
        0.3,
        0,
        0,
        0,
        0,
        1,
        1,
        0.72,
      );
      add(torso, new THREE.CylinderGeometry(0.165, 0.22, 0.32, 12, 1, true), M.cloth, 0, -0.12, 0, 0, 0, 0, 1, 1, 0.74);
      add(torso, new THREE.CylinderGeometry(0.162, 0.162, 0.06, 12), M.dark, 0, 0.06, 0, 0, 0, 0, 1, 1, 0.75);
      if (fLook.outfit === 'leather') {
        for (let k = 0; k < 3; k++) {
          add(torso, new THREE.BoxGeometry(0.3, 0.02, 0.02), M.dark, 0, 0.2 + k * 0.12, 0.12, 0, 0, 0.1);
        }
      }
      if (fLook.apron) {
        add(torso, new THREE.BoxGeometry(0.26, 0.6, 0.02), std({ color: 0xc8b898, roughness: 1 }), 0, -0.05, 0.13);
      }
    }
  }
  // cape (sways with movement)
  if (fLook.cape) {
    const capeGeo = new THREE.PlaneGeometry(0.42, 1.15, 1, 6);
    capeGeo.translate(0, -0.575, 0);
    const pos = capeGeo.attributes.position;
    for (let index = 0; index < pos.count; index++) {
      const y = pos.getY(index);
      pos.setX(index, pos.getX(index) * (1 + -y * 0.5));
    }
    capeGeo.computeVertexNormals();
    const capeG = new THREE.Group();
    capeG.position.set(0, 0.56, -0.13);
    torso.add(capeG);
    add(capeG, capeGeo, M.cape, 0, 0, 0);
    extra.push((dt, sp, ph) => {
      capeG.rotation.x = 0.12 + Math.min(1, sp / 5) * 0.7 + Math.sin(ph * 2) * 0.04;
    });
  }

  // ---------------- head
  const neck = new THREE.Group();
  neck.position.y = 0.6;
  torso.add(neck);
  const head = new THREE.Group();
  head.position.y = 0.15;
  neck.add(head);
  if (bone) {
    add(neck, new THREE.CylinderGeometry(0.02, 0.02, 0.1, 6), M.bone, 0, 0.03, -0.01);
    add(head, new THREE.SphereGeometry(0.1, 14, 10), M.bone, 0, 0.01, 0, 0, 0, 0, 0.9, 1.0, 1.05);
    add(head, new THREE.BoxGeometry(0.11, 0.05, 0.09), M.bone, 0, -0.085, 0.03); // jaw
    for (const ex of [-0.035, 0.035]) {
      add(head, new THREE.SphereGeometry(0.028, 8, 6), M.dark, ex, 0.0, 0.075);
      add(head, new THREE.SphereGeometry(0.012, 6, 4), glow, ex, 0.0, 0.09);
    }
    add(head, new THREE.ConeGeometry(0.015, 0.03, 3), M.dark, 0, -0.035, 0.095, PI);
  } else {
    add(neck, new THREE.CylinderGeometry(0.045, 0.05, 0.08, 8), M.skin, 0, 0.02, 0);
    add(head, new THREE.SphereGeometry(0.105, 16, 12), M.skin, 0, 0, 0, 0, 0, 0, 0.92, 1.05, 1);
    add(head, new THREE.SphereGeometry(0.108, 14, 10, 0, PI * 2, 0, PI * 0.55), M.hair, 0, 0.012, -0.012, -0.25);
    if (fLook.long) add(head, capsule(0.08, 0.2), M.hair, 0, -0.12, -0.06, 0.2, 0, 0, 1, 1, 0.6);
    add(head, new THREE.SphereGeometry(0.015, 6, 4), M.dark, -0.035, 0.015, 0.093);
    add(head, new THREE.SphereGeometry(0.015, 6, 4), M.dark, 0.035, 0.015, 0.093);
    add(head, new THREE.ConeGeometry(0.018, 0.05, 5), M.skin, 0, -0.01, 0.105, PI / 2);
    if (fLook.beard) {
      add(head, new THREE.ConeGeometry(0.07, 0.16, 10), M.hair, 0, -0.1, 0.05, PI, 0, 0, 1, 1, 0.7);
    }
  }
  if (fLook.helm === 'great') {
    add(head, new THREE.CylinderGeometry(0.125, 0.12, 0.26, 14), M.metal, 0, 0.02, 0);
    add(head, new THREE.SphereGeometry(0.125, 14, 6, 0, PI * 2, 0, PI / 2), M.metal, 0, 0.15, 0, 0, 0, 0, 1, 0.5, 1);
    add(head, new THREE.BoxGeometry(0.17, 0.018, 0.02), M.dark, 0, 0.03, 0.12);
    add(head, new THREE.BoxGeometry(0.018, 0.12, 0.02), M.dark, 0, -0.03, 0.123);
    add(head, new THREE.BoxGeometry(0.02, 0.1, 0.24), M.trim, 0, 0.17, 0);
  } else if (fLook.helm === 'horned') {
    add(head, new THREE.SphereGeometry(0.13, 14, 8, 0, PI * 2, 0, PI * 0.62), M.metal, 0, 0.02, 0);
    for (const sx of [-1, 1]) {
      add(head, new THREE.ConeGeometry(0.03, 0.26, 8), M.bone, sx * 0.14, 0.12, 0, 0, 0, -sx * 0.9);
    }
    add(head, new THREE.BoxGeometry(0.02, 0.12, 0.03), M.metal, 0, 0.0, 0.12);
  } else if (fLook.helm === 'hood') {
    add(
      head,
      new THREE.SphereGeometry(0.135, 14, 10, 0, PI * 2, 0, PI * 0.64),
      M.cloth,
      0,
      0.0,
      -0.025,
      -0.4,
      0,
      0,
      1,
      1.08,
      1.15,
    );
    add(head, new THREE.ConeGeometry(0.06, 0.16, 8), M.cloth, 0, 0.06, -0.14, -1.0);
    add(neck, new THREE.CylinderGeometry(0.15, 0.24, 0.16, 12), M.cloth, 0, -0.03, -0.01);
  } else if (fLook.helm === 'circlet') {
    add(head, new THREE.TorusGeometry(0.105, 0.012, 6, 20), M.trim, 0, 0.06, 0, PI / 2 - 0.15);
  }

  // ---------------- arms
  const arms = [];
  for (const sx of [-1, 1]) {
    const group = new THREE.Group();
    group.position.set(sx * 0.2, 0.52, 0);
    torso.add(group);
    const el = new THREE.Group();
    el.position.y = -0.3;
    group.add(el);
    const hand = new THREE.Group();
    hand.position.y = -0.27;
    el.add(hand);
    if (bone) {
      add(group, new THREE.SphereGeometry(0.035, 8, 6), M.bone, 0, 0, 0);
      add(group, new THREE.CylinderGeometry(0.018, 0.02, 0.3, 6), M.bone, 0, -0.15, 0);
      add(el, new THREE.CylinderGeometry(0.014, 0.016, 0.26, 5), M.bone, 0.01, -0.13, 0);
      add(el, new THREE.CylinderGeometry(0.01, 0.012, 0.26, 5), M.bone, -0.012, -0.13, 0);
      add(hand, new THREE.BoxGeometry(0.05, 0.07, 0.03), M.bone, 0, 0, 0);
    } else {
      let sleeve;
      if (plate) {
        sleeve = M.metal;
      } else if (fLook.outfit === 'leather') {
        sleeve = M.leather;
      } else {
        sleeve = M.cloth;
      }
      add(group, capsule(0.055, 0.2), sleeve, 0, -0.15, 0);
      add(el, capsule(0.048, 0.18), plate ? M.metal : fLook.outfit === 'robe' ? M.cloth : M.under, 0, -0.12, 0);
      // wide sleeve
      if (fLook.outfit === 'robe') {
        add(el, new THREE.CylinderGeometry(0.06, 0.1, 0.18, 10, 1, true), M.cloth, 0, -0.2, 0);
      }
      add(hand, new THREE.SphereGeometry(0.047, 8, 6), plate ? M.metal : M.skin, 0, 0, 0, 0, 0, 0, 1, 1.2, 0.9);
    }
    if (plate) {
      // pauldrons
      add(
        group,
        new THREE.SphereGeometry(0.1, 12, 8, 0, PI * 2, 0, PI / 2),
        M.metal,
        sx * 0.02,
        0.02,
        0,
        0,
        0,
        -sx * 0.4,
        1.1,
        0.9,
        1.1,
      );
      add(
        group,
        new THREE.SphereGeometry(0.1, 12, 8, 0, PI * 2, 0, PI / 2),
        M.trim,
        sx * 0.02,
        0.0,
        0,
        0,
        0,
        -sx * 0.4,
        1.14,
        0.3,
        1.14,
      );
    } else if (!bone) {
      add(group, new THREE.SphereGeometry(0.068, 10, 8), fLook.outfit === 'leather' ? M.leather : M.cloth, 0, 0, 0);
    }
    arms.push({ sh: group, el, hand });
  }

  // ---------------- weapons (right hand = arms[1])
  const wpn = new THREE.Group();
  arms[1].hand.add(wpn);
  if (
    fLook.weapon === 'longsword' ||
    fLook.weapon === 'shortsword' ||
    fLook.weapon === 'rustsword' ||
    fLook.weapon === 'greatsword'
  ) {
    const len = { longsword: 0.9, shortsword: 0.62, rustsword: 0.7, greatsword: 1.25 }[fLook.weapon];
    const w = fLook.weapon === 'greatsword' ? 0.06 : 0.035;
    const bladeMat = fLook.weapon === 'rustsword' || fLook.weapon === 'greatsword' ? M.rust : M.steel;
    wpn.rotation.x = PI / 2 - 0.2;
    add(
      wpn,
      new THREE.CylinderGeometry(0.018, 0.02, fLook.weapon === 'greatsword' ? 0.26 : 0.14, 6),
      M.leather,
      0,
      0,
      0,
    );
    add(wpn, new THREE.BoxGeometry(fLook.weapon === 'greatsword' ? 0.28 : 0.18, 0.025, 0.035), M.trim, 0, 0.08, 0);
    add(wpn, new THREE.SphereGeometry(0.03, 8, 6), M.trim, 0, -0.08, 0);
    const blade = new THREE.BoxGeometry(w, len, 0.008);
    blade.translate(0, len / 2 + 0.09, 0);
    add(wpn, blade, bladeMat, 0, 0, 0);
    const tip = new THREE.ConeGeometry(w / 1.4, 0.08, 4);
    add(wpn, tip, bladeMat, 0, len + 0.13, 0, 0, PI / 4, 0, 1, 1, 0.2);
    // runes along the fuller
    if (fLook.glow && fLook.weapon === 'longsword') {
      add(wpn, new THREE.BoxGeometry(0.008, len * 0.8, 0.01), glow, 0, len * 0.5 + 0.1, 0);
    }
  } else if (fLook.weapon === 'staff') {
    wpn.rotation.x = 0.0;
    add(wpn, new THREE.CylinderGeometry(0.022, 0.028, 1.7, 7), M.wood, 0, 0.3, 0);
    for (let k = 0; k < 4; k++) {
      add(wpn, new THREE.TorusGeometry(0.06, 0.01, 4, 10), M.trim, 0, 1.15 + k * 0.012, 0, PI / 2 + k * 0.4, k);
    }
    const orb = add(wpn, new THREE.OctahedronGeometry(0.07, 0), glow, 0, 1.25, 0);
    extra.push((dt, sp, ph) => {
      orb.rotation.y += dt * 2;
      orb.position.y = 1.25 + Math.sin(ph * 2) * 0.015;
    });
    wpn.rotation.x = -PI / 2 + 0.25;
  } else if (fLook.weapon === 'spear') {
    add(wpn, new THREE.CylinderGeometry(0.018, 0.018, 2.2, 6), M.wood, 0, 0.55, 0);
    add(wpn, new THREE.ConeGeometry(0.035, 0.32, 4), M.steel, 0, 1.8, 0);
    wpn.rotation.x = -PI / 2 + 0.1;
  }
  // left hand casting orb (shown while the ranged skill fires)
  const pistol = new THREE.Group();
  arms[0].hand.add(pistol);
  pistol.visible = false;
  add(
    pistol,
    new THREE.SphereGeometry(0.06, 12, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9a8aff).multiplyScalar(2.5) }),
    0,
    -0.05,
    0.03,
  );
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, -0.06, 0.05);
  pistol.add(muzzle);

  const api = createMotion({ root, body, hips, torso, head, legs, arms, pistol, muzzle, allMats, extra });
  api.fantasyName = fLook.name;
  return api;
}
