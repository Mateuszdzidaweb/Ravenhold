// What a character has done, counted over its whole life: shown in the statistics (src/ui/standings.js) and kept in
// its save. Monsters killed is the older `player.kills`, saved beside this record.

const COUNTS = ['elites', 'bosses', 'chests', 'stones', 'dungeons', 'deaths'];
const HIGHEST_COUNT = 1e9;

export function newRecord() {
  return Object.fromEntries(COUNTS.map(count => [count, 0]));
}

export function addToRecord(player, count) {
  player.record[count]++;
  player.dirty = true;
}

// Rift Stones and the pillars in the glacier take damage like creatures, but they are not monsters.
export function isMonster(creature) {
  return !creature.def.still;
}

export function recordKill(player, creature) {
  if (!isMonster(creature)) return;
  player.kills++;
  if (creature.def.boss) {
    addToRecord(player, 'bosses');
  } else if (creature.def.elite) addToRecord(player, 'elites');
}

// A saved record may be damaged, or from before a count existed: whatever is not a usable number starts at 0.
// `clears` counted the clears of some dungeons before there was a record.
export function restoreRecord(saved, clears = {}) {
  const record = newRecord();
  if (!saved || typeof saved !== 'object') {
    record.dungeons = Object.values(clears).reduce((total, times) => total + times, 0);
    return record;
  }

  for (const count of COUNTS) {
    if (!Number.isFinite(saved[count])) continue;
    record[count] = Math.max(0, Math.min(HIGHEST_COUNT, Math.floor(saved[count])));
  }
  return record;
}
