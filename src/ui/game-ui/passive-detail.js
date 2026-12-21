// The panel beside the passive tree: the selected node, what it gives, its cost and road, and what you can do with it.
import { ALL_REGIONS, ATTR_PICK, PASSIVES, canRefund, refundCost, routeTo } from '../../../shared/skills.js';
import { passiveIcon } from '../passive-art.js';
import { GLYPHS, glyph } from './icons.js';
import { ATTRIBUTE_NAMES, KIND_NAMES, attributeText, isDrawback, statGlyph, statText } from './passive-text.js';
import { renderSkillsDark } from './skills-window.js';
import { passiveView, send } from './ui-state.js';

const NEXT_SHOWN = 3; // neighbours listed under "Next from here"

const KIND_TEXT = {
  small: 'A small step along the road.',
  hub: 'A crossroads: roads meet here, so it opens several ways on.',
  attr: `Raw ability: +${ATTR_PICK} to the attribute you choose. Strength feeds armour and melee damage, Dexterity bows, attack speed and crits, Intelligence mana and the elements.`,
  notable: 'A notable: a large bonus worth building towards.',
  keystone: 'A keystone: a defining bonus with a cost.',
  mech: 'A playstyle node: it changes how you fight, not just how hard.',
};

export function renderPassiveDetail(panel, me) {
  const id = passiveView.selected;
  const isNode = PASSIVES[id] && PASSIVES[id].kind !== 'root';
  panel.innerHTML = isNode ? nodeHtml(id, me) : nothingChosenHtml(me);
  // one node, or the whole road to it
  for (const button of panel.querySelectorAll('.pt-alloc')) {
    const attribute = button.dataset.a;
    button.addEventListener('click', () => send({ t: 'passive', id, route: 1, ...(attribute && { attr: attribute }) }));
  }
  panel.querySelector('.pt-refund')?.addEventListener('click', () => send({ t: 'unpassive', id }));
  for (const button of panel.querySelectorAll('.pt-next')) {
    button.onclick = () => {
      passiveView.selected = button.dataset.id;
      renderSkillsDark();
    };
  }
}

function nothingChosenHtml({ passivePts: points }) {
  return `<div class="pt-empty">${glyph(GLYPHS.tree)}<h3>Choose a Passive</h3>
    <p>Hover any node to see the road to it and what it costs; click it to see it here.</p>
    <p class="pt-pts">${points} point${points === 1 ? '' : 's'} available</p>
    <div class="pt-legend2">
      <div><i class="got"></i><b>Allocated</b><small>Yours (glows gold)</small></div>
      <div><i class="av"></i><b>Available</b><small>Next to your path: one point</small></div>
      <div><i class="lk">${glyph(GLYPHS.lock)}</i><b>Further out</b><small>Take the whole road at once</small></div>
    </div></div>`;
}

function nodeHtml(id, me) {
  const { name, desc, kind, region: regionIndex } = PASSIVES[id];
  const region = ALL_REGIONS[regionIndex];
  const color = region?.col || '#e8c46a';
  const kindName = KIND_NAMES[kind] ? ' · ' + KIND_NAMES[kind].toUpperCase() : '';
  const owned = new Set(me.passives);
  return `<div class="pt-name" style="color:${color}">${name}</div>
      <div class="pt-tile" style="--bc:${color}"><img src="${passiveIcon(id, me.attrPick)}" alt=""></div>
      <div class="pt-kind"><span style="color:${color}">${(region?.name || '').toUpperCase()}</span>${kindName}</div>
      <div class="pt-orn"></div>
      <p class="pt-desc">${desc || KIND_TEXT[kind] || ''}</p>
      ${effectsHtml(id, me, owned.has(id))}
      ${owned.has(id) ? ownedHtml(id, me, owned) : takeHtml(id, me, owned)}
      ${nextHtml(id, me, owned)}`;
}

function effectsHtml(id, me, isOwned) {
  const { kind, stats } = PASSIVES[id];
  if (kind === 'attr') {
    const text = isOwned ? attributeText(id, me) : `+${ATTR_PICK} to the attribute you choose`;
    return `<div class="pt-line"><i>${glyph(GLYPHS.laurel)}</i>${text}</div>`;
  }
  const lines = Object.entries(stats).map(
    ([stat, value]) =>
      `<div class="pt-line ${isDrawback(stat, value) ? 'neg' : ''}"><i>${glyph(statGlyph(stat))}</i>${statText(
        stat,
        value,
      )}</div>`,
  );
  return lines.join('');
}

function ownedHtml(id, me, owned) {
  const state = '<div class="pt-state allocated">ALLOCATED</div>';
  if (!canRefund(owned, id)) {
    return `${state}<div class="pt-link">${glyph(
      GLYPHS.move,
    )}Part of your path: other nodes you have hang on it.</div>`;
  }
  return `${state}<button class="pt-refund">Refund · ${refundCost(me)} gold</button>
    <div class="pt-link">${glyph(GLYPHS.coin)}Refunds: in town, one node at a time.</div>`;
}

// a node you don't have: what the road to it costs, and the button that takes it
function takeHtml(id, me, owned) {
  const cost = (routeTo(owned, id) || []).length;
  const isNext = cost === 1;
  const price = isNext ? 'Cost: <b>1</b> passive point' : `Route: <b>${cost}</b> passive points`;
  const disabled = cost && cost <= me.passivePts ? '' : 'disabled';
  const label = isNext ? 'Allocate point' : `Allocate route (${cost} points)`;
  const button =
    PASSIVES[id].kind === 'attr'
      ? attributeButtonsHtml(disabled)
      : `<button class="pt-alloc" ${disabled}>${label}</button>`;
  return `<div class="pt-state ${isNext ? 'available">AVAILABLE' : 'locked">FURTHER OUT'}</div>
    <div class="pt-cost">${price} · you have <b>${me.passivePts}</b></div>
    ${button}
    ${cost > 1 ? `<div class="pt-link">${glyph(GLYPHS.move)}Takes every node on the lit road to it.</div>` : ''}`;
}

function attributeButtonsHtml(disabled) {
  const buttons = Object.entries(ATTRIBUTE_NAMES).map(
    ([attribute, name]) => `<button class="pt-alloc pt-attr" data-a="${attribute}" ${disabled}>${name}</button>`,
  );
  return `<div class="pt-attrs">${buttons.join('')}</div>`;
}

function nextHtml(id, me, owned) {
  const nextIds = PASSIVES[id].links.filter(link => !owned.has(link) && link !== 'root').slice(0, NEXT_SHOWN);
  if (!nextIds.length) return '';
  return `<div class="pt-nexth">Next from here</div>${nextIds.map(nextId => nextButtonHtml(nextId, me)).join('')}`;
}

function nextButtonHtml(id, me) {
  const { name, kind, stats } = PASSIVES[id];
  const [first] = Object.entries(stats);
  let effect = first ? statText(...first) : '';
  if (kind === 'attr') effect = `+${ATTR_PICK} attribute`;
  return `<button class="pt-next" data-id="${id}"><i><img src="${passiveIcon(
    id,
    me.attrPick,
  )}" alt=""></i><span><b>${name}</b><small>${effect}</small></span>${glyph(GLYPHS.lock)}</button>`;
}
