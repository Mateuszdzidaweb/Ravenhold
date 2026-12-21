// The map files' layout: pretty-printed with one entry per line and keys in a fixed order, so a change to one prop is a
// one-line git diff. Pure (no fs): used by tools/map-export.mjs, the editor's save endpoint and the editor.
const FIRST = [
  'id',
  'type',
  'kind',
  'zone',
  'name',
  'x',
  'z',
  'cx',
  'cz',
  'x1',
  'z1',
  'x2',
  'z2',
  'w',
  'd',
  'r',
  'rot',
  's',
  'shape',
  'lvl',
  'pack',
  'grown',
  'minX',
  'maxX',
  'minZ',
  'maxZ',
  'pts',
];

export function orderKeys(o) {
  if (Array.isArray(o)) return o.map(orderKeys);
  if (!o || typeof o !== 'object') return o;
  const keys = Object.keys(o);
  const out = {};
  for (const k of FIRST) {
    if (k in o) out[k] = orderKeys(o[k]);
  }
  for (const key of keys.filter(key => !FIRST.includes(key)).sort()) {
    out[key] = orderKeys(o[key]);
  }
  return out;
}

// the lists, in this order; each entry on one line
export const MAP_LISTS = [
  'buildings',
  'props',
  'decor',
  'streets',
  'dirtPaths',
  'regions',
  'chestSpots',
  'enemySpawns',
];

export function formatMap(map) {
  const head = Object.keys(map).filter(key => !MAP_LISTS.includes(key));
  const parts = [];
  for (const k of head) {
    parts.push(`  ${JSON.stringify(k)}: ${JSON.stringify(orderKeys(map[k]))}`);
  }
  for (const mapList of MAP_LISTS) {
    if (map[mapList]) {
      parts.push(
        `  ${JSON.stringify(mapList)}: [\n${map[mapList]
          .map(e => '    ' + JSON.stringify(orderKeys(e)))
          .join(',\n')}\n  ]`,
      );
    }
  }
  return '{\n' + parts.join(',\n') + '\n}\n';
}

// the dungeons file (phase 3): { version, note, dungeons: [ ... ] }. Each dungeon: its plain fields one per line, then
// each list (rooms, tunnels, packs, ...) with one entry per line.
export const DUNGEON_LISTS = [
  'rooms',
  'tunnels',
  'polys',
  'holes',
  'bridges',
  'packs',
  'chests',
  'braziers',
  'gates',
  'minis',
  'hallBraziers',
];

export function formatDungeons(file) {
  const one = d => {
    const parts = [];
    for (const key of Object.keys(d)) {
      if (!DUNGEON_LISTS.includes(key)) {
        parts.push(`      ${JSON.stringify(key)}: ${JSON.stringify(orderKeys(d[key]))}`);
      }
    }
    for (const dungeonList of DUNGEON_LISTS) {
      if (Array.isArray(d[dungeonList])) {
        parts.push(
          `      ${JSON.stringify(dungeonList)}: [${
            d[dungeonList].length
              ? '\n' + d[dungeonList].map(e => '        ' + JSON.stringify(orderKeys(e))).join(',\n') + '\n      '
              : ''
          }]`,
        );
      }
    }
    return '    {\n' + parts.join(',\n') + '\n    }';
  };
  const head = Object.keys(file)
    .filter(key => key !== 'dungeons')
    .map(key => `  ${JSON.stringify(key)}: ${JSON.stringify(file[key])}`);
  return '{\n' + [...head, `  "dungeons": [\n${file.dungeons.map(one).join(',\n')}\n  ]`].join(',\n') + '\n}\n';
}

// the affix pools file (/editor/affixes): { note, pools: { itemType: [affix keys] } }, one item type per line
export function formatAffixes(file) {
  const head = Object.keys(file)
    .filter(key => key !== 'pools')
    .map(key => `  ${JSON.stringify(key)}: ${JSON.stringify(file[key])}`);
  const pools = Object.entries(file.pools)
    .map(([t, l]) => `    ${JSON.stringify(t)}: ${JSON.stringify(l)}`)
    .join(',\n');
  return '{\n' + [...head, `  "pools": {\n${pools}\n  }`].join(',\n') + '\n}\n';
}
