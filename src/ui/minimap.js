// The minimap (split out of src/main.js): the zone's painted map, doors, portals, chests, creatures, your house and
// stash, quest goals on the rim, and the 'F Light the brazier' prompt.
import { GLACIER } from '../../shared/dungeon.js';
import { roadPath } from '../../shared/roads.js';
import { ENEMY } from '../../shared/sim.js';
import {
  ZONES,
  QUAY_X,
  PIER,
  DIRT_PATHS,
  STREETS,
  WALLS,
  BUILDINGS,
  PROPS,
  PORTALS,
  STASH,
} from '../../shared/world.js';
import { RIFT_COLOUR } from '../render/rift.js';
import { hasHome } from '../../shared/quests.js';
import { WAYSTONES, litWays } from '../../shared/waystones.js';
import { THEME } from '../theme.js';

// which way your house's door faces (from the door to where you step out), for placing its marker outside it
const homeOut = H => {
  const portal = PORTALS.find(portal => portal.id === 'home-out');
  const dx = portal.tx - H.x;
  const dz = portal.tz - H.z;
  const distance = Math.hypot(dx, dz) || 1;
  return [dx / distance, dz / distance];
};

import { BORDER_WIDTH, zoneBorder } from './world-map/pictures/border-picture.js';
import { zoneArt, zoneArtReady } from './world-map/pictures/zone-pictures.js';
import { getDungeon } from '../game/places/where.js';
import { questGivers } from '../game/townspeople/quest-givers.js';
import { findQuestGoals, getQuestGoals } from '../game/quest-goals.js';

// (not indented: multi-line template strings stay as they were)
export function createMinimap(game) {
  // ------------------------------------------------------------------ minimap
  const MM = { S: 6, cache: {}, sources: {}, flat: {}, pending: null };
  const PAINTED_MM = THEME.id === 'dark';
  // Dark fantasy: the minimap shows the world map's painted art (forest, hills, roads, town; the glacier's snow, chasms
  // and pines), scaled down once per zone. It's painted when the browser is next idle; until then, the plain map below
  // stands in
  function mapImage(zone) {
    if (MM.cache[zone] && (!PAINTED_MM || MM.sources[zone] === zoneArt(zone))) {
      return MM.cache[zone];
    }
    if (!PAINTED_MM) return (MM.cache[zone] = flatImage(zone));
    if (!zoneArtReady(zone)) {
      if (!MM.pending) {
        MM.pending = zone;
        (window.requestIdleCallback || setTimeout)(() => {
          try {
            zoneArt(MM.pending);
          } finally {
            MM.pending = null;
          }
        });
      }
      return (MM.flat[zone] ||= flatImage(zone));
    }
    const art = zoneArt(zone);
    const bounds = ZONES[zone].bounds;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round((bounds.maxX - bounds.minX) * MM.S);
    canvas.height = Math.round((bounds.maxZ - bounds.minZ) * MM.S);
    const x = canvas.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(art, 0, 0, canvas.width, canvas.height);
    MM.sources[zone] = art;
    return (MM.cache[zone] = canvas);
  }
  function flatImage(zone) {
    const bounds = ZONES[zone].bounds;
    const stats = MM.S;
    const canvas = document.createElement('canvas');
    canvas.width = (bounds.maxX - bounds.minX) * stats;
    canvas.height = (bounds.maxZ - bounds.minZ) * stats;
    const x = canvas.getContext('2d');
    const dark = game.DARKHUD;
    const R = (r, fill, stroke, lw = 2) => {
      x.beginPath();
      x.rect(
        (r.minX - bounds.minX) * stats,
        (r.minZ - bounds.minZ) * stats,
        (r.maxX - r.minX) * stats,
        (r.maxZ - r.minZ) * stats,
      );
      if (fill) {
        x.fillStyle = fill;
        x.fill();
      }
      if (stroke) {
        x.strokeStyle = stroke;
        x.lineWidth = lw;
        x.stroke();
      }
    };
    if (zone === 'town') {
      x.fillStyle = dark ? 'rgba(20,18,14,0.25)' : '#7a8a52';
      x.fillRect(0, 0, canvas.width, canvas.height);
      R(
        { minX: bounds.minX, maxX: QUAY_X, minZ: bounds.minZ, maxZ: bounds.maxZ },
        dark ? 'rgba(40,80,110,0.35)' : '#3a6a80',
      );
      R(PIER, dark ? 'rgba(200,190,170,0.35)' : '#8a6a42');
      // shared/roads.js
      const road = (r, fill) => {
        x.beginPath();
        roadPath(x, r, (px, pz) => [(px - bounds.minX) * stats, (pz - bounds.minZ) * stats], stats);
        x.fillStyle = fill;
        x.fill();
      };
      for (const dirtPath of DIRT_PATHS) {
        road(dirtPath, dark ? 'rgba(180,160,120,0.18)' : '#a08a5a');
      }
      for (const street of STREETS) {
        road(street, dark ? 'rgba(220,210,190,0.22)' : '#b8ad96');
      }
      for (const wall of WALLS) {
        R(
          {
            minX: Math.min(wall.x1, wall.x2) - 0.7,
            maxX: Math.max(wall.x1, wall.x2) + 0.7,
            minZ: Math.min(wall.z1, wall.z2) - 0.7,
            maxZ: Math.max(wall.z1, wall.z2) + 0.7,
          },
          dark ? 'rgba(235,230,215,0.75)' : '#5a5048',
        );
      }
      for (const building of BUILDINGS) {
        R(
          {
            minX: building.cx - building.w / 2,
            maxX: building.cx + building.w / 2,
            minZ: building.cz - building.d / 2,
            maxZ: building.cz + building.d / 2,
          },
          dark ? 'rgba(230,225,210,0.32)' : '#6a3a2a',
          dark ? 'rgba(245,240,225,0.85)' : '#2a1a10',
          2,
        );
      }
    } else if (getDungeon(zone)) {
      // a dungeon: chambers and tunnels
      const DG = getDungeon(zone);
      x.fillStyle = dark ? 'rgba(200,180,150,0.22)' : '#5e5446';
      x.strokeStyle = x.fillStyle;
      x.lineCap = 'round';
      for (const r of DG.rooms) {
        x.beginPath();
        x.arc((r.x - bounds.minX) * stats, (r.z - bounds.minZ) * stats, r.r * stats, 0, Math.PI * 2);
        x.fill();
      }
      for (const tunnel of DG.tunnels) {
        x.lineWidth = tunnel.w * stats;
        x.beginPath();
        x.moveTo((tunnel.x1 - bounds.minX) * stats, (tunnel.z1 - bounds.minZ) * stats);
        x.lineTo((tunnel.x2 - bounds.minX) * stats, (tunnel.z2 - bounds.minZ) * stats);
        x.stroke();
      }
    } else {
      const room = ZONES[zone].room;
      R(room, dark ? 'rgba(200,170,120,0.25)' : '#8a6a42', dark ? 'rgba(245,240,225,0.85)' : '#2a1a10', 3);
      for (const p of PROPS) {
        if (p.zone === zone) {
          if (p.shape === 'r') {
            R(
              { minX: p.x - p.w / 2, maxX: p.x + p.w / 2, minZ: p.z - p.d / 2, maxZ: p.z + p.d / 2 },
              dark ? 'rgba(230,225,210,0.4)' : '#4a2a14',
            );
          }
        }
      }
    }
    return canvas;
  }
  const mmc = game.$('minimap');
  const context = mmc.getContext('2d');
  function drawMinimap() {
    if (!game.me) return;
    const width = mmc.width;
    const stats = MM.S;
    const bounds = ZONES[game.myZone].bounds;
    const img = mapImage(game.myZone);
    const round = !game.DARKHUD;
    context.clearRect(0, 0, width, width);
    context.save();
    if (round) {
      context.beginPath();
      context.arc(width / 2, width / 2, width / 2, 0, 7);
      context.clip();
      context.fillStyle = '#5a6a3a';
      context.fillRect(0, 0, width, width);
    }
    // past the map's edge
    if (PAINTED_MM) {
      if (getDungeon(game.myZone)?.theme === 'ice') {
        context.fillStyle = '#0c1822';
      } else if (getDungeon(game.myZone)) {
        context.fillStyle = '#0b0907';
      } else {
        context.fillStyle = '#14120c';
      }
      context.fillRect(0, 0, width, width);
    }
    context.translate(width / 2, width / 2);
    context.rotate(THEME.camera.yaw);
    context.scale(game.ui.state.mapZoom || 1, game.ui.state.mapZoom || 1);
    context.translate(-(game.me.x - bounds.minX) * stats, -(game.me.z - bounds.minZ) * stats);
    {
      // the ridges past the edges (world-map/pictures/border-picture.js)
      const border = PAINTED_MM && zoneArtReady(game.myZone) && zoneBorder(game.myZone);
      if (border) {
        context.drawImage(
          border,
          -BORDER_WIDTH * stats,
          -BORDER_WIDTH * stats,
          (bounds.maxX - bounds.minX + 2 * BORDER_WIDTH) * stats,
          (bounds.maxZ - bounds.minZ + 2 * BORDER_WIDTH) * stats,
        );
      }
    }
    context.drawImage(img, 0, 0);
    const dot = (wx, wz, r, col, ring) => {
      context.beginPath();
      context.arc((wx - bounds.minX) * stats, (wz - bounds.minZ) * stats, r, 0, 7);
      context.fillStyle = col;
      context.fill();
      if (ring) {
        context.strokeStyle = ring;
        context.lineWidth = 2;
        context.stroke();
      }
    };
    // your house: a gold house at its door in town, the stash chest inside; drawn upright whichever way the map turns
    const glyph = (wx, wz, path) => {
      context.save();
      context.translate((wx - bounds.minX) * stats, (wz - bounds.minZ) * stats);
      context.rotate(-THEME.camera.yaw);
      context.beginPath();
      context.arc(0, 0, 17, 0, 7);
      context.fillStyle = 'rgba(40,24,6,0.85)';
      context.fill();
      context.strokeStyle = '#c9a24a';
      context.lineWidth = 2;
      context.stroke();
      context.scale(1.05, 1.05);
      context.translate(-12, -12.5);
      context.lineJoin = 'round';
      context.lineWidth = 3.5;
      context.strokeStyle = '#1a0e02';
      context.stroke(path);
      context.fillStyle = '#f0c060';
      context.fill(path);
      context.restore();
    };
    // (only once the house is yours: hasHome)
    if (game.myZone === 'town' && hasHome(game.meQ())) {
      const portal = PORTALS.find(portal => portal.id === 'home-in');
      const O = homeOut(portal);
      glyph(
        portal.x + O[0] * 1.2,
        portal.z + O[1] * 1.2,
        (MM.house ||= new Path2D('M12 2.5 L22 11 H19 V21.5 H5 V11 H2 Z')),
      );
    }
    if (game.myZone === STASH.zone) {
      glyph(STASH.x, STASH.z, (MM.chest ||= new Path2D('M3 9 Q3 5 7 5 H17 Q21 5 21 9 V20 H3 Z')));
    }
    for (const portal of PORTALS) {
      if (portal.zone === game.myZone && portal.id !== 'home-in') {
        dot(portal.x, portal.z, 7, '#c9a24a', '#000');
      }
    }
    // the waystones (shared/waystones.js): lit ones glow blue, the rest are grey
    if (game.myZone === 'town') {
      const lit = litWays(game.meQ());
      for (const waystone of WAYSTONES) {
        dot(waystone.x, waystone.z, 6, lit.includes(waystone) ? '#6ab0ff' : '#5a5f66', '#0a1420');
      }
    }
    if (game.myZone === 'glacier' && game.world.glacierObj) {
      // the Ice Wall while it stands, and the braziers (lit: orange)
      const glacierObj = game.world.glacierObj;
      context.lineCap = 'round';
      for (const wall of glacierObj.walls) {
        if (!wall.open) {
          for (const segment of wall.gate.segs) {
            for (const [lw, col] of [
              [9, '#0c2230'],
              [6, '#bfe6ff'],
            ]) {
              context.strokeStyle = col;
              context.lineWidth = lw;
              context.beginPath();
              context.moveTo((segment.x1 - bounds.minX) * stats, (segment.z1 - bounds.minZ) * stats);
              context.lineTo((segment.x2 - bounds.minX) * stats, (segment.z2 - bounds.minZ) * stats);
              context.stroke();
            }
          }
        }
      }
      glacierObj.braziers.forEach((brazier, index) => {
        const B = GLACIER.braziers[index];
        dot(B.x, B.z, brazier.lit ? 8 : 7, brazier.lit ? '#ff8a2a' : '#3a3634', brazier.lit ? '#ffe0a0' : '#c8a25a');
      });
      for (const hallBrazier of GLACIER.hallBraziers) {
        dot(hallBrazier.x, hallBrazier.z, 7, '#ff8a2a', '#ffe0a0');
      }
    }
    // town portals
    for (const lastTp of game.lastTps) {
      if (lastTp[2] === game.myZone) {
        dot(
          lastTp[3],
          lastTp[4],
          lastTp[0] === game.myId ? 8 : 6,
          lastTp[0] === game.myId ? '#3a8cff' : '#6a5ac8',
          '#d8ecff',
        );
      }
    }
    // treasure chests
    for (const chestView of game.chestViews.values()) {
      if (chestView.zn === game.myZone && !chestView.open) {
        const cx = (chestView.x - bounds.minX) * stats;
        const cz = (chestView.z - bounds.minZ) * stats;
        context.fillStyle = '#e8b84a';
        context.strokeStyle = '#2a1600';
        context.lineWidth = 2;
        context.strokeRect(cx - 5, cz - 4, 10, 8);
        context.fillRect(cx - 5, cz - 4, 10, 8);
        context.fillStyle = '#5a3a10';
        context.fillRect(cx - 5, cz - 1, 10, 1.5);
      }
    }
    // your party: green
    const mates = (MM.mates ||= new Set());
    mates.clear();
    for (const member of game.party?.members || []) {
      if (member.id && member.id !== game.myId) mates.add(member.id);
    }
    for (const entity of game.ents.values()) {
      if (entity.zone === game.myZone && entity.d.hp > 0 && entity.d.id !== game.myId) {
        const k = entity.d.k;
        const enemy = ENEMY[k];
        if (k === 'player' && mates.has(entity.d.id)) {
          dot(entity.x, entity.z, 7, '#5ee07a', '#f4fff0');
        } else if (!PAINTED_MM || k === 'player' || k === 'escort') {
          dot(
            entity.x,
            entity.z,
            k === 'player' || k === 'escort' ? 6 : 5,
            k === 'player' ? '#5ad0ff' : k === 'escort' ? '#7ad07a' : '#e0302a',
            '#000',
          );
        } else if (enemy?.boss) {
          // a boss: big, gold-ringed
          dot(entity.x, entity.z, 10, '#c0281e', '#ffd36a');
          dot(entity.x, entity.z, 4, '#ffd36a');
        } else if (k === 'rift_stone') {
          // a Rift Stone: a diamond in its rift's colour
          const cx = (entity.x - bounds.minX) * stats;
          const cz = (entity.z - bounds.minZ) * stats;
          context.save();
          context.translate(cx, cz);
          context.rotate(Math.PI / 4);
          context.fillStyle = '#' + RIFT_COLOUR[game.myZone].toString(16).padStart(6, '0');
          context.strokeStyle = '#000';
          context.lineWidth = 2;
          context.strokeRect(-5, -5, 10, 10);
          context.fillRect(-5, -5, 10, 10);
          context.restore();
        } else if (enemy?.still) {
          // the Matron's crystal pillars
          dot(entity.x, entity.z, 4.5, '#b890ff', '#2a1050');
        } else {
          dot(
            entity.x,
            entity.z,
            enemy?.elite ? 7 : 4.5,
            enemy?.elite ? '#e04a2a' : '#d8342a',
            enemy?.elite ? '#f0c050' : '#1a0505',
          );
        }
      }
    }
    // hero arrow
    context.translate((game.me.x - bounds.minX) * stats, (game.me.z - bounds.minZ) * stats);
    const entity = game.ents.get(game.myId);
    context.rotate(-(entity ? entity.rot : 0) + Math.PI);
    if (PAINTED_MM) {
      // a soft cone of sight ahead of the hero, and a gold arrow
      const cone = (MM.cone ||= (() => {
        const radialGradient = context.createRadialGradient(0, 0, 4, 0, 0, 70);
        radialGradient.addColorStop(0, 'rgba(255,236,180,0.32)');
        radialGradient.addColorStop(1, 'rgba(255,236,180,0)');
        return radialGradient;
      })());
      context.fillStyle = cone;
      context.beginPath();
      context.moveTo(0, 0);
      context.arc(0, 0, 70, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(0, -13);
      context.lineTo(8, 9);
      context.lineTo(0, 4.5);
      context.lineTo(-8, 9);
      context.closePath();
      context.fillStyle = '#f4d68a';
      context.fill();
      context.strokeStyle = '#1a1206';
      context.lineWidth = 2.5;
      context.stroke();
    } else {
      context.beginPath();
      context.moveTo(0, -11);
      context.lineTo(7, 8);
      context.lineTo(0, 4);
      context.lineTo(-7, 8);
      context.closePath();
      context.fillStyle = '#fff';
      context.fill();
      context.strokeStyle = '#000';
      context.lineWidth = 2;
      context.stroke();
    }
    context.restore();
    // the edges darken, like the world map's
    if (PAINTED_MM) {
      context.fillStyle = MM.vig ||= (() => {
        const radialGradient = context.createRadialGradient(
          width / 2,
          width / 2,
          width * 0.3,
          width / 2,
          width / 2,
          width * 0.74,
        );
        radialGradient.addColorStop(0, 'rgba(0,0,0,0)');
        radialGradient.addColorStop(1, 'rgba(0,0,0,0.6)');
        return radialGradient;
      })();
      context.fillRect(0, 0, width, width);
    }
    // where the quests send you: gold diamonds in view, and an arrow on the rim towards each quest's nearest place out
    // of view
    findQuestGoals();
    const questGoals = getQuestGoals();
    const k = stats * (game.ui.state.mapZoom || 1);
    const cosine = Math.cos(THEME.camera.yaw);
    const sine = Math.sin(THEME.camera.yaw);
    const edge = width / 2 - 14;
    const near = new Map();
    for (const questGoal of questGoals) {
      const d =
        Math.hypot(questGoal.x - game.me.x, questGoal.z - game.me.z) - (questGoal.kind === 'hunt' ? questGoal.r : 0);
      if (!near.has(questGoal.q) || d < near.get(questGoal.q).d) {
        near.set(questGoal.q, { T: questGoal, d });
      }
    }
    const pulse = 0.6 + 0.4 * Math.sin(game.time * 5);
    // an "i" over whoever has a quest for you: gold = a new quest to take, green = go back to them (to hand a quest in,
    // or a step that's talking to them; the vendors too when a step sends you to their shop). Upright, in view only
    const toMap = (x, z) => {
      const dx = (x - game.me.x) * k;
      const dz = (z - game.me.z) * k;
      return [dx * cosine - dz * sine, dx * sine + dz * cosine];
    };
    const inView = (sx, sy) => (round ? Math.hypot(sx, sy) < edge : Math.abs(sx) < edge && Math.abs(sy) < edge);
    const info = (sx, sy, go) => {
      context.save();
      context.translate(width / 2 + sx, width / 2 + sy);
      context.beginPath();
      context.arc(0, 0, 15, 0, 7);
      context.fillStyle = go ? '#3d8a2a' : '#c9962e';
      context.fill();
      context.lineWidth = 3;
      context.strokeStyle = '#1a1206';
      context.stroke();
      context.beginPath();
      context.arc(0, 0, 12, 0, 7);
      context.lineWidth = 1.5;
      context.strokeStyle = go ? '#c8f0a0' : '#ffe6a0';
      context.stroke();
      context.fillStyle = '#fff8e6';
      context.font = "700 22px Georgia, 'Times New Roman', serif";
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText('i', 0, 1);
      context.restore();
    };
    // whoever the quests you follow lead to has a mark already
    const isGoalHere = npc =>
      questGoals.some(({ kind, x, z }) => (kind === 'turnin' || kind === 'talk') && x === npc.x && z === npc.z);
    if (game.myZone === 'town') {
      for (const { npc, hasOffer } of questGivers) {
        if (!hasOffer || isGoalHere(npc)) continue;
        const [sx, sy] = toMap(npc.x, npc.z);
        if (inView(sx, sy)) info(sx, sy, false);
      }
    }
    // party members out of view: a green arrow on the rim towards each; pings: a pulsing gold ring, or a gold arrow on
    // the rim
    const rim = (sx, sy, col) => {
      const angle = Math.atan2(sy, sx);
      const f = round ? edge / Math.hypot(sx, sy) : edge / Math.max(Math.abs(sx), Math.abs(sy));
      context.save();
      context.translate(width / 2 + sx * f, width / 2 + sy * f);
      context.rotate(angle);
      context.beginPath();
      context.moveTo(9, 0);
      context.lineTo(-6, -7);
      context.lineTo(-3, 0);
      context.lineTo(-6, 7);
      context.closePath();
      context.fillStyle = col;
      context.fill();
      context.strokeStyle = '#0a1a08';
      context.lineWidth = 2;
      context.stroke();
      context.restore();
    };
    if (mates.size) {
      for (const entity of game.ents.values()) {
        if (entity.zone === game.myZone && mates.has(entity.d.id) && entity.d.hp > 0) {
          const [sx, sy] = toMap(entity.x, entity.z);
          if (!inView(sx, sy)) rim(sx, sy, '#5ee07a');
        }
      }
    }
    for (const ping of game.pings) {
      if (ping.zone === game.myZone) {
        const [sx, sy] = toMap(ping.x, ping.z);
        const a = (performance.now() - ping.t0) / 1000;
        if (!inView(sx, sy)) {
          rim(sx, sy, '#ffc040');
          continue;
        }
        context.beginPath();
        context.arc(width / 2 + sx, width / 2 + sy, 6 + ((a * 14) % 14), 0, 7);
        context.strokeStyle = `rgba(255,192,64,${0.9 - ((a * 14) % 14) / 16})`;
        context.lineWidth = 3;
        context.stroke();
        context.beginPath();
        context.arc(width / 2 + sx, width / 2 + sy, 4.5, 0, 7);
        context.fillStyle = '#ffc040';
        context.fill();
        context.strokeStyle = '#2a1600';
        context.lineWidth = 1.5;
        context.stroke();
      }
    }
    for (const questGoal of questGoals) {
      const [sx, sy] = toMap(questGoal.x, questGoal.z);
      const inside = inView(sx, sy);
      if (inside && (questGoal.kind === 'turnin' || questGoal.kind === 'talk')) {
        info(sx, sy, true);
      } else if (inside) {
        context.save();
        context.translate(width / 2 + sx, width / 2 + sy);
        context.rotate(Math.PI / 4);
        context.fillStyle = questGoal.main ? `rgba(255,214,96,${pulse})` : `rgba(214,222,232,${pulse})`;
        context.strokeStyle = '#2a1600';
        context.lineWidth = 2.5;
        context.fillRect(-6, -6, 12, 12);
        context.strokeRect(-6, -6, 12, 12);
        context.restore();
      } else if (near.get(questGoal.q)?.T === questGoal) {
        const angle = Math.atan2(sy, sx);
        const f = round ? edge / Math.hypot(sx, sy) : edge / Math.max(Math.abs(sx), Math.abs(sy));
        const ex = width / 2 + sx * f;
        const ey = width / 2 + sy * f;
        context.save();
        context.translate(ex, ey);
        context.rotate(angle);
        context.beginPath();
        context.moveTo(11, 0);
        context.lineTo(-7, -9);
        context.lineTo(-3, 0);
        context.lineTo(-7, 9);
        context.closePath();
        context.fillStyle = questGoal.main ? `rgba(255,214,96,${pulse})` : `rgba(214,222,232,${pulse})`;
        context.fill();
        context.strokeStyle = '#2a1600';
        context.lineWidth = 2.5;
        context.stroke();
        context.restore();
      }
    }
  }
  // "F  Light the brazier" over the bar when you stand beside an unlit one (Frostfang Glacier)
  const promptEl = Object.assign(document.createElement('div'), {
    className: 'interact-prompt',
    innerHTML: '<b>F</b>Light the brazier',
  });
  document.body.appendChild(promptEl);
  return { mmc, drawMinimap, promptEl };
}
