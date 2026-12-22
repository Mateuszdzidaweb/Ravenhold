// The street lamps, with torn ribbons on their arms where the theme has banners.
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { boxGeo } from '../../builder.js';
import { createCloth, layClothFlat } from '../cloth.js';
import { createLanternLight } from '../lantern-light.js';
import { placeModel } from '../prop-models.js';
import { randomBetween } from '../world-random.js';

const EIGHTH_TURN = Math.PI / 4;
const RED = 0x7a1e1e;
const BLUE = 0x2a2a6a;

// the lantern's cage
const RIB = new THREE.BoxGeometry(0.022, 0.44, 0.022);
const BAND = new THREE.CylinderGeometry(0.19, 0.19, 0.035, 6, 1, true);
const CAGE_RADIUS = 0.158;

export function createBannerCloth(textures) {
  if (textures.clothP) return createCloth(textures, new THREE.Color(RED).multiplyScalar(1.15));
  const colour = THEME.world.style === 'fantasy' ? BLUE : RED;
  return new THREE.MeshStandardMaterial({ color: colour, roughness: 0.9, side: THREE.DoubleSide });
}

export function addStreetLamp(site, { x, z, light: isLit }) {
  const { world } = site;
  if (!placeModel(world.town, 'lamp', x, z, 0)) addLampPost(site, x, z);
  if (!isLit) return;
  const light = createLanternLight(x, 3.3, z, 0, 13);
  world.town.add(light);
  world.lamps.push({ light, day: 0, night: 9 });
}

function addLampPost({ materials, batch, bannerCloth }, x, z) {
  const { iron, lanternGlass } = materials;
  batch.add(iron, new THREE.CylinderGeometry(0.05, 0.08, 3.2, 8), x, 1.6, z);
  batch.add(iron, new THREE.CylinderGeometry(0.16, 0.2, 0.25, 8), x, 0.12, z);
  if (THEME.world.banners) {
    batch.add(iron, boxGeo(1.1, 0.05, 0.05), x, 2.75, z, 0, EIGHTH_TURN);
    addRibbons(batch, bannerCloth, x, z);
  }
  batch.add(lanternGlass, new THREE.CylinderGeometry(0.17, 0.12, 0.42, 6), x, 3.4, z);
  batch.add(iron, new THREE.ConeGeometry(0.24, 0.24, 6), x, 3.73, z);
  if (THEME.id === 'dark') addLanternCage(batch, iron, x, z);
}

function addRibbons(batch, cloth, x, z) {
  for (const along of [-0.4, 0, 0.4]) {
    const length = randomBetween(0.6, 1.1);
    const ribbon = layClothFlat(new THREE.PlaneGeometry(0.12, length), 0.12, length);
    const ribbonX = x + Math.cos(EIGHTH_TURN) * along;
    const ribbonZ = z - Math.sin(EIGHTH_TURN) * along;
    const turn = EIGHTH_TURN + randomBetween(-0.2, 0.2);
    batch.add(cloth, ribbon, ribbonX, 2.72 - length / 2, ribbonZ, 0, turn, randomBetween(-0.08, 0.08));
  }
}

function addLanternCage(batch, iron, x, z) {
  for (let rib = 0; rib < 6; rib++) {
    const angle = (rib * Math.PI) / 3;
    const ribX = x + Math.cos(angle) * CAGE_RADIUS;
    const ribZ = z + Math.sin(angle) * CAGE_RADIUS;
    batch.add(iron, RIB, ribX, 3.4, ribZ, 0, -angle, -0.06);
  }
  batch.add(iron, BAND, x, 3.6, z);
  batch.add(iron, BAND, x, 3.2, z, 0, 0, 0, 0.75, 1, 0.75);
  batch.add(iron, new THREE.SphereGeometry(0.05, 8, 6), x, 3.88, z);
  batch.add(iron, new THREE.CylinderGeometry(0.075, 0.075, 0.12, 8), x, 3.06, z);
}
