// A region's part of the web: a road from the medallion to an inner crossroads (h1), a fork to two middle ones (h2l
// and h2r), roads on to the outer one (h3) and its keystones, and clusters and playstyle nodes in the gaps.
import { addCluster } from './clusters.js';
import { MEDALLION, placeAt } from './places.js';

const CLUSTER_SHAPES = ['wheel', 'diamond', 'triangle', 'arc', 'spiral', 'wheel']; // each region starts at another

// `aside` and `turn` are in degrees from the region's own direction, `from` is the node their road leaves, and `via`
// where it has a node on the way.
const CLUSTERS = [
  { radius: 455, aside: 0, turn: 90, from: 'h1' },
  { radius: 505, aside: -22, turn: 0, from: 'fl1', via: { radius: 450, aside: -19 } },
  { radius: 505, aside: 22, turn: 180, from: 'fr1', via: { radius: 450, aside: 19 } },
  { radius: 655, aside: 0, turn: 90, from: 'gl0' },
  { radius: 850, aside: -21, turn: -20, from: 'h2l', via: { radius: 700, aside: -19 } },
  { radius: 850, aside: 21, turn: 20, from: 'h2r', via: { radius: 700, aside: 19 } },
];

const PLAYSTYLES = [
  { radius: 850, aside: 21, from: 'h2r', via: { radius: 700, aside: 19 } }, // the sixth cluster's place, if it is free
  { radius: 562, aside: 0, from: 'h2l' },
  { radius: 1000, aside: 27 }, // from the first one
];

export function addRegion(web, region, regionIndex) {
  const at = (radius, aside = 0) => placeAt(region.ang + aside, radius);
  addRoads(web, region, at);
  addKeystones(web, region, at);
  addClusters(web, region, regionIndex, at);
  addPlaystyles(web, region, at);
}

function addRoads(web, region, at) {
  const { key } = region;
  const start = web.addSmall(`${key}_e`, at(MEDALLION + 30), region);
  web.link('root', start);
  const inner = web.addCrossroads(`${key}_h1`, at(330), region);
  web.addRoad(start, inner, [at(252)], { id: `${key}_p`, region, attributeAt: 0 });
  const left = web.addCrossroads(`${key}_h2l`, at(540, -15), region);
  const right = web.addCrossroads(`${key}_h2r`, at(540, 15), region);
  const outer = web.addCrossroads(`${key}_h3`, at(760), region);
  const addFork = (from, to, places, name) =>
    web.addRoad(from, to, places, { id: `${key}_${name}`, region, attributeAt: 1 });
  addFork(inner, left, [at(405, -8), at(470, -13)], 'fl');
  addFork(inner, right, [at(405, 8), at(470, 13)], 'fr');
  addFork(left, outer, [at(615, -12), at(690, -7)], 'gl');
  addFork(right, outer, [at(615, 12), at(690, 7)], 'gr');
}

// One straight on from the outer crossroads, or two to its sides.
function addKeystones(web, region, at) {
  const { key, keystones } = region;
  const sides = keystones.length === 1 ? [0] : [-7, 7];
  keystones.forEach((keystone, index) => {
    const aside = sides[index];
    const id = web.addNamed('keystone', at(925, aside), keystone, region, 0);
    web.addRoad(`${key}_h3`, id, [at(840, aside * 0.6)], { id: `${key}_k${index}`, region });
  });
}

function addClusters(web, region, regionIndex, at) {
  region.notables.forEach((notable, index) => {
    const { radius, aside, turn, from, via } = CLUSTERS[index];
    const id = `${region.key}_c${index}`;
    const entry = addCluster(web, {
      id,
      shape: CLUSTER_SHAPES[(index + regionIndex) % CLUSTER_SHAPES.length],
      middle: at(radius, aside),
      turn: region.ang + turn,
      notable,
      region,
    });
    addSideRoad(web, { from: `${region.key}_${from}`, to: entry, via, id, region, at });
  });
}

function addPlaystyles(web, region, at) {
  const { key, notables, playstyles } = region;
  const places = notables.length === CLUSTERS.length ? PLAYSTYLES.slice(1) : PLAYSTYLES;
  let firstId = null;
  playstyles.forEach((playstyle, index) => {
    const { radius, aside, from, via } = places[index];
    const to = web.addNamed('mech', at(radius, aside), playstyle, region, 2);
    firstId ||= to;
    addSideRoad(web, { from: from ? `${key}_${from}` : firstId, to, via, id: `${key}_m${index}`, region, at });
  });
}

function addSideRoad(web, { from, to, via, id, region, at }) {
  const places = via ? [at(via.radius, via.aside)] : [];
  web.addRoad(from, to, places, { id: `${id}v`, region });
}
