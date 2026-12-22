// A house: its materials, its body in the style it has, its front door, and what fades it when it hides the hero.
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { Batch } from '../../builder.js';
import { MODELS } from '../../models.js';
import { relief } from '../materials.js';
import { random, randomBetween } from '../world-random.js';
import { addClockTower } from './clock-tower.js';
import { addFrontDoor } from './front-door.js';
import { addMageTower } from './mage-tower.js';
import { createModelledHouse } from './modelled-house.js';
import { addPlainHouse } from './plain-house.js';
import { addStorybookHouse } from './storybook-house.js';

const DEFAULT_SHUTTER = 0x3a4a2a;
const isDark = THEME.id === 'dark';

export function buildHouse(site, building) {
  const { world } = site;
  const group = new THREE.Group();
  const house = { ...site, building, group, batch: new Batch(), materials: createHouseMaterials(site, building) };
  world.windowMats.push(house.materials.glassLit);
  world.lanternMats.push(house.materials.lanternGlass);
  const body = createBody(house);
  group.add(body);
  if (building.portal) addFrontDoor(house);
  world.fadeables.push({
    group,
    box: null, // worked out once the house stands in its place
    local: new THREE.Box3().setFromObject(body),
    mats: visibleMaterials(group),
    opacity: 1,
  });
  return group;
}

function createBody(house) {
  const { building, batch } = house;
  if (isDark && MODELS.buildings[building.id]) return createModelledHouse(house);
  const isTower = building.style === 'tower';
  if (isTower && THEME.world.style === 'fantasy') addMageTower(house);
  else if (isTower) addClockTower(house);
  else if (THEME.world.buildings === 'storybook') addStorybookHouse(house);
  else addPlainHouse(house);
  return batch.build();
}

// Copies of its own, as a house fades as a whole when it hides the hero (src/game/picture/see-through-walls.js).
function createHouseMaterials({ textures, materials }, building) {
  const { wood, roof } = textures;
  const hasSlateRoof = building.style === 'tower' || building.id === 'hall';
  const tiles = hasSlateRoof
    ? materials.slate.clone()
    : new THREE.MeshStandardMaterial({ map: roof.map, ...relief(roof, 1.5, 1.3), roughness: 0.8 });
  const own = {
    plaster: materials.plaster.clone(),
    stone: materials.stone.clone(),
    timber: materials.timber.clone(),
    wood: materials.woodDark.clone(),
    frame: materials.wood.clone(),
    roof: tiles,
    shutter: new THREE.MeshStandardMaterial({
      map: wood.map,
      color: building.shutter || DEFAULT_SHUTTER,
      roughness: 0.8,
    }),
    iron: materials.iron.clone(),
    brass: materials.brass.clone(),
    lanternGlass: materials.lanternGlass.clone(),
    // some windows light up at night
    glassLit: new THREE.MeshStandardMaterial({
      color: 0x15181a,
      roughness: 0.12,
      metalness: 0.4,
      emissive: 0xffa040,
      emissiveIntensity: 0,
    }),
    glass: new THREE.MeshStandardMaterial({ color: 0x14191c, roughness: 0.1, metalness: 0.5 }),
  };
  if (building.roof && !hasSlateRoof) tintRoof(own.roof, building.roof);
  own.plaster.color.setHSL(0.09, THEME.world.plasterS, randomBetween(...THEME.world.plasterL));
  if (THEME.desat) greyDown(own.shutter.color, THEME.desat);
  return own;
}

// One of the theme's roof colours, or the building's own.
function tintRoof(material, ownColour) {
  const { roofs } = THEME.world;
  if (roofs) {
    material.color.set(roofs[Math.floor(random() * roofs.length)]);
  } else {
    material.color.set(ownColour).lerp(new THREE.Color(0xffffff), 0.15);
  }
}

function greyDown(colour, amount) {
  const { h, s, l } = colour.getHSL({});
  colour.setHSL(h, s * (1 - amount), l * 0.8);
}

function visibleMaterials(group) {
  const found = new Set();
  group.traverse(part => {
    if (!part.isMesh || part.material.visible === false) return;
    for (const material of [part.material].flat()) {
      found.add(material);
    }
  });
  return [...found];
}
