// What the map editor may place, and what a saved map may hold (shared/maps/validate.js).
import { readFileSync } from 'node:fs';
import { CHEST } from '../shared/chests.js';
import { ENEMY } from '../shared/sim.js';
import { DECOR, ENEMY_SPAWNS, PROPS } from '../shared/world.js';

const MODEL_INDEX = new URL('../public/models/index.json', import.meta.url);
const NOT_DECOR = /^chest_|rift_stone/;

// Types the game can draw, whether or not the map has one.
const DRAWN_PROPS = [
  'well',
  'stall',
  'lamp',
  'barrel',
  'crate',
  'anvil',
  'cart',
  'bench',
  'tree',
  'cypress',
  'tent',
  'campfire',
  'rock',
  'field',
  'fence',
  'scarecrow',
  'logpile',
  'trough',
  'hay',
  'sawhorse',
  'ph',
  'water',
  'jetty',
  'boat',
  'ruin',
  'ford',
  'bridge',
  'sign',
  'milestone',
  'wayshrine',
  'gibbet',
  'bigtree',
  'patch',
  'mist',
];

const modelTypes = readModelTypes();

function readModelTypes() {
  try {
    const index = JSON.parse(readFileSync(MODEL_INDEX, 'utf8'));
    return Object.keys(index.props || {}).filter(type => !NOT_DECOR.test(type));
  } catch {
    return [];
  }
}

const findCreatures = isWanted => Object.keys(ENEMY).filter(kind => isWanted(ENEMY[kind]));

const unique = list => [...new Set(list)];

export function getEditorKnown() {
  const ordinary = findCreatures(creature => !creature.boss && !creature.mini && !creature.still);
  return {
    props: unique([...PROPS.map(prop => prop.type), ...DRAWN_PROPS]),
    decor: unique([...DECOR.map(decoration => decoration.type), ...modelTypes]),
    // and the guardians that stand in the wild, like the Candlewarden
    kinds: unique([...ordinary, ...ENEMY_SPAWNS.map(spawn => spawn.kind)]),
    chests: Object.keys(CHEST),
    bosses: findCreatures(creature => creature.boss),
  };
}
