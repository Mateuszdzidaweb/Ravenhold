// The dashboard: the live figure and its numbers, the card with the Play button, the playtime and the current quest.
import { CLASSES } from '../../../../shared/skills.js';
import { getField } from '../dom.js';
import { drawTopBar } from '../frame.js';
import { CLASS_ICONS, ICONS, STAT_PICTURES } from '../icons.js';
import { playCurrent } from '../play.js';
import { getCharacters, getCurrent, getSummary } from '../roster.js';
import { escapeHtml, formatNumber, getClassName } from '../text.js';
import { wireTips } from './dashboard-tips.js';
import { drawPlaytime } from './playtime.js';

const PLACES = { town: 'Lower Town', tavern: 'The Drowned Raven', home: 'Your House', cave: 'The Hollow Deep' };
const HINTS = {
  Life: 'Maximum life. At zero life, your character falls.',
  Mana: 'Maximum mana available for skills.',
  XP: 'Experience towards the next level.',
  Damage: 'The damage range of a normal attack.',
  Armour: 'Reduces incoming physical damage.',
  'Crit chance': 'Chance for a hit to deal extra damage.',
  Strength: 'Increases melee damage, armour and life.',
  Dexterity: 'Improves ranged damage, attack speed and critical chance.',
  Intelligence: 'Increases elemental damage, mana and mana regeneration.',
};
const NO_PLAYTIME = { total: 0, days: {}, last: 0 };

export const DASHBOARD = {
  draw(landing) {
    const character = getCurrent(landing);
    const summary = character && getSummary(landing, character);
    const welcome = character ? `Welcome back, ${escapeHtml(character.name)}` : 'Welcome to Ravenhold';
    return `${drawTopBar(landing)}<main class="db">
      <header class="db-banner"><h1>${welcome}</h1></header>
      <div class="db-mid">
        <div class="db-portrait" id="ldPortrait">${character ? TURN_SIGN : NO_FIGURE}</div>
        <div class="db-stats">${character ? drawCharacter(character, summary) : drawNobody(landing)}</div>
        ${drawReturnCard(landing, character, summary)}
      </div>
      <div class="db-low">
        <section class="db-time"><h3>${ICONS.hourglass}<span>Playtime</span></h3>
          ${drawPlaytime(summary?.play || NO_PLAYTIME, landing.hasServer)}</section>
        <section class="db-quest"><h3>${ICONS.scroll}<span>Current quest</span></h3>
          ${drawQuest(landing, character, summary)}
          <button class="db-journal" data-modal="journal">Open journal ${ICONS.arrow}</button></section>
      </div>
      <div id="db-tip" role="tooltip" hidden></div>
    </main>`;
  },

  wire(landing) {
    const { root } = landing;
    wireTips(root.querySelector('.db'));
    getField(root, 'ldPlay').onclick = () => {
      if (getCurrent(landing)) playCurrent(landing);
      else landing.show('new');
    };
    const picker = getField(root, 'ldPick');
    if (!picker) return;
    picker.onchange = () => {
      landing.chosenId = picker.value;
      landing.render();
    };
  },

  // The game has loaded a little more.
  refresh(landing) {
    getField(landing.root, 'ldPlay').disabled = landing.isStarting || !landing.isReady();
    getField(landing.root, 'ldPlayMsg').textContent = landing.status().msg;
  },
};

const TURN_SIGN = `<span class="turn">${ICONS.turnLeft}${ICONS.turnRight}</span>`;
const NO_FIGURE = `<div class="cls-icon">${ICONS.raven}</div><span class="hint">No character yet</span>`;

function drawNobody({ isGuest }) {
  const where = isGuest
    ? 'As a guest the character is kept in this browser; an account keeps them on any device.'
    : 'An account holds up to 8 characters.';
  return `<h2 class="db-empty">No one has walked through the gate yet.</h2>
    <p class="db-note">Choose Warrior or Archer, give them a name, and enter the town. ${where}</p>`;
}

function drawCharacter({ name, cls, level }, summary) {
  const gold = summary ? formatNumber(summary.gold) : '…';
  const isPlaying = summary?.online ? ' <em>· in the world now</em>' : '';
  return `<div class="db-name"><h2>${escapeHtml(name)}</h2><span class="db-gold">${ICONS.coin}${gold}</span></div>
    <div class="db-lvl">${CLASS_ICONS[cls] || ''}Level ${summary?.level ?? level ?? 1} ${getClassName(cls)}${isPlaying}
    </div>
    ${drawBars(summary)}
    <div class="db-tiles">${drawTiles(summary?.stats || {})}</div>
    <div class="db-switch"><button data-go="chars">${ICONS.refresh}Switch character</button></div>`;
}

function drawBars(summary) {
  const { maxHp = '–', maxMp = '–' } = summary?.stats || {};
  return [
    drawBar({ look: 'db-hp', icon: ICONS.life, label: 'Life', value: `${maxHp} / ${maxHp}` }),
    drawBar({ look: 'db-mp', icon: ICONS.mana, label: 'Mana', value: `${maxMp} / ${maxMp}` }),
    drawBar({ look: 'db-xp', icon: ICONS.experience, label: 'XP', ...describeExperience(summary) }),
  ].join('');
}

function describeExperience(summary) {
  if (!summary) return { percent: 0, value: '–' };
  const { xp = 0, xpn: needed } = summary;
  const share = xp / Math.max(1, needed);
  return {
    percent: Math.min(100, 100 * share),
    value: `${(Math.floor(1000 * share) / 10).toFixed(1)}%`,
    hint: `${formatNumber(xp)} / ${formatNumber(needed)} XP to the next level`,
  };
}

function drawBar({ look, icon, label, percent = 100, value, hint = HINTS[label] }) {
  return `<div class="db-bar ${look}" tabindex="0" data-tip="${escapeHtml(hint)}">
    ${icon}<span>${label}</span><div class="track"><i style="width:${percent}%"></i></div><b>${value}</b>
  </div>`;
}

function drawTiles({ dmgMin, dmgMax, armor, crit, str, dex, int }) {
  const tiles = {
    Damage: dmgMin == null ? null : `${dmgMin} – ${dmgMax}`,
    Armour: armor,
    'Crit chance': crit == null ? null : `${crit}%`,
    Strength: str,
    Dexterity: dex,
    Intelligence: int,
  };
  return Object.entries(tiles)
    .map(
      ([label, value]) => `<div class="db-tile" tabindex="0" data-tip="${HINTS[label]}">
        <svg viewBox="0 0 48 48" aria-hidden="true">${STAT_PICTURES[label]}</svg>
        <div><span>${label}</span><b>${value ?? '–'}</b></div></div>`,
    )
    .join('');
}

function drawReturnCard(landing, character, summary) {
  const characters = getCharacters(landing);
  const isWaiting = landing.isStarting || !landing.isReady();
  return `<section class="db-return">
    <div class="pic"></div>
    <h3>Return to Ravenhold</h3>
    <div class="place">${ICONS.pin}${PLACES[summary?.zone] || PLACES.town}</div>
    ${characters.length ? drawPicker(characters, character) : ''}
    <button class="db-play" id="ldPlay" ${isWaiting ? 'disabled' : ''}>
      ${ICONS.play}<span>${character ? 'Play game' : 'Create a character'}</span></button>
    <p class="under" id="ldPlayMsg">${landing.status().msg}</p>
  </section>`;
}

function drawPicker(characters, current) {
  const options = characters.map(({ id, name, level, cls }) => {
    const isCurrent = id === current?.id;
    const label = `${escapeHtml(name)} · Level ${level || 1} ${escapeHtml(CLASSES[cls]?.name)}`;
    return `<option value="${escapeHtml(id)}" ${isCurrent ? 'selected' : ''}>${label}</option>`;
  });
  return `<div class="db-sel"><select id="ldPick">${options.join('')}</select>${ICONS.chevron}</div>`;
}

function drawQuest({ questRows }, character, summary) {
  const [quest] = questRows(summary || { level: character?.level || 1, quests: {}, qstate: {} });
  if (quest) {
    const count = quest.count ? `<span class="qn">${quest.count}</span>` : '';
    return `<h4>${quest.title}</h4><p>${quest.task}${count}</p>`;
  }
  return character
    ? '<h4>The road is open</h4><p>No quest in hand. Speak with the people of the town.</p>'
    : '<h4>Landfall</h4><p>Walk to the harbourmaster on the quay.</p>';
}
