// /editor/affixes (17 Nov 2026; dev servers only, like the map editor): which affixes each item type can roll. A grid of
// affixes × item types, read from and saved to shared/maps/affixes.json through /editor/api/affixes and /save-affixes.
// What each affix does, its range and how often it comes up stay in code (AFFIXES in shared/items.js).
import { AFFIXES, BASES, RARITY, AFFIX_TYPES, LEGENDARIES } from '../../shared/items.js';
import { itemIconUrl } from '../../shared/item-icons.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KEYS = Object.keys(AFFIXES);
const SHORT = { sword1: '1H Sword', sword2: '2H Sword', hammer: 'Hammer', bow: 'Bow', crossbow: 'Crossbow', shield: 'Shield', helmet: 'Helmet', body: 'Body', gloves: 'Gloves', boots: 'Boots', legs: 'Legs', amulet: 'Necklace', ring: 'Ring', belt: 'Belt' };
const ORDER = ['bow', 'crossbow', 'sword1', 'sword2', 'hammer', 'shield', 'helmet', 'body', 'gloves', 'boots', 'legs', 'amulet', 'ring', 'belt'];
const TYPES = [...ORDER.filter(t => AFFIX_TYPES.includes(t)), ...AFFIX_TYPES.filter(t => !ORDER.includes(t))];
const sub = t => BASES['a_' + t] ? 'plate + leather' : BASES[t].cls === 'archer' ? 'archer' : BASES[t].cls === 'warrior' ? 'warrior' : 'both classes';
const warriorOnly = t => BASES[t].cls === 'warrior' && !BASES['a_' + t];   // swords, hammer, shield: archer-only affixes never roll there
const GROUPS = [
  ['Life and defence', ['life', 'mana', 'armor', 'frostRes', 'fireRes', 'regen', 'manaRegen', 'block']],
  ['Offence', ['flatDmg', 'dmgPct', 'asPct', 'crit', 'critMulti', 'lifeOnHit', 'manaOnHit']],
  ['Status chances (any skill)', ['frzOnHit', 'ignOnHit', 'psnOnHit', 'shockOnHit']],
  ['Movement and stamina', ['msPct', 'stamina', 'stRegen', 'stRegenPct']],
  ['Attributes', ['str', 'dex', 'int', 'allAttr']],
  ['Loot', ['mf', 'gf']],
  ['Potions', ['hpPots', 'mpPots']],
  ['Archer elements (archer-only)', KEYS.filter(k => AFFIXES[k].el)],
];
const grouped = new Set(GROUPS.flatMap(g => g[1]));
const rest = KEYS.filter(k => !grouped.has(k));
if (rest.length) GROUPS.push(['Other', rest]);

let saved = {}, cur = {}, note = '', busy = false;
const has = (P, t, k) => P[t]?.includes(k);
const changes = () => TYPES.reduce((n, t) => n + KEYS.filter(k => has(saved, t, k) !== has(cur, t, k)).length, 0);

function intro() {
  const cnt = r => { const [a, b] = RARITY[r].affixes; return a === b ? a : `${a}–${b}`; };
  $('#intro').innerHTML = `Tick which affixes each item type can roll. Every item picks its affixes at random from its type's list, with no repeats:
    <b>Normal ${cnt(0)}</b>, <b>Rare ${cnt(1)}</b>, <b>Unique ${cnt(2)}</b> (plus its name's bonus, if its type has that affix), <b>Legendary ${cnt(3)}</b>
    (a hand-made Legendary: its own 2 + 2 random). An item can never roll more than its list holds.
    Archer armour (leather) uses its plate type's list. Saving writes <b>shared/maps/affixes.json</b>; items found from then on use the new lists, items already found keep theirs.`;
}

function meta(k) {
  const A = AFFIXES[k], p = [`level 1: ${A.r[0] === A.r[1] ? A.r[0] : A.r[0] + '–' + A.r[1]}${A.pct ? '%' : ''}`];
  if (A.g) p.push(`+${Math.round(A.g * 1000) / 10}% per level`);
  if ((A.w ?? 1) !== 1) p.push(`${A.w < 1 ? 'rarer' : 'commoner'} (weight ${A.w})`);
  return p.join(' · ');
}

function build() {
  const head = `<thead><tr><th class="aff">Affix</th>${TYPES.map((t, i) => `<th data-col="${i}"><div class="ty">
    <img src="${itemIconUrl(t, 9, 1, BASES[t].cls === 'warrior' && !BASES['a_' + t] ? 'warrior' : 'archer')}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'noimg'}))">
    <b>${SHORT[t] || esc(BASES[t].label)}</b><small>${sub(t)}</small><span class="n" data-n="${t}"></span></div></th>`).join('')}</tr></thead>`;
  const rows = GROUPS.map(([name, keys]) => `<tr class="grp" data-grp="${esc(name)}"><th>${esc(name)}</th><td colspan="${TYPES.length}"></td></tr>` +
    keys.filter(k => AFFIXES[k]).map(k => { const A = AFFIXES[k];
      const tags = (A.cls ? `<span class="tag ${A.el ? 'el-' + A.el : ''}">${A.el || A.cls}${A.cls ? ' · archer only' : ''}</span>` : '');
      return `<tr data-k="${k}" data-txt="${esc((A.label('#') + ' ' + k + ' ' + (A.el || '')).toLowerCase())}"><th><span class="lb">${esc(A.label('#'))}</span>${tags}<span class="meta">${esc(meta(k))}</span></th>${
        TYPES.map((t, i) => `<td class="c${A.cls === 'archer' && warriorOnly(t) ? ' dead' : ''}" data-t="${t}" data-col="${i}" title="${esc(SHORT[t] || t)}: ${esc(A.label('#'))}"><span>✓</span></td>`).join('')}</tr>`; }).join('')).join('');
  $('#grid').innerHTML = head + '<tbody>' + rows + '</tbody>';
}

function paint() {
  for (const td of document.querySelectorAll('#grid td.c')) {
    const t = td.dataset.t, k = td.parentElement.dataset.k, a = has(saved, t, k), b = has(cur, t, k);
    td.classList.toggle('on', a && b); td.classList.toggle('add', !a && b); td.classList.toggle('del', a && !b);
  }
  for (const el of document.querySelectorAll('[data-n]')) {
    const n = (cur[el.dataset.n] || []).filter(k => !(AFFIXES[k]?.cls === 'archer' && warriorOnly(el.dataset.n))).length;
    el.textContent = `${n} affix${n === 1 ? '' : 'es'}`; el.className = 'n' + (n === 0 ? ' zero' : n < RARITY[3].affixes[1] ? ' low' : '');
  }
  filter(); notes();
  const n = changes();
  $('#save').disabled = busy || !n; $('#revert').disabled = busy || !n;
  if (!busy) status(n ? `${n} unsaved change${n === 1 ? '' : 's'}` : 'Saved', n ? 'dirty' : '');
}

function filter() {
  const q = $('#search').value.trim().toLowerCase(), only = $('#onlyChanged').checked;
  let grpRow = null, any = false;
  const close = () => { if (grpRow) grpRow.classList.toggle('hide', !any); };
  for (const tr of document.querySelectorAll('#grid tbody tr')) {
    if (tr.classList.contains('grp')) { close(); grpRow = tr; any = false; continue; }
    const k = tr.dataset.k, changed = TYPES.some(t => has(saved, t, k) !== has(cur, t, k));
    const show = (!q || tr.dataset.txt.includes(q)) && (!only || changed);
    tr.classList.toggle('hide', !show); any ||= show;
  }
  close();
}

function notes() {
  const out = [];
  for (const t of TYPES) {
    const L = cur[t] || [], name = SHORT[t] || BASES[t].label, live = L.filter(k => !(AFFIXES[k]?.cls === 'archer' && warriorOnly(t)));
    if (!live.length) out.push(['bad', `${name}: no affixes, so every ${name.toLowerCase()} drops with none, at any rarity.`]);
    else if (live.length < RARITY[3].affixes[1]) out.push(['', `${name}: ${live.length} affix${live.length === 1 ? '' : 'es'}, so ${live.length < RARITY[2].affixes[1] ? 'Uniques and ' : ''}Legendaries roll at most ${live.length}${live.length < RARITY[1].affixes[1] ? ' (Rares too)' : ''}.`]);
    const dead = L.filter(k => AFFIXES[k]?.cls === 'archer' && warriorOnly(t));
    if (dead.length) out.push(['', `${name}: ${dead.map(k => AFFIXES[k].label('#')).join(', ')} never roll${dead.length === 1 ? 's' : ''} (archer-only, and ${name.toLowerCase()}s are warrior items).`]);
    for (const [id, Lg] of Object.entries(LEGENDARIES)) if ((Lg.bases || [Lg.base]).includes(t)) for (const k of Object.keys(Lg.fixed || {})) if (!L.includes(k)) {
      out.push(['', `${name}: ${Lg.name} still has its fixed ${AFFIXES[k].label('#')} (hand-made Legendaries keep their own bonuses).`]); }
  }
  $('#wcount').textContent = out.length ? `(${out.length})` : '';
  $('#warns').innerHTML = out.length ? out.map(([c, s]) => `<div class="${c}">${esc(s)}</div>`).join('') : '<div class="ok">Every item type has enough affixes for every rarity.</div>';
}

const status = (s, cls = '') => { const el = $('#status'); el.textContent = s; el.className = cls; };
const clone = P => Object.fromEntries(Object.entries(P).map(([t, l]) => [t, [...l]]));

async function load() {
  const r = await fetch('/editor/api/affixes'); if (!r.ok) throw new Error('could not load the affix lists');
  const f = await r.json(); note = f.note; saved = clone(f.pools); for (const t of TYPES) saved[t] ||= []; cur = clone(saved);
}

async function save() {
  if (busy || !changes()) return;
  busy = true; status('Saving…'); paint();
  const pools = Object.fromEntries(TYPES.map(t => [t, KEYS.filter(k => has(cur, t, k))]));
  try {
    const r = await fetch('/editor/api/save-affixes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ note, pools }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((j.errors || ['save failed']).join('; '));
    saved = clone(pools); busy = false; paint(); status(`Saved (backup ${j.backup})`);
    try { sessionStorage.setItem('affx-saved', j.backup); } catch {}   // the dev server reloads this page when the file changes
  } catch (e) { busy = false; paint(); status(e.message, 'err'); }
}

$('#grid').addEventListener('click', e => {
  const td = e.target.closest('td.c'); if (!td || busy) return;
  const t = td.dataset.t, k = td.parentElement.dataset.k, L = cur[t];
  const i = L.indexOf(k); if (i >= 0) L.splice(i, 1); else L.push(k);
  paint();
});
// highlight the column under the pointer
let hc = null;
$('#grid').addEventListener('mouseover', e => {
  const c = e.target.closest('[data-col]')?.dataset.col ?? null; if (c === hc) return; hc = c;
  for (const el of document.querySelectorAll('#grid .hcol')) el.classList.remove('hcol');
  if (c != null) for (const el of document.querySelectorAll(`#grid [data-col="${c}"]`)) el.classList.add('hcol');
});
$('#grid').addEventListener('mouseleave', () => { hc = null; for (const el of document.querySelectorAll('#grid .hcol')) el.classList.remove('hcol'); });
$('#search').addEventListener('input', filter);
$('#onlyChanged').addEventListener('change', filter);
$('#save').addEventListener('click', save);
$('#revert').addEventListener('click', () => { cur = clone(saved); paint(); });
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } });
addEventListener('beforeunload', e => { if (changes()) { e.preventDefault(); e.returnValue = ''; } });

intro(); build();
load().then(() => { paint(); let b = null; try { b = sessionStorage.getItem('affx-saved'); sessionStorage.removeItem('affx-saved'); } catch {} if (b && !changes()) status(`Saved (backup ${b})`); }).catch(e => status(e.message, 'err'));
