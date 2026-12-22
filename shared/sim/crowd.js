// Keeps creatures and players from standing inside each other.
import { walkable } from '../path.js';
import { ZONES } from '../world.js';

const APART = 0.75; // metres
const TOUCHING = 0.001; // closer than this there is no telling which way is apart

const ZONE_NUMBERS = Object.fromEntries(Object.keys(ZONES).map((zone, index) => [zone, index]));
const OTHER_ZONE = 9;

// One number for each cell of APART metres in each zone.
function getCell({ zone, x, z }, stepX, stepZ) {
  const column = Math.floor(x / APART) + stepX + 1000;
  const row = Math.floor(z / APART) + stepZ + 1000;
  return (ZONE_NUMBERS[zone] ?? OTHER_ZONE) * 4e6 + column * 2000 + row;
}

// Everyone is sorted into cells first, so each is only compared with those in the cells round it.
export class Crowd {
  bodies = [];
  cells = new Map();

  keepApart(entities, grids) {
    const { bodies, cells } = this;
    bodies.length = 0;
    cells.clear();
    for (const entity of entities) {
      if (entity.hp > 0 && !entity.roll && !entity.leap) this.add(entity);
    }
    for (const body of bodies) {
      for (let stepX = -1; stepX <= 1; stepX++) {
        for (let stepZ = -1; stepZ <= 1; stepZ++) {
          const neighbours = cells.get(getCell(body, stepX, stepZ));
          if (neighbours) pushAway(body, neighbours, grids);
        }
      }
    }
  }

  add(body) {
    const cell = getCell(body, 0, 0);
    const inCell = this.cells.get(cell);
    body.crowdIndex = this.bodies.length;
    this.bodies.push(body);
    if (inCell) inCell.push(body);
    else this.cells.set(cell, [body]);
  }
}

function pushAway(body, neighbours, grids) {
  for (const other of neighbours) {
    if (other.crowdIndex <= body.crowdIndex) continue; // each pair once
    const dx = other.x - body.x;
    const dz = other.z - body.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= TOUCHING || distance >= APART) continue;
    const push = (APART - distance) / 2;
    const pushX = (dx / distance) * push;
    const pushZ = (dz / distance) * push;
    const grid = grids[body.zone];
    shift(body, -pushX, -pushZ, grid);
    shift(other, pushX, pushZ, grid);
  }
}

function shift(body, dx, dz, grid) {
  if (body.def?.still || !walkable(grid, body.x + dx, body.z + dz)) return;
  body.x += dx;
  body.z += dz;
}
