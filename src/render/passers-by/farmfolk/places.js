// Where the farm's people work. Each place is { x, z, face }, or null when the map has no such thing or there is no room.
import { PROPS } from '../../../../shared/world.js';
import { pickRandom, randomBetween } from '../../random.js';

const ROW_SPACING = 1.1; // metres between the cabbage ridges (src/render/world/wilds/fields.js)
const FIRST_ROW = 0.7; // metres from the field's edge
const FARM_WEST_EDGE = 40; // the town's own wells are west of it

const listProps = type => PROPS.filter(prop => prop.zone === 'town' && prop.type === type);

export function createFarmPlaces(isFree) {
  const fields = listProps('field');
  const wheat = fields.find(field => field.crop === 'wheat');
  const cabbages = fields.find(field => field.crop !== 'wheat');
  const well = listProps('well').find(({ x }) => x > FARM_WEST_EDGE);
  const [trough] = listProps('trough');
  const haystacks = listProps('hay');
  const [sawhorse] = listProps('sawhorse');
  const logPile = sawhorse && findNearest(sawhorse, listProps('logpile').filter(({ z }) => z < 0));

  // Somewhere round it with room to stand, facing it.
  function pickBeside(prop, distance) {
    if (!prop) return null;
    for (let attempt = 0; attempt < 20; attempt++) {
      const angle = randomBetween(0, Math.PI * 2);
      const x = prop.x + Math.sin(angle) * distance;
      const z = prop.z + Math.cos(angle) * distance;
      if (isFree(x, z)) return { x, z, face: Math.atan2(prop.x - x, prop.z - z) };
    }
    return null;
  }

  return {
    pickByWell: () => pickBeside(well, 1.1),
    pickByTrough: () => pickBeside(trough, 1),
    pickByLogPile: () => pickBeside(logPile, 1.3),
    pickByHaystack: () => pickBeside(haystacks.length ? pickRandom(haystacks) : null, 1.6),
    findSawhorse: () => (sawhorse ? { x: sawhorse.x, z: sawhorse.z + 1.25, face: Math.PI } : null),
    // Between two ridges, facing one of them.
    pickCabbageRow() {
      if (!cabbages) return null;
      const { x, z, w: width, d: depth } = cabbages;
      const row = Math.floor(randomBetween(0, Math.floor((width - ROW_SPACING) / ROW_SPACING)));
      const side = Math.random() < 0.5 ? 1 : -1;
      return {
        x: x - width / 2 + FIRST_ROW + (row + 0.5) * ROW_SPACING,
        z: z + randomBetween(-depth / 2 + 1.5, depth / 2 - 1.5),
        face: (side * Math.PI) / 2,
      };
    },
    pickInWheat() {
      if (!wheat) return null;
      const { x, z, w: width, d: depth } = wheat;
      return {
        x: x + randomBetween(-width / 2 + 1, width / 2 - 1),
        z: z + randomBetween(-depth / 2 + 1, depth / 2 - 1),
        face: randomBetween(0, 6.28),
      };
    },
    // Outside a field's north fence, looking over it.
    pickByFence() {
      if (!fields.length) return null;
      const { x, z, w: width, d: depth } = pickRandom(fields);
      return { x: x + randomBetween(-width / 2 + 1, width / 2 - 1), z: z - depth / 2 - 1.6, face: 0 };
    },
  };
}

function findNearest({ x, z }, props) {
  const distanceTo = prop => Math.hypot(prop.x - x, prop.z - z);
  return props.sort((a, b) => distanceTo(a) - distanceTo(b))[0];
}
