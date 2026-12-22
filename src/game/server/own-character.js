// What only you are told about your own character: life and gear for the windows, quests, the dungeon's objective.
import { log } from '../../ui/chat.js';
import { refreshArmsDesk } from '../../ui/npc-dialog.js';
import { renderQuestTracker } from '../../ui/quest-tracker.js';
import { rememberLevel } from '../entry/enter-game.js';
import { syncGather } from '../gathering.js';
import { showInvitation } from './social.js';
import { dungeonRun } from '../places/dungeon-run.js';
import { showLitWaystones } from '../townspeople/waystones.js';

const TREE_NOTE_TIME = 6000; // ms

let game; // src/main.js's shared state
let knownObjective = 'null'; // as JSON, to notice a change
let hasExplainedNewTree = false;

export function initOwnCharacter(sharedState) {
  game = sharedState;
}

// `character` holds what has changed; `full` marks the updates that carry quests and level as well.
export function updateOwnCharacter(character) {
  updateDungeonObjective(character.dg);
  if (character.treeReset) explainNewTree();
  if (character.treq) showInvitation(character.treq, 'trade');
  game.ui.update(character);
  if (character.flags) showLitWaystones(game.ui.state.me);
  if (!character.full) return;
  if (character.level) rememberLevel(character.level);
  // these read what ui.update has just stored
  renderQuestTracker();
  syncGather();
  game.journal.render();
  refreshArmsDesk();
}

function updateDungeonObjective(dungeon) {
  const objective = JSON.stringify(dungeon ?? null);
  if (objective === knownObjective) return;
  knownObjective = objective;
  const glacier = game.world.glacierObj;
  if (dungeon?.dk === 'glacier' && glacier) {
    glacier.set(dungeon, dungeonRun.isNew);
    dungeonRun.isNew = false;
  }
  if (dungeon) dungeonRun.phase = dungeon.ph;
  if (game.ui.state.me) game.ui.state.me.dg = dungeon;
  setTimeout(renderQuestTracker, 0);
}

// For a character saved with an older passive tree.
function explainNewTree() {
  if (hasExplainedNewTree) return;
  hasExplainedNewTree = true;
  const hint = 'every passive point is back: press P to spend them';
  game.toast(`The passive tree was rebuilt<br><small style="font-size:18px">${hint}</small>`, TREE_NOTE_TIME);
  log(
    'The passive tree was rebuilt: <b class="gold">all your passive points are back</b> to spend on the new tree (P).',
    'quest',
  );
}
