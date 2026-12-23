// Frostfang Glacier's inside, and that of any dungeon with the 'ice' theme (shared/maps/dungeons.json): the glacier's
// own places, such as the lake, the crevasse and the shrine, are furnished where a dungeon has them.
// Loaded when someone first goes into one (src/game/places/dungeon-scenes.js), so its code isn't in the first download.
// The way in from the main map is glacier-mouth.js.
//
// This file puts the parts in glacier/ together. Each adds itself to the `site` made here.
import * as THREE from 'three';
import { GLACIER } from '../../../shared/glacier.js';
import { dungeonTextures } from '../textures.js';
import { addCamp } from './glacier/camp.js';
import { addCliffs } from './glacier/cliffs.js';
import { addColossusHall } from './glacier/colossus-hall.js';
import { addCrevasse } from './glacier/crevasse.js';
import { addCrystals, addGlowingCrystals } from './glacier/crystals.js';
import { addFalls } from './glacier/falls.js';
import { addFootprints } from './glacier/footprints.js';
import { createIceMaker } from './glacier/ice-materials.js';
import { addLake } from './glacier/lake.js';
import { addLand } from './glacier/land.js';
import { addMist } from './glacier/mist.js';
import { addObjectives } from './glacier/objectives.js';
import { findPlace } from './glacier/places.js';
import { addShrine } from './glacier/shrine.js';
import { createSnowyRockMaterial } from './glacier/snowy-rock.js';
import { createLightPools } from './light-pools.js';
import { findSeeThrough } from './see-through.js';
import { addWayOut } from './way-out.js';

const SNOW_RATE = 70; // flakes a second
const GUST_RATE = 40;

// `out`: what the insides share with the rest of the world (src/game/places/dungeon-scenes.js). Adds its emitters and
// pickables to it, and leaves `noAO` and, where there are objectives, `glacierObj` there.
export function buildGlacier(out, dungeon = GLACIER) {
  const site = createSite(out, dungeon);
  const { group } = site;
  const getLand = addLand(site);
  addCliffs(site, getLand);
  addMist(site, getLand);
  addCrystals(site);
  addGlowingCrystals(site);
  addLake(site);
  addCrevasse(site);
  addFalls(site);
  addShrine(site);
  addColossusHall(site);
  group.userData.tick = createTick(addCamp(site), site.scans && addFootprints(site));
  group.add(createLightPools(site.pools, site.uTime));
  addSnowfall(site, out.motesPos);
  const hasObjectives = dungeon.braziers?.length > 0 || dungeon.gates?.length > 0;
  if (hasObjectives) out.glacierObj = addObjectives(site);
  addWayOut(site, {
    placeName: dungeon.key === 'glacier' ? 'the glacier' : dungeon.name,
    look: { color: 0x2a3a48, opacity: 0.3 },
    pickSize: [3, 3, 3.4],
  });
  out.noAO = [...(out.noAO ?? []), ...findSeeThrough(group)];
  group.visible = false;
  return group;
}

function createSite({ emitters, pickables, tex, uTime = { value: 0 } }, dungeon) {
  const group = new THREE.Group();
  group.name = dungeon.key;
  // the photographed snow, ice and rock: only in the theme that has the wilds' rock scan
  const scans = tex?.rockP ? dungeonTextures() : null;
  return {
    dungeon,
    group,
    scans,
    emitters,
    pickables,
    uTime,
    pools: [], // the pools of light on the floor, for createLightPools
    findPlace: id => findPlace(dungeon, id),
    isInside: dungeon.inside,
    makeIce: createIceMaker(scans?.ice),
    snowyRock: createSnowyRockMaterial(scans?.cliff),
  };
}

// Called each frame while you are here (src/game/frame.js), with the seconds since the last, what the camera looks at
// and your own character.
function createTick(flickerCampfire, layFootprints) {
  let sinceBuilt = 0; // seconds
  return (dt, lookingAt, hero) => {
    sinceBuilt += dt;
    flickerCampfire(sinceBuilt);
    layFootprints?.(dt, hero);
  };
}

// Falling wherever you look, and blown low along the ground.
function addSnowfall({ dungeon, emitters }, lookingAt = new THREE.Vector3()) {
  emitters.push({ type: 'snow', zone: dungeon.key, pos: lookingAt, rate: SNOW_RATE, r: 18 });
  emitters.push({ type: 'gust', zone: dungeon.key, pos: lookingAt, rate: GUST_RATE, r: 14 });
}
