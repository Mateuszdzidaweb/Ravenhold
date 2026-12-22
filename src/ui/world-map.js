// The world map (M): a painted map of the current location with live markers on top.
// The art is painted once from shared/world.js and what the 3D build put where (MAP_MARKS, world/map-marks.js: every
// tree, bush, rock and ruin on the map is one that's really there), so it always matches the playable area; the names,
// creatures, quest givers, quest targets, traders, players and you are drawn live. Creatures are not shown (the region
// names say what lives where). Filters (quests, traders, names), zoom (wheel, +/-), drag to pan, click to travel.
import { WORLD_AREAS } from './world-areas.js';
import { CAVE, DUNGEONS, GLACIER } from '../../shared/dungeon.js';
import { loadMapBrushes } from './map-brushes.js';
import { loadDungeonPainter, drawGlacierState } from './dungeon-map.js';
import { drawDungeon, insideDungeon, inPoly } from '../../shared/dshape.js';
import {
  inWater,
  waterRim,
  streamPath,
  ZONES,
  BUILDINGS,
  WALLS,
  TOWERS,
  STREETS,
  DIRT_PATHS,
  PROPS,
  PORTALS,
  QUAY_X,
  PIER,
  REGIONS,
  ENEMY_SPAWNS,
  VENDORS,
  questTargets,
  STASH,
  HOME_PROPS,
  MARKET_PROPS,
  FARM_PROPS,
  DECOR,
} from '../../shared/world.js';
import { roadSegs, roadPath, roadWalk, onRoad as nearRoad } from '../../shared/roads.js';
import { ridgeHeight } from '../render/ridges.js';
// what the 3D build put where (the map paints the wilds from it)
import { MAP_MARKS, TRODDEN } from '../render/world/map-marks.js';
import { THEME } from '../theme.js';
import { toUi, uiHeight, uiScale, uiWidth } from './ui-scale.js';
import { QUEST_NPCS, questState, stepOf, npcQuests, hasHome } from '../../shared/quests.js';
import { WAYSTONES, litWays } from '../../shared/waystones.js';

const KIND_ICON = {
  wolf: 'wolf',
  wolf_black: 'wolf',
  dire_wolf: 'wolf',
  pack_leader: 'wolf',
  blight_wolf: 'wolf',
  frost_wolf: 'wolf',
  bear: 'bear',
  bear_black: 'bear',
  cave_bear: 'bear',
  ash_bear: 'bear',
  storm_bear: 'bear',
  bandit: 'raider',
  captain: 'raider',
  warlord: 'raider',
  goblin: 'goblin',
  goblin_chief: 'goblin',
  skeleton: 'undead',
  skeleton_warden: 'undead',
  skeleton_knight: 'undead',
  wraith: 'undead',
  candle_wraith: 'undead',
  zombie: 'undead',
  skeleton_archer: 'undead',
  gristle: 'goblin',
  bellringer: 'undead',
}; // (the main story's named elites)

const WHAT = {
  wolf: 'Wolves',
  bear: 'Bears',
  raider: 'Raiders',
  goblin: 'Goblins',
  undead: 'The Dead',
  cult: 'Cultists',
  pale: 'The Pale Host',
  golem: 'Ice Golems',
}; // (the last three: the new camps)

const ZOOMS = [1, 1.6, 2.6, 4];
const ART = 9; // art resolution, px per metre

// ---------------------------------------------------------------- icons (drawn in a 24 x 24 box)
const ICON = {
  wolf: new Path2D('M3.5 2.5 L9 8.2 L15 8.2 L20.5 2.5 L20 12 L16 16.5 L12 22 L8 16.5 L4 12 Z'),
  bear: (() => {
    const path2D = new Path2D();
    path2D.arc(6.2, 6.5, 3.6, 0, 7);
    path2D.moveTo(21.4, 6.5);
    path2D.arc(17.8, 6.5, 3.6, 0, 7);
    path2D.ellipse(12, 13.5, 8.6, 8, 0, 0, 7);
    return path2D;
  })(),
  raider: new Path2D(
    'M2 3 C3 8 5 10 7.5 11 L7.5 11 C7 7 9 4.5 12 4.5 C15 4.5 17 7 16.5 11 C19 10 21 8 22 3 C22.5 9 20 13 17 14 L17 19 L14 21.5 L10 21.5 L7 19 L7 14 C4 13 1.5 9 2 3 Z',
  ),
  goblin: new Path2D(
    'M1 6.5 L8 9.2 C9.5 5.5 14.5 5.5 16 9.2 L23 6.5 L16.6 13 C16 18 13.6 21.5 12 21.5 C10.4 21.5 8 18 7.4 13 Z',
  ), // a long-eared head
  undead: new Path2D(
    'M12 2.5 C17.5 2.5 20.5 6 20.5 10.5 C20.5 13.5 19 15 17 16 L17 20.5 L7 20.5 L7 16 C5 15 3.5 13.5 3.5 10.5 C3.5 6 6.5 2.5 12 2.5 Z',
  ), // a skull
  bag: new Path2D(
    'M8.5 3 H15.5 L14 6.5 C18.5 8.5 20.5 12.5 20.5 16.5 C20.5 20 17 21.5 12 21.5 C7 21.5 3.5 20 3.5 16.5 C3.5 12.5 5.5 8.5 10 6.5 Z',
  ),
  house: new Path2D('M12 2.5 L22 11 H19 V21.5 H5 V11 H2 Z'), // your house
  chest: new Path2D('M3 9 Q3 5 7 5 H17 Q21 5 21 9 V20 H3 Z'), // the stash
  way: new Path2D('M8.5 21.5 L7.5 7 L12 2.5 L16.5 7 L15.5 21.5 Z'), // a waystone
};

const ICON_DETAIL = {
  wolf: (x, c) => {
    x.fillStyle = c;
    x.beginPath();
    x.arc(9.2, 11.5, 1.2, 0, 7);
    x.arc(14.8, 11.5, 1.2, 0, 7);
    x.fill();
  },
  bear: (x, c) => {
    x.fillStyle = c;
    x.beginPath();
    x.ellipse(12, 16.5, 3.6, 2.6, 0, 0, 7);
    x.fill();
  },
  raider: (x, c) => {
    x.fillStyle = c;
    x.fillRect(9, 12, 6, 1.8);
    x.fillRect(11.1, 12, 1.8, 6);
  },
  goblin: (x, c) => {
    x.fillStyle = c;
    x.beginPath();
    x.ellipse(10, 12.2, 1.3, 0.9, 0.4, 0, 7);
    x.ellipse(14, 12.2, 1.3, 0.9, -0.4, 0, 7);
    x.fill();
    x.fillRect(10.2, 16.6, 3.6, 1.2);
  },
  undead: (x, c) => {
    x.fillStyle = c;
    x.beginPath();
    x.arc(8.8, 11, 2.2, 0, 7);
    x.arc(15.2, 11, 2.2, 0, 7);
    x.fill();
    x.fillRect(9, 17, 1.2, 3.5);
    x.fillRect(11.4, 17, 1.2, 3.5);
    x.fillRect(13.8, 17, 1.2, 3.5);
  },
  bag: (x, c) => {
    x.strokeStyle = c;
    x.lineWidth = 1.6;
    x.beginPath();
    x.moveTo(9.5, 6.8);
    x.lineTo(14.5, 6.8);
    x.stroke();
  },
  house: (x, c) => {
    x.fillStyle = c;
    x.fillRect(10, 14.5, 4, 7);
  },
  chest: (x, c) => {
    x.fillStyle = c;
    x.fillRect(3, 10.5, 18, 1.8);
    x.fillRect(10.5, 9, 3, 5);
  },
};

// where your house's door is (the 'home-in' portal), for its marker
const HOME_DOOR = () => PORTALS.find(portal => portal.id === 'home-in');

// which way it faces (from the door to where you step out): the marker goes outside it, the label over the house
const HOME_OUT = () => {
  const H = HOME_DOOR();
  const portal = PORTALS.find(portal => portal.id === 'home-out');
  const dx = portal.tx - H.x;
  const dz = portal.tz - H.z;
  const distance = Math.hypot(dx, dz) || 1;
  return [dx / distance, dz / distance];
};

function drawIcon(x, kind, cx, cy, size, fill, edge = '#1a0b06', detail = 'rgba(0,0,0,0.55)') {
  x.save();
  x.translate(cx - size / 2, cy - size / 2);
  x.scale(size / 24, size / 24);
  x.lineJoin = 'round';
  x.lineWidth = 3.2;
  x.strokeStyle = edge;
  x.stroke(ICON[kind]);
  x.fillStyle = fill;
  x.fill(ICON[kind]);
  ICON_DETAIL[kind]?.(x, detail);
  x.restore();
}

export const iconSvg = (kind, fill) => {
  const d = {
    wolf: 'M3.5 2.5 L9 8.2 L15 8.2 L20.5 2.5 L20 12 L16 16.5 L12 22 L8 16.5 L4 12 Z',
    raider:
      'M2 3 C3 8 5 10 7.5 11 C7 7 9 4.5 12 4.5 C15 4.5 17 7 16.5 11 C19 10 21 8 22 3 C22.5 9 20 13 17 14 L17 19 L14 21.5 L10 21.5 L7 19 L7 14 C4 13 1.5 9 2 3 Z',
    goblin: 'M1 6.5 L8 9.2 C9.5 5.5 14.5 5.5 16 9.2 L23 6.5 L16.6 13 C16 18 13.6 21.5 12 21.5 C10.4 21.5 8 18 7.4 13 Z',
    undead:
      'M12 2.5 C17.5 2.5 20.5 6 20.5 10.5 C20.5 13.5 19 15 17 16 L17 20.5 L7 20.5 L7 16 C5 15 3.5 13.5 3.5 10.5 C3.5 6 6.5 2.5 12 2.5 Z',
    bag: 'M8.5 3 H15.5 L14 6.5 C18.5 8.5 20.5 12.5 20.5 16.5 C20.5 20 17 21.5 12 21.5 C7 21.5 3.5 20 3.5 16.5 C3.5 12.5 5.5 8.5 10 6.5 Z',
    house: 'M12 2.5 L22 11 H19 V21.5 H5 V11 H2 Z',
  }[kind];
  const body =
    kind === 'bear'
      ? '<circle cx="6.2" cy="6.5" r="3.6"/><circle cx="17.8" cy="6.5" r="3.6"/><ellipse cx="12" cy="13.5" rx="8.6" ry="8"/>'
      : `<path d="${d}"/>`;
  return `<svg viewBox="0 0 24 24" width="18" height="18"><g fill="${fill}" stroke="#1a0b06" stroke-width="1.6" stroke-linejoin="round">${body}</g></svg>`;
};

// ---------------------------------------------------------------- the painted art
function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// a dirt road: the same wobble as the 3D tracks, as a centre line
function roadLine(road) {
  const pts = [];
  roadWalk(
    road,
    1.5,
    (t, s) => Math.sin(t * 0.21 + s.phase) * 1.1 + Math.sin(t * 0.67) * 0.25,
    (x, z) => pts.push([x, z]),
  );
  return { pts, W: road.w };
}

function paintTown(c, b, brushes = null) {
  const x = c.getContext('2d');
  const A = ART;
  const P = (px, pz) => [(px - b.minX) * A, (pz - b.minZ) * A];
  const rnd = seeded(20231);
  const rr = (a, z) => a + rnd() * (z - a);
  const W = Math.round((b.maxX - b.minX) * A);
  const H = Math.round((b.maxZ - b.minZ) * A);
  const ink = brushes?.(x, A);
  const texture = (pattern, opacity, width, height) => {
    x.save();
    x.globalAlpha = opacity;
    x.fillStyle = pattern;
    x.fillRect(0, 0, width, height);
    x.restore();
  };
  // a region the map editor removed: its art goes off the map
  const region = id => REGIONS.find(region => region.id === id) || { id, x: -1e4, z: -1e4, r: 0 };
  const near = (px, pz, r, k = 1) => r && Math.hypot(px - r.x, pz - r.z) < r.r * k;
  const roads = DIRT_PATHS.map(roadLine);
  const onRoad = (px, pz, pad = 2) => DIRT_PATHS.some(dirtPath => nearRoad(dirtPath, px, pz, pad));
  const inTown = (px, pz) => px > QUAY_X - 1 && px < 36 && Math.abs(pz) < 36;
  const blob = (px, pz, r, col, n = 9, jag = 0.35, context = x) => {
    const [cx, cz] = P(px, pz);
    context.beginPath();
    for (let index = 0; index <= n; index++) {
      const a = (index / n) * Math.PI * 2;
      const rad = r * A * (1 - jag / 2 + rnd() * jag);
      const X = cx + Math.cos(a) * rad;
      const Z = cz + Math.sin(a) * rad;
      if (index) context.lineTo(X, Z);
      else context.moveTo(X, Z);
    }
    context.closePath();
    context.fillStyle = col;
    context.fill();
  };
  // soft shapes: drawn sharp on a layer, then blurred onto the map in ONE pass. (A canvas filter set before drawing
  // blurs the whole canvas again for every shape; hundreds of 20 px blurs on this canvas crash Chrome's GPU process on
  // a Mac.)
  const soft = (blur, paint) => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const context = canvas.getContext('2d');
    paint(context);
    x.filter = `blur(${blur}px)`;
    x.drawImage(canvas, 0, 0);
    x.filter = 'none';
  };

  // meadow ground: an olive base with soft lighter and darker patches
  x.fillStyle = '#4f5a2a';
  x.fillRect(0, 0, W, H);
  if (ink) texture(ink.grass, 0.74, W, H);
  // region grounds
  // (the farm's fields; the bears' region moved west of them)
  const fields = region('fields');
  const FIELDS = PROPS.filter(p => p.type === 'field');
  const farmC = FIELDS.length
    ? {
        x: FIELDS.reduce((a, f) => a + f.x, 0) / FIELDS.length,
        z: FIELDS.reduce((a, f) => a + f.z, 0) / FIELDS.length - 6,
        r: 19,
      }
    : fields;
  const hills = region('hills');
  const hollow = region('hollow');
  const camp = region('warcamp');
  const ridge = region('ridge');
  const glade = region('glade');
  const den = region('den');
  const meadow = region('meadow');
  // the ground as built: grass mottled lighter and darker, the trodden earth round the farm and the camps (TRODDEN,
  // src/render/world.js), and the ground patches of town.json (burnt earth, leaf litter, rocky ground, heather,
  // foxgloves, mushrooms) where they really are. No snowfields or brown glades: the 3D ground has none.
  soft(A * 2.2, context => {
    for (let index = 0; index < 520; index++) {
      const px = rr(b.minX, b.maxX);
      const pz = rr(b.minZ, b.maxZ);
      blob(
        px,
        pz,
        rr(3, 9),
        ['rgba(120,130,60,0.35)', 'rgba(40,52,22,0.35)', 'rgba(150,140,70,0.22)'][index % 3],
        9,
        0.35,
        context,
      );
    }
    for (const [ex, ez, rx, rz, a] of [...TRODDEN, [52, 13, 9, 8, 0.9]]) {
      const [X, Z] = P(ex, ez);
      context.fillStyle = `rgba(122,96,58,${a * 0.8})`;
      context.beginPath();
      context.ellipse(X, Z, rx * A, rz * A, 0, 0, 7);
      context.fill();
    }
  });
  soft(A * 0.9, context => {
    const PATCH_COL = {
      burnt: '24,18,12',
      leaves: '128,84,34',
      rocky: '120,116,100',
      heather: '112,72,110',
      foxglove: '150,80,130',
      mushrooms: '150,130,96',
    };
    for (const pt of PROPS) {
      if (pt.zone === 'town' && pt.type === 'patch') {
        const [X, Z] = P(pt.x, pt.z);
        context.fillStyle = `rgba(${PATCH_COL[pt.kind] || '90,90,60'},${0.55 * (pt.a ?? 0.7)})`;
        context.save();
        context.translate(X, Z);
        context.rotate(pt.rot || 0);
        context.beginPath();
        if (pt.shape === 'r') context.rect((-pt.w / 2) * A, (-pt.d / 2) * A, pt.w * A, pt.d * A);
        else context.ellipse(0, 0, (pt.r || pt.w / 2) * A, (pt.r || pt.d / 2) * A, 0, 0, 7);
        context.fill();
        context.restore();
      }
    }
  });

  // harbour water, foam along the quay
  const [qx] = P(QUAY_X, 0);
  const linearGradient = x.createLinearGradient(0, 0, qx, 0);
  linearGradient.addColorStop(0, '#0d3a44');
  linearGradient.addColorStop(1, '#1f5a62');
  x.fillStyle = linearGradient;
  x.fillRect(0, 0, qx, H);
  if (ink) texture(ink.sea, 0.74, qx, H);
  x.strokeStyle = 'rgba(190,230,230,0.18)';
  x.lineWidth = A * 0.18;
  for (let index = 0; index < 260; index++) {
    const wx = rr(0, qx - A);
    const wz = rr(0, H);
    const l = rr(1.2, 3) * A;
    x.beginPath();
    x.moveTo(wx, wz);
    x.quadraticCurveTo(wx + l / 2, wz - A * 0.35, wx + l, wz);
    x.stroke();
  }
  x.fillStyle = 'rgba(220,240,240,0.35)';
  for (let z = 0; z < H; z += A * 0.6) {
    x.fillRect(qx - A * rr(0.2, 0.8), z, A * rr(0.3, 0.9), A * 0.5);
  }

  // the Southern Fields: the farm's fields (town.json "field" props; random strips round the region before), striped,
  // fenced
  for (const [index, field] of FIELDS.entries()) {
    const fw = field.w;
    const fd = field.d;
    const [cx, cz] = P(field.x - fw / 2, field.z - fd / 2);
    x.save();
    x.translate(cx, cz);
    x.fillStyle = field.crop === 'wheat' ? '#c8a850' : ['#6a7a40', '#5c6c38'][index % 2];
    x.fillRect(0, 0, fw * A, fd * A);
    if (ink) texture(ink.grass, 0.34, fw * A, fd * A);
    x.strokeStyle = 'rgba(90,70,30,0.35)';
    x.lineWidth = A * 0.15;
    for (let k = A * 0.6; k < fd * A; k += A * 0.7) {
      x.beginPath();
      x.moveTo(0, k);
      x.lineTo(fw * A, k);
      x.stroke();
    }
    x.strokeStyle = '#6a5034';
    x.lineWidth = A * 0.18;
    x.setLineDash([A * 0.6, A * 0.3]);
    x.strokeRect(0, 0, fw * A, fd * A);
    x.setLineDash([]);
    x.restore();
  }
  for (const h of PROPS.filter(p => p.type === 'hay')) {
    const [cx, cz] = P(h.x, h.z);
    x.fillStyle = '#d9c27a';
    x.strokeStyle = '#5a4424';
    x.lineWidth = A * 0.12;
    x.beginPath();
    x.ellipse(cx, cz, A * 0.7, A * 0.5, 0, 0, 7);
    x.fill();
    x.stroke();
  }

  // roads: a dark rim, then the dirt, then a lighter wheel-worn middle
  for (const [w, col] of [
    [1.25, 'rgba(60,42,22,0.8)'],
    [1, ink?.dirt ?? '#a5875a'],
    [0.45, 'rgba(200,175,130,0.55)'],
  ]) {
    for (const road of roads) {
      x.beginPath();
      road.pts.forEach(([px, pz], index) => {
        const [X, Z] = P(px, pz);
        if (index) x.lineTo(X, Z);
        else x.moveTo(X, Z);
      });
      x.strokeStyle = col;
      x.lineWidth = Math.min(road.W, 4.4) * A * w * 0.62;
      x.lineCap = 'round';
      x.lineJoin = 'round';
      x.stroke();
    }
  }

  // ---- stamps: trees, bushes, rocks, ruins and camps, where the 3D world put them (painted back to front)
  const stamps = [];
  const rock = (px, pz, s) =>
    stamps.push({
      z: pz,
      f: () => {
        const [X, Z] = P(px, pz);
        const r = A * 0.9 * s;
        if (ink) return ink.stamp('rock', X, Z, r * 3.3, r * 2.9);
        x.fillStyle = '#5e5a50';
        x.beginPath();
        x.ellipse(X, Z, r * 1.2, r * 0.8, 0, 0, 7);
        x.fill();
        x.fillStyle = '#8e8a7e';
        x.beginPath();
        x.ellipse(X - r * 0.3, Z - r * 0.25, r * 0.7, r * 0.45, 0, 0, 7);
        x.fill();
      },
    });
  const conifer = (px, pz, s, tint) =>
    stamps.push({
      z: pz,
      f: () => {
        const [X, Z] = P(px, pz);
        const w = A * 1.25 * s;
        const h = A * 3.3 * s;
        if (ink) return ink.stamp('pine', X, Z, w * 3.6, h * 1.65, 0.85);
        const [dark, mid, lite] =
          tint === 'snow'
            ? ['#2c4a3e', '#3e5e50', '#e8eeee']
            : tint === 'teal'
            ? ['#173a32', '#24503f', '#3a7058']
            : ['#1c3a20', '#2b5228', '#43703a'];
        x.fillStyle = 'rgba(0,0,0,0.3)';
        x.beginPath();
        x.ellipse(X + w * 0.35, Z, w * 0.95, w * 0.35, 0, 0, 7);
        x.fill();
        x.fillStyle = '#3a2614';
        x.fillRect(X - w * 0.1, Z - h * 0.18, w * 0.2, h * 0.2);
        for (let k = 0; k < 3; k++) {
          const ty = Z - h * (0.15 + k * 0.27);
          const tw = w * (1 - k * 0.24);
          const th = h * 0.42;
          x.fillStyle = dark;
          x.beginPath();
          x.moveTo(X - tw, ty);
          x.lineTo(X, ty - th);
          x.lineTo(X + tw, ty);
          x.closePath();
          x.fill();
          x.fillStyle = mid;
          x.beginPath();
          x.moveTo(X - tw, ty);
          x.lineTo(X, ty - th);
          x.lineTo(X - tw * 0.1, ty);
          x.closePath();
          x.fill();
          if (tint === 'snow') {
            x.fillStyle = lite;
            x.beginPath();
            x.moveTo(X - tw * 0.45, ty - th * 0.55);
            x.lineTo(X, ty - th);
            x.lineTo(X + tw * 0.3, ty - th * 0.6);
            x.closePath();
            x.fill();
          }
        }
      },
    });
  const leafy = (px, pz, s, pal) =>
    stamps.push({
      z: pz,
      f: () => {
        const [X, Z] = P(px, pz);
        const r = A * 1.35 * s;
        if (ink) {
          return ink.stamp(pal === 'autumn' || pal === 'burnt' ? 'autumn' : 'oak', X, Z, r * 3.9, r * 3.8, 0.83);
        }
        const [dark, mid, lite] =
          pal === 'ancient'
            ? ['#163418', '#24502a', '#3c7a3e']
            : pal === 'autumn'
            ? rnd() < 0.5
              ? ['#7a3a14', '#b0581c', '#d88a34']
              : ['#7a5a14', '#b08a24', '#d8b44a']
            : pal === 'burnt'
            ? ['#3a1e12', '#6e2e16', '#a4481e']
            : pal === 'olive'
            ? ['#3c4a1a', '#62702a', '#8a9640']
            : ['#2a4a1c', '#3f6a26', '#6a9038'];
        x.fillStyle = 'rgba(0,0,0,0.3)';
        x.beginPath();
        x.ellipse(X + r * 0.3, Z, r * 1.05, r * 0.4, 0, 0, 7);
        x.fill();
        x.fillStyle = '#3a2614';
        x.fillRect(X - r * 0.12, Z - r * 0.8, r * 0.24, r * 0.8);
        x.fillStyle = dark;
        x.beginPath();
        x.arc(X, Z - r * 1.2, r, 0, 7);
        x.arc(X - r * 0.6, Z - r * 0.9, r * 0.7, 0, 7);
        x.arc(X + r * 0.65, Z - r * 0.95, r * 0.7, 0, 7);
        x.fill();
        x.fillStyle = mid;
        x.beginPath();
        x.arc(X - r * 0.15, Z - r * 1.35, r * 0.72, 0, 7);
        x.arc(X - r * 0.6, Z - r * 1.05, r * 0.45, 0, 7);
        x.fill();
        x.fillStyle = lite;
        x.beginPath();
        x.arc(X - r * 0.35, Z - r * 1.6, r * 0.32, 0, 7);
        x.fill();
      },
    });
  const deadTree = (px, pz, s) =>
    stamps.push({
      z: pz,
      f: () => {
        const [X, Z] = P(px, pz);
        const h = A * 2.6 * s;
        x.strokeStyle = '#2a1e16';
        x.lineCap = 'round';
        x.lineWidth = A * 0.32 * s;
        x.beginPath();
        x.moveTo(X, Z);
        x.lineTo(X, Z - h);
        x.moveTo(X, Z - h * 0.55);
        x.lineTo(X - h * 0.35, Z - h * 0.9);
        x.moveTo(X, Z - h * 0.7);
        x.lineTo(X + h * 0.3, Z - h * 1.05);
        x.moveTo(X - h * 0.2, Z - h * 0.78);
        x.lineTo(X - h * 0.3, Z - h * 1.1);
        x.stroke();
      },
    });

  const bushStamp = (px, pz, k, berries) =>
    stamps.push({
      z: pz,
      f: () => {
        const [X, Z] = P(px, pz);
        const r = A * 0.75 * Math.max(0.6, Math.min(1.4, k));
        if (ink) return ink.stamp('shrub', X, Z, r * 3.6);
        x.fillStyle = 'rgba(0,0,0,0.25)';
        x.beginPath();
        x.ellipse(X + r * 0.3, Z + r * 0.2, r, r * 0.45, 0, 0, 7);
        x.fill();
        x.fillStyle = '#24401c';
        x.beginPath();
        x.arc(X, Z - r * 0.4, r, 0, 7);
        x.fill();
        x.fillStyle = '#3a5e2a';
        x.beginPath();
        x.arc(X - r * 0.25, Z - r * 0.6, r * 0.55, 0, 7);
        x.fill();
        if (berries) {
          x.fillStyle = '#b02a2a';
          for (const [dx, dz] of [
            [-0.3, -0.5],
            [0.35, -0.3],
            [0.05, -0.9],
          ]) {
            x.beginPath();
            x.arc(X + dx * r, Z + dz * r, A * 0.16, 0, 7);
            x.fill();
          }
        }
      },
    });
  const stump = (px, pz) =>
    stamps.push({
      z: pz,
      f: () => {
        const [X, Z] = P(px, pz);
        const r = A * 0.45;
        x.fillStyle = '#4a3220';
        x.beginPath();
        x.ellipse(X, Z, r * 1.1, r * 0.8, 0, 0, 7);
        x.fill();
        x.fillStyle = '#a07a4a';
        x.beginPath();
        x.ellipse(X, Z - r * 0.2, r * 0.75, r * 0.5, 0, 0, 7);
        x.fill();
      },
    });
  const log = (px, pz, a) =>
    stamps.push({
      z: pz,
      f: () => {
        const [X, Z] = P(px, pz);
        const l = A * 1.6;
        x.lineCap = 'round';
        x.strokeStyle = '#3a2818';
        x.lineWidth = A * 0.7;
        x.beginPath();
        x.moveTo(X - Math.cos(a) * l, Z - Math.sin(a) * l);
        x.lineTo(X + Math.cos(a) * l, Z + Math.sin(a) * l);
        x.stroke();
        x.strokeStyle = '#6a4a2a';
        x.lineWidth = A * 0.3;
        x.beginPath();
        x.moveTo(X - Math.cos(a) * l, Z - Math.sin(a) * l - A * 0.1);
        x.lineTo(X + Math.cos(a) * l, Z + Math.sin(a) * l - A * 0.1);
        x.stroke();
      },
    });
  const tent = (px, pz) =>
    stamps.push({
      z: pz,
      f: () => {
        const [X, Z] = P(px, pz);
        if (ink) return ink.stamp('tent', X, Z, A * 5, A * 4.3, 0.68);
        x.fillStyle = 'rgba(0,0,0,0.3)';
        x.beginPath();
        x.ellipse(X + A * 0.4, Z + A * 0.6, A * 1.5, A * 0.6, 0, 0, 7);
        x.fill();
        x.fillStyle = '#d8c8a0';
        x.beginPath();
        x.moveTo(X - A * 1.4, Z + A * 0.6);
        x.lineTo(X, Z - A * 1.3);
        x.lineTo(X + A * 1.4, Z + A * 0.6);
        x.closePath();
        x.fill();
        x.fillStyle = '#a8946c';
        x.beginPath();
        x.moveTo(X, Z - A * 1.3);
        x.lineTo(X + A * 1.4, Z + A * 0.6);
        x.lineTo(X + A * 0.2, Z + A * 0.6);
        x.closePath();
        x.fill();
      },
    });
  const fire = (px, pz) =>
    stamps.push({
      z: pz,
      f: () => {
        const [X, Z] = P(px, pz);
        const radialGradient = x.createRadialGradient(X, Z, 0, X, Z, A * 2.4);
        radialGradient.addColorStop(0, 'rgba(255,190,80,0.95)');
        radialGradient.addColorStop(0.35, 'rgba(240,100,30,0.6)');
        radialGradient.addColorStop(1, 'rgba(240,100,30,0)');
        x.fillStyle = radialGradient;
        x.beginPath();
        x.arc(X, Z, A * 2.4, 0, 7);
        x.fill();
        if (ink) ink.stamp('fire', X, Z, A * 4.5, A * 4.5, 0.72);
      },
    });
  const goods = (px, pz, k) =>
    stamps.push({
      z: pz,
      f: () => {
        const [X, Z] = P(px, pz);
        const r = A * 0.55 * k;
        x.fillStyle = '#3a2818';
        x.fillRect(X - r - A * 0.1, Z - r - A * 0.1, r * 2 + A * 0.2, r * 2 + A * 0.2);
        x.fillStyle = '#8a6a40';
        x.fillRect(X - r, Z - r, r * 2, r * 2);
      },
    });
  const pillar = (px, pz, rad, col) =>
    stamps.push({
      z: pz,
      f: () => {
        const [X, Z] = P(px, pz);
        const r = A * rad;
        x.fillStyle = 'rgba(0,0,0,0.35)';
        x.beginPath();
        x.ellipse(X + r * 0.4, Z + r * 0.3, r * 1.1, r * 0.6, 0, 0, 7);
        x.fill();
        x.fillStyle = col;
        x.beginPath();
        x.arc(X, Z - r * 0.3, r, 0, 7);
        x.fill();
      },
    });
  const denStamp = (px, pz) =>
    stamps.push({
      z: pz,
      f: () => {
        const [X, Z] = P(px, pz);
        x.fillStyle = '#5a5246';
        x.beginPath();
        x.ellipse(X, Z, A * 2.2, A * 1.4, 0, Math.PI, 0);
        x.lineTo(X + A * 2.2, Z + A * 0.3);
        x.lineTo(X - A * 2.2, Z + A * 0.3);
        x.fill();
        x.fillStyle = '#14100c';
        x.beginPath();
        x.ellipse(X, Z + A * 0.1, A * 0.9, A * 0.75, 0, Math.PI, 0);
        x.fill();
      },
    });
  const bones = (px, pz) =>
    stamps.push({
      z: pz,
      f: () => {
        const [X, Z] = P(px, pz);
        x.strokeStyle = '#d8d0bc';
        x.lineCap = 'round';
        x.lineWidth = A * 0.18;
        x.beginPath();
        for (const [a, l] of [
          [0.3, 0.9],
          [-0.5, 0.7],
          [1.6, 0.6],
        ]) {
          x.moveTo(X, Z);
          x.lineTo(X + Math.cos(a) * l * A, Z + Math.sin(a) * l * A);
        }
        x.stroke();
      },
    });
  // the farm's fences (posts and two rails; the broken ones gapped), scarecrows, jetties, the rowboat, the ford, the
  // bridge
  const fenceStamp = pr =>
    stamps.push({
      z: pr.z,
      f: () => {
        const along = pr.w >= pr.d;
        const L = (along ? pr.w : pr.d) * A;
        const [X, Z] = P(pr.x, pr.z);
        const ux = along ? 1 : 0;
        const uz = along ? 0 : 1;
        x.strokeStyle = '#6a4a2a';
        x.lineWidth = A * 0.22;
        x.setLineDash(pr.broken ? [A * 0.9, A * 0.8] : []);
        x.beginPath();
        x.moveTo(X - (ux * L) / 2, Z - (uz * L) / 2);
        x.lineTo(X + (ux * L) / 2, Z + (uz * L) / 2);
        x.stroke();
        x.setLineDash([]);
        x.fillStyle = '#3a2818';
        for (let t = -L / 2; t <= L / 2 + 0.01; t += A * 2.2) {
          x.fillRect(X + ux * t - A * 0.18, Z + uz * t - A * 0.18, A * 0.36, A * 0.36);
        }
      },
    });
  const scarecrow = (px, pz) =>
    stamps.push({
      z: pz,
      f: () => {
        const [X, Z] = P(px, pz);
        x.strokeStyle = '#4a3220';
        x.lineWidth = A * 0.2;
        x.beginPath();
        x.moveTo(X, Z + A * 0.6);
        x.lineTo(X, Z - A * 1.4);
        x.moveTo(X - A * 0.8, Z - A * 0.8);
        x.lineTo(X + A * 0.8, Z - A * 0.8);
        x.stroke();
        x.fillStyle = '#c8a860';
        x.beginPath();
        x.arc(X, Z - A * 1.4, A * 0.35, 0, 7);
        x.fill();
      },
    });
  const planks = pr =>
    stamps.push({
      z: pr.z - 50,
      f: () => {
        const [X, Z] = P(pr.x, pr.z);
        const w = pr.w * A;
        const d = pr.d * A;
        x.fillStyle = '#3a2818';
        x.fillRect(X - w / 2 - A * 0.1, Z - d / 2 - A * 0.1, w + A * 0.2, d + A * 0.2);
        x.fillStyle = '#8a6a40';
        x.fillRect(X - w / 2, Z - d / 2, w, d);
        x.strokeStyle = '#5a4026';
        x.lineWidth = A * 0.06;
        x.beginPath();
        if (pr.d >= pr.w) {
          for (let t = -d / 2; t < d / 2; t += A * 0.5) {
            x.moveTo(X - w / 2, Z + t);
            x.lineTo(X + w / 2, Z + t);
          }
        } else {
          for (let t = -w / 2; t < w / 2; t += A * 0.5) {
            x.moveTo(X + t, Z - d / 2);
            x.lineTo(X + t, Z + d / 2);
          }
        }
        x.stroke();
      },
    });
  const boatStamp = pr =>
    stamps.push({
      z: pr.z,
      f: () => {
        const [X, Z] = P(pr.x, pr.z);
        x.save();
        x.translate(X, Z);
        x.rotate(-(pr.rot || 0));
        x.fillStyle = '#3a2818';
        x.beginPath();
        x.ellipse(0, 0, A * 0.75, A * 1.8, 0, 0, 7);
        x.fill();
        x.fillStyle = '#7a5a36';
        x.beginPath();
        x.ellipse(0, 0, A * 0.55, A * 1.55, 0, 0, 7);
        x.fill();
        x.fillStyle = '#5a4026';
        x.fillRect(-A * 0.55, -A * 0.12, A * 1.1, A * 0.24);
        x.restore();
      },
    });
  const ford = pr =>
    stamps.push({
      z: pr.z - 50,
      f: () => {
        const [X, Z] = P(pr.x, pr.z);
        x.fillStyle = '#a8a294';
        for (let k = 0; k < 6; k++) {
          const t = (-pr.d / 2 + 0.35 + (k * (pr.d - 0.7)) / 5) * A;
          x.beginPath();
          x.ellipse(X + (k % 2 ? 0.15 : -0.15) * A, Z + t, A * 0.38, A * 0.28, 0, 0, 7);
          x.fill();
        }
      },
    });
  // (the deck runs along x, parapets on both sides)
  const bridge = pr =>
    stamps.push({
      z: pr.z - 50,
      f: () => {
        const [X, Z] = P(pr.x, pr.z);
        const L = pr.w * A;
        const Wd = (pr.d - 0.5) * A;
        x.fillStyle = 'rgba(0,0,0,0.35)';
        x.fillRect(X - L / 2 + A * 0.2, Z - Wd / 2 + A * 0.3, L, Wd + A * 0.4);
        x.fillStyle = '#9a9484';
        x.fillRect(X - L / 2, Z - Wd / 2, L, Wd);
        x.fillStyle = '#6e6a5e';
        x.fillRect(X - L / 2, Z - Wd / 2 - A * 0.3, L, A * 0.4);
        x.fillRect(X - L / 2, Z + Wd / 2 - A * 0.1, L, A * 0.4);
        x.strokeStyle = '#7e7a6c';
        x.lineWidth = A * 0.05;
        x.beginPath();
        for (let t = -L / 2 + A * 0.6; t < L / 2; t += A * 0.6) {
          x.moveTo(X + t, Z - Wd / 2);
          x.lineTo(X + t, Z + Wd / 2);
        }
        x.stroke();
      },
    });
  // the ruins (town.json "ruin": the graveyard, the old watchtower, cairns, standing stones), drawn to their size and
  // turn
  const ruin = pr =>
    stamps.push({
      z: pr.z,
      f: () => {
        const [X, Z] = P(pr.x, pr.z);
        const kind = pr.kind;
        if (ink && kind === 'pillar') return ink.stamp('pillar', X, Z, A * 3, A * 3.4, 0.76);
        x.save();
        x.translate(X, Z);
        x.rotate(pr.rot || 0);
        const stone = (w, d, top = '#a8a294', side = '#5e5a50') => {
          x.fillStyle = side;
          x.fillRect((-w / 2) * A, (-d / 2) * A + A * 0.15, w * A, d * A);
          x.fillStyle = top;
          x.fillRect((-w / 2) * A, (-d / 2) * A, w * A, d * A);
        };
        // a headstone (exaggerated, to read at the map's scale) and its mound
        if (kind === 'grave') {
          x.fillStyle = 'rgba(0,0,0,0.35)';
          x.fillRect(-A * 0.5, A * 0.1, A * 1.2, A * 1.6);
          x.fillStyle = '#4a3a26';
          x.fillRect(-A * 0.4, A * 0.1, A * 0.8, A * 1.5);
          x.fillStyle = '#b4ae9e';
          x.beginPath();
          x.moveTo(-A * 0.55, A * 0.2);
          x.lineTo(-A * 0.55, -A * 0.5);
          x.arc(0, -A * 0.5, A * 0.55, Math.PI, 0);
          x.lineTo(A * 0.55, A * 0.2);
          x.closePath();
          x.fill();
          x.strokeStyle = '#5e5a50';
          x.lineWidth = A * 0.12;
          x.beginPath();
          x.moveTo(0, -A * 0.75);
          x.lineTo(0, -A * 0.05);
          x.moveTo(-A * 0.25, -A * 0.5);
          x.lineTo(A * 0.25, -A * 0.5);
          x.stroke();
        } else if (kind === 'tomb') {
          stone(pr.w, pr.d, '#9a9484', '#4e4a40');
          x.strokeStyle = '#4e4a40';
          x.lineWidth = A * 0.25;
          x.beginPath();
          x.moveTo(0, -pr.d * A * 0.35);
          x.lineTo(0, pr.d * A * 0.35);
          x.moveTo(-pr.w * A * 0.22, -pr.d * A * 0.1);
          x.lineTo(pr.w * A * 0.22, -pr.d * A * 0.1);
          x.stroke();
        } else if (kind === 'wall' || kind === 'fallen' || kind === 'altar') {
          stone(Math.max(pr.w || 1, 0.6), Math.max(pr.d || 1, 0.6));
        } else if (kind === 'tower' || kind === 'well' || kind === 'millstone' || kind === 'wheel') {
          const r = Math.max(pr.r || (pr.w || 2) / 2, 0.8) * A;
          x.fillStyle = '#5e5a50';
          x.beginPath();
          x.arc(0, A * 0.15, r, 0, 7);
          x.fill();
          x.fillStyle = '#a8a294';
          x.beginPath();
          x.arc(0, 0, r, 0, 7);
          x.fill();
          x.fillStyle = kind === 'well' ? '#1f4a50' : '#3a342a';
          x.beginPath();
          x.arc(0, 0, r * 0.55, 0, 7);
          x.fill();
        } else if (ink && kind === 'charred') {
          ink.stamp('charred', 0, 0, (pr.w || 2) * A * 1.2, (pr.d || 2) * A * 1.2);
        } else if (kind === 'charred') {
          x.fillStyle = '#1c1610';
          x.fillRect((-(pr.w || 1.5) / 2) * A, (-(pr.d || 1.5) / 2) * A, (pr.w || 1.5) * A, (pr.d || 1.5) * A);
        } else if (kind === 'spears' || kind === 'banner') {
          x.strokeStyle = '#3a2818';
          x.lineWidth = A * 0.18;
          x.beginPath();
          x.moveTo(0, A * 0.4);
          x.lineTo(0, -A * 1.8);
          x.stroke();
          if (kind === 'banner') {
            x.fillStyle = '#8a1e18';
            x.fillRect(A * 0.05, -A * 1.8, A * 0.8, A * 0.9);
          }
        } else {
          // a cairn, a pillar
          x.fillStyle = '#8e8a7e';
          for (const [dx, dz, r] of [
            [0, 0, 0.55],
            [-0.35, 0.3, 0.4],
            [0.4, 0.25, 0.35],
          ]) {
            x.beginPath();
            x.arc(dx * A, dz * A, r * A, 0, 7);
            x.fill();
          }
        }
        x.restore();
      },
    });
  // the lake, the pond and the bog: a muddy rim, the water darker towards the middle, a few reeds round it
  const WATERS = PROPS.filter(p => p.zone === 'town' && p.type === 'water');
  // a stream: its course, a muddy bank under it
  for (const water of WATERS) {
    if (water.pts) {
      const S = streamPath(water);
      for (const [col, k] of [
        ['#3a3222', 1.9],
        [ink?.sea ?? '#1f4a50', 1],
      ]) {
        x.strokeStyle = col;
        x.lineCap = x.lineJoin = 'round';
        x.lineWidth = water.width * A * k;
        x.beginPath();
        S.forEach(([sx, sz], index) => {
          const [X, Z] = P(sx, sz);
          if (index) x.lineTo(X, Z);
          else x.moveTo(X, Z);
        });
        x.stroke();
      }
      continue;
    }
    const shape = (k, out) => {
      x.beginPath();
      for (let index = 0; index <= 48; index++) {
        const a = (index / 48) * Math.PI * 2;
        const r = waterRim(water, a) * k;
        const [X, Z] = P(
          water.x + Math.cos(a) * ((water.w / 2) * r + out),
          water.z + Math.sin(a) * ((water.d / 2) * r + out),
        );
        if (index) x.lineTo(X, Z);
        else x.moveTo(X, Z);
      }
      x.closePath();
    };
    const bog = water.kind === 'bog';
    shape(1, 1.2);
    x.fillStyle = bog ? '#2c2a1a' : '#3a3222';
    x.fill();
    shape(1, 0);
    x.fillStyle = bog ? '#1a2014' : ink?.sea ?? '#1f4a50';
    x.fill();
    shape(0.6, 0);
    if (bog) {
      x.fillStyle = '#10140c';
    } else if (ink) {
      x.fillStyle = '#083b4266';
    } else {
      x.fillStyle = '#153a42';
    }
    x.fill();
    if (!bog) {
      x.strokeStyle = 'rgba(200,230,230,0.25)';
      x.lineWidth = A * 0.25;
      for (let index = 0; index < 3; index++) {
        const [X, Z] = P(water.x + rr(-0.25, 0.25) * water.w, water.z + rr(-0.25, 0.25) * water.d);
        x.beginPath();
        x.moveTo(X - A, Z);
        x.lineTo(X + A, Z);
        x.stroke();
      }
    }
  }
  const wet = (px, pz, m) => WATERS.some(water => inWater(water, px, pz, m));
  // what the 3D build put in the wilds (MAP_MARKS, src/render/world/map-marks.js): every tree by its species, the
  // bushes, the groves of ancient trees, the mossy rocks, boulders, stumps and fallen trunks. The town's own trees are
  // drawn with the town.
  const wild = (px, pz) => !inTown(px, pz) && px > b.minX - 1 && px < b.maxX + 1 && pz > b.minZ - 1 && pz < b.maxZ + 1;
  const sz = k => Math.max(0.75, Math.min(1.5, k * 0.85));
  for (const [px, pz, sp, k] of MAP_MARKS.trees) {
    if (wild(px, pz)) {
      if (sp === 'pine' || sp === 'cypress') conifer(px, pz, sz(k));
      else leafy(px, pz, sz(k), sp === 'birch' ? 'olive' : undefined);
    }
  }
  for (const [px, pz, k] of MAP_MARKS.groves) {
    if (wild(px, pz)) leafy(px, pz, 1.9 * k, 'ancient');
  }
  for (const [px, pz, k] of MAP_MARKS.bushes) {
    if (wild(px, pz)) bushStamp(px, pz, k);
  }
  for (const [px, pz, kind, k] of MAP_MARKS.stones) {
    if (wild(px, pz)) {
      if (kind === 'stump') {
        stump(px, pz);
      } else {
        if (kind === 'trunk') log(px, pz, rr(0, 3.14));
        else rock(px, pz, kind === 'boulder' ? 1.2 : Math.max(0.45, Math.min(1, k)));
      }
    }
  }
  // the props of town.json outside the walls: scanned rocks and rock faces, stumps, trunks; the landmark trees; tents,
  // fires, carts and stores; wayshrines, milestones, signs; the ruins (the graveyard's headstones and tomb, walls,
  // pillars, cairns, the old tower)
  for (const pr of PROPS) {
    if (pr.zone !== 'town' || !wild(pr.x, pr.z)) continue;
    const type = pr.type;
    const m = pr.m || '';
    if (type === 'ph') {
      if (/boulder|rock_face|rock_moss/.test(m)) {
        rock(pr.x, pr.z, Math.max(0.5, Math.min(1.8, (pr.r || 0.8) * 0.9)));
      } else if (/stump/.test(m)) {
        stump(pr.x, pr.z);
      } else if (/trunk|branches/.test(m)) {
        log(pr.x, pr.z, pr.rot || 0);
      } else if (/statue/.test(m)) pillar(pr.x, pr.z, 0.5, '#9a968a');
      continue;
    }
    if (type === 'rock') {
      rock(pr.x, pr.z, Math.max(0.6, Math.min(1.8, (pr.r || 1) * 0.9)));
    } else if (type === 'bigtree') {
      if (pr.kind === 'oak') leafy(pr.x, pr.z, 2.2);
      else deadTree(pr.x, pr.z, 1.5);
    } else if (type === 'tent') {
      tent(pr.x, pr.z);
    } else if (type === 'campfire') {
      fire(pr.x, pr.z);
    } else if (
      type === 'cart' ||
      type === 'logpile' ||
      type === 'barrel' ||
      type === 'crate' ||
      type === 'hay' ||
      type === 'sawhorse' ||
      type === 'trough'
    ) {
      goods(pr.x, pr.z, type === 'cart' || type === 'logpile' ? 1.3 : 0.6);
    } else if (type === 'wayshrine' || type === 'milestone' || type === 'sign' || type === 'lamp') {
      pillar(pr.x, pr.z, type === 'wayshrine' ? 0.6 : 0.35, type === 'wayshrine' ? '#b8b0a0' : '#8a7a60');
    } else if (type === 'gibbet') {
      deadTree(pr.x, pr.z, 1.1);
    } else if (type === 'ruin') {
      ruin(pr);
    } else if (type === 'well') {
      ruin({ ...pr, kind: 'well' });
    } else if (type === 'fence') {
      fenceStamp(pr);
    } else if (type === 'scarecrow') {
      scarecrow(pr.x, pr.z);
    } else if (type === 'jetty') {
      planks(pr);
    } else if (type === 'boat') {
      boatStamp(pr);
    } else if (type === 'ford') {
      ford(pr);
    } else if (type === 'bridge') bridge(pr);
  }
  // the harbour's rocks
  for (const [px, pz, r] of MAP_MARKS.coast) {
    rock(px, pz, Math.max(0.8, Math.min(1.8, r * 0.7)));
  }
  for (const d of DECOR) {
    if (!wild(d.x, d.z)) continue;
    const type = d.type;
    if (type === 'claw_tree') {
      deadTree(d.x, d.z, 1.2);
    } else if (type === 'fallen_log') {
      log(d.x, d.z, d.rot || 0);
    } else if (type === 'tent') {
      tent(d.x, d.z);
    } else if (type === 'campfire') {
      fire(d.x, d.z);
    } else if (type === 'wolf_den') {
      denStamp(d.x, d.z);
    } else if (type === 'berry_bush') {
      bushStamp(d.x, d.z, 1, true);
    } else if (type === 'deer_carcass' || type === 'skeleton_remains') bones(d.x, d.z);
    else goods(d.x, d.z, type === 'wagon' || type === 'cart' ? 1.3 : 0.6);
  }
  stamps.sort((p, q) => p.z - q.z).forEach(stamp => stamp.f());

  // ---- the town
  const R = (r, fill) => {
    const [x0, z0] = P(r.minX, r.minZ);
    x.fillStyle = fill;
    x.fillRect(x0, z0, (r.maxX - r.minX) * A, (r.maxZ - r.minZ) * A);
  };
  R({ minX: QUAY_X, maxX: 34, minZ: -34, maxZ: 34 }, ink?.grass ?? '#6b6a4c');
  for (let index = 0; index < 60; index++) {
    const px = rr(QUAY_X + 2, 32);
    const pz = rr(-32, 32);
    if (
      !BUILDINGS.some(
        building => Math.abs(px - building.cx) < building.w / 2 + 1 && Math.abs(pz - building.cz) < building.d / 2 + 1,
      )
    ) {
      const [X, Z] = P(px, pz);
      x.fillStyle = rnd() < 0.5 ? 'rgba(70,96,40,0.55)' : 'rgba(110,120,60,0.45)';
      x.beginPath();
      x.ellipse(X, Z, A * rr(1, 2.4), A * rr(0.8, 1.8), 0, 0, 7);
      x.fill();
    }
  }
  for (const street of STREETS) {
    x.beginPath();
    roadPath(x, street, P, A);
    x.fillStyle = ink?.stone ?? '#a99c80';
    x.fill();
  }
  {
    // cobble speckle on the streets
    // an axis-aligned stretch: anywhere in its rectangle; a slanted one: along and across it
    const segs = STREETS.map(roadSegs);
    const spot = q =>
      q.nx === 0 || q.nz === 0
        ? [
            rr(Math.min(q.ax, q.bx) - Math.abs(q.nx) * q.h, Math.max(q.ax, q.bx) + Math.abs(q.nx) * q.h),
            rr(Math.min(q.az, q.bz) - Math.abs(q.nz) * q.h, Math.max(q.az, q.bz) + Math.abs(q.nz) * q.h),
          ]
        : (u => (v => [q.ax + q.dx * u + q.nx * v, q.az + q.dz * u + q.nz * v])(rr(-q.h, q.h)))(rr(0, q.L));
    for (let index = 0; index < 2600; index++) {
      const segment = segs[index % segs.length];
      const [px, pz] = spot(segment.length === 1 ? segment[0] : segment[Math.floor(rnd() * segment.length)]);
      const [X, Z] = P(px, pz);
      x.fillStyle = rnd() < 0.5 ? 'rgba(80,70,55,0.35)' : 'rgba(210,200,175,0.35)';
      x.fillRect(X, Z, A * 0.35, A * 0.3);
    }
  }
  if (ink) {
    ink.stamp('fountain', ...P(0, 0), A * 5.2);
  } else {
    const [cx, cz] = P(0, 0);
    x.fillStyle = '#7d8a8c';
    x.beginPath();
    x.arc(cx, cz, A * 2.1, 0, 7);
    x.fill();
    x.fillStyle = '#3a7a90';
    x.beginPath();
    x.arc(cx, cz, A * 1.5, 0, 7);
    x.fill();
    x.fillStyle = '#9ad0dc';
    x.beginPath();
    x.arc(cx - A * 0.4, cz - A * 0.4, A * 0.5, 0, 7);
    x.fill();
  }
  for (const p of PROPS) {
    if (p.zone === 'town' && p.type === 'stall') {
      const [X, Z] = P(p.x - p.w / 2, p.z - p.d / 2);
      for (let k = 0; k < 6; k++) {
        x.fillStyle = k % 2 ? '#e8dcc0' : '#' + p.color.toString(16).padStart(6, '0');
        x.fillRect(X + (k * p.w * A) / 6, Z, (p.w * A) / 6 + 0.5, p.d * A);
      }
    }
  }
  stamps.length = 0;
  for (const p of PROPS) {
    if (p.zone === 'town' && (p.type === 'tree' || p.type === 'cypress') && p.x < 34) {
      (p.type === 'cypress' ? conifer : leafy)(p.x, p.z, 0.75);
    }
  }
  stamps.forEach(stamp => stamp.f());
  // buildings: a drop shadow, then a gabled roof lit from the top-left
  for (const building of BUILDINGS) {
    const [x0, z0] = P(building.cx - building.w / 2, building.cz - building.d / 2);
    const w = building.w * A;
    const d = building.d * A;
    const roof = '#' + building.roof.toString(16).padStart(6, '0');
    if (ink) {
      ink.building(building, ...P(building.cx, building.cz));
      continue;
    }
    x.fillStyle = 'rgba(0,0,0,0.4)';
    x.fillRect(x0 + A * 0.7, z0 + A * 0.8, w, d);
    x.fillStyle = roof;
    x.fillRect(x0, z0, w, d);
    x.fillStyle = 'rgba(255,230,200,0.18)';
    if (w >= d) x.fillRect(x0, z0, w, d / 2);
    else x.fillRect(x0, z0, w / 2, d);
    x.fillStyle = 'rgba(0,0,0,0.22)';
    if (w >= d) x.fillRect(x0, z0 + d / 2, w, d / 2);
    else x.fillRect(x0 + w / 2, z0, w / 2, d);
    x.strokeStyle = 'rgba(40,16,8,0.55)';
    x.lineWidth = A * 0.12;
    for (let k = A * 0.8; k < (w >= d ? w : d); k += A * 0.8) {
      x.beginPath();
      if (w >= d) {
        x.moveTo(x0 + k, z0);
        x.lineTo(x0 + k, z0 + d);
      } else {
        x.moveTo(x0, z0 + k);
        x.lineTo(x0 + w, z0 + k);
      }
      x.stroke();
    }
    x.strokeStyle = '#2a120a';
    x.lineWidth = A * 0.25;
    x.strokeRect(x0, z0, w, d);
    x.strokeStyle = 'rgba(255,220,180,0.5)';
    x.lineWidth = A * 0.2;
    x.beginPath();
    if (w >= d) {
      x.moveTo(x0, z0 + d / 2);
      x.lineTo(x0 + w, z0 + d / 2);
    } else {
      x.moveTo(x0 + w / 2, z0);
      x.lineTo(x0 + w / 2, z0 + d);
    }
    x.stroke();
    if (building.chimneySmoke) {
      x.fillStyle = 'rgba(220,220,215,0.35)';
      for (let k = 0; k < 4; k++) {
        x.beginPath();
        x.arc(x0 + w * 0.7 + k * A * 0.8, z0 - k * A * 1.1, A * (0.7 + k * 0.3), 0, 7);
        x.fill();
      }
    }
  }
  // the walls and towers: pale stone with crenellations
  for (const wall of WALLS) {
    const t = 0.9;
    const r = {
      minX: Math.min(wall.x1, wall.x2) - t,
      maxX: Math.max(wall.x1, wall.x2) + t,
      minZ: Math.min(wall.z1, wall.z2) - t,
      maxZ: Math.max(wall.z1, wall.z2) + t,
    };
    const [x0, z0] = P(r.minX, r.minZ);
    const w = (r.maxX - r.minX) * A;
    const d = (r.maxZ - r.minZ) * A;
    x.fillStyle = 'rgba(0,0,0,0.45)';
    x.fillRect(x0 + A * 0.6, z0 + A * 0.7, w, d);
    x.fillStyle = ink?.stone ?? '#b8b0a0';
    x.fillRect(x0, z0, w, d);
    x.fillStyle = ink ? '#ffe4b344' : '#d8d0c0';
    if (w > d) x.fillRect(x0, z0, w, d * 0.4);
    else x.fillRect(x0, z0, w * 0.4, d);
    x.fillStyle = '#6a6458';
    const L = Math.max(w, d);
    for (let k = 0; k < L; k += A * 1.2) {
      if (w > d) x.fillRect(x0 + k, z0, A * 0.6, A * 0.45);
      else x.fillRect(x0, z0 + k, A * 0.45, A * 0.6);
    }
  }
  for (const tower of TOWERS) {
    const [X, Z] = P(tower.x, tower.z);
    const r = tower.r * A * 1.1;
    if (ink) {
      ink.stamp('tower', X, Z, r * 2.9, r * 2.5, 0.58);
      continue;
    }
    x.fillStyle = 'rgba(0,0,0,0.45)';
    x.beginPath();
    x.arc(X + A * 0.6, Z + A * 0.7, r, 0, 7);
    x.fill();
    x.fillStyle = '#a8a090';
    x.beginPath();
    x.arc(X, Z, r, 0, 7);
    x.fill();
    x.fillStyle = '#d0c8b8';
    x.beginPath();
    x.arc(X - r * 0.15, Z - r * 0.15, r * 0.7, 0, 7);
    x.fill();
    x.strokeStyle = '#5a5448';
    x.lineWidth = A * 0.3;
    x.setLineDash([A * 0.5, A * 0.5]);
    x.beginPath();
    x.arc(X, Z, r * 0.92, 0, 7);
    x.stroke();
    x.setLineDash([]);
  }
  // the pier
  {
    const [x0, z0] = P(PIER.minX, PIER.minZ);
    const w = (PIER.maxX - PIER.minX) * A;
    const d = (PIER.maxZ - PIER.minZ) * A;
    x.fillStyle = 'rgba(0,0,0,0.4)';
    x.fillRect(x0 + A * 0.5, z0 + A * 0.6, w, d);
    x.fillStyle = '#8a6a42';
    x.fillRect(x0, z0, w, d);
    x.strokeStyle = '#4a3420';
    x.lineWidth = A * 0.12;
    for (let k = 0; k < w; k += A * 0.55) {
      x.beginPath();
      x.moveTo(x0 + k, z0);
      x.lineTo(x0 + k, z0 + d);
      x.stroke();
    }
  }

  if (ink) {
    for (const dungeon of Object.values(DUNGEONS)) {
      ink.stamp(
        dungeon.theme === 'ice' ? 'glacier' : 'cave',
        ...P(dungeon.mouth.x, dungeon.mouth.z),
        A * 8,
        A * 7,
        0.64,
      );
    }
  } else {
    // the ice cave of Frostfang Glacier in the side of the ridge: a patch of snow, blue shards, the dark way in
    {
      const [cx, cz] = P(GLACIER.mouth.x, GLACIER.mouth.z);
      const radialGradient = x.createRadialGradient(cx, cz, 0, cx, cz, A * 8);
      radialGradient.addColorStop(0, 'rgba(232,240,246,0.95)');
      radialGradient.addColorStop(0.6, 'rgba(210,224,234,0.6)');
      radialGradient.addColorStop(1, 'rgba(210,224,234,0)');
      x.fillStyle = radialGradient;
      x.beginPath();
      x.arc(cx, cz, A * 8, 0, 7);
      x.fill();
      for (let index = 0; index < 9; index++) {
        const a = -1.3 + index * 0.32;
        const r = A * rr(2.6, 4);
        x.fillStyle = index % 2 ? '#7fc6e6' : '#b8e4f6';
        x.beginPath();
        x.moveTo(cx + A * 1.2 + Math.cos(a) * r, cz + Math.sin(a) * r);
        x.lineTo(cx + A * 1.2 + Math.cos(a - 0.12) * (r - A * 1.4), cz + Math.sin(a - 0.12) * (r - A * 1.4));
        x.lineTo(cx + A * 1.2 + Math.cos(a + 0.12) * (r - A * 1.4), cz + Math.sin(a + 0.12) * (r - A * 1.4));
        x.fill();
      }
      x.fillStyle = '#0a1a26';
      x.beginPath();
      x.ellipse(cx + A * 0.4, cz, A * 1.5, A * 1.9, 0, 0, 7);
      x.fill();
    }
    // the doors of dungeons made in /editor (shared/maps/dungeons.json): a dark way in, on snow or rock by theme (no
    // random draws, so the rest of the map is painted the same with or without them)
    for (const dungeon of Object.values(DUNGEONS)) {
      if (dungeon !== CAVE && dungeon !== GLACIER) {
        const [cx, cz] = P(dungeon.mouth.x, dungeon.mouth.z);
        const ice = dungeon.theme === 'ice';
        x.fillStyle = ice ? 'rgba(222,234,244,0.9)' : 'rgba(70,60,50,0.9)';
        x.beginPath();
        x.arc(cx, cz, A * 3.2, 0, 7);
        x.fill();
        x.fillStyle = ice ? '#0a1a26' : '#0b0806';
        x.beginPath();
        x.ellipse(cx, cz, A * 1.4, A * 1.8, 0, 0, 7);
        x.fill();
      }
    }
  }
  // paper grain and a darkened rim
  for (let index = 0; index < (W * H) / 220; index++) {
    x.fillStyle = rnd() < 0.5 ? 'rgba(255,240,200,0.035)' : 'rgba(0,0,0,0.05)';
    x.fillRect(rnd() * W, rnd() * H, 2, 2);
  }
  const radialGradient = x.createRadialGradient(
    W / 2,
    H / 2,
    Math.min(W, H) * 0.35,
    W / 2,
    H / 2,
    Math.max(W, H) * 0.75,
  );
  radialGradient.addColorStop(0, 'rgba(0,0,0,0)');
  radialGradient.addColorStop(1, 'rgba(10,6,0,0.5)');
  x.fillStyle = radialGradient;
  x.fillRect(0, 0, W, H);
}

// a dungeon (the Hollow Deep, Frostfang Glacier): its chambers and tunnels, pale on black (ice blue for the glacier)
// Painted like the town's map: the ground beyond the walls (dark chasm and frosted pines for the glacier, black rock
// for the cave), a shaded rim where the walls rise, the floor with grain and drifts, and each place's landmarks; then
// paper grain and a darkened rim. Soft parts are drawn on a layer and blurred once (never a filter per shape).
function paintCave(c, b, DG = CAVE) {
  // by theme; the glacier's own landmarks only where its places are
  const x = c.getContext('2d');
  const A = ART;
  const P = (px, pz) => [(px - b.minX) * A, (pz - b.minZ) * A];
  const ice = DG.theme === 'ice';
  const W = Math.round((b.maxX - b.minX) * ART);
  const H = Math.round((b.maxZ - b.minZ) * ART);
  const rnd = seeded(ice ? 811 : 377);
  const rr = (a, z) => a + rnd() * (z - a);
  const solid = { ...DG, holes: [] };
  const holes = DG.holes || [];
  const room = id => DG.rooms.find(q => q.id === id);
  const layer = () => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    return canvas;
  };
  // the ground beyond: a chasm of blue murk / bare black rock, with a mottled texture
  x.fillStyle = ice ? '#0c1822' : '#0b0907';
  x.fillRect(0, 0, W, H);
  for (let index = 0; index < (W * H) / 900; index++) {
    const [X, Z] = [rnd() * W, rnd() * H];
    const r = rr(A * 0.5, A * 3);
    x.fillStyle = ice
      ? `rgba(${rnd() < 0.5 ? '60,90,120' : '0,0,0'},${rr(0.08, 0.2)})`
      : `rgba(${rnd() < 0.5 ? '70,58,44' : '0,0,0'},${rr(0.1, 0.25)})`;
    x.beginPath();
    x.arc(X, Z, r, 0, 7);
    x.fill();
  }
  // the rim: cliffs falling to the paths, shaded, then lit along the top edge (soft: a blurred layer)
  {
    const l = layer();
    const context = l.getContext('2d');
    drawDungeon(context, solid, P, A, ice ? '#1e2e3c' : '#2e251b', null, 2.6);
    drawDungeon(context, solid, P, A, ice ? '#4a6074' : '#6a5a46', null, 0.8);
    x.save();
    x.filter = 'blur(3px)';
    x.drawImage(l, 0, 0);
    x.restore();
  }
  // the floor: packed snow / worn stone, with grain, drifts and darker hollows on top of it
  {
    const l = layer();
    const context = l.getContext('2d');
    drawDungeon(context, solid, P, A, ice ? '#c8d6e0' : '#b49e80', null, 0.2);
    context.globalCompositeOperation = 'source-atop';
    for (let index = 0; index < (W * H) / 260; index++) {
      if (rnd() < 0.5) {
        if (ice) {
          context.fillStyle = 'rgba(255,255,255,0.18)';
        } else {
          context.fillStyle = 'rgba(150,130,100,0.16)';
        }
      } else if (ice) {
        context.fillStyle = 'rgba(70,100,130,0.12)';
      } else {
        context.fillStyle = 'rgba(0,0,0,0.16)';
      }
      context.fillRect(rnd() * W, rnd() * H, rr(1, 3), rr(1, 3));
    }
    for (let index = 0; index < (W * H) / 9000; index++) {
      const X = rnd() * W;
      const Z = rnd() * H;
      const r = rr(A * 1.5, A * 5);
      const radialGradient = context.createRadialGradient(X, Z, 0, X, Z, r);
      radialGradient.addColorStop(0, ice ? 'rgba(90,120,150,0.22)' : 'rgba(30,22,14,0.2)');
      radialGradient.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = radialGradient;
      context.fillRect(X - r, Z - r, 2 * r, 2 * r);
    }
    // wind streaks
    if (ice) {
      for (let index = 0; index < (W * H) / 3000; index++) {
        const X = rnd() * W;
        const Z = rnd() * H;
        const L = rr(A, A * 4);
        context.strokeStyle = 'rgba(255,255,255,0.25)';
        context.lineWidth = rr(1, 2.5);
        context.beginPath();
        context.moveTo(X, Z);
        context.lineTo(X + L, Z + L * 0.2);
        context.stroke();
      }
    }
    // trodden trails down the passages
    context.lineCap = 'round';
    for (const tunnel of DG.tunnels) {
      const [x1, z1] = P(tunnel.x1, tunnel.z1);
      const [x2, z2] = P(tunnel.x2, tunnel.z2);
      context.strokeStyle = ice ? 'rgba(80,110,140,0.18)' : 'rgba(30,22,14,0.25)';
      context.lineWidth = A * Math.min(1.6, tunnel.w * 0.35);
      context.beginPath();
      context.moveTo(x1, z1);
      context.lineTo(x2, z2);
      context.stroke();
    }
    x.drawImage(l, 0, 0);
  }
  // inner shadow where the floor meets the rim
  {
    const l = layer();
    const context = l.getContext('2d');
    context.fillStyle = '#000';
    context.fillRect(0, 0, W, H);
    context.globalCompositeOperation = 'destination-out';
    drawDungeon(context, solid, P, A, '#000', null, -0.9);
    context.globalCompositeOperation = 'source-over';
    const m = layer();
    const h = m.getContext('2d');
    drawDungeon(h, solid, P, A, '#000', null, 0.2);
    h.globalCompositeOperation = 'source-in';
    h.globalAlpha = ice ? 0.35 : 0.22;
    h.filter = 'blur(5px)';
    h.drawImage(l, 0, 0);
    h.filter = 'none';
    x.drawImage(m, 0, 0);
  }
  if (ice) {
    // the frozen lake: blue ice, darker in the middle, white cracks
    const lake = (DG.polys || []).find(polygon => polygon.id === 'lake');
    if (lake) {
      x.save();
      x.beginPath();
      lake.pts.forEach(([px, pz], index) => {
        const [X, Z] = P(px, pz);
        if (index) x.lineTo(X, Z);
        else x.moveTo(X, Z);
      });
      x.closePath();
      x.clip();
      const [lx, lz] = P(lake.x, lake.z);
      const radialGradient = x.createRadialGradient(lx, lz, 0, lx, lz, lake.r * 1.4 * A);
      radialGradient.addColorStop(0, '#3a6c86');
      radialGradient.addColorStop(0.7, '#5e92ac');
      radialGradient.addColorStop(1, '#a8cadb');
      x.fillStyle = radialGradient;
      x.fillRect(0, 0, W, H);
      x.strokeStyle = 'rgba(235,248,255,0.55)';
      x.lineWidth = 1.6;
      for (let index = 0; index < 40; index++) {
        let [X, Z] = P(lake.x + rr(-30, 30), lake.z + rr(-18, 18));
        let a = rr(0, 6.28);
        x.beginPath();
        x.moveTo(X, Z);
        for (let k = 0; k < 5; k++) {
          a += rr(-0.6, 0.6);
          X += Math.cos(a) * rr(A * 1.5, A * 4);
          Z += Math.sin(a) * rr(A * 1.5, A * 4);
          x.lineTo(X, Z);
        }
        x.stroke();
      }
      x.restore();
    }
    // open water and the crevasse
    for (const hole of holes) {
      if (hole.pts) {
        x.save();
        x.beginPath();
        hole.pts.forEach(([px, pz], index) => {
          const [X, Z] = P(px, pz);
          if (index) x.lineTo(X, Z);
          else x.moveTo(X, Z);
        });
        x.closePath();
        x.clip();
        x.fillStyle = '#04090e';
        x.fillRect(0, 0, W, H);
        x.restore();
        x.strokeStyle = '#5c7488';
        x.lineWidth = A * 0.5;
        x.beginPath();
        hole.pts.forEach(([px, pz], index) => {
          const [X, Z] = P(px, pz);
          if (index) x.lineTo(X, Z);
          else x.moveTo(X, Z);
        });
        x.closePath();
        x.stroke();
        continue;
      }
      const [X, Z] = P(hole.x, hole.z);
      const radialGradient = x.createRadialGradient(X, Z, 0, X, Z, hole.r * A);
      radialGradient.addColorStop(0, '#0c2a38');
      radialGradient.addColorStop(0.85, '#1e5468');
      radialGradient.addColorStop(1, '#e8f4fa');
      x.fillStyle = radialGradient;
      x.beginPath();
      x.arc(X, Z, hole.r * A, 0, 7);
      x.fill();
    }
    // the rock spans over the crevasse, snow down the middle
    x.lineCap = 'butt';
    for (const bridge of DG.bridges || []) {
      const [x1, z1] = P(bridge.x1, bridge.z1);
      const [x2, z2] = P(bridge.x2, bridge.z2);
      for (const [w, col] of [
        [bridge.w + 0.6, '#3e4652'],
        [bridge.w * 0.7, '#dfe8ef'],
      ]) {
        x.strokeStyle = col;
        x.lineWidth = w * A;
        x.beginPath();
        x.moveTo(x1, z1);
        x.lineTo(x2, z2);
        x.stroke();
      }
    }
    // frosted pines on the ground beyond the paths: dark spires with white-rimed tips
    const pines = [];
    for (let index = 0; index < 2600; index++) {
      const px = rr(b.minX, b.maxX);
      const pz = rr(b.minZ, b.maxZ);
      if (insideDungeon(DG, px, pz, -2.2) || !insideDungeon(DG, px, pz, -14)) continue;
      if (holes.some(hole => hole.pts && inPoly(hole.pts, px, pz))) continue;
      pines.push([px, pz, rr(1.1, 1.9)]);
      if (pines.length > 420) break;
    }
    pines
      .sort((p, q) => p[1] - q[1])
      .forEach(([px, pz, s]) => {
        const [X, Z] = P(px, pz);
        const h = A * 2.6 * s;
        const w = A * 0.9 * s;
        x.fillStyle = 'rgba(0,0,0,0.35)';
        x.beginPath();
        x.ellipse(X + w * 0.5, Z + w * 0.15, w * 0.9, w * 0.35, 0, 0, 7);
        x.fill();
        x.fillStyle = '#1c2a34';
        x.beginPath();
        x.moveTo(X, Z - h);
        x.lineTo(X + w, Z);
        x.lineTo(X - w, Z);
        x.closePath();
        x.fill();
        x.strokeStyle = 'rgba(220,236,246,0.85)';
        x.lineWidth = 2;
        for (let k = 1; k <= 3; k++) {
          const y = Z - h + (h * k) / 3.6;
          x.beginPath();
          x.moveTo(X - (w * k) / 3.6, y);
          x.lineTo(X, y - h * 0.08);
          x.lineTo(X + (w * k) / 3.6, y);
          x.stroke();
        }
      });
    // landmarks: glowing crystals, the shrine's ring of statues and its altar, the falls, the Colossus's rune circle
    const glow = (px, pz, r, col) => {
      const [X, Z] = P(px, pz);
      const radialGradient = x.createRadialGradient(X, Z, 0, X, Z, r * A);
      radialGradient.addColorStop(0, col);
      radialGradient.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = radialGradient;
      x.fillRect(X - r * A, Z - r * A, 2 * r * A, 2 * r * A);
    };
    // a cluster of three spikes
    const crystal = (px, pz, s, col) => {
      const [X, Z] = P(px, pz);
      x.fillStyle = col;
      x.strokeStyle = '#0c2230';
      x.lineWidth = 1.2;
      for (const [a, h] of [
        [-0.45, 0.8],
        [0.4, 0.75],
        [0, 1.15],
      ]) {
        x.save();
        x.translate(X, Z);
        x.rotate(a);
        x.beginPath();
        x.moveTo(0, -A * h * s);
        x.lineTo(A * 0.2 * s, -A * 0.2 * s);
        x.lineTo(0, A * 0.1 * s);
        x.lineTo(-A * 0.2 * s, -A * 0.2 * s);
        x.closePath();
        x.fill();
        x.stroke();
        x.restore();
      }
    };
    for (const [id, n, col] of [
      ['grotto', 9, '#9ff0ff'],
      ['geode', 7, '#e2c8ff'],
      ['grotto_deep', 5, '#9ff0ff'],
      ['frost_hall', 4, '#9ff0ff'],
    ]) {
      const r = room(id);
      if (r) {
        for (let index = 0; index < n; index++) {
          const a = (index / n) * 6.28 + 0.3;
          const px = r.x + Math.cos(a) * r.r * 0.8;
          const pz = r.z + Math.sin(a) * r.r * 0.8;
          glow(px, pz, 3, id === 'geode' ? 'rgba(170,120,255,0.45)' : 'rgba(110,210,255,0.45)');
          crystal(px, pz, rr(0.8, 1.3), col);
        }
      }
    }
    if (room('shrine')) {
      const sh = room('shrine');
      const [X, Z] = P(sh.x, sh.z);
      x.strokeStyle = 'rgba(160,210,235,0.6)';
      x.lineWidth = A * 0.25;
      x.beginPath();
      x.arc(X, Z, sh.r * 0.72 * A, 0, 7);
      x.stroke();
      for (let index = 0; index < 6; index++) {
        const a = (index / 6) * 6.28 + 0.3;
        crystal(sh.x + Math.cos(a) * sh.r * 0.72, sh.z + Math.sin(a) * sh.r * 0.72, 1.1, '#cfefff');
      }
      x.fillStyle = '#3e4652';
      x.fillRect(X - A * 1.1, Z - A * 0.6, A * 2.2, A * 1.2);
      x.fillStyle = '#e2eaf0';
      x.fillRect(X - A, Z - A * 0.5, A * 2, A * 0.5);
      glow(sh.x, sh.z, 3, 'rgba(110,210,255,0.5)');
    }
    if (room('falls')) {
      const f = room('falls');
      for (let index = 0; index < 14; index++) {
        const a = rr(-0.9, 0.9);
        const [X, Z] = P(f.x + Math.cos(a) * (f.r + 0.5), f.z + Math.sin(a) * (f.r + 0.5));
        x.strokeStyle = index % 2 ? 'rgba(230,248,255,0.9)' : 'rgba(150,215,240,0.9)';
        x.lineWidth = A * 0.5;
        x.beginPath();
        x.moveTo(X, Z);
        x.lineTo(X + A * rr(1.5, 3), Z + A * rr(-0.4, 0.4));
        x.stroke();
      }
    }
    if (room('throne')) {
      const th = room('throne');
      const [X, Z] = P(th.x, th.z);
      x.strokeStyle = 'rgba(150,220,255,0.7)';
      x.lineWidth = A * 0.3;
      for (const f of [0.5, 0.56]) {
        x.beginPath();
        x.arc(X, Z, th.r * f * A, 0, 7);
        x.stroke();
      }
      x.fillStyle = 'rgba(150,220,255,0.7)';
      for (let index = 0; index < 12; index++) {
        const a = (index / 12) * 6.28;
        x.save();
        x.translate(X + Math.cos(a) * th.r * 0.53 * A, Z + Math.sin(a) * th.r * 0.53 * A);
        x.rotate(a);
        x.fillRect(-A * 0.15, -A * 0.5, A * 0.3, A);
        x.restore();
      }
      for (let index = 0; index < 10; index++) {
        const a = (index / 10) * 6.28;
        crystal(th.x + Math.cos(a) * th.r * 0.88, th.z + Math.sin(a) * th.r * 0.88, 1.5, '#e0f6ff');
      }
    }
  } else {
    // the cave: rubble along the walls and a few pale fungus glows
    for (let index = 0; index < 1400; index++) {
      const px = rr(b.minX, b.maxX);
      const pz = rr(b.minZ, b.maxZ);
      if (!insideDungeon(DG, px, pz, -0.2) || insideDungeon(DG, px, pz, 1.2)) continue;
      const [X, Z] = P(px, pz);
      const r = rr(A * 0.2, A * 0.6);
      x.fillStyle = rnd() < 0.5 ? '#3a3024' : '#57483a';
      x.beginPath();
      x.arc(X, Z, r, 0, 7);
      x.fill();
    }
  }
  // paper grain and a darkened rim, as on the town's map
  for (let index = 0; index < (W * H) / 220; index++) {
    x.fillStyle = rnd() < 0.5 ? 'rgba(255,240,200,0.03)' : 'rgba(0,0,0,0.05)';
    x.fillRect(rnd() * W, rnd() * H, 2, 2);
  }
  const radialGradient = x.createRadialGradient(
    W / 2,
    H / 2,
    Math.min(W, H) * 0.35,
    W / 2,
    H / 2,
    Math.max(W, H) * 0.75,
  );
  radialGradient.addColorStop(0, 'rgba(0,0,0,0)');
  radialGradient.addColorStop(1, 'rgba(0,0,0,0.5)');
  x.fillStyle = radialGradient;
  x.fillRect(0, 0, W, H);
}

function paintRoom(c, b, zone) {
  const x = c.getContext('2d');
  const A = ART;
  const P = (px, pz) => [(px - b.minX) * A, (pz - b.minZ) * A];
  x.fillStyle = '#0d0a07';
  x.fillRect(0, 0, (b.maxX - b.minX) * ART, (b.maxZ - b.minZ) * ART);
  const room = ZONES[zone].room;
  const [x0, z0] = P(room.minX, room.minZ);
  const w = (room.maxX - room.minX) * A;
  const d = (room.maxZ - room.minZ) * A;
  x.fillStyle = '#6a4a2c';
  x.fillRect(x0, z0, w, d);
  x.strokeStyle = 'rgba(30,18,8,0.5)';
  x.lineWidth = A * 0.08;
  for (let k = 0; k < d; k += A * 0.45) {
    x.beginPath();
    x.moveTo(x0, z0 + k);
    x.lineTo(x0 + w, z0 + k);
    x.stroke();
  }
  x.strokeStyle = '#d8c8a0';
  x.lineWidth = A * 0.4;
  x.strokeRect(x0, z0, w, d);
  for (const p of PROPS) {
    if (p.zone === zone) {
      x.fillStyle = '#3a2614';
      if (p.shape === 'r') {
        const [px, pz] = P(p.x - p.w / 2, p.z - p.d / 2);
        x.fillRect(px, pz, p.w * A, p.d * A);
      } else {
        const [px, pz] = P(p.x, p.z);
        x.beginPath();
        x.arc(px, pz, p.r * A, 0, 7);
        x.fill();
      }
    }
  }
  // the Exchange's furniture
  for (const [type, fx, fz, fw, fd] of zone === 'market' ? MARKET_PROPS : []) {
    const [px, pz] = P(fx - fw / 2, fz - fd / 2);
    x.fillStyle = type === 'hearth' ? '#5a5650' : '#3a2614';
    x.fillRect(px, pz, fw * A, fd * A);
  }
  // the farmhouse's furniture
  if (zone === 'farm') {
    for (const [type, fx, fz, fw, fd] of FARM_PROPS) {
      const [px, pz] = P(fx - fw / 2, fz - fd / 2);
      x.fillStyle = type === 'hearth' ? '#5a5650' : '#3a2614';
      x.fillRect(px, pz, fw * A, fd * A);
    }
  }
  if (zone === 'home') {
    // your house: the rug, the furniture (HOME_PROPS) and the stash chest
    {
      const [px, pz] = P(STASH.x - 1.3, STASH.z + 0.7);
      x.fillStyle = '#6a2420';
      x.fillRect(px, pz, 2.6 * A, 1.6 * A);
    }
    for (const [type, fx, fz, fw, fd] of HOME_PROPS) {
      const [px, pz] = P(fx - fw / 2, fz - fd / 2);
      if (type === 'hearth') {
        x.fillStyle = '#5a5650';
      } else if (type === 'bed') {
        x.fillStyle = '#4a5a7a';
      } else {
        x.fillStyle = '#3a2614';
      }
      x.fillRect(px, pz, fw * A, fd * A);
    }
  }
}

// ---------------------------------------------------------------- the map window
// one painted picture per zone, made the first time it's needed and shared by the world map and the minimap
// (src/main.js)
const ARTS = {};
let liveMap = true;
try {
  liveMap = localStorage.getItem('rh-map-style') !== 'painted';
} catch {}
let brushes, brushLoad, liveTown, firstTree;
const dungeonMaps = new Map();
let dungeonPainter, dungeonLoad;

function liveDungeon(zone) {
  if (!liveMap || THEME.id !== 'dark' || !DUNGEONS[zone]) return null;
  if (!dungeonLoad) {
    dungeonLoad = loadDungeonPainter()
      .then(paint => {
        dungeonPainter = paint;
      })
      .catch(error => {
        console.warn('Using the original dungeon maps because the illustrated textures could not load.', error);
      });
  }
  if (!dungeonPainter) return null;
  if (!dungeonMaps.has(zone)) {
    const bounds = ZONES[zone].bounds;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round((bounds.maxX - bounds.minX) * ART);
    canvas.height = Math.round((bounds.maxZ - bounds.minZ) * ART);
    dungeonPainter(canvas, bounds, DUNGEONS[zone], ART);
    dungeonMaps.set(zone, canvas);
  }
  return dungeonMaps.get(zone);
}

function wantsLiveTown(zone) {
  return zone === 'town' && THEME.id === 'dark' && liveMap;
}

function townCanvas() {
  if (!brushLoad) {
    brushLoad = loadMapBrushes()
      .then(loaded => {
        brushes = loaded;
      })
      .catch(error => {
        console.warn('Using the painted map because the map textures could not load.', error);
        liveMap = false;
        brushLoad = null;
      });
  }
  if (!brushes) return null;
  if (!liveTown || firstTree !== MAP_MARKS.trees[0]) {
    const bounds = ZONES.town.bounds;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round((bounds.maxX - bounds.minX) * ART);
    canvas.height = Math.round((bounds.maxZ - bounds.minZ) * ART);
    paintTown(canvas, bounds, brushes);
    firstTree = MAP_MARKS.trees[0];
    liveTown = canvas;
  }
  return liveTown;
}

export function zoneArt(z) {
  const illustrated = liveDungeon(z);
  if (illustrated) return illustrated;
  if (wantsLiveTown(z)) {
    const canvas = townCanvas();
    if (canvas) return canvas;
  }
  if (ARTS[z]) return ARTS[z];
  const bounds = ZONES[z].bounds;
  const c = document.createElement('canvas');
  c.width = Math.round((bounds.maxX - bounds.minX) * ART);
  c.height = Math.round((bounds.maxZ - bounds.minZ) * ART);
  if (z === 'town') {
    paintTown(c, bounds);
  } else if (DUNGEONS[z]) paintCave(c, bounds, DUNGEONS[z]);
  else paintRoom(c, bounds, z);
  if (THEME.id === 'dark' && PAINTED[z]) {
    // the drawn map shows until the painting is in, then the painting replaces it on the same canvas
    const img = new Image();
    img.onload = () => {
      try {
        overPainting(c, img, bounds);
      } finally {
        ART_DONE[z] = true;
      }
    };
    img.onerror = () => {
      ART_DONE[z] = true;
    };
    img.src = PAINTED[z];
  } else {
    ART_DONE[z] = true;
  }
  return (ARTS[z] = c);
}

export const zoneArtReady = zone => (wantsLiveTown(zone) && brushes ? true : !!ARTS[zone] && !!ART_DONE[zone]);
// The painted town map (public/img/map/town.webp, 1273 × 1236): a painted-over copy of the
// drawn map above, so its walls, roads, ponds and fields sit where the drawn ones do, and it covers the zone's bounds
// exactly. Dark fantasy only. The painting turned the Hollow Deep's cave mouth into a pond and left out the glacier's
// ice gate, so every dungeon door is cut back in from the drawn map with a soft edge (and stays right if a door moves
// in /editor). Everything live (names, quest markers, traders, players, you, portals) is drawn over it as before. If
// the town's layout changes a lot in /editor, the painting no longer matches and needs painting again.
const PAINTED = { town: '/img/map/town.webp' };
const ART_DONE = {};
const townDoors = [];
let townDetail;

function drawTown(context, image, left, top, scale, bounds) {
  context.save();
  context.translate(left, top);
  context.scale(scale, scale);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
  for (const door of townDoors) {
    context.drawImage(door.canvas, door.left, door.top, door.size, door.size);
  }
  context.restore();
}

function overPainting(c, img, b) {
  townDoors.length = 0;
  const cut = (wx, wz, r) => {
    // the drawn map inside a circle of r metres, fading out over its outer half
    const R = r * ART;
    const cx = (wx - b.minX) * ART;
    const cz = (wz - b.minZ) * ART;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.ceil(R * 2);
    const y = canvas.getContext('2d');
    y.drawImage(c, cx - R, cz - R, R * 2, R * 2, 0, 0, R * 2, R * 2);
    const radialGradient = y.createRadialGradient(R, R, R * 0.5, R, R, R);
    radialGradient.addColorStop(0, '#000');
    radialGradient.addColorStop(1, 'rgba(0,0,0,0)');
    y.globalCompositeOperation = 'destination-in';
    y.fillStyle = radialGradient;
    y.fillRect(0, 0, R * 2, R * 2);
    townDoors.push({ canvas: canvas, left: wx - b.minX - r, top: wz - b.minZ - r, size: r * 2 });
  };
  cut(CAVE.mouth.x, CAVE.mouth.z, 11);
  cut(GLACIER.mouth.x, GLACIER.mouth.z, 10);
  for (const dungeon of Object.values(DUNGEONS)) {
    if (dungeon !== CAVE && dungeon !== GLACIER) cut(dungeon.mouth.x, dungeon.mouth.z, 5.5);
  }
  drawTown(c.getContext('2d'), img, 0, 0, ART, b);
}

// past the town zone's edges: the ridges (src/render/ridges.js, the same heights) painted as shaded rock with grass on
// their gentle slopes, the sea to the west; drawn under the zone's picture by the world map and the minimap so the map
// no longer ends in black. 2 px per metre, smoothed when drawn; Dark fantasy's town only
let BORDER = null;
export const BORDER_M = 40;

export function zoneBorder(z) {
  if (z !== 'town' || THEME.id !== 'dark') return null;
  if (BORDER) return BORDER;
  const bounds = ZONES.town.bounds;
  const M = BORDER_M;
  const K = 2;
  const W = Math.round((bounds.maxX - bounds.minX + 2 * M) * K);
  const H = Math.round((bounds.maxZ - bounds.minZ + 2 * M) * K);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const x = canvas.getContext('2d');
  const im = x.createImageData(W, H);
  const D = im.data;
  for (let j = 0; j < H; j++) {
    for (let index = 0; index < W; index++) {
      const wx = bounds.minX - M + index / K;
      const wz = bounds.minZ - M + j / K;
      const o = (j * W + index) * 4;
      // (the zone's own picture covers it)
      if (wx > bounds.minX && wx < bounds.maxX && wz > bounds.minZ && wz < bounds.maxZ) continue;
      const h = ridgeHeight(bounds, wx, wz);
      if (h <= 0) {
        const sea = wx < QUAY_X;
        D[o] = sea ? 22 : 58;
        D[o + 1] = sea ? 44 : 64;
        D[o + 2] = sea ? 52 : 34;
        D[o + 3] = 255;
        continue;
      }
      const hx = ridgeHeight(bounds, wx + 0.5, wz) - h;
      const hz = ridgeHeight(bounds, wx, wz + 0.5) - h;
      const slope = Math.hypot(hx, hz) * 2;
      const lit = Math.max(0.35, Math.min(1.35, 0.85 - (hx + hz) * 1.4)); // lit from the north-west
      const grass = Math.max(0, 1 - slope / 0.9) * (h < 14 ? 1 : 0.4);
      const r = (86 * (1 - grass) + 66 * grass) * lit;
      const g = (82 * (1 - grass) + 74 * grass) * lit;
      const bl = (76 * (1 - grass) + 38 * grass) * lit;
      const fade = Math.min(1, h / 0.6); // (the foot blends into the meadow)
      D[o] = 58 + (r - 58) * fade;
      D[o + 1] = 64 + (g - 64) * fade;
      D[o + 2] = 34 + (bl - 34) * fade;
      D[o + 3] = 255;
    }
  }
  x.putImageData(im, 0, 0);
  return (BORDER = canvas);
}

const TRADES = {
  gear: 'Trader · weapons and armour',
  potions: 'Trader · potions',
  gems: 'Trader · swaps three skill gems for a new one',
  books: 'Trader · skill books',
  market: 'The Exchange · buy and sell with other players',
};

const caveSymbol = `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
  <path d="M1 20 4 10 10 4 16 5 21 12 23 20H16L15 14 12 11 9 13 7 20ZM5 12 10 8 15 9 11 6Z" fill-rule="evenodd"/>
</svg>`;

function atlasDungeons(area) {
  if (!area.atlasBounds) return '';
  const { west, east, north, south } = area.atlasBounds;
  const { minX, maxX, minZ, maxZ } = ZONES[area.zone].bounds;
  return PORTALS.filter(portal => portal.zone === area.zone && portal.dungeon)
    .map(portal => {
      const dungeon = DUNGEONS[portal.dungeon];
      const left = west + ((portal.x - minX) / (maxX - minX)) * (east - west);
      const top = north + ((portal.z - minZ) / (maxZ - minZ)) * (south - north);
      return `<button class="wm-entrance ${dungeon.theme === 'ice' ? 'ice' : ''}" data-portal="${portal.id}"
      style="left:${left}%;top:${top}%" title="Show ${dungeon.name} entrance on the local map">
      ${caveSymbol}<span>${dungeon.name}</span>
    </button>`;
    })
    .join('');
}

export function createWorldMap({
  zone,
  me,
  myId,
  ents,
  questPlayer,
  zoneTitle,
  onTravel,
  portals,
  onPing,
  party,
  pings,
  glacierState,
}) {
  const element = document.createElement('div');
  element.id = 'worldmap';
  element.innerHTML = `<div class="wm-frame">
    <div class="wm-head">
      <div class="wm-titles"><div class="wm-title"><b class="wm-name">Ravenhold</b><i class="wm-sep"></i><em class="wm-sub">Lower Town &amp; Wilds</em></div><div class="wm-where"></div></div>
      <div class="wm-tools">
        <button class="wm-f wm-world on">World Map</button>
        <button class="wm-f wm-dungeons" data-f="dungeons" title="Show or hide dungeon entrances">${caveSymbol}Dungeons</button>
        <button class="wm-f wm-local on">Local Map</button>
        <button class="wm-f on" data-f="quests"><i class="wm-qd"></i>Quests</button>
        <button class="wm-f on" data-f="traders">${iconSvg('bag', '#4ec8b0')}Traders</button>
        <button class="wm-f on" data-f="names" title="Show or hide the names of places"><i class="wm-nm">Aa</i>Names</button>
        <button class="wm-f wm-style" title="Switch between the live map and the original artwork"></button>
        <button class="wm-x" title="Close (M or Esc)">✕</button>
      </div>
    </div>
    <div class="wm-view"><canvas></canvas>
      <div class="wm-atlas" aria-label="World regions" role="group">
        ${WORLD_AREAS.map(
          area => `<button class="wm-area" ${area.zone ? `data-zone="${area.zone}"` : 'disabled'}
          style="--left:${area.anchor[0]}%;--top:${area.anchor[1]}%;${
            area.outline ? `clip-path:polygon(${area.outline})` : ''
          }"
          aria-label="${area.name}, levels ${area.levels}, ${area.zone ? 'view map' : 'coming soon'}">
          <span><strong>${area.name}</strong><small>Lv. ${area.levels}</small></span>
        </button>`,
        ).join('')}
        ${WORLD_AREAS.map(atlasDungeons).join('')}
      </div>
      <svg class="wm-compass" viewBox="-50 -50 100 100"><circle r="30" fill="rgba(20,14,8,0.35)" stroke="#c9a85e" stroke-width="1.2"/><circle r="24" fill="none" stroke="#c9a85e" stroke-width="0.6" stroke-dasharray="2 3"/>
        <path d="M0-34 L5-5 L34 0 L5 5 L0 34 L-5 5 L-34 0 L-5-5Z" fill="#e8d8a8" stroke="#4a3418" stroke-width="1"/><path d="M0-34 L5-5 L0 0Z M34 0 L5 5 L0 0Z M0 34 L-5 5 L0 0Z M-34 0 L-5-5 L0 0Z" fill="#8a6a30"/>
        <path d="M-17-17 L2-2 M17-17 L-2 2 M17 17 L-2-2 M-17 17 L2 2" stroke="#c9a85e" stroke-width="1"/>
        <g font-family="Cinzel, serif" font-size="11" fill="#f0e2bc" stroke="#000" stroke-width="2.5" paint-order="stroke" text-anchor="middle"><text y="-38">N</text><text y="47">S</text><text x="42" y="4">E</text><text x="-42" y="4">W</text></g></svg>
      <div class="wm-zoom">
        <button data-z="1" aria-label="Zoom in">+</button>
        <button data-z="-1" aria-label="Zoom out">−</button>
        <button class="wm-centre" title="Centre on player" aria-label="Centre on player">⌖</button>
      </div>
    </div>
    <div class="wm-legend">
      <span><svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 2 L20 21 L12 16 L4 21Z" fill="#fff" stroke="#000" stroke-width="1.5" stroke-linejoin="round"/></svg>You</span>
      <span><i class="wm-quest">!</i>Quest</span>
      <span><svg viewBox="-10 -28 20 30" width="12" height="18"><path d="M0 0 C-3-6-9-10-9-17 A9 9 0 0 1 9-17 C9-10 3-6 0 0Z" fill="#f0b840" stroke="#2a1600" stroke-width="1.6"/><circle cy="-17" r="3.6" fill="#2a1600"/></svg>Where to go</span>
      <span>${iconSvg('bag', '#4ec8b0')}Trader</span>
      <span>${iconSvg('house', '#f0c060')}Your house</span>
      <span><i class="wm-player"></i>Player</span>
      <span><i class="wm-player wm-mate"></i>Party</span>
      <span class="wm-tip">Click to travel · Alt-click to ping · drag to look around · M / Esc to close</span>
    </div></div>`;
  document.body.appendChild(element);
  const $ = s => element.querySelector(s);
  const view = $('.wm-view');
  const cv = $('canvas');
  const x = cv.getContext('2d');
  const S = {
    open: false,
    zoom: 0,
    cx: 0,
    cz: 0,
    hover: null,
    drag: null,
    filter: { dungeons: true, quests: true, traders: true, names: true },
    t: 0,
    dpr: 1,
    scale: 1,
  };
  let atlas = false;
  let selectedZone = null;
  let openedFrom;
  const mapZone = () => selectedZone ?? zone();
  const preview = () => mapZone() !== zone();
  const worldButton = $('.wm-world');
  const localButton = $('.wm-local');
  const tip = $('.wm-tip');
  const travelTip = tip.textContent;
  worldButton.onclick = () => showAtlas();
  localButton.onclick = () => showMap();
  for (const button of element.querySelectorAll('.wm-area[data-zone]')) {
    button.onclick = () => showMap(button.dataset.zone);
  }
  for (const marker of element.querySelectorAll('.wm-entrance')) {
    const portal = PORTALS.find(entry => entry.id === marker.dataset.portal);
    marker.onclick = () => showMap(portal.zone, portal);
  }
  element.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
  });
  const detail = document.createElement('canvas');
  let detailKey = '';
  try {
    Object.assign(S.filter, JSON.parse(localStorage.getItem('rh-map-filter') || '{}'));
  } catch {}
  const saveF = () => {
    try {
      localStorage.setItem('rh-map-filter', JSON.stringify(S.filter));
    } catch {}
  };
  const art = zoneArt;
  const styleButton = $('.wm-style');
  function syncStyle() {
    const dungeon = DUNGEONS[mapZone()];
    styleButton.style.display = (mapZone() === 'town' || dungeon) && THEME.id === 'dark' ? '' : 'none';
    if (liveMap) {
      styleButton.textContent = 'Live map';
    } else if (dungeon) {
      styleButton.textContent = 'Classic map';
    } else {
      styleButton.textContent = 'Painted map';
    }
    styleButton.classList.toggle('on', liveMap);
    styleButton.setAttribute('aria-pressed', String(liveMap));
  }
  styleButton.onclick = () => {
    liveMap = !liveMap;
    try {
      localStorage.setItem('rh-map-style', liveMap ? 'live' : 'painted');
    } catch {}
    detailKey = '';
    syncStyle();
    draw();
  };
  const regionAt = (px, pz) =>
    REGIONS.reduce(
      (best, r) => {
        const d = Math.hypot(px - r.x, pz - r.z) / r.r;
        return d < best.d ? { r, d } : best;
      },
      { r: null, d: 1.5 },
    ).r;
  // each region's creature levels (fixed zone levels): the range of the spawn spots nearest it; worked out once
  const REGION_LV = new Map();
  for (const enemySpawn of ENEMY_SPAWNS) {
    const r = regionAt(enemySpawn.x, enemySpawn.z);
    if (!r || !enemySpawn.lvl) continue;
    const L = REGION_LV.get(r) || [99, 0];
    REGION_LV.set(r, [Math.min(L[0], enemySpawn.lvl[0]), Math.max(L[1], enemySpawn.lvl[1])]);
  }
  const lvText = r => {
    const L = REGION_LV.get(r);
    if (!L) return '';
    return L[0] === L[1] ? `level ${L[0]}` : `levels ${L[0]}–${L[1]}`;
  };
  const describe = (z, px, pz) => {
    if (z !== 'town') return zoneTitle(z);
    const r = regionAt(px, pz);
    if (r) return `${r.name} · ${WHAT[r.kind]}${lvText(r) ? ' · ' + lvText(r) : ''}`;
    return px < 34.5 && Math.abs(pz) < 34.5 ? 'Within the walls of Ravenhold' : 'The wilds';
  };

  // ---- view transform: world -> screen px (canvas px include the device pixel ratio)
  const B = () => ZONES[mapZone()].bounds;
  const fitScale = () => {
    const b = B();
    return Math.min(cv.width / (b.maxX - b.minX), cv.height / (b.maxZ - b.minZ));
  };
  const clampCentre = () => {
    const b = B();
    const scale = S.scale;
    const hw = cv.width / scale / 2;
    const hh = cv.height / scale / 2;
    S.cx = b.maxX - b.minX <= hw * 2 ? (b.minX + b.maxX) / 2 : Math.max(b.minX + hw, Math.min(b.maxX - hw, S.cx));
    S.cz = b.maxZ - b.minZ <= hh * 2 ? (b.minZ + b.maxZ) / 2 : Math.max(b.minZ + hh, Math.min(b.maxZ - hh, S.cz));
  };
  const setZoom = (i, ax, az) => {
    // keep the world point (ax, az) under the same screen spot
    const old = S.scale;
    const sx = ax !== undefined ? (ax - S.cx) * old : 0;
    const sz = az !== undefined ? (az - S.cz) * old : 0;
    S.zoom = Math.max(0, Math.min(ZOOMS.length - 1, i));
    S.scale = fitScale() * ZOOMS[S.zoom];
    if (ax !== undefined) {
      S.cx = ax - sx / S.scale;
      S.cz = az - sz / S.scale;
    }
    clampCentre();
    draw();
  };
  const W2S = (px, pz) => [cv.width / 2 + (px - S.cx) * S.scale, cv.height / 2 + (pz - S.cz) * S.scale];
  const S2W = (sx, sy) => [S.cx + (sx - cv.width / 2) / S.scale, S.cz + (sy - cv.height / 2) / S.scale];
  const evW = event => {
    const bounds = cv.getBoundingClientRect();
    return S2W(toUi(event.clientX - bounds.left) * S.dpr, toUi(event.clientY - bounds.top) * S.dpr);
  };

  function layout() {
    if (atlas) return;
    const b = B();
    const bw = b.maxX - b.minX;
    const bh = b.maxZ - b.minZ;
    const dpr = Math.min(2, devicePixelRatio || 1) * uiScale();
    const maxW = uiWidth() * 0.96 - 36;
    const maxH = uiHeight() * 0.96 - 150;
    const cssW = Math.max(240, Math.min(maxW, (maxH * bw) / bh));
    const cssH = (cssW * bh) / bw;
    cv.style.width = cssW + 'px';
    cv.style.height = cssH + 'px';
    cv.width = Math.round(cssW * dpr);
    cv.height = Math.round(cssH * dpr);
    S.dpr = dpr;
    S.scale = fitScale() * ZOOMS[S.zoom];
    clampCentre();
  }
  function showAtlas() {
    atlas = true;
    S.drag = S.hover = null;
    element.classList.add('atlas-open');
    syncFilters();
    $('.wm-name').textContent = 'World Map';
    $('.wm-sub').textContent = 'Ravenhold';
    $('.wm-where').textContent = 'Select a region · Locked islands are coming soon';
    $('.wm-area[data-zone]').focus({ preventScroll: true });
  }
  function showMap(target = zone(), entrance = null) {
    const fromAtlas = atlas;
    if (entrance) {
      S.zoom = 2;
    } else if (fromAtlas || target !== mapZone() || openedFrom !== zone()) S.zoom = 0;
    selectedZone = target;
    openedFrom = zone();
    atlas = false;
    element.classList.remove('atlas-open');
    element.classList.toggle('remote-map', preview());
    tip.textContent = preview() ? 'Viewing another area · drag to look around' : travelTip;
    S.drag = S.hover = null;
    layout();
    const centre = entrance ?? (preview() ? null : me());
    if (centre) {
      S.cx = centre.x;
      S.cz = centre.z;
    }
    clampCentre();
    const [name, subtitle] = zoneTitle(target).split(/\s+[—-]\s+/);
    $('.wm-name').textContent = name;
    $('.wm-sub').textContent = WORLD_AREAS.find(area => area.zone === target)?.name ?? subtitle ?? '';
    syncStyle();
    syncFilters();
    draw();
    if (fromAtlas) worldButton.focus({ preventScroll: true });
  }
  function open(on = !S.open) {
    S.open = on;
    element.classList.toggle('open', on);
    if (!on) {
      detail.width = detail.height = 0;
      detailKey = '';
      S.drag = S.hover = null;
      return;
    }
    showMap();
  }
  function syncFilters() {
    element.querySelectorAll('.wm-f[data-f]').forEach(button => {
      const enabled = !!S.filter[button.dataset.f];
      button.classList.toggle('on', enabled);
      button.setAttribute('aria-pressed', String(enabled));
    });
    element.classList.toggle('hide-dungeons', !S.filter.dungeons);
  }

  // ---- live drawing
  function draw() {
    if (!S.open || atlas) return;
    if (openedFrom !== zone()) return showMap();
    const m = me();
    if (!m) return;
    const z = mapZone();
    const b = B();
    const scale = S.scale;
    const d = S.dpr;
    const img = art(z);
    const t = performance.now() / 1000;
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = '#0b0906';
    x.fillRect(0, 0, cv.width, cv.height);
    const [ox, oz] = W2S(b.minX, b.minZ);
    x.imageSmoothingQuality = 'high';
    {
      // the ridges round the edges
      const border = zoneBorder(z);
      const M = BORDER_M;
      if (border) {
        x.drawImage(
          border,
          ox - M * scale,
          oz - M * scale,
          (b.maxX - b.minX + 2 * M) * scale,
          (b.maxZ - b.minZ + 2 * M) * scale,
        );
      }
    }
    const procedural = wantsLiveTown(z) && img === liveTown;
    const illustrated = dungeonMaps.get(z) === img;
    if (styleButton.classList.contains('on') !== liveMap) syncStyle();
    const useDetail =
      !procedural && z === 'town' && THEME.id === 'dark' && townDoors.length > 0 && (S.zoom > 0 || cv.width > 1273);
    if (useDetail && !townDetail) {
      townDetail = new Image();
      townDetail.decoding = 'async';
      townDetail.onload = () => {
        townDetail.onload = null;
        draw();
      };
      townDetail.src = '/img/map/town-4k.webp';
    }
    if (useDetail && townDetail.complete && townDetail.naturalWidth) {
      drawTown(x, townDetail, ox, oz, scale, b);
    } else if ((z === 'town' && !procedural) || scale <= ART || S.drag?.moved) {
      x.drawImage(img, ox, oz, (b.maxX - b.minX) * scale, (b.maxZ - b.minZ) * scale);
    } else {
      const key = [z, illustrated, scale, ox, oz, cv.width, cv.height].join(':');
      if (key !== detailKey) {
        detail.width = cv.width;
        detail.height = cv.height;
        const surface = detail.getContext('2d');
        surface.setTransform(scale / ART, 0, 0, scale / ART, ox, oz);
        if (procedural) {
          paintTown(detail, b, brushes);
        } else if (illustrated) {
          dungeonPainter(detail, b, DUNGEONS[z], ART);
        } else if (DUNGEONS[z]) paintCave(detail, b, DUNGEONS[z]);
        else paintRoom(detail, b, z);
        detailKey = key;
      }
      x.drawImage(detail, 0, 0);
    }
    // quest givers, quest targets, traders, portals
    // quest pins, drawn over everything but you
    const qp = questPlayer();
    const onTop = [];
    if (z === 'town' && S.filter.quests) {
      const gold = `rgba(255,214,96,${0.6 + 0.4 * pulse})`;
      const pin = (X, Y) => {
        x.save();
        x.translate(X, Y);
        x.scale(d, d);
        x.beginPath();
        x.moveTo(0, 0);
        x.bezierCurveTo(-3, -6, -9, -10, -9, -17);
        x.arc(0, -17, 9, Math.PI, 0);
        x.bezierCurveTo(9, -10, 3, -6, 0, 0);
        x.closePath();
        x.shadowColor = 'rgba(0,0,0,0.7)';
        x.shadowBlur = 4;
        x.shadowOffsetY = 2;
        const linearGradient = x.createLinearGradient(-9, -26, 9, 0);
        linearGradient.addColorStop(0, '#fff0b0');
        linearGradient.addColorStop(1, '#d89418');
        x.fillStyle = linearGradient;
        x.fill();
        x.shadowColor = 'transparent';
        x.strokeStyle = '#2a1600';
        x.lineWidth = 1.6;
        x.stroke();
        x.beginPath();
        x.arc(0, -17, 3.6, 0, 7);
        x.fillStyle = '#2a1600';
        x.fill();
        x.restore();
      };
      const plate = (title, sub, X, Y) => {
        x.font = `700 ${11 * d}px Cinzel, Georgia, serif`;
        const width = x.measureText(title).width;
        x.font = `italic ${11 * d}px 'IM Fell English', Georgia, serif`;
        const w2 = sub ? x.measureText(sub).width : 0;
        const w = Math.max(width, w2) + 14 * d;
        const h = (sub ? 30 : 18) * d;
        const L = Math.max(4 * d, Math.min(cv.width - w - 4 * d, X - w / 2));
        const T = Y - h;
        x.fillStyle = 'rgba(20,14,6,0.88)';
        x.strokeStyle = 'rgba(232,192,96,0.85)';
        x.lineWidth = 1.2 * d;
        x.beginPath();
        x.roundRect(L, T, w, h, 4 * d);
        x.fill();
        x.stroke();
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillStyle = '#ffe2a0';
        x.font = `700 ${11 * d}px Cinzel, Georgia, serif`;
        x.fillText(title, L + w / 2, T + 9.5 * d);
        if (sub) {
          x.fillStyle = '#e0d2b0';
          x.font = `italic ${11 * d}px 'IM Fell English', Georgia, serif`;
          x.fillText(sub, L + w / 2, T + 22 * d);
        }
      };
      const ring = (px, pz, r, col = gold) => {
        const [X, Y] = W2S(px, pz);
        x.beginPath();
        x.arc(X, Y, Math.max(11 * d, r), 0, 7);
        x.strokeStyle = 'rgba(0,0,0,0.6)';
        x.lineWidth = 5 * d;
        x.stroke();
        x.strokeStyle = col;
        x.lineWidth = 2.5 * d;
        x.setLineDash([7 * d, 5 * d]);
        x.lineDashOffset = -t * 12 * d;
        x.stroke();
        x.setLineDash([]);
      };
      // escort routes as a dashed line, then a pin on every place the current steps point at
      for (const id of Object.keys(qp.qstate || {})) {
        if (questState(qp, id) !== 'active') continue;
        const st = stepOf(qp, id);
        if (st?.type === 'escort') {
          x.beginPath();
          st.path.forEach(([px, pz], index) => {
            const [X, Y] = W2S(px, pz);
            if (index) x.lineTo(X, Y);
            else x.moveTo(X, Y);
          });
          x.strokeStyle = gold;
          x.lineWidth = 3 * d;
          x.setLineDash([7 * d, 5 * d]);
          x.stroke();
          x.setLineDash([]);
        }
      }
      const labelled = new Set();
      for (const T of questTargets(qp)) {
        // gold: the main story; silver: side missions
        const col = T.main ? gold : `rgba(214,222,232,${0.6 + 0.4 * pulse})`;
        if (T.kind === 'hunt') ring(T.x, T.z, T.r * scale * 0.95, col);
        else ring(T.x, T.z, Math.max(T.r * scale, 12 * d), col);
        const [X, Y0] = W2S(T.x, T.z);
        const Y = T.kind === 'hunt' ? Y0 - T.r * scale * 0.95 : Y0 - 12 * d;
        const first = !labelled.has(T.q);
        labelled.add(T.q);
        onTop.push(() => {
          pin(X, Y);
          if (first) plate(T.title, T.kind === 'hunt' ? '' : T.label, X, Y - 30 * d);
        });
      }
      for (const [id, questNpc] of Object.entries(QUEST_NPCS)) {
        const qs = npcQuests(qp, id);
        const has = qs.some(q => q.kind === 'offer');
        const ready = qs.some(q => q.kind === 'ready');
        if (!has && !ready) continue;
        const [X, Y] = W2S(questNpc.x, questNpc.z);
        const r = 8 * d;
        x.beginPath();
        x.arc(X, Y, r + 2 * d, 0, 7);
        x.fillStyle = '#1a1206';
        x.fill();
        x.beginPath();
        x.arc(X, Y, r, 0, 7);
        const radialGradient = x.createRadialGradient(X - r * 0.3, Y - r * 0.3, 0, X, Y, r);
        radialGradient.addColorStop(0, '#fff2b0');
        radialGradient.addColorStop(1, '#e8a820');
        x.fillStyle = radialGradient;
        x.fill();
        x.font = `700 ${12 * d}px Georgia, serif`;
        x.fillStyle = '#2a1600';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText(ready ? '?' : '!', X, Y + d);
      }
    }
    if (z === 'town' && S.filter.traders) {
      for (const vendor of VENDORS) {
        if (vendor.kind === 'board' || (vendor.zone && vendor.zone !== 'town' && vendor.kind !== 'market')) {
          continue;
        }
        const v = vendor.kind === 'market' ? PORTALS.find(portal => portal.id === 'market-in') : vendor;
        const [X, Y] = W2S(v.x, v.z);
        /* (the broker: at the Exchange's door) */ x.beginPath();
        x.arc(X, Y, 10 * d, 0, 7);
        x.fillStyle = 'rgba(8,24,22,0.75)';
        x.fill();
        drawIcon(x, 'bag', X, Y, 15 * d, '#4ec8b0', '#06201c', '#063a32');
      }
    }
    // your house's marker and label only once it's yours (hasHome)
    // the waystones (shared/waystones.js): lit ones blue (you can travel there), the others grey
    if (z === 'town') {
      const lit = litWays(questPlayer());
      for (const waystone of WAYSTONES) {
        const on = lit.includes(waystone);
        const [X, Y] = W2S(waystone.x, waystone.z);
        x.beginPath();
        x.arc(X, Y, 11 * d, 0, 7);
        x.fillStyle = on ? 'rgba(8,20,40,0.82)' : 'rgba(20,20,22,0.7)';
        x.fill();
        drawIcon(x, 'way', X, Y, 15 * d, on ? '#6ab0ff' : '#7a7f86', '#06101c', on ? '#cfe6ff' : '#3a3d42');
      }
    }
    // your house
    if (z === 'town' && hasHome(questPlayer())) {
      const H = HOME_DOOR();
      const O = HOME_OUT();
      const [X, Y] = W2S(H.x + O[0] * 1.2, H.z + O[1] * 1.2);
      x.beginPath();
      x.arc(X, Y, 12 * d, 0, 7);
      x.fillStyle = 'rgba(40,24,6,0.8)';
      x.fill();
      drawIcon(x, 'house', X, Y, 17 * d, '#f0c060', '#2a1600', '#5a3a10');
    }
    // the stash
    if (z === 'home') {
      const [X, Y] = W2S(STASH.x, STASH.z);
      x.beginPath();
      x.arc(X, Y, 12 * d, 0, 7);
      x.fillStyle = 'rgba(40,24,6,0.8)';
      x.fill();
      drawIcon(x, 'chest', X, Y, 16 * d, '#f0c060', '#2a1600', '#5a3a10');
    }
    for (const portal of PORTALS) {
      if (portal.zone === z && portal.id !== 'home-in') {
        const [X, Y] = W2S(portal.x, portal.z);
        x.fillStyle = '#c9a24a';
        x.strokeStyle = '#1a1206';
        x.lineWidth = 2 * d;
        x.beginPath();
        x.roundRect(X - 4 * d, Y - 6 * d, 8 * d, 11 * d, [4 * d, 4 * d, 0, 0]);
        x.fill();
        x.stroke();
      }
    }
    // open town portals: a ring of blue light at each end (yours brighter); your portal's far end in your cave copy
    // shows at the cave mouth
    for (const t of portals?.() || []) {
      let [owner, , zn, px, pz, home] = t;
      const own = owner === myId();
      if (zn !== z) {
        if (z === 'town' && own && !home && (zn === 'away' || DUNGEONS[zn])) {
          const mouth = (DUNGEONS[zn] || CAVE).mouth;
          px = mouth.x;
          pz = mouth.z + (DUNGEONS[zn] === GLACIER ? 0 : 2);
          if (DUNGEONS[zn] === GLACIER) px -= 3;
        } else {
          continue;
        }
      }
      const [X, Y] = W2S(px, pz);
      const r = (own ? 9 : 6.5) * d;
      if (own) {
        x.beginPath();
        x.arc(X, Y, r * 1.9, 0, 7);
        const radialGradient = x.createRadialGradient(X, Y, 0, X, Y, r * 1.9);
        radialGradient.addColorStop(0, 'rgba(90,170,255,0.55)');
        radialGradient.addColorStop(1, 'rgba(90,170,255,0)');
        x.fillStyle = radialGradient;
        x.fill();
      }
      x.beginPath();
      x.ellipse(X, Y, r * 0.75, r, 0, 0, 7);
      x.fillStyle = own ? '#2a6ad0' : '#5a4aa8';
      x.fill();
      x.lineWidth = 2.4 * d;
      x.strokeStyle = own ? '#d8ecff' : '#d8ccff';
      x.stroke();
      x.beginPath();
      x.arc(X, Y, r * 0.32, 0, 7);
      x.fillStyle = '#e8f4ff';
      x.fill();
    }
    // other players and escorts (creatures are left off the map: the region names say what lives where)
    const others = [];
    for (const v of ents()) {
      if (v.zone === z && v.hp > 0 && v.id !== myId() && (v.k === 'player' || v.k === 'escort')) {
        others.push(v);
      }
    }
    const mates = party?.() || new Set(); // your party: bigger, green, named
    for (const other of others) {
      const [X, Y] = W2S(other.x, other.z);
      const mate = mates.has(other.id);
      x.beginPath();
      x.arc(X, Y, (mate ? 7.5 : 5.5) * d, 0, 7);
      if (mate) {
        x.fillStyle = '#5ee07a';
      } else if (other.k === 'escort') {
        x.fillStyle = '#7ad07a';
      } else {
        x.fillStyle = '#4ab8ff';
      }
      x.fill();
      x.strokeStyle = mate ? '#f4fff0' : '#00141e';
      x.lineWidth = 2 * d;
      x.stroke();
      if (mate && other.n) {
        onTop.push(() => {
          x.font = `600 ${13 * d}px 'Alegreya Sans', sans-serif`;
          x.textAlign = 'center';
          x.textBaseline = 'bottom';
          x.lineJoin = 'round';
          x.lineWidth = 3.5 * d;
          x.strokeStyle = 'rgba(6,14,4,0.9)';
          x.strokeText(other.n, X, Y - 10 * d);
          x.fillStyle = '#b8f5a8';
          x.fillText(other.n, X, Y - 10 * d);
        });
      }
    }
    // pings (src/game/pings.js): a gold ring rippling out, and who made it
    for (const P of pings?.() || []) {
      if (P.zone === z) {
        const [X, Y] = W2S(P.x, P.z);
        const a = (performance.now() - P.t0) / 1000;
        const r = (8 + ((a * 20) % 22)) * d;
        x.beginPath();
        x.arc(X, Y, r, 0, 7);
        x.strokeStyle = `rgba(255,192,64,${0.9 - ((a * 20) % 22) / 24})`;
        x.lineWidth = 3 * d;
        x.stroke();
        x.beginPath();
        x.arc(X, Y, 6 * d, 0, 7);
        x.fillStyle = '#ffc040';
        x.fill();
        x.strokeStyle = '#2a1600';
        x.lineWidth = 2 * d;
        x.stroke();
        if (!P.own && P.name) {
          onTop.push(() => {
            x.font = `600 ${12 * d}px 'Alegreya Sans', sans-serif`;
            x.textAlign = 'center';
            x.textBaseline = 'top';
            x.lineWidth = 3.5 * d;
            x.strokeStyle = 'rgba(20,10,0,0.9)';
            x.strokeText(P.name, X, Y + 9 * d);
            x.fillStyle = '#ffd77a';
            x.fillText(P.name, X, Y + 9 * d);
          });
        }
      }
    }
    // what's under the pointer: every marker that means something leaves a spot here; the nearest one under the pointer
    // gets a tooltip, drawn last
    const hits = [];
    const hit = (wx, wz, r, title, sub) => {
      const [X, Y] = W2S(wx, wz);
      hits.push({ X, Y, r: r * d, title, sub });
    };
    if (z === 'town') {
      const dlv = D =>
        D === CAVE || !(D.minLevel > 1) ? 'Dungeon · scales to your level' : `Dungeon · level ${D.minLevel}+`;
      if (S.filter.traders) {
        for (const vendor of VENDORS) {
          if (vendor.kind === 'board' || (vendor.zone && vendor.zone !== 'town' && vendor.kind !== 'market')) {
            continue;
          }
          const v = vendor.kind === 'market' ? PORTALS.find(portal => portal.id === 'market-in') : vendor;
          hit(v.x, v.z, 12, vendor.name, TRADES[vendor.kind] || 'Trader');
        }
      }
      if (S.filter.quests) {
        for (const [id, questNpc] of Object.entries(QUEST_NPCS)) {
          const qs = npcQuests(qp, id);
          const has = qs.some(q => q.kind === 'offer');
          const ready = qs.some(q => q.kind === 'ready');
          if (has || ready) {
            hit(questNpc.x, questNpc.z, 11, questNpc.name, ready ? 'A quest to hand in' : 'Has a quest for you');
          }
        }
      }
      const lit = litWays(qp);
      for (const waystone of WAYSTONES) {
        hit(
          waystone.x,
          waystone.z,
          12,
          `${waystone.name} waystone`,
          lit.includes(waystone) ? 'Lit · travel here from any lit waystone' : 'Not lit yet · touch it to light it',
        );
      }
      if (hasHome(qp)) {
        const H = HOME_DOOR();
        const O = HOME_OUT();
        hit(H.x + O[0] * 1.2, H.z + O[1] * 1.2, 13, 'Your house', 'Your stash is inside');
      }
      for (const dungeon of Object.values(DUNGEONS)) {
        hit(dungeon.mouth.x, dungeon.mouth.z, 14, dungeon.name, dlv(dungeon));
      }
    }
    if (z === 'home') hit(STASH.x, STASH.z, 13, 'Your stash', 'Items kept here are safe');
    for (const portal of PORTALS) {
      if (portal.zone === z && portal.id !== 'home-in' && !DUNGEONS[portal.to]) {
        hit(
          portal.x,
          portal.z,
          9,
          portal.to === 'town' ? 'Way out' : zoneTitle(portal.to).split(/\s+[—-]\s+/)[0],
          portal.to === 'town' ? 'Back to Ravenhold' : 'Door · click to walk there',
        );
      }
    }
    for (const t of portals?.() || []) {
      const [owner, , zn, px, pz] = t;
      if (zn === z) {
        hit(
          px,
          pz,
          11,
          owner === myId() ? 'Your town portal' : 'A town portal',
          owner === myId() ? 'Step in to travel' : 'Opened by another player',
        );
      }
    }
    // region names, over the creatures so they stay readable; the Names button hides them all, for a clean look at the
    // painting
    const glacier = z === 'glacier' && glacierState?.();
    if (glacier) drawGlacierState(x, GLACIER, glacier, W2S, d);
    if ((z === 'town' || illustrated) && S.filter.names) {
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.lineJoin = 'round';
      const fs = Math.max(12, Math.min(19, (scale / d) * 2.75)) * d;
      const text = (s, X, Y, size, col, weight = 700, font = 'Cinzel') => {
        x.font = `${weight} ${size}px ${font}, Georgia, serif`;
        x.lineWidth = Math.max(3, size / 3.4);
        x.strokeStyle = 'rgba(12,8,4,0.92)';
        x.strokeText(s, X, Y);
        x.fillStyle = col;
        x.fillText(s, X, Y);
      };
      // every name finds a free spot near its place and stays inside the map: tried where it belongs, then just above,
      // below, right, left and the corners; failing that the name alone without its second line; failing that it is
      // left out at this zoom (zoom in to see it)
      const boxes = [];
      const [bx0, by0] = W2S(b.minX, b.minZ);
      const [bx1, by1] = W2S(b.maxX, b.maxZ);
      boxes.push({ l: cv.width - 106 * d, r: cv.width, t: 8 * d, b: 106 * d });
      boxes.push({ l: cv.width - 68 * d, r: cv.width - 26 * d, t: 112 * d, b: 232 * d });
      for (const marker of hits) {
        boxes.push({ l: marker.X - marker.r, r: marker.X + marker.r, t: marker.Y - marker.r, b: marker.Y + marker.r });
      }
      const [playerX, playerY] = W2S(m.x, m.z);
      if (!preview()) {
        boxes.push({ l: playerX - 12 * d, r: playerX + 12 * d, t: playerY - 12 * d, b: playerY + 12 * d });
      }
      // the map's own edges, not the window's (a place scrolled out of view keeps its name by it)
      const L0 = bx0 + 4 * d;
      const R0 = bx1 - 4 * d;
      const T0 = by0 + 4 * d;
      const B0 = by1 - 4 * d;
      const widthOf = (s, size, weight) => {
        x.font = `${weight} ${size}px Cinzel, Georgia, serif`;
        return x.measureText(s).width;
      };
      const fit = (name, sub, X, Y, size, col, subCol) => {
        if (!S.zoom) sub = null;
        const w = Math.max(widthOf(name, size, 700), sub ? widthOf(sub, size * 0.6, 500) : 0) + size * 1.7;
        const h = size * (sub ? 2.5 : 1.75);
        const top = -h / 2;
        for (const [dx, dy] of [
          [0, 0],
          [0, -1.1],
          [0, 1.1],
          [0.35, 0],
          [-0.35, 0],
          [0.35, -1.1],
          [-0.35, -1.1],
          [0.35, 1.1],
          [-0.35, 1.1],
          [0, -2.2],
          [0, 2.2],
        ]) {
          const cx = Math.max(L0 + w / 2, Math.min(R0 - w / 2, X + dx * w));
          const cy = Math.max(T0 - top, Math.min(B0 - top - h, Y + dy * h));
          const bx = { l: cx - w / 2, r: cx + w / 2, t: cy + top, b: cy + top + h };
          if (boxes.some(box => bx.l < box.r && bx.r > box.l && bx.t < box.b && bx.b > box.t)) continue;
          boxes.push(bx);
          x.save();
          x.translate(cx, cy);
          const edge = w / 2;
          const rim = h / 2 - d;
          const enamel = x.createLinearGradient(0, -rim, 0, rim);
          enamel.addColorStop(0, '#372a16ec');
          enamel.addColorStop(1, '#100d09f2');
          x.beginPath();
          x.moveTo(-edge, 0);
          x.lineTo(-edge + size * 0.52, -rim);
          x.lineTo(edge - size * 0.52, -rim);
          x.lineTo(edge, 0);
          x.lineTo(edge - size * 0.52, rim);
          x.lineTo(-edge + size * 0.52, rim);
          x.closePath();
          x.fillStyle = enamel;
          x.fill();
          x.strokeStyle = '#c69d60cc';
          x.lineWidth = d;
          x.stroke();
          text(name, 0, sub ? -size * 0.4 : 0, size, col);
          if (sub) text(sub, 0, size * 0.57, size * 0.6, subCol, 500);
          x.restore();
          return true;
        }
        return false;
      };
      const label = (name, sub, X, Y, size, col, subCol) =>
        fit(name, sub, X, Y, size, col, subCol) || (sub && fit(name, null, X, Y - size * 0.5, size, col));
      if (illustrated) {
        const dungeon = DUNGEONS[z];
        const seen = new Set();
        for (const place of [...(dungeon.polys || []), ...dungeon.rooms]) {
          if (!place.name && !place.id) continue;
          const name = place.name || place.id.replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase());
          if (seen.has(name) || (!S.zoom && place.r < 8 && place.id !== 'throne')) continue;
          const [left, top] = W2S(place.x, place.z);
          if (label(name, null, left, top - place.r * scale - fs, fs * 0.85, '#fff0ce')) seen.add(name);
        }
      } else {
        {
          const [X, Y] = W2S(0, -26.5);
          label('Ravenhold', null, X, Y, fs * 1.15, '#f6e8c4');
        }
        if (hasHome(questPlayer())) {
          const H = HOME_DOOR();
          const O = HOME_OUT();
          const [X, Y] = W2S(H.x - O[0] * 4.4, H.z - O[1] * 4.4);
          label('Your House', 'STASH', X, Y + fs * 0.45, fs * 0.72, '#f0d08a', '#e2d2a8');
        }
        const exchange = PORTALS.find(portal => portal.id === 'market-in');
        if (exchange && S.zoom) {
          const [X, Y] = W2S(exchange.x, exchange.z - 2.7);
          label('The Exchange', null, X, Y, fs * 0.72, '#f0d08a');
        }
        {
          const [X, Y] = W2S(CAVE.mouth.x, CAVE.mouth.z);
          const offset = Y - by0 < fs * 3 ? fs * 2.3 : -fs * 2.3;
          label(CAVE.name, 'DUNGEON · YOUR LEVEL', X, Y + offset, fs, '#f3c8a4', '#e2b890');
        }
        for (const dungeon of Object.values(DUNGEONS)) {
          if (dungeon !== CAVE && dungeon !== GLACIER) {
            const [X, Y] = W2S(dungeon.mouth.x, dungeon.mouth.z - 5);
            const ice = dungeon.theme === 'ice';
            label(
              dungeon.name,
              dungeon.minLevel > 1 ? `DUNGEON · LEVEL ${dungeon.minLevel}+` : 'DUNGEON · YOUR LEVEL',
              X,
              Y,
              fs,
              ice ? '#c8e4f8' : '#f3c8a4',
              ice ? '#a8cce8' : '#e2b890',
            );
          }
        }
        {
          const [X, Y] = W2S(GLACIER.mouth.x - 6, GLACIER.mouth.z - 6);
          label(GLACIER.name, `DUNGEON · LEVEL ${GLACIER.minLevel}+`, X, Y, fs, '#c8e4f8', '#a8cce8');
        }
        // regions, the smallest first (a small place has fewer spots that still point at it)
        for (const region of [...REGIONS].sort((a, c) => a.r - c.r)) {
          const [X, Y] = W2S(region.x + (region.lx || 0), region.z + (region.lz || 0) - 4);
          label(
            region.name,
            `${WHAT[region.kind].toUpperCase()}${lvText(region) ? ' · ' + lvText(region).toUpperCase() : ''}`,
            X,
            Y,
            fs,
            '#f3e6c4',
            '#e2d2a8',
          );
        }
        {
          const [X, Y] = W2S(QUAY_X - 5, -42);
          x.save();
          x.translate(X, Y);
          x.rotate(-Math.PI / 2);
          x.letterSpacing = `${fs * 0.25}px`;
          text('The Harbour', 0, 0, fs * 0.8, '#d8e6e4', 500);
          x.letterSpacing = '0px';
          x.restore();
        }
      }
    }
    onTop.forEach(f => f());
    // you: a gold-rimmed medallion with an arrow that points the way you face
    if (!preview()) {
      const [X, Y] = W2S(m.x, m.z);
      const r = 13 * d;
      x.beginPath();
      x.arc(X, Y, r + (5 + pulse * 6) * d, 0, 7);
      x.strokeStyle = `rgba(255,230,160,${0.55 - pulse * 0.45})`;
      x.lineWidth = 2 * d;
      x.stroke();
      x.beginPath();
      x.arc(X, Y, r, 0, 7);
      x.fillStyle = '#1c140a';
      x.fill();
      x.strokeStyle = '#e8c060';
      x.lineWidth = 2.6 * d;
      x.stroke();
      x.save();
      x.translate(X, Y);
      x.rotate(-(m.rot || 0) + Math.PI);
      x.scale(d, d);
      x.beginPath();
      x.moveTo(0, -9);
      x.lineTo(7, 7);
      x.lineTo(0, 3);
      x.lineTo(-7, 7);
      x.closePath();
      x.fillStyle = '#fbf6ea';
      x.fill();
      x.fillStyle = '#c8bca4';
      x.beginPath();
      x.moveTo(0, -9);
      x.lineTo(7, 7);
      x.lineTo(0, 3);
      x.closePath();
      x.fill();
      x.restore();
    }
    // the map's own frame line
    x.strokeStyle = 'rgba(0,0,0,0.7)';
    x.lineWidth = 2 * d;
    x.strokeRect(1, 1, cv.width - 2, cv.height - 2);
    // the tooltip for the marker under the pointer
    if (S.hover && !S.drag?.moved) {
      const [HX, HY] = W2S(S.hover[0], S.hover[1]);
      let best = null;
      let nearestDistance = Infinity;
      for (const hit of hits) {
        const distance = Math.hypot(hit.X - HX, hit.Y - HY);
        if (distance <= hit.r + 3 * d && distance < nearestDistance) {
          nearestDistance = distance;
          best = hit;
        }
      }
      cv.style.cursor = best ? 'pointer' : '';
      if (best) {
        const f1 = `700 ${13 * d}px Cinzel, Georgia, serif`;
        const f2 = `500 ${12.5 * d}px 'Alegreya Sans', sans-serif`;
        x.font = f1;
        const width = x.measureText(best.title).width;
        x.font = f2;
        const w2 = best.sub ? x.measureText(best.sub).width : 0;
        const w = Math.max(width, w2) + 20 * d;
        const h = (best.sub ? 42 : 26) * d;
        const L = Math.max(4 * d, Math.min(cv.width - w - 4 * d, best.X - w / 2));
        let T = best.Y - best.r - h - 6 * d;
        if (T < 4 * d) T = best.Y + best.r + 6 * d;
        x.fillStyle = 'rgba(16,11,5,0.94)';
        x.strokeStyle = 'rgba(201,168,94,0.9)';
        x.lineWidth = 1.2 * d;
        x.beginPath();
        x.roundRect(L, T, w, h, 5 * d);
        x.fill();
        x.stroke();
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.font = f1;
        x.fillStyle = '#f5e6cf';
        x.fillText(best.title, L + w / 2, T + 13.5 * d);
        if (best.sub) {
          x.font = f2;
          x.fillStyle = '#c9b99d';
          x.fillText(best.sub, L + w / 2, T + 30 * d);
        }
      }
    }
    $('.wm-where').textContent = S.hover
      ? describe(z, S.hover[0], S.hover[1])
      : preview()
      ? 'Preview only · Travel is unavailable here'
      : `Current location: ${describe(z, m.x, m.z)}`;
  }

  // ---- input
  cv.addEventListener(
    'wheel',
    event => {
      event.preventDefault();
      const [wx, wz] = evW(event);
      setZoom(S.zoom + (event.deltaY < 0 ? 1 : -1), wx, wz);
    },
    { passive: false },
  );
  cv.addEventListener('pointerdown', event => {
    S.drag = { x: event.clientX, y: event.clientY, cx: S.cx, cz: S.cz, moved: false };
    cv.setPointerCapture(event.pointerId);
  });
  cv.addEventListener('pointermove', event => {
    S.hover = evW(event);
    if (S.drag) {
      const dx = toUi(event.clientX - S.drag.x);
      const dy = toUi(event.clientY - S.drag.y);
      if (Math.hypot(dx, dy) > 5) S.drag.moved = true;
      if (S.drag.moved) {
        S.cx = S.drag.cx - (dx * S.dpr) / S.scale;
        S.cz = S.drag.cz - (dy * S.dpr) / S.scale;
        clampCentre();
        cv.style.cursor = 'grabbing';
      }
    }
    draw();
  });
  // (Alt: a ping, the map stays open)
  cv.addEventListener('pointerup', event => {
    const drag = S.drag;
    S.drag = null;
    cv.style.cursor = '';
    if (drag && !drag.moved && !preview()) {
      const [wx, wz] = evW(event);
      if (event.altKey && onPing) {
        onPing(wx, wz);
        return;
      }
      onTravel(wx, wz);
      open(false);
    }
  });
  cv.addEventListener('pointerleave', () => {
    S.hover = null;
    draw();
  });
  element.addEventListener('click', event => {
    if (event.target === element) open(false);
  });
  $('.wm-x').onclick = () => open(false);
  element
    .querySelectorAll('.wm-zoom [data-z]')
    .forEach(button => (button.onclick = () => setZoom(S.zoom + Number(button.dataset.z), S.cx, S.cz)));
  $('.wm-centre').onclick = () => {
    const player = me();
    if (!player) return;
    S.cx = player.x;
    S.cz = player.z;
    setZoom(Math.max(1, S.zoom));
  };
  cv.addEventListener('pointercancel', () => {
    S.drag = null;
    cv.style.cursor = '';
    draw();
  });
  element.querySelectorAll('.wm-f[data-f]').forEach(
    element =>
      (element.onclick = () => {
        const f = element.dataset.f;
        S.filter[f] = !S.filter[f];
        saveF();
        syncFilters();
        draw();
      }),
  );
  addEventListener('resize', () => {
    if (S.open) {
      layout();
      draw();
    }
  });
  return {
    open: () => open(true),
    close: () => open(false),
    toggle: () => open(),
    isOpen: () => S.open,
    draw,
    prepare: () => art(zone()),
    el: element,
  };
}
