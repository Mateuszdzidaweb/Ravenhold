// A notable and the small nodes around it, in one of five shapes.
import { DEGREE } from './places.js';

const NOTABLE = 'notable';
const WOBBLE = 2; // tree units, of the notable

// places: of the small nodes, from the middle of the cluster. The first is where the road comes in.
// attributeAt: which of them is an attribute node.
// links: between them, by number.
// notableAt: where the notable is, if not in the middle.
const SHAPES = {
  wheel: {
    places: createRing({ count: 4, radius: 48, start: 0, step: 90 }),
    attributeAt: 2,
    links: [[0, 1], [1, 2], [2, 3], [3, 0], [0, NOTABLE], [2, NOTABLE]],
  },
  diamond: {
    places: [[-62, 0], [0, -36], [0, 36], [72, 0]],
    attributeAt: 3,
    links: [[0, 1], [0, 2], [1, NOTABLE], [2, NOTABLE], [NOTABLE, 3]],
    notableAt: [28, 0],
  },
  triangle: {
    places: createRing({ count: 3, radius: 50, start: 180, step: 120 }),
    attributeAt: 1,
    links: [[0, 1], [0, NOTABLE], [1, 2], [1, NOTABLE], [2, 0], [2, NOTABLE]],
  },
  arc: {
    places: createRing({ count: 4, radius: 56, start: 200, step: 45 }),
    attributeAt: 3,
    links: [[0, 1], [1, 2], [2, 3], [1, NOTABLE], [2, NOTABLE]],
  },
  spiral: {
    places: createRing({ count: 4, radius: 66, start: 180, step: 70, shrink: 11 }),
    attributeAt: 3,
    links: [[0, 1], [1, 2], [2, 3], [3, NOTABLE]],
  },
};

// Angles in degrees. `shrink`: how much nearer the middle each place is than the one before.
function createRing({ count, radius, start, step, shrink = 0 }) {
  return Array.from({ length: count }, (_, index) => {
    const angle = (start + index * step) * DEGREE;
    const distance = radius - index * shrink;
    return [Math.cos(angle) * distance, Math.sin(angle) * distance];
  });
}

// `turn`: degrees. The small nodes are numbered after `id`. Returns the one where the road comes in.
export function addCluster(web, { id, shape, middle, turn, notable, region }) {
  const { places, attributeAt, links, notableAt } = SHAPES[shape];
  const toMap = place => turnAbout(middle, place, turn * DEGREE);
  const notableId = notableAt
    ? web.addNamed('notable', toMap(notableAt), notable, region, 0)
    : web.addNamed('notable', middle, notable, region, WOBBLE);
  const ids = places.map((place, index) =>
    web.addSmallOrAttribute(`${id}${index}`, toMap(place), region, index === attributeAt),
  );
  const idOf = end => (end === NOTABLE ? notableId : ids[end]);
  for (const [from, to] of links) web.link(idOf(from), idOf(to));
  return ids[0];
}

function turnAbout([middleX, middleY], [x, y], angle) {
  return [
    middleX + x * Math.cos(angle) - y * Math.sin(angle),
    middleY + x * Math.sin(angle) + y * Math.cos(angle),
  ];
}
