// The Hollow Deep's inside, and that of any dungeon with the 'cave' theme (shared/maps/dungeons.json): the furnishings
// of its named chambers appear where a room has that id.
// Loaded when someone first goes into one (src/game/places/dungeon-scenes.js), so its code isn't in the first download.
// The cave's mouth on the main map, and the helpers both dungeon themes use, are in src/render/cave.js.
//
// This file puts the parts in cave/ together. Each adds itself to the `site` made here.
import * as THREE from 'three';
import { CAVE } from '../../../shared/dungeon.js';
import { dungeonTextures } from '../textures.js';
import { addBanners } from './cave/banners.js';
import { addCatacomb } from './cave/catacomb.js';
import { createCaveLights } from './cave/cave-lights.js';
import { addCobwebs } from './cave/cobwebs.js';
import { addCrystals } from './cave/crystals.js';
import { addDaylight } from './cave/daylight.js';
import { addTorches, findTorchPlaces } from './cave/fires.js';
import { addFloorLight } from './cave/floor-light.js';
import { addFloor } from './cave/floor.js';
import { addForge } from './cave/forge.js';
import { addGrotto } from './cave/grotto.js';
import { addCarcasses } from './cave/lairs.js';
import { addLake } from './cave/lake.js';
import { addLanterns, addMine } from './cave/mine.js';
import { addPieces, createPieces } from './cave/pieces.js';
import { addRocks } from './cave/rocks.js';
import { scatterBones } from './cave/scattered-bones.js';
import { addShrine } from './cave/shrine.js';
import { addStatues } from './cave/statues.js';
import { addThroneRoom } from './cave/throne-room.js';
import { findSeeThrough } from './see-through.js';
import { addWayOut } from './way-out.js';

// `out`: what the insides share with the rest of the world (src/game/places/dungeon-scenes.js). Adds its emitters and
// pickables to it, and leaves `noAO` there.
export function buildCave(out, dungeon = CAVE) {
  const site = createSite(out, dungeon);
  const { group } = site;
  addSurroundings(site);
  addChambers(site);
  addPieces(site);
  addDaylight(site);
  addFloorLight(site);
  addWayOut(site, {
    placeName: dungeon.key === 'cave' ? 'the cave' : dungeon.name,
    look: { color: 0x222222, opacity: 0.4 },
    pickSize: [3, 3, 3],
  });
  out.noAO = [...(out.noAO ?? []), ...findSeeThrough(group)];
  // called each frame while you are here (src/game/frame.js)
  group.userData.tick = createCaveLights(group, site.lights);
  group.visible = false;
  return group;
}

function createSite({ emitters, pickables, tex, uTime = { value: 0 } }, dungeon) {
  const group = new THREE.Group();
  group.name = dungeon.key;
  return {
    dungeon,
    group,
    // the photographed mud, rock and paving: only in the theme that has the wilds' scans
    scans: tex?.trackP ? dungeonTextures() : null,
    wildsRock: tex?.rockP,
    emitters,
    pickables,
    uTime,
    lights: [], // where there is light, for createCaveLights
    pools: [], // the light on the floor, for addFloorLight
    pieces: createPieces(),
    findRoom: id => dungeon.rooms.find(room => room.id === id),
    isInside: dungeon.inside,
  };
}

function addSurroundings(site) {
  const torches = findTorchPlaces(site.dungeon);
  addFloor(site);
  addRocks(site, torches);
  addCrystals(site);
  addTorches(site, torches);
}

function addChambers(site) {
  addShrine(site);
  addCatacomb(site);
  addCobwebs(site);
  addMine(site);
  addCarcasses(site);
  addLanterns(site);
  addLake(site);
  addGrotto(site);
  addForge(site);
  addBanners(site);
  addThroneRoom(site);
  addStatues(site);
  scatterBones(site);
}
