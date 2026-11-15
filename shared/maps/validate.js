// Checks a map before it's written (the editor's save endpoint, and the editor itself before it sends): every entry of a
// known type, with finite numbers, inside its zone. Returns a list of problems (empty: fine). Pure; 15 Nov 2026.
// `known`: { props: [types], decor: [types], kinds: [enemy kinds], chests: [chest kinds] }; `bounds`: { zone: {minX..} }
export function validateMap(m, known, bounds) {
  const errs = [], fin = v => typeof v === 'number' && Number.isFinite(v);
  const inZone = (zone, x, z) => { const b = bounds[zone]; return b && x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ; };
  const where = (list, i, e) => `${list}[${i}]${e?.type || e?.kind || e?.id ? ` (${e.type || e.kind || e.id})` : ''}`;
  if (!m || typeof m !== 'object') return ['not a map'];
  if (m.zone !== 'town') errs.push('zone must be "town"');
  for (const k of ['buildings', 'props', 'decor', 'streets', 'dirtPaths', 'regions', 'chestSpots', 'enemySpawns']) if (!Array.isArray(m[k])) errs.push(`${k} is missing`);
  if (errs.length) return errs;
  // NaN or Infinity anywhere
  const walk = (v, at) => { if (typeof v === 'number' && !Number.isFinite(v)) errs.push(`${at}: not a number`); else if (v && typeof v === 'object') for (const [k, w] of Object.entries(v)) walk(w, at + '.' + k); };
  walk(m, 'map');
  m.buildings.forEach((e, i) => { if (!e.id || !fin(e.cx) || !fin(e.cz) || !(e.w > 0) || !(e.d > 0)) errs.push(where('buildings', i, e) + ': needs id, cx, cz, w, d');
    else if (!inZone('town', e.cx, e.cz)) errs.push(where('buildings', i, e) + ': outside the town'); });
  m.props.forEach((e, i) => { if (!known.props.includes(e.type)) errs.push(where('props', i, e) + ': unknown type');
    if (!fin(e.x) || !fin(e.z) || !inZone(e.zone || 'town', e.x, e.z)) errs.push(where('props', i, e) + ': outside its zone');
    if (e.shape === 'c' ? !(e.r > 0) : e.shape === 'r' ? !(e.w > 0 && e.d > 0) : true) errs.push(where('props', i, e) + ': bad collision shape'); });
  m.decor.forEach((e, i) => { if (!known.decor.includes(e.type)) errs.push(where('decor', i, e) + ': unknown type');
    if (!fin(e.x) || !fin(e.z) || !inZone('town', e.x, e.z)) errs.push(where('decor', i, e) + ': outside the map'); if (e.s != null && !(e.s > 0)) errs.push(where('decor', i, e) + ': bad size'); });
  // roads (shared/roads.js): a width and two or more points on the map, no two in the same place in a row
  for (const k of ['streets', 'dirtPaths']) m[k].forEach((e, i) => { const at = where(k, i, e);
    if (!(e.w > 0 && e.w <= 30)) errs.push(at + ': width must be 0-30 m');
    if (!Array.isArray(e.pts) || e.pts.length < 2) { errs.push(at + ': needs two or more points'); return; }
    e.pts.forEach((p, j) => { if (!Array.isArray(p) || p.length !== 2 || !p.every(fin)) errs.push(`${at}: point ${j + 1} is not [x, z]`); else if (!inZone('town', p[0], p[1])) errs.push(`${at}: point ${j + 1} is off the map`);
      else if (j && e.pts[j - 1][0] === p[0] && e.pts[j - 1][1] === p[1]) errs.push(`${at}: points ${j} and ${j + 1} are the same`); }); });
  const streetIds = m.streets.map(e => e.id).filter(Boolean); if (new Set(streetIds).size !== streetIds.length) errs.push('two streets share an id');
  // regions: the world map names them and paints some by id; quests and creatures' levels look them up
  m.regions.forEach((e, i) => { const at = where('regions', i, e);
    if (!e.id || !e.name || !fin(e.x) || !fin(e.z) || !(e.r > 0)) errs.push(at + ': needs id, name, x, z, r');
    if (!['wolf', 'bear', 'raider'].includes(e.kind)) errs.push(at + ': kind must be wolf, bear or raider');
    if (!Array.isArray(e.lvl) || e.lvl.length !== 2 || !e.lvl.every(fin) || !(e.lvl[0] >= 1) || !(e.lvl[1] >= e.lvl[0])) errs.push(at + ': bad level range');
    if (fin(e.x) && fin(e.z) && !inZone('town', e.x, e.z)) errs.push(at + ': centre off the map'); });
  const regionIds = m.regions.map(e => e.id); if (new Set(regionIds).size !== regionIds.length) errs.push('two regions share an id');
  m.chestSpots.forEach((e, i) => { if (!known.chests.includes(e.kind)) errs.push(where('chestSpots', i, e) + ': unknown chest kind');
    if (!fin(e.x) || !fin(e.z) || !inZone('town', e.x, e.z)) errs.push(where('chestSpots', i, e) + ': outside the map'); });
  m.enemySpawns.forEach((e, i) => { if (!known.kinds.includes(e.kind)) errs.push(where('enemySpawns', i, e) + ': unknown creature');
    if (!fin(e.x) || !fin(e.z) || !inZone('town', e.x, e.z)) errs.push(where('enemySpawns', i, e) + ': outside the map');
    if (!Array.isArray(e.lvl) || e.lvl.length !== 2 || !(e.lvl[0] >= 1) || !(e.lvl[1] >= e.lvl[0])) errs.push(where('enemySpawns', i, e) + ': bad level range'); });
  return errs;
}
