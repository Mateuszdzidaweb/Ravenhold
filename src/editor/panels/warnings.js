// The list of warnings. Those about items as they are in the saved map are kept apart: they are not this edit's.
import { findTownProblems } from '../town/problems.js';
import { getPlace } from '../town/items.js';

const CLOSE_UP = 12; // pixels per metre
const NEAR_DOOR = 10; // metres

export function createWarnings(editor) {
  const list = document.querySelector('#warns');
  const count = document.querySelector('#wcount');
  let warnings = [];
  let isSavedShown = false;

  function show() {
    const savedCount = warnings.filter(warning => warning.isSaved).length;
    const newCount = warnings.length - savedCount;
    count.textContent = `(${newCount} new${savedCount ? `, ${savedCount} already in the saved map` : ''})`;
    const rows = warnings.map(({ text, isBad, isSaved }, index) => {
      if (isSaved && !isSavedShown) return '';
      return `<div class="${isBad ? 'bad' : ''} ${isSaved ? 'old' : ''}" data-i="${index}">${text}</div>`;
    });
    const button = `<button class="more" id="w-old">${isSavedShown ? 'Hide' : 'Show'}
      the ${savedCount} in the saved map</button>`;
    list.innerHTML = [
      newCount ? '' : '<div class="ok">No problems with your changes.</div>',
      ...rows,
      savedCount ? button : '',
    ].join('');
    connect(savedCount);
  }

  function connect(savedCount) {
    if (savedCount) {
      list.querySelector('#w-old').onclick = () => {
        isSavedShown = !isSavedShown;
        show();
      };
    }
    for (const row of list.querySelectorAll('[data-i]')) {
      row.onclick = () => goTo(warnings[row.dataset.i]);
    }
  }

  function goTo(warning) {
    if (editor.mode === 'dungeon') {
      editor.dungeons.focus(warning.source);
    } else if (warning.item) {
      const { list: itemList, item } = warning;
      editor.selection = [{ list: itemList, item }];
      editor.centreOn(getPlace(itemList, item), CLOSE_UP);
    } else {
      return;
    }
    editor.refresh();
  }

  return {
    update() {
      editor.walkable.update();
      if (editor.mode === 'dungeon') {
        warnings = findDungeonProblems(editor);
      } else {
        const problems = findTownProblems(editor).map(problem => ({
          ...problem,
          isSaved: !!problem.item && editor.saving.isSaved(problem.list, problem.item),
        }));
        warnings = problems.sort((first, second) => first.isSaved - second.isSaved);
      }
      show();
    },
  };
}

// The dungeon builder's own (`source` is what it knows the problem by), and its door on the town map.
function findDungeonProblems({ dungeons, saving, map, walkable }) {
  const { mouth, outside } = dungeons.D();
  const problems = dungeons
    .checkAll(saving.findDungeonErrors)
    .map(source => ({ text: source.t, isBad: source.bad, source }));
  const isDoorOpen = [mouth, outside].every(({ x, z }) => walkable.getState(x, z) === 'open');
  if (!isDoorOpen) {
    const text = "Its door on the main map is blocked or can't be reached (Pick on the main map)";
    problems.unshift({ text, isBad: true, source: { t: text } });
  }
  const near = map.enemySpawns.filter(({ x, z }) => Math.hypot(x - mouth.x, z - mouth.z) < NEAR_DOOR).length;
  if (near) {
    const creatures = `${near} wild creature${near === 1 ? '' : 's'}`;
    const text = `${creatures} spawn within 10 m of its door on the main map: you'd come out into a fight`;
    problems.push({ text, isBad: false, source: { t: text } });
  }
  return problems;
}
