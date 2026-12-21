// The Esc menu (Dark fantasy): Esc with no window open brings up a small framed panel over the game.
//   Resume                 closes it (so do Esc and a click beside it)
//   Settings               volume and music, graphics preset, interface size and loot labels (moved here from the Help
//                          line: game-ui/hud-settings.js builds them into ui.settingsEl, the sound sliders come from src/main.js)
//   Leaderboard            the ranking and your statistics (standings.js)
// Guide the Item Guide (/guide: every item, affix, stone and potion) in a new tab, so the game keeps running
//   Back to dashboard      the front page's dashboard, to pick or make a character
//   Log out                the log-in page
// Leaving reloads the page (landing.leaveGame); the server saves the character when the connection closes. While the
// menu is open the game's other keys are ignored (src/main.js).
const LABELS = {
  '· Effects': 'Sound effects',
  Effects: 'Sound effects',
  '· Graphics': 'Graphics',
  '· UI size': 'Interface size',
  '· Loot': 'Loot labels',
  '· Names': 'Names',
};

const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path d="M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zm8.4 4.6l1.6 1.2-1.8 3.2-1.9-.7a7.6 7.6 0 01-1.7 1l-.3 2h-3.6l-.3-2a7.6 7.6 0 01-1.7-1l-1.9.7-1.8-3.2 1.6-1.2a7.5 7.5 0 010-2l-1.6-1.2 1.8-3.2 1.9.7a7.6 7.6 0 011.7-1l.3-2h3.6l.3 2a7.6 7.6 0 011.7 1l1.9-.7 1.8 3.2-1.6 1.2a7.5 7.5 0 010 2z" fill="currentColor"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M3 11.5L12 4l9 7.5V20a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1z" fill="currentColor"/></svg>',
  door: '<svg viewBox="0 0 24 24"><path d="M5 3h9v18H5zM15 7h2v10h-2z" fill="currentColor"/><path d="M17 12h5m-2-2.5L22.5 12 20 14.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="1" fill="#120e0a"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M4 4.5A1.5 1.5 0 015.5 3H11v17H5.5A1.5 1.5 0 004 21.5zM20 4.5A1.5 1.5 0 0018.5 3H13v17h5.5a1.5 1.5 0 011.5 1.5z" fill="currentColor"/></svg>',
  trophy:
    '<svg viewBox="0 0 24 24"><path d="M7 3h10v2h4v3a4 4 0 01-4.3 4A5 5 0 0113 15v3h3.5v3h-9v-3H11v-3a5 5 0 01-3.7-3A4 4 0 013 8V5h4zM5 7v1a2 2 0 002 2V7zm14 0h-2v3a2 2 0 002-2z" fill="currentColor"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

function prepareSettings(panel) {
  for (const [selector, title] of [
    ['.snd-ctl', 'Audio'],
    ['.gfx', 'Display'],
    ['.key-settings', 'Controls'],
  ]) {
    const row = panel.querySelector(selector);
    if (!row) continue;
    const heading = document.createElement('h3');
    heading.textContent = title;
    heading.className = 'settings-section';
    heading.style.order = getComputedStyle(row).order;
    row.before(heading);
  }
  for (const slider of panel.querySelectorAll('input[type=range]')) {
    const output = document.createElement('output');
    slider.setAttribute('aria-label', slider.previousElementSibling.textContent.replace('·', '').trim());
    slider.after(output);
    const update = () => {
      output.value = slider.value + '%';
      slider.style.setProperty('--volume', output.value);
    };
    slider.addEventListener('input', update);
    update();
  }
}

export function createEscMenu({ settingsEl, onLeaderboard, onLeave }) {
  const element = document.createElement('div');
  element.id = 'escmenu';
  element.innerHTML = `<div class="em-panel"><button class="em-x" data-a="resume" title="Close (Esc)">✕</button>
    <div class="em-main"><h2>Ravenhold</h2><p class="em-sub">Menu</p>
      <button data-a="resume">${ICON.play}Resume</button>
      <button data-a="settings">${ICON.gear}Settings</button>
      <button data-a="leaderboard" title="The ranking of this server and your statistics (L)">${ICON.trophy}Leaderboard</button>
      <button data-a="guide" title="Every item, affix, stone and potion (opens in a new tab)">${ICON.book}Guide</button>
      <button data-a="dash">${ICON.home}Back to dashboard</button>
      <button data-a="logout" class="em-out">${ICON.door}Log out</button>
      <p class="em-hint">Your character is saved when you leave.</p></div>
    <div class="em-set"><h2>Settings</h2><p class="em-sub">Changes are saved automatically in this browser.</p><div class="em-box"></div>
      <button data-a="back" class="em-back">${ICON.back}Back</button></div></div>`;
  document.body.appendChild(element);
  const box = element.querySelector('.em-box');
  if (settingsEl) {
    box.appendChild(settingsEl);
    prepareSettings(settingsEl);
  }
  const S = { open: false, view: 'main', busy: false };
  const show = v => {
    S.view = v;
    element.dataset.view = v;
    if (v === 'settings') {
      settingsEl?.querySelectorAll('em').forEach(element => {
        const t = element.textContent.trim();
        if (LABELS[t]) element.textContent = LABELS[t];
      });
    }
  };
  function open(on = !S.open) {
    S.open = on;
    element.classList.toggle('open', on);
    if (on) show('main');
  }
  element.addEventListener('click', event => {
    if (event.target === element) return open(false);
    const a = event.target.closest('[data-a]')?.dataset.a;
    if (!a || S.busy) return;
    if (a === 'resume') {
      open(false);
    } else if (a === 'settings') {
      show('settings');
    } else if (a === 'leaderboard') {
      open(false);
      onLeaderboard();
    } else if (a === 'guide') {
      window.open('/guide', '_blank', 'noopener');
    } else if (a === 'back') {
      show('main');
    } else if (a === 'dash' || a === 'logout') {
      S.busy = true;
      element.classList.add('leaving');
      event.target.closest('button').textContent = a === 'dash' ? 'Saving…' : 'Logging out…';
      onLeave(a);
    }
  });
  return {
    open: () => open(true),
    close: () => open(false),
    isOpen: () => S.open,
    back() {
      if (S.view === 'settings') show('main');
      else open(false);
    },
  }; // Esc: out of Settings first, then closed
}
