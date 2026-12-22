// The town's props, from the map's list (shared/maps/town.json): a well, stalls, lamps, barrels, the smithy, ...
// Those of the wilds are in src/render/world/wilds/.
import { PROPS } from '../../../../shared/world.js';
import { THEME } from '../../../theme.js';
import { addBarrel, addCrate } from '../barrels-and-crates.js';
import { WILD_PROPS } from '../kept-clear.js';
import { random } from '../world-random.js';
import { addCampfire, addTent, weatherTents } from './camp.js';
import { addBrazier, addRuneStones, addWitchFire } from './fantasy-props.js';
import { addBench, addHandcart } from './handcart-and-bench.js';
import { addStall, createStallCanvas } from './market-stall.js';
import { addRock } from './rock.js';
import { addSmithy } from './smithy.js';
import { addStreetLamp, createBannerCloth } from './street-lamp.js';
import { addWell } from './well.js';

const BUILDERS = {
  well: addWell,
  stall: addStall,
  lamp: addStreetLamp,
  barrel: ({ materials, batch }, { x, z }) => addBarrel(materials, batch, x, z),
  crate: addCrates,
  anvil: addSmithy,
  cart: addHandcart,
  bench: addBench,
  tree: ({ plants }, { x, z, s = 1 }) => plants.addTree(x, z, s),
  cypress: ({ plants }, { x, z }) => plants.addCypress(x, z),
  rock: addRock,
  tent: addTent,
  campfire: addCampfire,
};

// High fantasy's own.
const FANTASY_BUILDERS = {
  lamp: addBrazier,
  tent: addRuneStones,
  campfire: addWitchFire,
  tree: addFantasyTree,
};

const builders = THEME.world.style === 'fantasy' ? { ...BUILDERS, ...FANTASY_BUILDERS } : BUILDERS;

export function addProps(site) {
  weatherTents(site.textures);
  const tools = {
    ...site,
    stallCanvas: createStallCanvas(site.textures),
    bannerCloth: createBannerCloth(site.textures),
  };
  for (const prop of PROPS) {
    if (prop.zone !== 'town' || WILD_PROPS.has(prop.type)) continue;
    builders[prop.type]?.(tools, prop);
  }
}

function addCrates({ materials, batch }, { x, z, w: size = 1 }) {
  const top = addCrate(materials, batch, x, z, size);
  if (random() < 0.5) addCrate(materials, batch, x + 0.05, z, 0.6, top);
}

// Dead ones outside the gate.
function addFantasyTree({ plants }, { x, z, s = 1 }) {
  if (x > 34) plants.addDeadTree(x, z, s);
  else plants.addTree(x, z, s);
}
