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

// The dungeons file (map editor phase 3, 15 Nov 2026): { dungeons: [...] }. Every dungeon needs a unique key, a theme,
// sound shapes inside its bounds, its start, exit and boss on walkable ground, packs of known creatures on walkable
// ground, and a door (mouth) and `outside` spot on the main map. Bounds may not overlap any other zone's (each dungeon
// has its own stretch of coordinates). The Hollow Deep and Frostfang Glacier can't be removed.
// known: { kinds, bosses, chests }; town: the main map's bounds; others: { zone: bounds } of the zones that aren't dungeons;
// inside(D, x, z, margin): the walkable test (shared/dshape.js insideDungeon)
export function validateDungeons(file, known, town, others, inside) {
  const errs = [], fin = v => typeof v === 'number' && Number.isFinite(v), pt = p => p && fin(p.x) && fin(p.z);
  if (!file || !Array.isArray(file.dungeons)) return ['not a dungeons file'];
  const keys = file.dungeons.map(d => d?.key);
  for (const k of ['cave', 'glacier']) if (!keys.includes(k)) errs.push(`the dungeon "${k}" can't be removed`);
  if (new Set(keys).size !== keys.length) errs.push('two dungeons share a key');
  const walkErrs = [];
  file.dungeons.forEach((D, i) => {
    const at = `dungeon ${D?.key || i + 1}`;
    if (!D || typeof D !== 'object') { errs.push(at + ': not a dungeon'); return; }
    if (!/^[a-z][a-z0-9_]{1,23}$/.test(D.key || '') || ['town', 'tavern'].includes(D.key)) errs.push(at + ': key must be 2-24 letters, digits or _ (and not town or tavern)');
    if (D.zone !== D.key) errs.push(at + ': zone must equal key');
    if (!D.name || typeof D.name !== 'string') errs.push(at + ': needs a name');
    if (!['cave', 'ice'].includes(D.theme)) errs.push(at + ': theme must be cave or ice');
    if (!(Number.isInteger(D.minLevel) && D.minLevel >= 1 && D.minLevel <= 60)) errs.push(at + ': minLevel must be 1-60');
    const B = D.bounds; if (!B || ![B.minX, B.maxX, B.minZ, B.maxZ].every(fin) || B.minX >= B.maxX || B.minZ >= B.maxZ) { errs.push(at + ': bad bounds'); return; }
    if (B.maxX - B.minX > 420 || B.maxZ - B.minZ > 300) errs.push(at + ': bigger than 420 × 300 m');
    for (const [z, O] of [['town', town], ...Object.entries(others), ...file.dungeons.filter(E => E !== D && E?.bounds).map(E => [E.key, E.bounds])])
      if (O && B.minX < O.maxX && B.maxX > O.minX && B.minZ < O.maxZ && B.maxZ > O.minZ) errs.push(`${at}: its bounds overlap ${z}'s`);
    const inB = (x, z, m = 0) => x - m >= B.minX && x + m <= B.maxX && z - m >= B.minZ && z + m <= B.maxZ;
    if (!Array.isArray(D.rooms) || !Array.isArray(D.tunnels) || !Array.isArray(D.packs)) { errs.push(at + ': needs rooms, tunnels and packs'); return; }
    D.rooms.forEach((r, j) => { if (!r.id || !pt(r) || !(r.r > 0)) errs.push(`${at}: room ${j + 1} needs id, x, z, r`); else if (!inB(r.x, r.z, r.r)) errs.push(`${at}: room ${r.id} goes past the bounds`); });
    const rid = D.rooms.map(r => r.id); if (new Set(rid).size !== rid.length) errs.push(at + ': two rooms share an id');
    for (const [list, name] of [[D.tunnels, 'tunnel'], [D.bridges || [], 'bridge']]) list.forEach((t, j) => {
      if (![t.x1, t.z1, t.x2, t.z2].every(fin) || !(t.w > 0)) errs.push(`${at}: ${name} ${j + 1} needs x1, z1, x2, z2, w`); else if (!inB(t.x1, t.z1) || !inB(t.x2, t.z2)) errs.push(`${at}: ${name} ${j + 1} goes past the bounds`); });
    (D.polys || []).forEach((p, j) => { if (!Array.isArray(p.pts) || p.pts.length < 3 || !p.pts.every(q => q.length === 2 && q.every(fin))) errs.push(`${at}: area ${j + 1} needs three or more points`); else if (!p.pts.every(q => inB(q[0], q[1]))) errs.push(`${at}: area ${j + 1} goes past the bounds`); });
    (D.holes || []).forEach((h, j) => { if (h.pts ? !(h.pts.length >= 3 && h.pts.every(q => q.length === 2 && q.every(fin))) : !(pt(h) && h.r > 0)) errs.push(`${at}: hole ${j + 1} is a circle (x, z, r) or three or more points`); });
    for (const k of ['start', 'exit']) if (!pt(D[k])) errs.push(`${at}: needs ${k}`); else if (!inside(D, D[k].x, D[k].z, 0.3)) walkErrs.push(`${at}: its ${k} isn't on walkable ground`);
    for (const k of ['mouth', 'outside']) if (!pt(D[k])) errs.push(`${at}: needs ${k}`); else if (!(D[k].x >= town.minX && D[k].x <= town.maxX && D[k].z >= town.minZ && D[k].z <= town.maxZ)) errs.push(`${at}: its ${k} must be on the main map`);
    if (!D.boss || !pt(D.boss) || !known.bosses.includes(D.boss.kind)) errs.push(`${at}: needs a boss (a boss kind, x, z)`); else if (!inside(D, D.boss.x, D.boss.z, 0.3)) walkErrs.push(`${at}: its boss isn't on walkable ground`);
    D.packs.forEach((P, j) => { if (!known.kinds.includes(P.kind)) errs.push(`${at}: pack ${j + 1} (${P.kind}): unknown creature`);
      if (!Array.isArray(P.pts) || !P.pts.length || !P.pts.every(q => Array.isArray(q) && q.length === 2 && q.every(fin))) errs.push(`${at}: pack ${j + 1} needs points`);
      else if (P.pts.some(q => !inside(D, q[0], q[1], 0))) walkErrs.push(`${at}: pack ${j + 1} (${P.kind}) has creatures off walkable ground`); });
    (D.chests || []).forEach((c, j) => { if (!pt(c) || (c.kind && !known.chests.includes(c.kind))) errs.push(`${at}: chest ${j + 1} needs x, z (and a known kind)`); else if (!inside(D, c.x, c.z, 0.5)) walkErrs.push(`${at}: chest ${j + 1} isn't on walkable ground`); });
  });
  return [...errs, ...walkErrs];
}

// the affix pools file (17 Nov 2026): every item type present, each a list of known affixes with no repeats
export function validateAffixes(file, types, affixes) {
  if (!file || typeof file !== 'object' || !file.pools || typeof file.pools !== 'object' || Array.isArray(file.pools)) return ['pools is missing'];
  const errs = [];
  for (const t of Object.keys(file.pools)) if (!types.includes(t)) errs.push(`${t}: not an item type`);
  for (const t of types) {
    const l = file.pools[t];
    if (!Array.isArray(l)) { errs.push(`${t}: missing`); continue; }
    for (const k of l) if (!affixes.includes(k)) errs.push(`${t}: unknown affix ${JSON.stringify(k)}`);
    if (new Set(l).size !== l.length) errs.push(`${t}: an affix is listed twice`);
  }
  for (const k of Object.keys(file)) if (k !== 'pools' && k !== 'note') errs.push(`${k}: unknown field`);
  return errs;
}
