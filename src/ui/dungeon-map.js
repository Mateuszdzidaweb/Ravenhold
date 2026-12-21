import { drawDungeon, insideDungeon } from '../../shared/dshape.js';
import { loadSheet, makeTile } from './map-brushes.js';

const caveIcons = { ossuary: 3, catacomb: 3, forge: 4, mine: 5, throne: 6, grotto: 2 };
const frostIcons = { geode: 11, grotto: 10, grotto_deep: 10, shrine: 12, falls: 13, throne: 14 };

export async function loadDungeonPainter() {
  const [sheet, terrain] = await Promise.all([loadSheet('dungeon-landmarks'), loadSheet('dungeon-terrain')]);
  const tiles = new Map();
  function pattern(context, index, span) {
    if (!tiles.has(index)) tiles.set(index, makeTile(terrain, index % 2, Math.floor(index / 2)));
    const tile = tiles.get(index);
    const fill = context.createPattern(tile, 'repeat');
    fill.setTransform(new DOMMatrix().scale(span / tile.width));
    return fill;
  }

  return (canvas, bounds, dungeon, unit) => {
    const context = canvas.getContext('2d');
    const ice = dungeon.theme === 'ice';
    const width = (bounds.maxX - bounds.minX) * unit;
    const height = (bounds.maxZ - bounds.minZ) * unit;
    const point = (east, south) => [(east - bounds.minX) * unit, (south - bounds.minZ) * unit];
    const floor = pattern(context, ice ? 3 : 1, 42 * unit);
    const voidColour = ice ? '#031529' : '#100a07';
    function glow(left, top, radius, colour, halo = colour) {
      const light = context.createRadialGradient(left, top, 0, left, top, radius);
      light.addColorStop(0, colour);
      light.addColorStop(0.34, halo);
      light.addColorStop(1, 'transparent');
      context.fillStyle = light;
      context.fillRect(left - radius, top - radius, 2 * radius, 2 * radius);
    }
    function sprite(index, east, south, metres) {
      const [left, top] = point(east, south);
      const size = metres * unit;
      const cell = sheet.width / 4;
      context.drawImage(
        sheet,
        (index % 4) * cell + 3,
        Math.floor(index / 4) * cell + 3,
        cell - 6,
        cell - 6,
        left - size / 2,
        top - size * 0.62,
        size,
        size,
      );
    }

    context.save();
    context.imageSmoothingQuality = 'high';
    context.fillStyle = pattern(context, ice ? 2 : 0, 100 * unit);
    context.fillRect(0, 0, width, height);
    context.fillStyle = ice ? '#030e20bf' : '#0c0704ba';
    context.fillRect(0, 0, width, height);
    let seed = 3571;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    context.globalAlpha = 0.75;
    for (let south = bounds.minZ; south < bounds.maxZ; south += 5) {
      for (let east = bounds.minX; east < bounds.maxX; east += 6) {
        const px = east + random() * 5;
        const pz = south + random() * 4;
        if (insideDungeon(dungeon, px, pz, -3) || !insideDungeon(dungeon, px, pz, -11)) continue;
        sprite((ice ? 8 : 0) + (random() < 0.4 ? 1 : 0), px, pz, 4 + random() * 5);
      }
    }
    context.globalAlpha = 1;
    drawDungeon(context, dungeon, point, unit, floor, voidColour);
    context.fillStyle = ice ? '#061d3780' : '#15090399';
    context.fillRect(0, 0, width, height);

    for (const lake of dungeon.polys || []) {
      if (!ice || lake.id !== 'lake') continue;
      context.save();
      context.beginPath();
      lake.pts.forEach(([east, south], index) => {
        const position = point(east, south);
        if (index) context.lineTo(...position);
        else context.moveTo(...position);
      });
      context.clip();
      context.fillStyle = '#187daa99';
      context.fillRect(0, 0, width, height);
      context.restore();
    }
    const lights = [];
    function rim(east, south, outwardX, outwardZ, scale) {
      if (insideDungeon(dungeon, east + outwardX * 0.12, south + outwardZ * 0.12)) return;
      const size = scale * (1.3 + random() * 3.8);
      const offset = size * (0.32 + random() * 0.18);
      const rockX = east + outwardX * offset;
      const rockZ = south + outwardZ * offset;
      const [left, top] = point(rockX, rockZ);
      glow(left, top, size * unit * 0.86, voidColour, ice ? '#031326dc' : '#0d0805df');
      sprite((ice ? 8 : 0) + (random() < 0.32 ? 1 : 0), rockX, rockZ + size * 0.12, size);
      for (let chip = 0; chip < 3; chip++) {
        const scatter = (random() - 0.5) * size;
        const inset = random() * scale * 0.9;
        const [chipX, chipZ] = point(
          east - outwardZ * scatter - outwardX * inset,
          south + outwardX * scatter - outwardZ * inset,
        );
        const span = unit * (0.06 + random() * 0.32);
        context.fillStyle = ice ? '#112c42ab' : '#1b1009b0';
        context.beginPath();
        context.ellipse(chipX, chipZ, span, span * 0.68, random() * Math.PI, 0, 2 * Math.PI);
        context.fill();
        context.fillStyle = ice ? '#ccf6ff96' : '#ecc68888';
        context.fillRect(chipX - span * 0.6, chipZ - span * 0.52, span, span * 0.38);
      }
    }
    for (const tunnel of dungeon.tunnels) {
      const deltaX = tunnel.x2 - tunnel.x1;
      const deltaZ = tunnel.z2 - tunnel.z1;
      const length = Math.hypot(deltaX, deltaZ);
      const normalX = -deltaZ / length;
      const normalZ = deltaX / length;
      for (let distance = 0; distance < length; distance += 1.3) {
        const bend = Math.sin(distance * 0.53) * tunnel.w * 0.09;
        const east = tunnel.x1 + (deltaX * distance) / length;
        const south = tunnel.z1 + (deltaZ * distance) / length;
        glow(
          ...point(east + bend * normalX, south + bend * normalZ),
          unit * tunnel.w * 0.52,
          ice ? '#aceaff60' : '#ffc16d55',
          ice ? '#9adfff40' : '#ffbd6533',
        );
        for (const side of [-1, 1]) {
          rim(
            east + (normalX * side * tunnel.w) / 2,
            south + (normalZ * side * tunnel.w) / 2,
            normalX * side,
            normalZ * side,
            Math.min(1, tunnel.w / 6),
          );
        }
      }
    }
    for (const room of dungeon.rooms) {
      const phase = random() * 2 * Math.PI;
      for (let angle = 0; angle < 2 * Math.PI; angle += (1 + random()) / room.r) {
        const east = Math.cos(angle);
        const south = Math.sin(angle);
        const scale = 1.1 + 0.35 * Math.sin(angle * 4 + phase) + 0.23 * Math.cos(angle * 7);
        rim(room.x + room.r * east, room.z + room.r * south, east, south, scale);
      }
      for (const angle of [phase, phase + 2.7]) {
        const east = Math.cos(angle);
        const south = Math.sin(angle);
        if (insideDungeon(dungeon, room.x + east * (room.r + 0.5), room.z + south * (room.r + 0.5))) {
          continue;
        }
        lights.push(point(room.x + east * room.r * 0.83, room.z + south * room.r * 0.83));
      }
    }
    for (const [left, top] of lights) {
      glow(left, top, unit * 7, ice ? '#79ecffed' : '#ffb426f0', ice ? '#00aeff66' : '#ff640077');
      glow(left, top, unit * 1.25, '#fffde4', ice ? '#afffffdf' : '#ffe990eb');
    }
    const icons = ice ? frostIcons : caveIcons;
    for (const room of dungeon.rooms) {
      const [left, top] = point(room.x, room.z);
      const radius = room.r * unit;
      glow(
        left,
        top,
        radius,
        ice ? '#dffaffb0' : room.id === 'forge' ? '#ff6010ef' : '#ffdc9180',
        ice ? '#8bd5ff70' : '#f9ad4e54',
      );
      if (!ice && room.id === 'lake') {
        const water = context.createRadialGradient(left, top, 0, left, top, radius * 0.82);
        water.addColorStop(0, '#022637');
        water.addColorStop(0.72, '#136269');
        water.addColorStop(1, '#7cd6bd95');
        context.fillStyle = water;
        context.beginPath();
        for (let angle = 0; angle < 2 * Math.PI; angle += 0.08) {
          const shore = radius * (0.72 + Math.sin(angle * 5) * 0.06 + random() * 0.08);
          context.lineTo(left + Math.cos(angle) * shore, top + Math.sin(angle) * shore);
        }
        context.closePath();
        context.fill();
      }
      if (Object.hasOwn(icons, room.id)) {
        sprite(icons[room.id], room.x, room.z, Math.min(10, room.r * 1.12));
      }
    }
    for (const hole of dungeon.holes || []) {
      if (hole.pts) continue;
      const [left, top] = point(hole.x, hole.z);
      const radius = hole.r * unit;
      const water = context.createRadialGradient(left, top, 0, left, top, radius);
      water.addColorStop(0, '#020d1c');
      water.addColorStop(0.78, '#04394f');
      water.addColorStop(1, '#138098');
      context.fillStyle = water;
      context.beginPath();
      context.arc(left, top, radius, 0, Math.PI * 2);
      context.fill();
      for (let angle = 0; angle < 2 * Math.PI; angle += 0.14) {
        context.fillStyle = random() > 0.5 ? '#b5ffffab' : '#6eb9dd88';
        context.beginPath();
        for (const [offset, reach] of [
          [0, 0.96],
          [0.08, 1 + random() * 0.32],
          [0.17, 0.93 + random() * 0.15],
        ]) {
          context.lineTo(
            left + Math.cos(angle + offset) * radius * reach,
            top + Math.sin(angle + offset) * radius * reach,
          );
        }
        context.fill();
      }
    }
    const chasms = dungeon.holes?.filter(hole => hole.pts) || [];
    drawDungeon(context, { rooms: [], tunnels: [], holes: chasms }, point, unit, floor, voidColour);
    function bank(points, direction) {
      points.forEach(([east, south], index) => {
        const [nextEast, nextSouth] = points[(index + 1) % points.length];
        const length = Math.hypot(nextEast - east, nextSouth - south);
        const normalX = (direction * (nextSouth - south)) / length;
        const normalZ = (direction * (east - nextEast)) / length;
        for (let distance = 0; distance < length; distance += 1.25) {
          rim(
            east + ((nextEast - east) * distance) / length,
            south + ((nextSouth - south) * distance) / length,
            normalX,
            normalZ,
            0.65 + random() * 0.62,
          );
        }
      });
    }
    for (const area of dungeon.polys || []) {
      bank(area.pts, 1);
    }
    for (const chasm of chasms) {
      bank(chasm.pts, -1);
    }
    drawDungeon(context, { rooms: [], tunnels: [], bridges: dungeon.bridges }, point, unit, floor, voidColour);
    for (const bridge of dungeon.bridges || []) {
      const length = Math.hypot(bridge.x2 - bridge.x1, bridge.z2 - bridge.z1) * unit;
      context.save();
      context.translate(...point(bridge.x1, bridge.z1));
      context.rotate(Math.atan2(bridge.z2 - bridge.z1, bridge.x2 - bridge.x1));
      const half = (bridge.w * unit) / 2;
      context.fillStyle = '#3a302a80';
      for (let distance = 0; distance < length; distance += unit * 0.9) {
        context.fillRect(distance, -half, unit * 0.09, 2 * half);
      }
      for (const edge of [-half, half]) {
        context.fillRect(0, edge - unit * 0.09, length, unit * 0.18);
      }
      context.restore();
    }
    if (dungeon.exit) sprite(ice ? 15 : 7, dungeon.exit.x, dungeon.exit.z, 6);
    const vignette = context.createRadialGradient(
      width / 2,
      height / 2,
      width * 0.18,
      width / 2,
      height / 2,
      Math.hypot(width, height) / 2,
    );
    vignette.addColorStop(0, '#00000000');
    vignette.addColorStop(1, '#00000068');
    context.fillStyle = vignette;
    context.fillRect(0, 0, width, height);
    context.restore();
  };
}

export function drawGlacierState(context, dungeon, state, point, ratio) {
  context.save();
  context.lineCap = 'round';
  for (const wall of state.walls) {
    if (wall.open) continue;
    for (const segment of wall.gate.segs) {
      context.beginPath();
      context.moveTo(...point(segment.x1, segment.z1));
      context.lineTo(...point(segment.x2, segment.z2));
      context.strokeStyle = '#071727';
      context.lineWidth = 7 * ratio;
      context.stroke();
      context.strokeStyle = '#75d8ff';
      context.lineWidth = 4 * ratio;
      context.stroke();
    }
  }
  function brazier(position, lit) {
    context.beginPath();
    context.arc(...point(position.x, position.z), 5 * ratio, 0, Math.PI * 2);
    context.fillStyle = lit ? '#ff811e' : '#292129';
    context.fill();
    context.strokeStyle = '#ffdc86';
    context.lineWidth = 1.5 * ratio;
    context.stroke();
  }
  dungeon.braziers.forEach((position, index) => brazier(position, state.braziers[index]?.lit));
  for (const position of dungeon.hallBraziers) {
    brazier(position, true);
  }
  context.restore();
}
