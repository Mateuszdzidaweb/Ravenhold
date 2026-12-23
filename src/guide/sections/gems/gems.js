// Gem sockets and skill gems.
import { GEMS, GRADE_CAP } from '../../../../shared/gems.js';
import { box, columns } from '../../html.js';
import { buildingAdvice, playingAdvice } from './gem-advice.js';
import { gemCard, setAsideGems } from './gem-cards.js';
import { gemsBySkill } from './gem-fits.js';
import { gemSources } from './gem-sources.js';
import { GEMS_ASIDE, GEMS_IN_PLAY, gemsOfFamily } from './gem-lists.js';

const SOCKETS =
  "A skill can hold up to <b>two gems</b>, each changing what it does or how it is used. First it needs sockets: a <b>Gem Socket I</b> opens a skill's first socket and a <b>Gem Socket II</b> its second (it needs the first). Open <b>Skills (K)</b>: under a learned skill sit its two sockets; click a locked one to open it with a socket from your bag, click an empty one to choose a gem from your bag, and click a gem to take it out again (it goes back to your bag, free). A gem kind goes into a skill once, but the same kind may sit in different skills.<br>";

const GRADES =
  GRADE_CAP > 1
    ? "Gems come in three grades, <b>I, II and III</b>, found at higher levels (and a grade up from guardians and bosses): the same effect, about one and a half and twice as strong. They sell for 120, 400 and 1,200 gold and can't be salvaged."
    : "<b>For now every gem is grade I</b>: the grades II and III (the same effect, about one and a half and twice as strong) come later. A gem sells for 120 gold and can't be salvaged.";

function gemsForNow() {
  if (!GEMS_ASIDE.length) return '';
  const count = family => gemsOfFamily(family).length;
  return ` <b>For now ${GEMS_IN_PLAY.length} gems are in the game</b>: ${count('sig')} signature gems, each made for one skill (Cascade for two, a different thing on each; Beacon for the four buffs), ${count('arrow')} arrow gems for any skill that shoots arrows at enemies, ${count('react')} reaction gems, one for each element, for every skill of that element that hits enemies, and ${count('might')} might gems for any of the warrior's attacks; the general gems are set aside, and one you still hold does nothing.`;
}

const RESET = '<p>Sockets stay on a skill when you reset the tree; the gems come back to your bag.</p>';

export const gems = {
  id: 'gems',
  name: 'Gems',
  title: 'Gem sockets and skill gems',
  intro: SOCKETS + GRADES + gemsForNow(),
  body:
    `<div class="sgrid">${GEMS_IN_PLAY.map(id => gemCard(id, GEMS[id])).join('')}</div>` +
    gemsBySkill() +
    setAsideGems() +
    columns(
      box('Where they drop', gemSources()),
      box('Building with gems', buildingAdvice() + RESET + playingAdvice()),
    ),
};
