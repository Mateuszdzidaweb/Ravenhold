// The Skills window, Dark fantasy: Skills, Passive Tree, Skill Tree and Loadout tabs in one frame, with the classes at the
// side and the skills you know along the bottom.
import { ACTIVE, ALL_REGIONS, CLASSES } from '../../../shared/skills.js';
import { dragSkill } from './drag.js';
import { GLYPHS, glyph, icon, skillIcon } from './icons.js';
import { LOADOUTS, readLoadouts, renderLoadouts, useLoadout } from './loadouts.js';
import { bindPassivePage, renderPassivePage } from './passive-page.js';
import { renderSkillCards } from './skill-cards.js';
import { skillTip } from './skill-text.js';
import { renderSkillTree } from './skill-tree.js';
import { bindTextTip } from './tips.js';
import { skillsView, uiState } from './ui-state.js';
import { skillsWindow } from './windows.js';

const TABS = [
  ['skills', 'Skills', 'swords'],
  ['passive', 'Passive Tree', 'tree'],
  ['paths', 'Skill Tree', 'crest'],
  ['loadout', 'Loadout', 'chest'],
];

let isBuilt = false;

export function renderSkillsDark() {
  const me = uiState.me;
  if (!me) return;
  if (!isBuilt) buildSkillsWindow();
  const shownClass = skillsView.shownClass || me.cls;
  showPoints('.p1', me.skillPts);
  showPoints('.p2', me.passivePts);
  showTab(skillsView.tab);
  renderFooter(me);
  renderClasses(me, shownClass);
  if (skillsView.tab === 'skills') renderSkillCards(me, shownClass);
  else if (skillsView.tab === 'passive') renderPassivePage(me);
  else if (skillsView.tab === 'paths') renderSkillTree(skillsWindow.querySelector('.sk-pgrid'), me, shownClass);
  else renderLoadouts(skillsWindow.querySelector('.sk-lrows'), me);
}

function buildSkillsWindow() {
  const tabs = TABS.map(([id, label, picture]) => `<button data-t="${id}">${glyph(GLYPHS[picture])}${label}</button>`);
  skillsWindow.querySelector('.gwh span').innerHTML = `<i class="sk-crest">${glyph(
    GLYPHS.pvp,
  )}</i><b class="sk-title">Ravenhold</b>
    <nav class="sk-tabs">${tabs.join('')}</nav>
    <div class="sk-pts"><span class="p1">${glyph(GLYPHS.swords)}<b>0</b> Skill Points</span><span class="p2">${glyph(
    GLYPHS.tree,
  )}<b>0</b> Passive Points</span></div>`;
  skillsWindow.querySelector('.gwb').innerHTML = `<div class="sk-body">
    <aside class="sk-side"><div class="h">Class / Weapon</div><div class="sk-classes"></div><div class="pt-side"></div><div class="sk-banner"></div></aside>
    <section class="sk-main">
      ${skillsPaneHtml()}
      ${passivePaneHtml()}
      <div class="sk-pane sk-paths"><div class="sk-pgrid"></div></div>
      ${loadoutPaneHtml()}
      ${footerHtml()}
    </section></div>`;
  for (const button of skillsWindow.querySelectorAll('.sk-tabs button')) {
    button.onclick = () => openTab(button.dataset.t);
  }
  skillsWindow.querySelector('.sk-open').onclick = () => openTab('passive');
  skillsWindow.querySelector('.sk-lgo').onclick = () => openTab('skills');
  for (const button of skillsWindow.querySelectorAll('.sk-lbtns button')) {
    button.onclick = () => useLoadout(+button.dataset.l);
  }
  bindPassivePage();
  isBuilt = true;
}

function openTab(tab) {
  skillsView.tab = tab;
  renderSkillsDark();
}

const headHtml = (picture, title, text) =>
  `<div class="sk-head">${glyph(GLYPHS[picture])}<h3>${title}</h3><p>${text}</p></div>`;

function skillsPaneHtml() {
  const regions = ALL_REGIONS.map(({ col: color, name }) => `<span><i style="background:${color}"></i>${name}</span>`);
  return `<div class="sk-pane sk-skills">
      <div class="sk-col">${headHtml(
        'swords',
        'Skills',
        'Active combat abilities. Spend <b>Skill Points</b> to increase their rank.',
      )}<div class="sk-grid"></div></div>
      <div class="sk-col sk-minitree">${headHtml(
        'tree',
        'Passive Tree Overview',
        'Long-term progression. Spend <b>Passive Points</b> to grow your build.',
      )}
        <div class="sk-ovbox"><div class="sk-tree"></div><button class="sk-open" data-go="passive">${glyph(
          GLYPHS.tree,
        )}Open Passive Tree</button></div>
        <div class="sk-stcard"></div><div class="sk-legend" hidden>${regions.join('')}</div></div></div>`;
}

function passivePaneHtml() {
  return `<div class="sk-pane sk-passive">
      <div class="pt-top">${headHtml(
        'tree',
        'Passive Tree',
        'Start at your medallion and grow outward. Hover any node to see the road to it and its cost.',
      )}<label class="pt-search">${glyph(
    GLYPHS.search,
  )}<input type="text" placeholder="Find a passive…" maxlength="40"></label></div>
      <div class="pt-grid"><div class="pt-map"><div class="sk-tree big"></div>
        <div class="pt-foot"><span class="pt-hint">${glyph(
          GLYPHS.move,
        )} Drag to pan · Scroll to zoom</span><button class="pt-reset">Reset view</button><span class="pt-chips"><i class="got"></i>Allocated <i class="av"></i>Available <i class="lk"></i>Locked</span></div>
      </div><aside class="pt-detail"></aside></div></div>`;
}

function loadoutPaneHtml() {
  return `<div class="sk-pane sk-loadout">${headHtml(
    'chest',
    'Loadouts',
    'Three saved hotbars. Switching swaps the skills on RMB and your five skill keys.',
  )}<div class="sk-lrows"></div>
      <div class="sk-lfoot">${glyph(
        GLYPHS.move,
      )}<span>Change assigned skills from the Skills tab: drag a skill onto the hotbar.</span><button class="sk-lgo">Open Skills</button></div></div>`;
}

function footerHtml() {
  const buttons = LOADOUTS.map(index => `<button data-l="${index}" title="Loadout ${index + 1}">${index + 1}</button>`);
  return `<div class="sk-foot">${glyph(
    GLYPHS.chest,
  )}<b>Loadout</b><span>Drag a learned skill to your hotbar.</span><div class="sk-fskills"></div><em>Set</em><div class="sk-lbtns">${buttons.join(
    '',
  )}</div></div>`;
}

function showPoints(selector, points) {
  const counter = skillsWindow.querySelector('.sk-pts ' + selector);
  counter.querySelector('b').textContent = points;
  counter.classList.toggle('has', points > 0);
}

function showTab(tab) {
  for (const button of skillsWindow.querySelectorAll('.sk-tabs button')) {
    button.classList.toggle('sel', button.dataset.t === tab);
  }
  for (const pane of skillsWindow.querySelectorAll('.sk-pane')) {
    pane.style.display = pane.classList.contains('sk-' + tab) ? '' : 'none';
  }
  // the skill tree takes the whole window (no classes at the side, its own footer)
  const body = skillsWindow.querySelector('.sk-body');
  body.classList.toggle('paths', tab === 'paths');
  body.classList.toggle('lo', tab === 'loadout');
  skillsWindow.querySelector('.pt-side').style.display = tab === 'passive' ? '' : 'none';
  skillsWindow.querySelector('.sk-banner').style.display = tab === 'passive' ? 'none' : '';
}

// the skills you know, to drag to the hotbar, and which loadout is in use
function renderFooter(me) {
  const { active } = readLoadouts();
  for (const button of skillsWindow.querySelectorAll('.sk-lbtns button')) {
    button.classList.toggle('sel', +button.dataset.l === active);
  }
  const row = skillsWindow.querySelector('.sk-fskills');
  const known = Object.entries(ACTIVE)
    .filter(([id, skill]) => skill.cls === me.cls && me.skills[id])
    .sort(([, a], [, b]) => a.req - b.req || (a.path || 0) - (b.path || 0));
  row.innerHTML = known
    .map(
      ([id, { name }], index) =>
        `<div class="sk-fs" data-s="${id}" title="${name}: drag to the hotbar"><i>${index + 1}</i>${skillIcon(
          id,
        )}</div>`,
    )
    .join('');
  for (const element of row.querySelectorAll('.sk-fs')) {
    const id = element.dataset.s;
    element.addEventListener('pointerdown', event => {
      if (event.button === 0) dragSkill(event, id);
    });
    bindTextTip(element, () => skillTip(id, true));
  }
}

// your class, and the other class to look at
function renderClasses(me, shownClass) {
  const list = skillsWindow.querySelector('.sk-classes');
  const buttons = Object.entries(CLASSES).map(([id, { name }]) => {
    const selected = id === shownClass ? 'sel' : '';
    const note = id === me.cls ? 'Your class' : 'View only';
    const picture = icon(id === 'archer' ? 'bow' : 'sword1');
    return `<button data-c="${id}" class="${selected}">${picture}<span>${name}<small>${note}</small></span></button>`;
  });
  list.innerHTML = buttons.join('');
  for (const button of list.querySelectorAll('button')) {
    button.onclick = () => {
      skillsView.shownClass = button.dataset.c;
      renderSkillsDark();
    };
  }
}
