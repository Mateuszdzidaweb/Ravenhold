// The forge, a tab at Oswin the Smith (rules in shared/items.js FORGE, the roll on the server): an item on the anvil, what
// the next upgrade gives and costs, and rerolling its bonuses.
import {
  FORGE,
  RARITY,
  canReroll,
  forgeChance,
  forgeCost,
  forgeMats,
  forged,
  isJewel,
  itemName,
  itemQuality,
  qualityTier,
  rerollCost,
  upOf,
} from '../../../shared/items.js';
import { STAT_LABEL } from '../../../shared/skills.js';
import { esc } from './dom.js';
import { icon } from './icons.js';
import { cellHtml } from './item-cells.js';
import { render } from './redraw.js';
import { isDark } from './theme.js';
import { bindItemTip, hideTip } from './tips.js';
import { send, uiState } from './ui-state.js';
import { bindVendorTabs, findItem, goldLine, vendorTabs } from './vendor.js';

// the anvil drawn in the slot and over "Ready when you are" (the scene itself is the painting,
// public/img/forge/workshop.webp)
const ANVIL_DRAWING = `<svg class="fw-ic" viewBox="0 0 64 64"><path d="M8 30h30q10 0 18-6v6q-6 8-18 8h-2v6l6 8H18l6-8v-6h-4q-10 0-12-8z" fill="currentColor"/><path d="M36 10l14 14-5 5L31 15z" fill="currentColor"/><path d="M41 25L26 40" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M14 22l-4-5M20 18l-1-6M8 27l-6-2" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>`;

const READY_DRAWING = `<svg class="fw-ric" viewBox="0 0 120 90"><path d="M60 4v14M40 12l7 10M80 12l-7 10" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M12 38h66q16 0 30-10v10q-10 14-30 14h-4v10l10 14H38l10-14V52h-8q-24 0-28-14z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>`;

export function renderForge(page, me) {
  const found = uiState.forge && findItem(uiState.forge.uid);
  const item = found?.it;
  const card = item
    ? upgradeHtml(item, me) + rerollHtml(item, me)
    : '<div class="fhint">Drag an item here, or right-click one in your bag.</div>';
  const result = resultHtml(uiState.forge?.res);
  const workshop = isDark ? darkForgeHtml(item, card, result) : classicForgeHtml(item, card, result);
  page.innerHTML = vendorTabs() + workshop + goldLine(me);
  bindVendorTabs(page);
  if (item) bindAnvil(page, item, found.at);
  page.querySelector('.fgo')?.addEventListener('click', () => sendForForgedItem('forge'));
  page.querySelector('.frr')?.addEventListener('click', () => sendForForgedItem('reroll'));
}

const DIVIDER = '<div class="fw-dvd"><i></i></div>';

const nameColor = item => RARITY[item.rarity].color;

function plateHtml(item) {
  if (!item) {
    return `<h3>Drag an item here</h3>${DIVIDER}<p>Drop equipment from your inventory to inspect upgrades, or right-click it in your bag.</p>`;
  }
  const name = `<h3 class="nm" style="color:${nameColor(item)}">${esc(itemName(item))}</h3>`;
  return `${name}${DIVIDER}<p>Right-click the anvil to take it off, or drag another item here.</p>`;
}

function darkForgeHtml(item, card, result) {
  const ready = `<div class="fw-ready">${READY_DRAWING}<h3>Ready when you are</h3>${DIVIDER}<p>Place an item on the anvil to view its stats, upgrade costs and success chance.</p></div>`;
  return `<div class="fw-main">
    <div class="fw-scene"><i class="fw-glow"></i>
      <div class="anvil fw-slot${item ? ' full' : ''}" data-drop="anvil">${item ? cellHtml(item) : ANVIL_DRAWING}</div>
      <div class="fw-plate">${plateHtml(item)}</div></div>
    <div class="fw-card">${item ? `<div class="fcard">${result}${card}</div>` : ready}</div>
  </div>`;
}

const classicForgeHtml = (item, card, result) =>
  `<div class="forge"><div class="anvil" data-drop="anvil">${
    item ? cellHtml(item) : '<i class="aslot"></i>'
  }</div><div class="fcard">${card}</div></div>${result}`;

// what the server's roll did: { reroll, from, to } or { ok, name, up, from, to }
function resultHtml(result) {
  if (!result) return '';
  if (result.reroll) {
    const isBetter = result.to >= result.from;
    return `<div class="fres ${isBetter ? 'ok' : 'bad'}">Rerolled: quality ${result.from}% → ${result.to}%</div>`;
  }
  const text = result.ok ? `Success! ${esc(result.name)}` : `The forging failed — ${failureText(result)}`;
  return `<div class="fres ${result.ok ? 'ok' : 'bad'}">${text}</div>`;
}

const failureText = result =>
  result.up === result.from ? `${esc(result.name)} is unchanged` : `it fell back to +${result.up}`;

// a stat's name alone, from its label with a number in it
const statName = key => (STAT_LABEL[key] ? STAT_LABEL[key]('#').replace(/^\+#\s*%?\s*|^\+#\s*/, '') : key);

// each number the upgrade changes: [name, now, after]
function upgradeRows(item) {
  const now = forged(item);
  const after = forged(item, Math.min(FORGE.max, upOf(item) + 1));
  const rows = [];
  if (now.dmgMin != null) {
    rows.push(['Damage', `${now.dmgMin}–${now.dmgMax}`, `${after.dmgMin}–${after.dmgMax}`]);
  }
  if (now.armor != null) rows.push(['Armour', now.armor, after.armor]);
  if (now.imp) {
    rows.push(['Life', now.imp.life, after.imp.life], ['Mana', now.imp.mana, after.imp.mana]);
  }
  if (isJewel(item)) {
    for (const key in item.mods) rows.push([statName(key), now.mods[key], after.mods[key]]);
  }
  return rows;
}

function chanceClass(chance) {
  if (chance >= 70) return 'g';
  return chance >= 45 ? 'y' : 'r';
}

function costHtml(item, me) {
  const cost = forgeCost(item);
  const need = forgeMats(item);
  const { scrap, gstone } = me.mats || { scrap: 0, gstone: 0 };
  const priceHtml = (hasEnough, picture, text) =>
    `<span class="${hasEnough ? '' : 'r'}">${icon(picture)}${text}</span>`;
  return `<div class="fneed">${priceHtml(me.gold >= cost, 'gold', cost)}${priceHtml(
    scrap >= need.scrap,
    'scrap',
    `${need.scrap} <small>(${scrap})</small>`,
  )}${
    need.gstone ? priceHtml(gstone >= need.gstone, 'gstone', `${need.gstone} <small>(${gstone})</small>`) : ''
  }</div>`;
}

// what is missing for the upgrade, in words; empty when nothing is
function shortageText(item, me) {
  const need = forgeMats(item);
  const { scrap, gstone } = me.mats || { scrap: 0, gstone: 0 };
  if (scrap < need.scrap || gstone < need.gstone) {
    return 'Salvage gear (the Salvage tab) for Iron Scrap; Golden Stones come from Unique gear, bosses, Rift Stones and iron-bound chests.';
  }
  return me.gold >= forgeCost(item) ? '' : 'Not enough gold.';
}

function upgradeHtml(item, me) {
  const upgrade = upOf(item);
  const name = `<div class="fname" style="color:${nameColor(item)}">${esc(itemName(item))}</div>`;
  if (upgrade >= FORGE.max) {
    return `${name}<div class="fmax">Fully forged. Oswin has nothing more to give it.</div>`;
  }
  const rows = upgradeRows(item).map(
    ([label, now, after]) => `<tr><td>${esc(String(label))}</td><td>${now}</td><td class="g">${after}</td></tr>`,
  );
  const chance = forgeChance(item);
  const shortage = shortageText(item, me);
  return `${name}<div class="fstep"><b>+${upgrade}</b> → <b class="g">+${upgrade + 1}</b></div>
    <table class="fstats">${rows.join('')}</table>
    <div class="frisk"><span>Chance to succeed</span><b class="${chanceClass(chance)}">${chance}%</b></div>
    <div class="frisk"><span>If it fails</span><b class="r">${
      upgrade > 0 ? `falls back to +${upgrade - 1}` : 'stays +0'
    }</b></div>
    ${costHtml(item, me)}
    <button class="fgo"${shortage ? ' disabled' : ''}>Upgrade</button>${
    shortage ? `<div class="fhint">${shortage}</div>` : ''
  }`;
}

// every bonus gets a new value within its range; the dearer the better the item already is
function rerollHtml(item, me) {
  if (!canReroll(item)) return '';
  const quality = itemQuality(item);
  const cost = rerollCost(item);
  return `<div class="freroll"><div class="frisk"><span>Quality</span><b class="q-${qualityTier(
    quality,
  )}">${quality}%</b></div>
    <div class="fhint">Reroll gives every bonus a new random value within its range. It can go up or down.</div>
    <button class="frr"${me.gold >= cost ? '' : ' disabled'}>Reroll values · ${icon('gold')} ${cost}</button></div>`;
}

function bindAnvil(page, item, place) {
  const anvil = page.querySelector('.anvil');
  const bagMode = isDark ? 'anvil' : 'inv';
  bindItemTip(anvil, item, place.c === 'eq' ? 'equipped' : bagMode);
  // right-click the anvil: take it off
  anvil.addEventListener('contextmenu', event => {
    event.preventDefault();
    hideTip();
    uiState.forge = null;
    render();
  });
}

function sendForForgedItem(action) {
  const found = findItem(uiState.forge.uid);
  if (found) send({ t: 'inv', op: action, a: found.at });
}
