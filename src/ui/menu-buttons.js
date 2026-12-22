// Ways to open the journal and the map with the mouse: two buttons in the game's menu, the quest tracker, and the
// minimap.

export function addMenuButtons({ journal, worldMap }, minimapCanvas) {
  makeClickable(document.getElementById('quest'), 'Open the quest journal (J)', () => journal.open());
  makeClickable(minimapCanvas, 'Open the map (M)', () => worldMap.open());
  addButton({ label: 'Quests', key: 'J', image: 'quests.webp', onClick: () => journal.toggle() });
  addButton({ label: 'Map', key: 'M', image: 'map.svg', onClick: () => worldMap.toggle() });
}

function makeClickable(element, title, onClick) {
  element.style.pointerEvents = 'auto';
  element.style.cursor = 'pointer';
  element.title = title;
  element.addEventListener('click', onClick);
}

// Dark fantasy has its menu beside the skill bar, with pictures; the other themes a plain one.
function addButton({ label, key, image, onClick }) {
  const darkMenu = document.querySelector('.hb-side');
  const menu = darkMenu || document.querySelector('.gmenu');
  if (!menu) return;
  const button = document.createElement('button');
  button.className = darkMenu ? 'hbm' : 'gmb';
  button.title = `${label} (${key})`;
  button.setAttribute('aria-keyshortcuts', key);
  const picture = darkMenu ? `<img class="hic" src="/img/hud/${image}" alt="" draggable="false">` : '';
  button.innerHTML = `${picture}<span>${label}</span><kbd>${key}</kbd>`;
  button.onclick = onClick;
  menu.insertBefore(button, menu.querySelector('.pvp') || menu.querySelector('.tp'));
}
