// The list on the left of the Dark fantasy journal. The main story comes apart from the side missions.
import { MAIN, QUESTS, nextMain, questState, stepGoal, stepOf } from '../../../../shared/quests.js';
import { npc as getNpcName } from '../../../../tools/quest-text.mjs';
import { esc } from '../../game-ui/dom.js';
import { getCount, groupByState } from '../progress.js';
import { PIN, TRIANGLE } from './icons.js';
import { isCounted } from './objectives.js';

// `main`: the story's mission now, under way or on offer. `side` are under way, and `offer` can be taken.
export function groupForList(player) {
  const { active, offer, done } = groupByState(player);
  const isMain = id => QUESTS[id].main;
  const isSide = id => !isMain(id);
  return {
    main: [...active, ...offer].filter(isMain).sort((a, b) => MAIN.indexOf(a) - MAIN.indexOf(b)),
    side: active.filter(isSide),
    offer: offer.filter(isSide),
    done,
  };
}

// `view`: { selected, tracked, search: in lower case, isFolded: by section }. A search looks into the folded ones too.
export function listHtml(player, { main, side, offer, done }, view) {
  const rows = ids => ids.map(id => rowHtml(player, id, view)).join('');
  const matching = ids => ids.filter(id => QUESTS[id].title.toLowerCase().includes(view.search));
  const section = (title, ids) => {
    const found = matching(ids);
    return `<h4 class=" open" data-fold=""><span>${title} · ${found.length}</span><i></i></h4>${rows(found)}`;
  };
  const foldingSection = (key, title, ids) => {
    const found = matching(ids);
    const isOpen = Boolean(view.search) || !view.isFolded[key];
    return `<h4 class="fold${isOpen ? ' open' : ''}" data-fold="${key}">${TRIANGLE}
      <span>${title} · ${found.length}</span><i></i></h4>${isOpen ? rows(found) : ''}`;
  };
  return [
    section('Main story', main),
    main.length || view.search ? '' : nextInStoryHtml(player),
    section('Side missions', side),
    foldingSection('offer', 'Side missions available', offer),
    foldingSection('done', 'Completed', done),
  ].join('');
}

// While you are below the next mission's level: which it is, and where the last one sent you.
function nextInStoryHtml(player) {
  const next = QUESTS[nextMain(player)];
  if (!next) return '';
  const last = QUESTS[MAIN.findLast(id => player.quests?.[id])];
  return `<p class="jr2-none jr2-next"><b>Next in the story: ${esc(next.title)}</b> · level ${next.level}
    ${last?.next ? `<br>${esc(last.next)}` : ''}</p>`;
}

function rowHtml(player, id, { selected, tracked }) {
  const { title, main } = QUESTS[id];
  const isSelected = id === selected;
  const classes = ['jr2-q', questState(player, id), main ? 'main' : 'side'];
  if (isSelected) classes.push('on');
  const trackedMark = id === tracked ? `<em class="jr2-trk" title="Tracked">${PIN}</em>` : '';
  return `<button class="${classes.join(' ')}" data-q="${id}"><i class="jr2-pin">${isSelected ? PIN : ''}</i>
    <span><b>${esc(title)}${trackedMark}</b><small>${getNote(player, id)}</small></span></button>`;
}

function getNote(player, id) {
  const { auto, from, level } = QUESTS[id];
  const state = questState(player, id);
  if (state === 'done') return 'Completed';
  if (state === 'ready') return '<em class="ok">Ready to turn in</em>';
  if (state === 'offer') return auto ? 'Starts by itself' : `${esc(getNpcName(from))} · level ${level}`;
  const step = stepOf(player, id);
  return esc(step.text) + (isCounted(step) ? ` · ${getCount(player, id, step)} / ${stepGoal(step)}` : '');
}
