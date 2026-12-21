// The rows the quest tracker shows inside a dungeon, from what the server says of it (`dungeonState`, the player's
// `dg`): ph the phase, k of n creatures killed; for Frostfang Glacier also br the braziers lit, open the doors opened,
// ru the Frost Runes held, mini the guardians beaten, bp the boss's phase and ba his ice armour.
import { CAVE, DUNGEONS, GLACIER } from '../../shared/dungeon.js';
import { ENEMY } from '../../shared/sim.js';

const DEFAULT_BRAZIERS = 3;

export function dungeonRows(dungeonState) {
  if (!dungeonState) return [];
  return dungeonState.dk === 'glacier' ? glacierRows(dungeonState) : [clearingRow(dungeonState)];
}

function glacierRows(state) {
  if (state.ph === 'done') {
    return [
      {
        title: GLACIER.name,
        task: 'The glacier is quiet',
        count: '✓',
        hint: 'Take the treasure, then step into the golden portal where he fell (or leave by the Ice Gate).',
        done: true,
      },
    ];
  }
  const openDoors = state.open || [];
  const isIceWallOpen = openDoors.includes('icewall');
  const rows = isIceWallOpen ? [] : [brazierRow(state)];
  rows.push(openDoors.includes('colossus') ? colossusRow(state) : runeRow(state, isIceWallOpen));
  return rows;
}

function brazierRow(state) {
  const braziers = state.br || [];
  return {
    title: GLACIER.name,
    task: 'Light the braziers',
    count: `${braziers.filter(Boolean).length}/${braziers.length || DEFAULT_BRAZIERS}`,
    hint: 'Press F beside one, or hit it with a fire skill. Together they melt the Ice Wall.',
  };
}

// The dungeon's name stands over the first row only.
function runeRow(state, isFirstRow) {
  const guardiansLeft = GLACIER.minis.filter(guardian => !state.mini?.[guardian.id]);
  const guardianNames = guardiansLeft.map(({ kind, where }) => {
    return `${ENEMY[kind].name.replace(/^The /, 'the ')} (${where})`;
  });
  return {
    title: isFirstRow ? GLACIER.name : '',
    task: 'Frost Runes',
    count: `${state.ru || 0}/${GLACIER.minis.length}`,
    hint: guardiansLeft.length
      ? `Guardians: ${guardianNames.join(', ')}.`
      : 'Pick up the Frost Runes the guardians dropped.',
  };
}

function colossusRow(state) {
  return { title: GLACIER.name, task: 'Defeat the Glacial Colossus', count: '', hint: colossusHint(state) };
}

function colossusHint({ bp: phase, ba: hasIceArmour }) {
  if (!phase) return 'The Colossus Seal is broken. He waits in his hall, north-east.';
  if (phase === 1) return 'Step out of the red circles: icicles fall.';
  if (phase !== 2) return 'Whiteout: keep moving, and kill the golems that come.';
  return hasIceArmour
    ? 'Ice armour: lead him past one of the burning braziers in his hall.'
    : 'His armour is broken: hit him hard before it forms again.';
}

// Every other dungeon: kill what lives there, then its boss.
function clearingRow(state) {
  const dungeon = DUNGEONS[state.dk] || CAVE;
  const isCave = dungeon.theme !== 'ice';
  const row = { title: dungeon.name, done: state.ph === 'done' };
  if (state.ph === 'clear') {
    const task = isCave ? 'Kill all the monsters in the cave' : 'Kill every creature here';
    return { ...row, task, count: `${state.k}/${state.n}`, hint: '' };
  }
  if (state.ph === 'boss') {
    const boss = ENEMY[dungeon.boss?.kind]?.name || 'the boss';
    return { ...row, task: `Defeat ${boss}`, count: '', hint: 'He waits in the deepest chamber.' };
  }
  const place = dungeon.key === 'cave' ? 'The cave' : dungeon.name;
  const wayOut = isCave ? 'cave mouth' : 'way you came in';
  const hint = `Take the treasure, then step into the golden portal where he fell (or leave by the ${wayOut}).`;
  return { ...row, task: `${place} is cleared`, count: '✓', hint };
}
