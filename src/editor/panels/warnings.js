// The list of warnings. Those about items as they are in the saved map are kept apart: they are not this edit's.
import { findDungeonProblems } from '../dungeon/problems.js';
import { findTownProblems } from '../town/problems.js';
import { getPlace } from '../town/items.js';

const CLOSE_UP = 12; // pixels per metre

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
    if (warning.part) {
      editor.dungeons.selection = [warning.part];
      editor.dungeons.show(warning.part);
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
