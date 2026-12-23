// What joins two neighbouring regions: an inner and an outer crossroads halfway between them, and one of Fortune's
// clusters, playstyle nodes or its keystone beyond the outer one.
import { addCluster } from './clusters.js';
import { placeAt } from './places.js';
import { FORTUNE } from './regions/fortune.js';

const HALFWAY = 30; // degrees from either region

// In the order of the borders, clockwise from the top.
const [treasureHunter, thriftyPockets, goldenTouch] = FORTUNE.notables;
const [luckyStrike, thrifty] = FORTUNE.playstyles;
const [fatesFavour] = FORTUNE.keystones;
const FORTUNE_NODES = [
  { id: 'fort_c0', shape: 'triangle', notable: treasureHunter },
  { id: 'fort_x0', kind: 'mech', passive: luckyStrike, radius: 860, roadRadius: 795 },
  { id: 'fort_c1', shape: 'arc', notable: thriftyPockets },
  { id: 'fort_x1', kind: 'mech', passive: thrifty, radius: 860, roadRadius: 795 },
  { id: 'fort_c2', shape: 'diamond', notable: goldenTouch },
  { id: 'fort_x2', kind: 'keystone', passive: fatesFavour, radius: 900, roadRadius: 810 },
];

// `region` and `next`, clockwise.
export function addBorder(web, region, next, borderIndex) {
  const middle = region.ang + HALFWAY;
  const at = (radius, aside = 0) => placeAt(middle + aside, radius);
  const id = `${region.key}_${next.key}`;
  const inner = web.addCrossroads(`${id}_b1`, at(390), region);
  const innerRoad = { id: `${id}_ia`, region, attributeAt: 1 };
  web.addRoad(`${region.key}_h1`, inner, [at(352, -21), at(372, -11)], innerRoad);
  web.addRoad(inner, `${next.key}_h1`, [at(372, 11), at(352, 21)], { id: `${id}_ib`, region: next });
  const outer = web.addCrossroads(`${id}_b2`, at(720), next);
  web.addRoad(`${region.key}_h2r`, outer, [at(620, -9)], { id: `${id}_oa`, region });
  web.addRoad(outer, `${next.key}_h2l`, [at(620, 9)], { id: `${id}_ob`, region: next, attributeAt: 0 });

  const fortune = FORTUNE_NODES[borderIndex];
  if (fortune.shape) addFortuneCluster(web, outer, fortune, middle);
  else addFortuneNode(web, outer, fortune, middle);
}

function addFortuneCluster(web, from, { id, shape, notable }, angle) {
  const middle = placeAt(angle, 880);
  const entry = addCluster(web, { id, shape, middle, turn: angle + 90, notable, region: FORTUNE });
  web.addRoad(from, entry, [placeAt(angle, 795)], { id: `${id}v`, region: FORTUNE });
}

function addFortuneNode(web, from, { id, kind, passive, radius, roadRadius }, angle) {
  const node = web.addNamed(kind, placeAt(angle, radius), passive, FORTUNE, 0);
  web.addRoad(from, node, [placeAt(angle, roadRadius)], { id, region: FORTUNE });
}
