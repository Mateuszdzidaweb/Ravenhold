import { REGION_KINDS } from './region-kinds.js';

// Checks a map before it's written (the editor's save endpoint, and the editor itself before it sends): every entry of
// a known type, with finite numbers, inside its zone. Returns a list of problems (empty: fine). Pure.
// `known`: { props: [types], decor: [types], kinds: [enemy kinds], chests: [chest kinds] }; `bounds`: { zone: {minX..}
// }
export function validateMap(m, known, bounds) {
  const errs = [];
  const fin = v => typeof v === 'number' && Number.isFinite(v);
  const inZone = (zone, x, z) => {
    const bound = bounds[zone];
    return bound && x >= bound.minX && x <= bound.maxX && z >= bound.minZ && z <= bound.maxZ;
  };
  const where = (list, i, e) => `${list}[${i}]${e?.type || e?.kind || e?.id ? ` (${e.type || e.kind || e.id})` : ''}`;
  if (!m || typeof m !== 'object') return ['not a map'];
  if (m.zone !== 'town') errs.push('zone must be "town"');
  for (const k of ['buildings', 'props', 'decor', 'streets', 'dirtPaths', 'regions', 'chestSpots', 'enemySpawns']) {
    if (!Array.isArray(m[k])) errs.push(`${k} is missing`);
  }
  if (errs.length) return errs;
  // NaN or Infinity anywhere
  const walk = (v, at) => {
    if (typeof v === 'number' && !Number.isFinite(v)) {
      errs.push(`${at}: not a number`);
    } else if (v && typeof v === 'object') {
      for (const [key, value] of Object.entries(v)) {
        walk(value, at + '.' + key);
      }
    }
  };
  walk(m, 'map');
  m.buildings.forEach((building, index) => {
    if (!building.id || !fin(building.cx) || !fin(building.cz) || !(building.w > 0) || !(building.d > 0)) {
      errs.push(where('buildings', index, building) + ': needs id, cx, cz, w, d');
    } else if (!inZone('town', building.cx, building.cz)) {
      errs.push(where('buildings', index, building) + ': outside the town');
    }
  });
  m.props.forEach((e, index) => {
    if (!known.props.includes(e.type)) errs.push(where('props', index, e) + ': unknown type');
    if (!fin(e.x) || !fin(e.z) || !inZone(e.zone || 'town', e.x, e.z)) {
      errs.push(where('props', index, e) + ': outside its zone');
    }
    if (e.shape === 'c' ? !(e.r > 0) : e.shape === 'r' ? !(e.w > 0 && e.d > 0) : true) {
      errs.push(where('props', index, e) + ': bad collision shape');
    }
  });
  m.decor.forEach((e, index) => {
    if (!known.decor.includes(e.type)) errs.push(where('decor', index, e) + ': unknown type');
    if (!fin(e.x) || !fin(e.z) || !inZone('town', e.x, e.z)) {
      errs.push(where('decor', index, e) + ': outside the map');
    }
    if (e.s != null && !(e.s > 0)) errs.push(where('decor', index, e) + ': bad size');
  });
  // roads (shared/roads.js): a width and two or more points on the map, no two in the same place in a row
  for (const k of ['streets', 'dirtPaths']) {
    m[k].forEach((e, index) => {
      const at = where(k, index, e);
      if (!(e.w > 0 && e.w <= 30)) errs.push(at + ': width must be 0-30 m');
      if (!Array.isArray(e.pts) || e.pts.length < 2) {
        errs.push(at + ': needs two or more points');
        return;
      }
      e.pts.forEach((point, index) => {
        if (!Array.isArray(point) || point.length !== 2 || !point.every(fin)) {
          errs.push(`${at}: point ${index + 1} is not [x, z]`);
        } else if (!inZone('town', point[0], point[1])) {
          errs.push(`${at}: point ${index + 1} is off the map`);
        } else if (index && e.pts[index - 1][0] === point[0] && e.pts[index - 1][1] === point[1]) {
          errs.push(`${at}: points ${index} and ${index + 1} are the same`);
        }
      });
    });
  }
  const streetIds = m.streets.map(street => street.id).filter(Boolean);
  if (new Set(streetIds).size !== streetIds.length) errs.push('two streets share an id');
  // regions: the world map names them and paints some by id; quests and creatures' levels look them up
  m.regions.forEach((region, index) => {
    const at = where('regions', index, region);
    if (!region.id || !region.name || !fin(region.x) || !fin(region.z) || !(region.r > 0)) {
      errs.push(at + ': needs id, name, x, z, r');
    }
    if (!Object.hasOwn(REGION_KINDS, region.kind)) {
      errs.push(`${at}: kind must be one of ${Object.keys(REGION_KINDS).join(', ')}`);
    }
    if (
      !Array.isArray(region.lvl) ||
      region.lvl.length !== 2 ||
      !region.lvl.every(fin) ||
      !(region.lvl[0] >= 1) ||
      !(region.lvl[1] >= region.lvl[0])
    ) {
      errs.push(at + ': bad level range');
    }
    if (fin(region.x) && fin(region.z) && !inZone('town', region.x, region.z)) {
      errs.push(at + ': centre off the map');
    }
  });
  const regionIds = m.regions.map(region => region.id);
  if (new Set(regionIds).size !== regionIds.length) errs.push('two regions share an id');
  m.chestSpots.forEach((chestSpot, index) => {
    if (!known.chests.includes(chestSpot.kind)) {
      errs.push(where('chestSpots', index, chestSpot) + ': unknown chest kind');
    }
    if (!fin(chestSpot.x) || !fin(chestSpot.z) || !inZone('town', chestSpot.x, chestSpot.z)) {
      errs.push(where('chestSpots', index, chestSpot) + ': outside the map');
    }
  });
  m.enemySpawns.forEach((enemySpawn, index) => {
    if (!known.kinds.includes(enemySpawn.kind)) {
      errs.push(where('enemySpawns', index, enemySpawn) + ': unknown creature');
    }
    if (!fin(enemySpawn.x) || !fin(enemySpawn.z) || !inZone('town', enemySpawn.x, enemySpawn.z)) {
      errs.push(where('enemySpawns', index, enemySpawn) + ': outside the map');
    }
    if (
      !Array.isArray(enemySpawn.lvl) ||
      enemySpawn.lvl.length !== 2 ||
      !(enemySpawn.lvl[0] >= 1) ||
      !(enemySpawn.lvl[1] >= enemySpawn.lvl[0])
    ) {
      errs.push(where('enemySpawns', index, enemySpawn) + ': bad level range');
    }
  });
  return errs;
}

// The dungeons file (map editor phase 3): { dungeons: [...] }. Every dungeon needs a unique key, a theme, sound shapes
// inside its bounds, its start, exit and boss on walkable ground, packs of known creatures on walkable ground, and a
// door (mouth) and `outside` spot on the main map. Bounds may not overlap any other zone's (each dungeon has its own
// stretch of coordinates). The Hollow Deep and Frostfang Glacier can't be removed. known: { kinds, bosses, chests };
// town: the main map's bounds; others: { zone: bounds } of the zones that aren't dungeons; inside(D, x, z, margin): the
// walkable test (shared/dshape.js insideDungeon)
export function validateDungeons(file, known, town, others, inside) {
  const errs = [];
  const fin = v => typeof v === 'number' && Number.isFinite(v);
  const pt = p => p && fin(p.x) && fin(p.z);
  if (!file || !Array.isArray(file.dungeons)) return ['not a dungeons file'];
  const keys = file.dungeons.map(dungeon => dungeon?.key);
  for (const k of ['cave', 'glacier']) {
    if (!keys.includes(k)) errs.push(`the dungeon "${k}" can't be removed`);
  }
  if (new Set(keys).size !== keys.length) errs.push('two dungeons share a key');
  const walkErrs = [];
  file.dungeons.forEach((dungeon, index) => {
    const at = `dungeon ${dungeon?.key || index + 1}`;
    if (!dungeon || typeof dungeon !== 'object') {
      errs.push(at + ': not a dungeon');
      return;
    }
    if (!/^[a-z][a-z0-9_]{1,23}$/.test(dungeon.key || '') || ['town', 'tavern'].includes(dungeon.key)) {
      errs.push(at + ': key must be 2-24 letters, digits or _ (and not town or tavern)');
    }
    if (dungeon.zone !== dungeon.key) errs.push(at + ': zone must equal key');
    if (!dungeon.name || typeof dungeon.name !== 'string') errs.push(at + ': needs a name');
    if (!['cave', 'ice'].includes(dungeon.theme)) errs.push(at + ': theme must be cave or ice');
    if (!(Number.isInteger(dungeon.minLevel) && dungeon.minLevel >= 1 && dungeon.minLevel <= 60)) {
      errs.push(at + ': minLevel must be 1-60');
    }
    const bounds = dungeon.bounds;
    if (
      !bounds ||
      ![bounds.minX, bounds.maxX, bounds.minZ, bounds.maxZ].every(fin) ||
      bounds.minX >= bounds.maxX ||
      bounds.minZ >= bounds.maxZ
    ) {
      errs.push(at + ': bad bounds');
      return;
    }
    if (bounds.maxX - bounds.minX > 420 || bounds.maxZ - bounds.minZ > 300) {
      errs.push(at + ': bigger than 420 × 300 m');
    }
    for (const [z, O] of [
      ['town', town],
      ...Object.entries(others),
      ...file.dungeons.filter(E => E !== dungeon && E?.bounds).map(dungeon => [dungeon.key, dungeon.bounds]),
    ]) {
      if (O && bounds.minX < O.maxX && bounds.maxX > O.minX && bounds.minZ < O.maxZ && bounds.maxZ > O.minZ) {
        errs.push(`${at}: its bounds overlap ${z}'s`);
      }
    }
    const inB = (x, z, m = 0) =>
      x - m >= bounds.minX && x + m <= bounds.maxX && z - m >= bounds.minZ && z + m <= bounds.maxZ;
    if (!Array.isArray(dungeon.rooms) || !Array.isArray(dungeon.tunnels) || !Array.isArray(dungeon.packs)) {
      errs.push(at + ': needs rooms, tunnels and packs');
      return;
    }
    dungeon.rooms.forEach((r, index) => {
      if (!r.id || !pt(r) || !(r.r > 0)) {
        errs.push(`${at}: room ${index + 1} needs id, x, z, r`);
      } else if (!inB(r.x, r.z, r.r)) errs.push(`${at}: room ${r.id} goes past the bounds`);
    });
    const rid = dungeon.rooms.map(r => r.id);
    if (new Set(rid).size !== rid.length) errs.push(at + ': two rooms share an id');
    for (const [list, name] of [
      [dungeon.tunnels, 'tunnel'],
      [dungeon.bridges || [], 'bridge'],
    ]) {
      list.forEach((t, index) => {
        if (![t.x1, t.z1, t.x2, t.z2].every(fin) || !(t.w > 0)) {
          errs.push(`${at}: ${name} ${index + 1} needs x1, z1, x2, z2, w`);
        } else if (!inB(t.x1, t.z1) || !inB(t.x2, t.z2)) {
          errs.push(`${at}: ${name} ${index + 1} goes past the bounds`);
        }
      });
    }
    (dungeon.polys || []).forEach((polygon, index) => {
      if (
        !Array.isArray(polygon.pts) ||
        polygon.pts.length < 3 ||
        !polygon.pts.every(point => point.length === 2 && point.every(fin))
      ) {
        errs.push(`${at}: area ${index + 1} needs three or more points`);
      } else if (!polygon.pts.every(point => inB(point[0], point[1]))) {
        errs.push(`${at}: area ${index + 1} goes past the bounds`);
      }
    });
    (dungeon.holes || []).forEach((hole, index) => {
      if (
        hole.pts
          ? !(hole.pts.length >= 3 && hole.pts.every(point => point.length === 2 && point.every(fin)))
          : !(pt(hole) && hole.r > 0)
      ) {
        errs.push(`${at}: hole ${index + 1} is a circle (x, z, r) or three or more points`);
      }
    });
    for (const k of ['start', 'exit']) {
      if (!pt(dungeon[k])) {
        errs.push(`${at}: needs ${k}`);
      } else if (!inside(dungeon, dungeon[k].x, dungeon[k].z, 0.3)) {
        walkErrs.push(`${at}: its ${k} isn't on walkable ground`);
      }
    }
    for (const k of ['mouth', 'outside']) {
      if (!pt(dungeon[k])) {
        errs.push(`${at}: needs ${k}`);
      } else if (
        !(
          dungeon[k].x >= town.minX &&
          dungeon[k].x <= town.maxX &&
          dungeon[k].z >= town.minZ &&
          dungeon[k].z <= town.maxZ
        )
      ) {
        errs.push(`${at}: its ${k} must be on the main map`);
      }
    }
    if (!dungeon.boss || !pt(dungeon.boss) || !known.bosses.includes(dungeon.boss.kind)) {
      errs.push(`${at}: needs a boss (a boss kind, x, z)`);
    } else if (!inside(dungeon, dungeon.boss.x, dungeon.boss.z, 0.3)) {
      walkErrs.push(`${at}: its boss isn't on walkable ground`);
    }
    dungeon.packs.forEach((pack, index) => {
      if (!known.kinds.includes(pack.kind)) {
        errs.push(`${at}: pack ${index + 1} (${pack.kind}): unknown creature`);
      }
      if (
        !Array.isArray(pack.pts) ||
        !pack.pts.length ||
        !pack.pts.every(point => Array.isArray(point) && point.length === 2 && point.every(fin))
      ) {
        errs.push(`${at}: pack ${index + 1} needs points`);
      } else if (pack.pts.some(point => !inside(dungeon, point[0], point[1], 0))) {
        walkErrs.push(`${at}: pack ${index + 1} (${pack.kind}) has creatures off walkable ground`);
      }
    });
    (dungeon.chests || []).forEach((chest, index) => {
      if (!pt(chest) || (chest.kind && !known.chests.includes(chest.kind))) {
        errs.push(`${at}: chest ${index + 1} needs x, z (and a known kind)`);
      } else if (!inside(dungeon, chest.x, chest.z, 0.5)) {
        walkErrs.push(`${at}: chest ${index + 1} isn't on walkable ground`);
      }
    });
  });
  return [...errs, ...walkErrs];
}

// the affix pools file: every item type present, each a list of known affixes with no repeats
export function validateAffixes(file, types, affixes) {
  if (!file || typeof file !== 'object' || !file.pools || typeof file.pools !== 'object' || Array.isArray(file.pools)) {
    return ['pools is missing'];
  }
  const errs = [];
  for (const key of Object.keys(file.pools)) {
    if (!types.includes(key)) errs.push(`${key}: not an item type`);
  }
  for (const type of types) {
    const pool = file.pools[type];
    if (!Array.isArray(pool)) {
      errs.push(`${type}: missing`);
      continue;
    }
    for (const k of pool) {
      if (!affixes.includes(k)) errs.push(`${type}: unknown affix ${JSON.stringify(k)}`);
    }
    if (new Set(pool).size !== pool.length) errs.push(`${type}: an affix is listed twice`);
  }
  for (const key of Object.keys(file)) {
    if (key !== 'pools' && key !== 'note') errs.push(`${key}: unknown field`);
  }
  return errs;
}
