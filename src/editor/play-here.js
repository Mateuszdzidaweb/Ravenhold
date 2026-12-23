// "Play here": saves, then opens the game with you at the spot you clicked.
import { insideDungeon } from '../../shared/dshape.js';

const GAME_WINDOW = 'ravenhold-game';

// The game doesn't check where it puts you, so only open ground is offered.
const REFUSALS = {
  'off the map': 'That spot is off the map.',
  blocked: 'Something stands there: pick an open spot.',
  'cut off': "That spot can't be reached from the town: pick another.",
};

export function createPlayAt(editor) {
  async function open(address, message) {
    editor.placing = null;
    editor.refresh();
    if (!(await editor.saving.saveAll())) return;
    window.open(address, GAME_WINDOW);
    editor.showStatus(message);
  }

  function playInDungeon(spot, x, z) {
    const dungeon = editor.dungeons.current;
    if (!insideDungeon(dungeon, x, z, 0.4)) {
      editor.showStatus('That spot is in the rock: pick open ground.', 'err');
      return;
    }
    const { key, name, minLevel } = dungeon;
    const levelNote = minLevel > 1 ? ` (level ${minLevel}+: a lower character is turned away)` : '';
    open(`/?dg=${key}&tp=${spot}`, `Saved. The game opens in ${name}${levelNote}.`);
  }

  function playInTown(spot, x, z) {
    editor.walkable.update();
    const refusal = REFUSALS[editor.walkable.getState(x, z)];
    if (refusal) editor.showStatus(refusal, 'err');
    else open(`/?tp=${spot}`, 'Saved. The game opens with you at the spot.');
  }

  return (x, z) => {
    const spot = `${x.toFixed(1)},${z.toFixed(1)}`;
    if (editor.mode === 'dungeon') playInDungeon(spot, x, z);
    else playInTown(spot, x, z);
  };
}
