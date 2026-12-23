// The Crystal Matron's pillars (shared/sim/bosses/): a cluster of glowing violet crystal on a snowy rock.
import * as THREE from 'three';
import { SHARD } from '../dungeons/glacier/shapes.js';
import { SNOWY_ROCK } from '../dungeons/glacier/snowy-rock.js';
import { createStillFigure } from './still-figure.js';

// `lean`: about x and z, in radians.
const CRYSTALS = [
  { size: 2.4, x: 0, z: 0, lean: [0, 0] },
  { size: 1.5, x: 0.38, z: 0.1, lean: [0.1, -0.35] },
  { size: 1.3, x: -0.34, z: -0.1, lean: [-0.1, 0.38] },
  { size: 1, x: 0.05, z: 0.38, lean: [0.4, 0] },
];

export function createCrystalPillar() {
  const root = new THREE.Group();
  const crystal = new THREE.MeshStandardMaterial({
    color: 0xe6ccff,
    emissive: 0x7a3ad0,
    emissiveIntensity: 1.6,
    roughness: 0.15,
    flatShading: true,
  });
  const base = createBase();
  const glow = createGlow();
  root.add(...CRYSTALS.map(details => createCrystal(details, crystal)), base, glow);

  let flash = 0; // 1 when hit, fading to 0
  let time = Math.random() * 9; // seconds, so that they don't pulse together
  return createStillFigure({
    root,
    mats: [crystal],
    update(dt) {
      time += dt;
      flash = Math.max(0, flash - dt * 4);
      crystal.emissiveIntensity = 1.4 + 0.35 * Math.sin(time * 2.2) + flash * 3;
    },
    hurt() {
      flash = 1;
    },
    dispose() {
      crystal.dispose();
      base.material.dispose();
      glow.geometry.dispose();
      glow.material.dispose();
    },
  });
}

function createCrystal({ size, x, z, lean }, material) {
  const mesh = new THREE.Mesh(SHARD, material);
  mesh.scale.setScalar(size);
  mesh.position.set(x, 0, z);
  mesh.rotation.set(lean[0], size * 2, lean[1]); // turned by its size, so no two show the same face
  mesh.castShadow = true;
  return mesh;
}

function createBase() {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    flatShading: true,
  });
  const base = new THREE.Mesh(SNOWY_ROCK, material);
  base.scale.set(0.8, 0.35, 0.8);
  return base;
}

// On the ground.
function createGlow() {
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(2.2, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0x8a50ff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  glow.position.y = 0.05;
  return glow;
}
