// Iron braziers: cold ones, under a mound of snow, until they are lit. A brazier has no light of its own: its glow is
// two additive discs.
import * as THREE from 'three';
import { createGlowTexture } from './glow-texture.js';

const FIRE_RATE = 34; // flames a second
const BOWL_LEGS = 4;
const LIT = { glow: 0.6, halo: 0.45, coal: 0xff5a14, coalBrightness: 2.2 };
const COLD = { glow: 0, halo: 0, coal: 0x2a0a02, coalBrightness: 0.4 };

// Returns what adds one brazier at a time: they share their shapes and most materials.
export function createBrazierMaker(site) {
  const looks = createLooks();
  return spot => addBrazier(site, looks, spot);
}

// What the mouse finds. `index`: which of the braziers it is.
export function addBrazierPick(group, { x, z }, index) {
  const pick = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2, 1.6), new THREE.MeshBasicMaterial({ visible: false }));
  pick.position.set(x, 1, z);
  pick.userData.brazier = index;
  group.add(pick);
  return pick;
}

function addBrazier({ dungeon, group, emitters }, looks, { x, z }) {
  const coalMaterial = looks.coalMaterial.clone();
  const { stand, snow } = createStand(looks, coalMaterial);
  stand.position.set(x, 0, z);
  const glow = createDisc(looks.glowGeometry, looks.glowTexture);
  glow.position.set(x, 0.06, z);
  const halo = createDisc(looks.haloGeometry, looks.glowTexture);
  halo.position.set(x, 1.7, z);
  group.add(stand, glow, halo);
  const fire = { type: 'fire', zone: dungeon.key, pos: new THREE.Vector3(x, 1.3, z), rate: 0, scale: 0.9 };
  emitters.push(fire);

  const brazier = { lit: false, setLit, tick };

  function setLit(isLit) {
    const look = isLit ? LIT : COLD;
    brazier.lit = isLit;
    fire.rate = isLit ? FIRE_RATE : 0;
    coalMaterial.emissive.set(look.coal);
    coalMaterial.emissiveIntensity = look.coalBrightness;
    snow.visible = !isLit;
    glow.material.opacity = look.glow;
    halo.material.opacity = look.halo;
  }

  function tick(time, camera) {
    if (!brazier.lit) return;
    halo.quaternion.copy(camera.quaternion);
    const flicker = 0.85 + 0.15 * Math.sin(time * 9 + x) * Math.sin(time * 5.3);
    glow.material.opacity = 0.55 * flicker;
    halo.material.opacity = 0.42 * flicker;
  }

  return brazier;
}

function createStand(looks, coalMaterial) {
  const stand = new THREE.Group();
  const add = (geometry, material, height) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = height;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    stand.add(mesh);
    return mesh;
  };
  add(looks.footGeometry, looks.stone, 0.35);
  add(looks.neckGeometry, looks.iron, 0.86);
  add(looks.bowlGeometry, looks.iron, 1.18);
  for (let index = 0; index < BOWL_LEGS; index++) {
    const angle = (index / BOWL_LEGS) * Math.PI * 2;
    const leg = add(looks.legGeometry, looks.iron, 1.0);
    leg.position.x = Math.cos(angle) * 0.5;
    leg.position.z = Math.sin(angle) * 0.5;
    leg.rotation.x = -Math.sin(angle) * 0.5;
    leg.rotation.z = Math.cos(angle) * 0.5;
  }
  add(looks.coalGeometry, coalMaterial, 1.12);
  const snow = add(looks.snowGeometry, looks.snow, 1.1);
  return { stand, snow };
}

function createDisc(geometry, map) {
  const material = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Mesh(geometry, material);
}

function createLooks() {
  const createMaterial = options => new THREE.MeshStandardMaterial({ flatShading: true, ...options });
  return {
    footGeometry: new THREE.CylinderGeometry(0.42, 0.55, 0.7, 7),
    neckGeometry: new THREE.CylinderGeometry(0.16, 0.24, 0.35, 6),
    bowlGeometry: new THREE.CylinderGeometry(0.78, 0.38, 0.38, 10, 1, true),
    legGeometry: new THREE.BoxGeometry(0.09, 0.5, 0.09),
    coalGeometry: createMound(0.62, 9, 0.35),
    snowGeometry: createMound(0.66, 10, 0.42),
    glowGeometry: new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2),
    haloGeometry: new THREE.PlaneGeometry(2.6, 2.6),
    glowTexture: createGlowTexture([
      [0, 'rgba(255,170,90,1)'],
      [0.4, 'rgba(255,110,40,0.5)'],
      [1, 'rgba(255,80,20,0)'],
    ]),
    stone: createMaterial({ color: 0x3a3f48, roughness: 0.85 }),
    iron: createMaterial({ color: 0x2a2624, roughness: 0.6, metalness: 0.6, side: THREE.DoubleSide }),
    snow: createMaterial({ color: 0xe6eef4, roughness: 0.95 }),
    // each brazier has its own copy, as each is lit by itself
    coalMaterial: createMaterial({
      color: 0x1a1412,
      emissive: COLD.coal,
      emissiveIntensity: COLD.coalBrightness,
      roughness: 0.9,
    }),
  };
}

function createMound(radius, segments, flatness) {
  const dome = new THREE.SphereGeometry(radius, segments, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  return dome.scale(1, flatness, 1);
}
