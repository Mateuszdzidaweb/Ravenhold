// The map files' layout (15 Nov 2026): pretty-printed with one entry per line and keys in a fixed order, so a change to
// one prop is a one-line git diff. Pure (no fs): used by tools/map-export.mjs, the editor's save endpoint and the editor.
const FIRST = ['id', 'type', 'kind', 'zone', 'name', 'x', 'z', 'cx', 'cz', 'w', 'd', 'r', 'rot', 's', 'shape', 'lvl', 'pack', 'grown', 'minX', 'maxX', 'minZ', 'maxZ', 'pts'];
export function orderKeys(o) {
  if (Array.isArray(o)) return o.map(orderKeys);
  if (!o || typeof o !== 'object') return o;
  const keys = Object.keys(o), out = {};
  for (const k of FIRST) if (k in o) out[k] = orderKeys(o[k]);
  for (const k of keys.filter(k => !FIRST.includes(k)).sort()) out[k] = orderKeys(o[k]);
  return out;
}
// the lists, in this order; each entry on one line
export const MAP_LISTS = ['buildings', 'props', 'decor', 'streets', 'dirtPaths', 'regions', 'chestSpots', 'enemySpawns'];
export function formatMap(map) {
  const head = Object.keys(map).filter(k => !MAP_LISTS.includes(k)), parts = [];
  for (const k of head) parts.push(`  ${JSON.stringify(k)}: ${JSON.stringify(orderKeys(map[k]))}`);
  for (const k of MAP_LISTS) if (map[k]) parts.push(`  ${JSON.stringify(k)}: [\n${map[k].map(e => '    ' + JSON.stringify(orderKeys(e))).join(',\n')}\n  ]`);
  return '{\n' + parts.join(',\n') + '\n}\n';
}
