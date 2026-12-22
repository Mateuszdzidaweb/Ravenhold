// The quest journal (src/ui/quest-journal.js), connected to the game. It opens with J, from the quest tracker under the
// minimap, or from the Quests button (src/ui/menu-buttons.js).
import { reportControlUsed } from '../game/tutorial.js';
import { icon } from './game-ui.js';
import { createQuestJournal } from './quest-journal.js';
import { getTracked, setTracked } from './quest-tracker.js';

export function createJournalWindow(game) {
  const journal = createQuestJournal({
    player: () => game.meQ(),
    potionIcon: icon,
    onShowMap: () => game.worldMap.open(),
    tracked: getTracked,
    onTrack: setTracked,
  });
  return {
    ...journal,
    open(questId) {
      journal.open(questId);
      reportControlUsed('journal');
    },
    toggle() {
      journal.toggle();
      if (journal.isOpen()) reportControlUsed('journal');
    },
  };
}
