// Worn armour on the procedural characters: helmet, body armour, gloves, boots.
// Each slot has five looks that follow the item tier names in shared/items.js
// (tier = item level band), and rare / unique / legendary items get coloured trim.
// The server sends `ar: [helmet, body, gloves, boots]`, each 0 (nothing) or tier*4 + rarity + 1.
import * as THREE from 'three';
import { THEME } from '../theme.js';
import { armourModel, onItemModel } from './item-models.js';

const PI = Math.PI;

// shared ring-mail texture (tiny canvas, tiled)
let mailTex = null;

function mailTexture() {
  if (mailTex) return mailTex;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  context.fillStyle = '#2a2a2c';
  context.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 9; x++) {
      const cx = x * 8 + (y % 2 ? 4 : 0);
      const cy = y * 8 + 4;
      context.strokeStyle = '#d8dadc';
      context.lineWidth = 2.2;
      context.beginPath();
      context.arc(cx, cy, 3.4, 0, PI * 2);
      context.stroke();
      context.strokeStyle = '#ffffff88';
      context.lineWidth = 0.8;
      context.beginPath();
      context.arc(cx - 0.6, cy - 0.6, 3.2, PI * 1.05, PI * 1.6);
      context.stroke();
    }
  }
  mailTex = new THREE.CanvasTexture(canvas);
  mailTex.wrapS = mailTex.wrapT = THREE.RepeatWrapping;
  mailTex.repeat.set(5, 4);
  mailTex.colorSpace = THREE.SRGBColorSpace;
  return mailTex;
}

// trim colour per rarity: normal brass, rare gold, unique bronze, legendary glowing red-gold
const TRIM = [
  { color: 0x7a5c32, metalness: 0.7, roughness: 0.45 },
  { color: 0xd8b040, metalness: 0.9, roughness: 0.3 },
  { color: 0xc06a28, metalness: 0.85, roughness: 0.35 },
  { color: 0xd84a20, metalness: 0.8, roughness: 0.3, emissive: 0x7a1a04, emissiveIntensity: 1.4 },
];

export const decodeArmour = v => (v ? { tier: Math.floor((v - 1) / 4), rarity: (v - 1) % 4 } : null);

export function makeArmour(rig) {
  const { head, torso, arms, legs, allMats } = rig;
  const neck = head.parent;
  const desat = m => {
    if (!THEME.desat) return m;
    const h = {};
    m.color.getHSL(h);
    m.color.setHSL(h.h, h.s * (1 - THEME.desat * 0.5), h.l);
    return m;
  };
  const std = o => desat(new THREE.MeshStandardMaterial(o));
  const M = {
    cloth: std({ color: 0x6a5a42, roughness: 0.95 }),
    clothDark: std({ color: 0x3e3226, roughness: 0.95 }),
    leather: std({ color: 0x4e301c, roughness: 0.62 }),
    leatherDark: std({ color: 0x2a1a10, roughness: 0.55 }),
    mail: std({ color: 0x7e8084, map: mailTexture(), metalness: 0.85, roughness: 0.42 }),
    steel: std({ color: 0x80848a, metalness: 0.95, roughness: 0.36 }),
    steelDark: std({ color: 0x3a3c42, metalness: 0.9, roughness: 0.35 }),
    slit: std({ color: 0x050404, roughness: 1 }),
  };
  allMats.push(...Object.values(M)); // they flash red with the rest of the body when hit
  // the legendary glow keeps its emissive
  const trims = TRIM.map((t, index) => {
    const m = std(t);
    if (index < 3) allMats.push(m);
    return m;
  });

  const parts = { helmet: [], body: [], gloves: [], boots: [] };
  const add = (slot, parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    parts[slot].push(mesh);
    return mesh;
  };
  // Blender models share geometry: never dispose those
  const clear = slot => {
    for (const m of parts[slot]) {
      m.parent?.remove(m);
      if (!m.userData.shared) m.geometry?.dispose();
    }
    parts[slot] = [];
  };
  const hood = [];
  const beard = [];
  head.traverse(part => {
    if (part.userData.hood) hood.push(part);
    if (part.userData.beard) beard.push(part);
  });
  neck.traverse(part => {
    if (part.userData.hood) hood.push(part);
  });

  // ------------------------------------------------------------ helmet (head group, head centre at 0)
  function helmet(t, T) {
    const s = 'helmet';
    const H = head;
    if (t === 0) {
      // leather cap
      add(s, H, new THREE.SphereGeometry(0.118, 14, 8, 0, PI * 2, 0, PI * 0.47), M.leather, 0, 0.012, -0.008, -0.12);
      add(s, H, new THREE.TorusGeometry(0.112, 0.01, 4, 20), T, 0, 0.022, -0.004, PI / 2 - 0.12);
    } else if (t === 1) {
      // iron coif: mail hood over head and neck
      add(
        s,
        H,
        new THREE.SphereGeometry(0.124, 16, 10, 0, PI * 2, 0, PI * 0.64),
        M.mail,
        0,
        0.0,
        -0.016,
        -0.32,
        0,
        0,
        1,
        1.04,
        1.08,
      );
      add(s, neck, new THREE.CylinderGeometry(0.14, 0.2, 0.13, 14), M.mail, 0, -0.01, -0.01);
      add(s, H, new THREE.TorusGeometry(0.105, 0.009, 4, 18, PI), T, 0, -0.005, 0.02, 0.2, 0, 0);
    } else if (t === 2) {
      // nasal helm: pointed steel cap with a nose bar
      add(
        s,
        H,
        new THREE.SphereGeometry(0.124, 16, 10, 0, PI * 2, 0, PI * 0.5),
        M.steel,
        0,
        0.02,
        -0.005,
        -0.08,
        0,
        0,
        1,
        1.3,
        1.05,
      );
      add(s, H, new THREE.CylinderGeometry(0.126, 0.126, 0.03, 18), T, 0, 0.025, -0.004, -0.08);
      add(s, H, new THREE.BoxGeometry(0.02, 0.1, 0.012), M.steel, 0, -0.02, 0.122, -0.08);
      add(s, neck, new THREE.CylinderGeometry(0.13, 0.18, 0.1, 14), M.mail, 0, 0.0, -0.01);
    } else if (t === 3) {
      // barbute: rounded helm down to the jaw with a T-shaped opening
      add(
        s,
        H,
        new THREE.SphereGeometry(0.13, 18, 12, 0, PI * 2, 0, PI * 0.76),
        M.steel,
        0,
        0.008,
        -0.004,
        0,
        0,
        0,
        0.98,
        1.08,
        1.04,
      );
      add(s, H, new THREE.BoxGeometry(0.12, 0.022, 0.03), M.slit, 0, 0.018, 0.124);
      add(s, H, new THREE.BoxGeometry(0.034, 0.1, 0.03), M.slit, 0, -0.04, 0.128);
      add(s, H, new THREE.BoxGeometry(0.016, 0.06, 0.24), T, 0, 0.13, -0.01, 0.15); // crest ridge
      add(s, H, new THREE.TorusGeometry(0.128, 0.008, 4, 22), T, 0, -0.085, 0, PI / 2);
    } else {
      // great helm: flat-topped bucket with eye slits and a cross
      add(s, H, new THREE.CylinderGeometry(0.128, 0.138, 0.27, 18), M.steel, 0, 0.0, 0.0);
      add(s, H, new THREE.CylinderGeometry(0.11, 0.128, 0.04, 18), M.steel, 0, 0.152, 0);
      for (const sx of [-1, 1]) {
        add(s, H, new THREE.BoxGeometry(0.075, 0.016, 0.03), M.slit, sx * 0.048, 0.02, 0.126, 0, sx * -0.25);
      }
      add(s, H, new THREE.BoxGeometry(0.022, 0.24, 0.02), T, 0, -0.01, 0.136);
      add(s, H, new THREE.BoxGeometry(0.2, 0.02, 0.02), T, 0, 0.045, 0.127, 0, 0, 0, 1, 1, 1);
      for (let k = 0; k < 6; k++) {
        add(
          s,
          H,
          new THREE.SphereGeometry(0.007, 4, 3),
          M.slit,
          ((k % 3) - 1) * 0.022 + 0.05,
          -0.05 - Math.floor(k / 3) * 0.022,
          0.135,
        );
      }
      add(s, H, new THREE.TorusGeometry(0.137, 0.009, 4, 22), T, 0, -0.13, 0, PI / 2);
    }
  }

  // ------------------------------------------------------------ body armour (torso: chest centre y 0.3, shoulders at y
  // 0.52, x ±0.2)
  function body(t, T) {
    const s = 'body';
    const B = torso;
    const Z = 0.76;
    const belt = (y = 0.06) => {
      add(s, B, new THREE.CylinderGeometry(0.172, 0.172, 0.05, 14), M.leatherDark, 0, y, 0, 0, 0, 0, 1, 1, Z + 0.02);
      add(s, B, new THREE.BoxGeometry(0.06, 0.052, 0.02), T, 0, y, 0.135);
    };
    const pauldron = (mat, big) => {
      for (const a of arms) {
        const sx = Math.sign(a.sh.position.x);
        add(
          s,
          a.sh,
          new THREE.SphereGeometry(big ? 0.105 : 0.088, 12, 8, 0, PI * 2, 0, PI * 0.5),
          mat,
          sx * 0.01,
          0.0,
          0,
          0,
          0,
          sx * -0.35,
        );
        if (big) {
          add(
            s,
            a.sh,
            new THREE.SphereGeometry(0.1, 12, 6, 0, PI * 2, PI * 0.25, PI * 0.2),
            mat,
            sx * 0.02,
            -0.05,
            0,
            0,
            0,
            sx * -0.4,
          );
          add(s, a.sh, new THREE.TorusGeometry(0.103, 0.009, 4, 18), T, sx * 0.01, 0.0, 0, PI / 2, 0, sx * -0.35);
        }
      }
    };
    if (t === 0) {
      // padded jack: quilted cloth
      add(s, B, new THREE.CylinderGeometry(0.184, 0.164, 0.52, 14), M.cloth, 0, 0.3, 0, 0, 0, 0, 1, 1, Z);
      for (let k = 0; k < 5; k++) {
        add(
          s,
          B,
          new THREE.CylinderGeometry(0.186 - k * 0.003, 0.186 - k * 0.003, 0.012, 14, 1, true),
          M.clothDark,
          0,
          0.12 + k * 0.1,
          0,
          0,
          0,
          0,
          1,
          1,
          Z + 0.01,
        );
      }
      add(s, B, new THREE.CylinderGeometry(0.168, 0.21, 0.16, 14, 1, true), M.cloth, 0, -0.03, 0, 0, 0, 0, 1, 1, Z);
      for (const a of arms) {
        add(s, a.sh, new THREE.SphereGeometry(0.075, 10, 8), M.cloth, 0, -0.01, 0);
      }
      belt(0.07);
    } else if (t === 1) {
      // leather jerkin with cross straps
      add(s, B, new THREE.CylinderGeometry(0.184, 0.166, 0.5, 14), M.leather, 0, 0.31, 0, 0, 0, 0, 1, 1, Z);
      add(s, B, new THREE.CylinderGeometry(0.168, 0.205, 0.14, 14, 1, true), M.leather, 0, -0.02, 0, 0, 0, 0, 1, 1, Z);
      for (const sx of [-1, 1]) {
        add(s, B, new THREE.BoxGeometry(0.035, 0.56, 0.01), M.leatherDark, 0, 0.32, 0.135, 0, 0, sx * 0.5);
      }
      add(s, B, new THREE.SphereGeometry(0.02, 6, 4), T, 0, 0.32, 0.142);
      for (const a of arms) {
        add(s, a.sh, new THREE.SphereGeometry(0.08, 10, 8, 0, PI * 2, 0, PI * 0.55), M.leather, 0, 0, 0);
      }
      belt();
    } else if (t === 2) {
      // chain hauberk: mail shirt to mid-thigh with short sleeves
      add(s, B, new THREE.CylinderGeometry(0.186, 0.17, 0.56, 16), M.mail, 0, 0.29, 0, 0, 0, 0, 1, 1, Z);
      add(
        s,
        B,
        new THREE.CylinderGeometry(0.172, 0.25, 0.34, 16, 1, true),
        M.mail,
        0,
        -0.14,
        0,
        0,
        0,
        0,
        1,
        1,
        Z + 0.02,
      );
      for (const a of arms) {
        add(s, a.sh, new THREE.SphereGeometry(0.08, 10, 8), M.mail, 0, 0, 0);
        add(s, a.sh, new THREE.CylinderGeometry(0.075, 0.068, 0.16, 10, 1, true), M.mail, 0, -0.09, 0);
      }
      belt(0.05);
    } else if (t === 3) {
      // brigandine: riveted leather coat, steel shoulder caps, mail skirt
      add(s, B, new THREE.CylinderGeometry(0.19, 0.17, 0.5, 16), M.leatherDark, 0, 0.32, 0, 0, 0, 0, 1, 1, Z);
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 7; c++) {
          const a = -0.9 + c * 0.3;
          const y = 0.16 + r * 0.11;
          const rr = 0.17 + (y - 0.07) * 0.04;
          add(
            s,
            B,
            new THREE.SphereGeometry(0.008, 4, 3),
            T,
            Math.sin(a) * (rr + 0.012),
            y,
            Math.cos(a) * (rr + 0.012) * Z,
          );
        }
      }
      add(
        s,
        B,
        new THREE.CylinderGeometry(0.172, 0.24, 0.26, 16, 1, true),
        M.mail,
        0,
        -0.1,
        0,
        0,
        0,
        0,
        1,
        1,
        Z + 0.02,
      );
      pauldron(M.steel, false);
      belt(0.06);
    } else {
      // plate cuirass: breastplate with a ridge, fauld lames, layered pauldrons, gorget
      add(s, B, new THREE.CylinderGeometry(0.196, 0.172, 0.42, 18), M.steel, 0, 0.36, 0, 0, 0, 0, 1, 1, Z + 0.06);
      add(s, B, new THREE.BoxGeometry(0.018, 0.38, 0.03), M.steel, 0, 0.36, 0.142, -0.04);
      add(s, B, new THREE.TorusGeometry(0.19, 0.01, 4, 24), T, 0, 0.565, 0, PI / 2, 0, 0, 1, Z + 0.06, 1);
      for (let k = 0; k < 3; k++) {
        add(
          s,
          B,
          new THREE.CylinderGeometry(0.176 + k * 0.014, 0.19 + k * 0.016, 0.075, 18, 1, true),
          k === 0 ? T : M.steel,
          0,
          0.12 - k * 0.07,
          0,
          0,
          0,
          0,
          1,
          1,
          Z + 0.04,
        );
      }
      add(s, B, new THREE.CylinderGeometry(0.1, 0.15, 0.08, 14), M.steel, 0, 0.6, 0, 0, 0, 0, 1, 1, 0.85); // gorget
      pauldron(M.steel, true);
      // couters
      for (const a of arms) {
        add(s, a.el, new THREE.CylinderGeometry(0.06, 0.058, 0.12, 10), M.steel, 0, 0.0, 0);
      }
    }
  }

  // ------------------------------------------------------------ gloves (hand group; forearm cuff above the hand)
  function gloves(t, T) {
    const s = 'gloves';
    for (const a of arms) {
      const hand = a.hand;
      if (t === 0) {
        add(s, hand, new THREE.SphereGeometry(0.05, 8, 6), M.cloth, 0, 0, 0, 0, 0, 0, 1, 1.2, 0.92);
        add(s, hand, new THREE.CylinderGeometry(0.052, 0.05, 0.03, 8), M.clothDark, 0, 0.04, 0);
      } else if (t === 1) {
        add(s, hand, new THREE.SphereGeometry(0.05, 8, 6), M.leather, 0, 0, 0, 0, 0, 0, 1, 1.2, 0.92);
        add(s, hand, new THREE.CylinderGeometry(0.064, 0.054, 0.08, 10), M.leather, 0, 0.065, 0);
      } else if (t === 2) {
        add(s, hand, new THREE.SphereGeometry(0.051, 8, 6), M.leatherDark, 0, 0, 0, 0, 0, 0, 1, 1.2, 0.92);
        add(s, hand, new THREE.CylinderGeometry(0.068, 0.055, 0.09, 10), M.leatherDark, 0, 0.07, 0);
        for (let k = 0; k < 3; k++) {
          add(s, hand, new THREE.SphereGeometry(0.009, 4, 3), T, (k - 1) * 0.022, -0.01, 0.042);
        }
      } else if (t === 3) {
        add(s, hand, new THREE.SphereGeometry(0.053, 8, 6), M.mail, 0, 0, 0, 0, 0, 0, 1, 1.2, 0.95);
        add(s, hand, new THREE.CylinderGeometry(0.07, 0.056, 0.1, 10), M.mail, 0, 0.07, 0);
        add(s, hand, new THREE.BoxGeometry(0.075, 0.022, 0.03), M.steel, 0, -0.025, 0.035);
        add(s, hand, new THREE.TorusGeometry(0.068, 0.007, 4, 14), T, 0, 0.115, 0, PI / 2);
      } else {
        add(s, hand, new THREE.SphereGeometry(0.055, 10, 6), M.steel, 0, 0, 0, 0, 0, 0, 1, 1.22, 0.95);
        add(s, hand, new THREE.CylinderGeometry(0.085, 0.058, 0.12, 12, 1, true), M.steel, 0, 0.08, 0);
        add(s, hand, new THREE.TorusGeometry(0.084, 0.008, 4, 16), T, 0, 0.14, 0, PI / 2);
        for (let k = 0; k < 3; k++) {
          add(s, hand, new THREE.BoxGeometry(0.08, 0.014, 0.024), M.steelDark, 0, -0.02 - k * 0.018, 0.038);
        }
      }
    }
  }

  // ------------------------------------------------------------ boots (knee group: shin down to y -0.33, foot at y
  // -0.44)
  function boots(t, T) {
    const s = 'boots';
    for (const leg of legs) {
      // feet follow the ankle when there is one
      const knee = leg.knee;
      const ankle = leg.ankle || knee;
      const fy = leg.ankle ? -leg.ankle.position.y : 0;
      if (t === 0) {
        // wraps
        add(s, knee, new THREE.CylinderGeometry(0.07, 0.066, 0.3, 10), M.cloth, 0, -0.25, 0);
        for (let k = 0; k < 4; k++) {
          add(
            s,
            knee,
            new THREE.TorusGeometry(0.069, 0.006, 3, 12),
            M.clothDark,
            0,
            -0.14 - k * 0.07,
            0,
            PI / 2 + 0.25,
            0,
            0,
          );
        }
        add(s, ankle, new THREE.BoxGeometry(0.12, 0.075, 0.25), M.cloth, 0, -0.44 + fy, 0.04);
      } else if (t === 1) {
        // leather boots
        add(s, knee, new THREE.CylinderGeometry(0.073, 0.067, 0.3, 10), M.leather, 0, -0.26, 0);
        add(s, knee, new THREE.CylinderGeometry(0.08, 0.074, 0.05, 10), M.leatherDark, 0, -0.1, 0);
        add(s, ankle, new THREE.BoxGeometry(0.125, 0.08, 0.26), M.leather, 0, -0.44 + fy, 0.045);
      } else if (t === 2) {
        // tall riding boots with a turned-down cuff and buckle
        add(s, knee, new THREE.CylinderGeometry(0.076, 0.068, 0.42, 12), M.leatherDark, 0, -0.2, 0);
        add(s, knee, new THREE.CylinderGeometry(0.098, 0.08, 0.09, 12), M.leatherDark, 0, 0.02, 0);
        add(s, knee, new THREE.BoxGeometry(0.03, 0.03, 0.012), T, 0.0, -0.3, 0.074);
        add(s, ankle, new THREE.BoxGeometry(0.128, 0.085, 0.27), M.leatherDark, 0, -0.44 + fy, 0.05);
      } else if (t === 3) {
        // greaves: steel shin plates and knee cops over leather
        add(s, knee, new THREE.CylinderGeometry(0.078, 0.07, 0.34, 12), M.steel, 0, -0.22, 0.004);
        add(s, knee, new THREE.SphereGeometry(0.072, 10, 8), M.steel, 0, 0.0, 0.02, 0, 0, 0, 1, 1, 1.1);
        add(s, knee, new THREE.TorusGeometry(0.072, 0.007, 4, 14), T, 0, -0.06, 0.004, PI / 2);
        add(s, ankle, new THREE.BoxGeometry(0.125, 0.08, 0.26), M.leatherDark, 0, -0.44 + fy, 0.045);
      } else {
        // plated sabatons: full steel lower leg and segmented foot
        add(s, knee, new THREE.CylinderGeometry(0.082, 0.072, 0.36, 14), M.steel, 0, -0.21, 0.004);
        add(s, knee, new THREE.SphereGeometry(0.078, 12, 8), M.steel, 0, 0.0, 0.025, 0, 0, 0, 1, 1, 1.15);
        add(s, knee, new THREE.ConeGeometry(0.035, 0.05, 4), T, 0, 0.0, 0.11, PI / 2);
        add(s, knee, new THREE.TorusGeometry(0.08, 0.008, 4, 16), T, 0, -0.04, 0.004, PI / 2);
        for (let k = 0; k < 3; k++) {
          add(
            s,
            ankle,
            new THREE.BoxGeometry(0.13 - k * 0.012, 0.085 - k * 0.012, 0.09),
            M.steel,
            0,
            -0.44 + fy + k * 0.004,
            -0.04 + k * 0.08,
          );
        }
      }
    }
  }

  const BUILD = { helmet, body, gloves, boots };
  const ORDER = ['helmet', 'body', 'gloves', 'boots'];
  const cur = [0, 0, 0, 0];
  const fallback = [false, false, false, false];
  // Blender armour (when the figure gives us its joints): each piece of the set goes onto its joint;
  // pieces made of the `trim` material take the rarity colour. Code-built pieces stand in while it loads.
  const joints = rig.joints;
  function attachModel(slot, d) {
    const set = joints && armourModel(slot, Math.min(4, d.tier));
    if (!set) return false;
    const trim = trims[d.rarity] || trims[0];
    for (const [name, obj] of Object.entries(set)) {
      const joint = joints[name];
      if (!joint) continue;
      obj.traverse(part => {
        if (part.isMesh && part.material?.name === 'trim') part.material = trim;
      });
      joint.add(obj);
      parts[slot].push(obj);
    }
    return true;
  }
  let last = null;
  const api = {
    set(ar) {
      last = ar;
      ORDER.forEach((slot, index) => {
        const v = (ar && ar[index]) | 0;
        if (v === cur[index] && !fallback[index]) return;
        cur[index] = v;
        clear(slot);
        fallback[index] = false;
        const d = decodeArmour(v);
        if (d && !attachModel(slot, d)) {
          BUILD[slot](Math.min(4, d.tier), trims[d.rarity] || trims[0]);
          fallback[index] = !!joints;
        }
        if (slot === 'helmet') {
          for (const h of hood) {
            h.visible = !d;
          }
          for (const b of beard) {
            b.visible = !d || d.tier < 3;
          }
        }
      });
    },
  };
  if (joints) {
    onItemModel(id => {
      if (id.startsWith('armour/') && fallback.some(Boolean)) api.set(last);
    });
  }
  return api;
}
