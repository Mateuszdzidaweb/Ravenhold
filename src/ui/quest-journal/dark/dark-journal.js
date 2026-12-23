// Dark fantasy's quest journal: the main story, the side missions and what is completed on the left, with a search box;
// the chosen quest on the right (quest-page.js). You can drag it anywhere by its header.
import { ACT1 } from '../../../../shared/quests.js';
import { makeMovable, placeMovable } from '../../movable.js';
import { pickQuest } from '../progress.js';
import { SEARCH } from './icons.js';
import { groupForList, listHtml } from './quest-list.js';
import { questPageHtml } from './quest-page.js';

const PLACE_KEY = 'rh-jrpos';
const LEAST_VISIBLE_HEIGHT = 60; // px that stay on screen

const FRAME_HTML = `<div class="jr-frame">
  <div class="jr2-head" title="Drag to move · double-click to put it back in the middle">
    <img class="jr2-crest" src="/img/quests/journal.webp" alt=""><b>Quest Journal</b><i class="jr2-sep"></i>
    <span class="jr2-count"></span><span class="jr2-bar"><u></u></span>
    <button class="jr-x" title="Close (J or Esc)">✕</button></div>
  <div class="jr2-body">
    <div class="jr2-side">
      <label class="jr2-search">${SEARCH}<input type="text" placeholder="Search quests…" spellcheck="false"></label>
      <div class="jr2-list"></div></div>
    <div class="jr2-detail"></div></div></div>`;

export function createDarkJournal({ element, player: getPlayer, drawIcon, onShowMap, tracked: getTracked, onTrack }) {
  element.className = 'jr2';
  element.innerHTML = FRAME_HTML;
  const isFolded = { offer: false, done: true }; // by the list's sections
  let selected = null;
  let search = '';

  function render() {
    const player = getPlayer();
    const groups = groupForList(player);
    const { main, side, offer, done } = groups;
    selected = pickQuest(player, selected, [main, side, offer], done);
    const view = { selected, tracked: getTracked(), search, isFolded };
    element.querySelector('.jr2-count').textContent = `${done.length} / ${ACT1.length} completed`;
    element.querySelector('.jr2-bar u').style.width = `${((done.length / ACT1.length) * 100).toFixed(1)}%`;
    element.querySelector('.jr2-list').innerHTML = listHtml(player, groups, view);
    element.querySelector('.jr2-detail').innerHTML = selected
      ? questPageHtml(player, selected, { drawIcon, isTracked: view.tracked === selected })
      : '<p class="jr2-none">No quests yet.</p>';
  }

  const searchBox = element.querySelector('.jr2-search input');
  searchBox.addEventListener('input', () => {
    search = searchBox.value.trim().toLowerCase();
    render();
  });
  searchBox.addEventListener('keydown', event => {
    event.stopPropagation(); // typing isn't the game's keys
    if (event.key === 'Escape') searchBox.blur();
  });
  const { place, endsDrag } = makeJournalMovable(element);

  return {
    render,
    place,
    endsDrag,
    select(id) {
      selected = id;
    },
    click(target, close) {
      const section = target.closest('[data-fold]')?.dataset.fold;
      if (section) {
        isFolded[section] = !isFolded[section];
        render();
      } else if (target.closest('.jr2-map')) {
        close();
        onShowMap(selected);
      } else if (target.closest('.jr2-track')) {
        onTrack(getTracked() === selected ? null : selected);
        render();
      }
    },
  };
}

// Where you leave it is remembered in this browser.
function makeJournalMovable(element) {
  const frame = element.querySelector('.jr-frame');
  let saved = loadPlace();
  let wasDragged = false;
  const place = () => placeMovable(frame, saved, LEAST_VISIBLE_HEIGHT);
  makeMovable(frame, element.querySelector('.jr2-head'), {
    leastVisibleHeight: LEAST_VISIBLE_HEIGHT,
    save(newPlace) {
      saved = newPlace;
      savePlace(newPlace);
    },
    onDrop(isDrag) {
      wasDragged = isDrag;
    },
  });
  return {
    place,
    // Whether a click is only the end of a drag: let go over the dark backdrop, it would close the journal.
    endsDrag() {
      const isEnd = wasDragged;
      wasDragged = false;
      return isEnd;
    },
  };
}

function loadPlace() {
  try {
    return JSON.parse(localStorage.getItem(PLACE_KEY) || 'null');
  } catch {
    return null;
  }
}

function savePlace(place) {
  try {
    if (place) localStorage.setItem(PLACE_KEY, JSON.stringify(place));
    else localStorage.removeItem(PLACE_KEY);
  } catch {
    // storage is blocked: the place holds until the page is closed
  }
}
