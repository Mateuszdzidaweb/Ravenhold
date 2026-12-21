// /dashboard: a review page for the game's content, read live from the game's own data files —
// quests (shared/quests.js), items (shared/item-catalogue.js) and the world (shared/world.js, shared/sim.js).
import { QUESTS, ACT1, QUEST_NPCS, CHAPTERS, WORLD_LORE } from '../../shared/quests.js';
import { REGIONS, ENEMY_SPAWNS } from '../../shared/world.js';
import { ENEMY } from '../../shared/sim.js';
import { genItem, itemLines } from '../../shared/items.js';
import { catalogue, RARITIES, AFFIXES, POTIONS, TIERS, affixRange, affixText, NAME_POOLS } from '../../shared/item-catalogue.js';
import { objective, rewardParts, typesOf, TUTORIAL, whoText, afterIds, blurbOf } from '../../tools/quest-text.mjs';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n0 = v => Number(v).toLocaleString('en-GB');
const ITEMS = catalogue();
const rar = r => `<span class="rar r${r}">${RARITIES[r].name}</span>`;
const img = (src, cls = '') => src ? `<img class="${cls}" src="${src}" alt="" loading="lazy">` : `<span class="noimg ${cls}">—</span>`;

// ---------------------------------------------------------------- overview
function overview() {
  const tot = ACT1.reduce((a, id) => { const R = QUESTS[id].reward; a.xp += R.xp; a.gold += R.gold; a.items += R.items.length; return a; }, { xp: 0, gold: 0, items: 0 });
  const lv = ACT1.map(id => QUESTS[id].level), kinds = new Set(ENEMY_SPAWNS.map(e => e.kind));
  const tile = (v, l, href) => `<a class="tile" href="${href}"><b>${v}</b><span>${l}</span></a>`;
  return `<section class="hero"><h1>Smoke over Ravenhold</h1><p>Act 1 and the town's wilds, levels ${Math.min(...lv)}–${Math.max(...lv)}. Everything on this page is read from the game's data files, so it always matches what the game does.</p></section>
  <div class="tiles">
    ${tile(ACT1.length, 'quests', '#quests')}${tile(n0(tot.gold), 'quest gold', '#quests')}${tile(n0(tot.xp), 'quest experience', '#quests')}
    ${tile(ITEMS.length, 'item types', '#items')}${tile(ITEMS.length * TIERS.length * RARITIES.length, 'type × tier × rarity', '#items')}${tile(Object.keys(AFFIXES).length, 'affixes', '#items')}
    ${tile(REGIONS.length, 'regions', '#world')}${tile(ENEMY_SPAWNS.length, 'creatures on the map', '#world')}${tile(kinds.size, 'kinds of creature', '#world')}
  </div>
  <div class="two">
    <section class="panel"><h2>Drops by rarity</h2><table class="grid"><thead><tr><th>Rarity</th><th>Of dropped items</th><th>Affixes</th><th>Base stats</th><th>Affix values</th><th>Price ×</th></tr></thead><tbody>
      ${RARITIES.map((R, r) => `<tr><td>${rar(r)}</td><td>${R.dropPct < 1 ? R.dropPct.toFixed(2) : R.dropPct.toFixed(1)}%${r === 3 ? ' <small>(1 in ' + Math.round(100 / R.dropPct) + ')</small>' : ''}</td><td>${R.affixes[0]}–${R.affixes[1]}</td><td>×${R.baseMul}</td><td>×${R.affMul}</td><td>×${R.value}</td></tr>`).join('')}
    </tbody></table><p class="note">A normal creature drops an item 12% of the time (elites always drop one, 25% a second). Item Rarity found raises everything above Normal.</p></section>
    <section class="panel"><h2>Quests by chapter</h2><table class="grid"><thead><tr><th>Chapter</th><th>Quests</th><th>Levels</th><th>Gold</th><th>XP</th></tr></thead><tbody>
      ${Object.entries(CHAPTERS).map(([c, t]) => { const ids = ACT1.filter(id => QUESTS[id].chapter === +c), l = ids.map(id => QUESTS[id].level); return `<tr><td>${['I', 'II', 'III', 'IV', 'V'][c - 1]}. ${esc(t)}</td><td>${ids.length}</td><td>${Math.min(...l)}–${Math.max(...l)}</td><td>${n0(ids.reduce((a, id) => a + QUESTS[id].reward.gold, 0))}</td><td>${n0(ids.reduce((a, id) => a + QUESTS[id].reward.xp, 0))}</td></tr>`; }).join('')}
    </tbody></table></section>
  </div>`;
}

// ---------------------------------------------------------------- quests
const QS = { q: '', type: 'All' };
function quests() {
  const types = ['All', 'Tutorial', 'Story', 'Hunt', 'Loot', 'Search', 'Escort', 'Explore', 'Dungeon'];
  return `<div class="bar"><input id="qsearch" type="search" placeholder="Search quests, people, rewards…" value="${esc(QS.q)}">
    <div class="chips">${types.map(t => `<button class="chip ${QS.type === t ? 'on' : ''}" data-qt="${t}">${t}</button>`).join('')}</div></div>
    <div id="qlist">${questList()}</div>
    <section class="panel"><h2>The world's history</h2><div class="lore">${WORLD_LORE.map(L => `<article><h3>${esc(L.title)}</h3><p>${esc(L.text)}</p></article>`).join('')}</div></section>`;
}
function questList() {
  let n = 0; const num = Object.fromEntries(ACT1.map(id => [id, ++n])), q = QS.q.toLowerCase();
  const match = id => { const Q = QUESTS[id]; if (QS.type !== 'All' && !typesOf(Q).includes(QS.type)) return false; if (!q) return true;
    return [Q.title, blurbOf(Q), whoText(Q), ...Q.steps.map(objective)].join(' ').toLowerCase().includes(q); };
  const out = Object.entries(CHAPTERS).map(([c, title]) => {
    const ids = ACT1.filter(id => QUESTS[id].chapter === +c && match(id)); if (!ids.length) return '';
    return `<h2 class="ch">Chapter ${['I', 'II', 'III', 'IV', 'V'][c - 1]} · ${esc(title)}</h2><div class="quests">${ids.map(id => {
      const Q = QUESTS[id], R = Q.reward, after = afterIds(Q);
      return `<article class="quest" id="q-${id}"><header><span class="num">${num[id]}</span><div><h3>${esc(Q.title)}</h3><p class="who">${esc(whoText(Q))}${after.length ? ` · after ${after.map(a => `<a href="#quests" data-jump="${a}">${esc(QUESTS[a].title)}</a>`).join(' and ')}` : ''}</p></div><span class="lv">Lv ${Q.level}</span></header>
        ${blurbOf(Q) ? `<p class="blurb">${esc(blurbOf(Q))}</p>` : ''}
        <div class="cols"><div><h4>Objectives</h4><ol>${Q.steps.map(s => `<li>${esc(objective(s))}${s.hint && TUTORIAL.concat('reach').includes(s.type) ? `<small>${esc(s.hint)}</small>` : ''}</li>`).join('')}</ol></div>
        <div><h4>Rewards</h4><ul class="rw"><li><b>${n0(R.gold)}</b> gold</li><li><b>${n0(R.xp)}</b> experience</li>${R.items.map(r => { const P = rewardParts(r); return `<li>${P.text ? esc(P.text) : `${rar(P.rarity)} ${esc(P.what)}${P.lvl ? ` <small>item level ${P.lvl}</small>` : ''}`}</li>`; }).join('')}</ul></div></div>
        <footer>${typesOf(Q).map(t => `<span class="tag t-${t.toLowerCase()}">${t}</span>`).join('')}</footer></article>`; }).join('')}</div>`;
  }).join('');
  return out || '<p class="empty">No quest matches.</p>';
}

// ---------------------------------------------------------------- items
const IS = { cls: 'all', slot: 'all', q: '' };
function items() {
  const slots = [['all', 'All'], ['weapon', 'Weapons'], ['offhand', 'Shields'], ['helmet', 'Helmets'], ['body', 'Body armour'], ['gloves', 'Gloves'], ['boots', 'Boots'], ['legs', 'Trousers'], ['amulet', 'Necklaces'], ['ring', 'Rings'], ['belt', 'Belts']];
  return `<p><a href="/guide#gear">Browse gear models and stats →</a></p><div class="bar"><input id="isearch" type="search" placeholder="Search items, names, affixes…" value="${esc(IS.q)}">
    <div class="chips">${[['all', 'All classes'], ['archer', 'Archer'], ['warrior', 'Warrior'], ['any', 'Any class']].map(([k, l]) => `<button class="chip ${IS.cls === k ? 'on' : ''}" data-ic="${k}">${l}</button>`).join('')}</div>
    <div class="chips">${slots.map(([k, l]) => `<button class="chip ${IS.slot === k ? 'on' : ''}" data-is="${k}">${l}</button>`).join('')}</div></div>
    <div id="ilist">${itemList()}</div>
    <section class="panel"><h2>Potions</h2><table class="grid"><thead><tr><th>Potion</th><th>Effect</th><th>Price</th><th>Stack</th></tr></thead><tbody>${Object.entries(POTIONS).map(([k, P]) => `<tr><td>${esc(P.name)}</td><td>${esc(P.desc)}</td><td>${P.price} gold</td><td>${P.stack}</td></tr>`).join('')}</tbody></table></section>
    <section class="panel"><h2>Name pools</h2><p class="note">Rare items take a random first and second word; uniques add a suffix to the tier name; legendaries take a name from the list.</p>
      <dl class="pools"><dt>Rare, first word</dt><dd>${NAME_POOLS.rareFirst.join(', ')}</dd><dt>Rare, second word</dt><dd>${NAME_POOLS.rareSecond.join(', ')}</dd><dt>Unique suffix</dt><dd>${NAME_POOLS.uniqueSuffix.join(', ')}</dd><dt>Legendary names</dt><dd>${NAME_POOLS.legendary.join(', ')}</dd></dl></section>`;
}
function itemList() {
  const q = IS.q.toLowerCase();
  const list = ITEMS.filter(T => (IS.cls === 'all' || T.cls === IS.cls) && (IS.slot === 'all' || T.slot === IS.slot) &&
    (!q || [T.label, T.slotLabel, T.clsLabel, ...T.tiers.map(t => t.name), ...T.pool.map(k => AFFIXES[k].label('x'))].join(' ').toLowerCase().includes(q)));
  if (!list.length) return '<p class="empty">No item matches.</p>';
  return list.map(T => {
    const b = T.base, baseLine = [b.dmg && `Damage ${b.dmg[0]}–${b.dmg[1]}`, b.aps && `${b.aps} attacks/s`, b.range && `range ${b.range} m`, b.armor && `Armour ${b.armor}`, b.block && `Block ${b.block}%`, b.life && `Life +${b.life}, Mana +${b.mana}`, T.hands && `${T.hands}-handed`].filter(Boolean).join(' · ');
    const stat = c => c.dmg ? `<b>${c.dmg[0]}</b> → <b>${c.dmg[1]}</b><small>${c.dps[0]}–${c.dps[1]} dps</small>` : c.armor ? `<b>${c.armor[0]}</b> → <b>${c.armor[1]}</b><small>armour</small>` : c.life ? `<b>${c.life[0]}</b> → <b>${c.life[1]}</b><small>life, mana ${c.mana[0]} → ${c.mana[1]}</small>` : '<small>no base stats</small>';
    return `<article class="itype" id="i-${T.id}">
      <header>${img(T.rarities[3].icon, 'big')}<div><h2>${esc(T.label)}</h2><p>${esc(T.slotLabel)} · ${esc(T.clsLabel)}${baseLine ? ' · ' + esc(baseLine) + ' <small>(at item level 1)</small>' : ''}</p></div></header>
      <div class="rars">${T.rarities.map(R => `<div class="rcard r${R.r}">${img(R.icon)}<div>${rar(R.r)}<p>${R.affixes[0] === R.affixes[1] ? R.affixes[0] : R.affixes[0] + '–' + R.affixes[1]} affix${R.affixes[1] === 1 ? '' : 'es'} · base ×${R.baseMul} · affixes ×${R.affMul}</p><p class="nm">${esc(R.nameRule)}</p><button class="roll" data-roll="${T.id}" data-r="${R.r}">Roll an example</button></div></div>`).join('')}</div>
      <div class="scroll"><table class="grid tiers"><thead><tr><th>Tier</th><th>Item level</th>${RARITIES.map((R, r) => `<th>${rar(r)}</th>`).join('')}<th>Price (Normal → Legendary)</th></tr></thead><tbody>
        ${T.tiers.map(t => `<tr><td class="tn">${img(t.icon, 'sm')}<span>${esc(t.name)}</span></td><td>${t.lo}–${t.hi}</td>${t.rarities.map(c => `<td class="st">${stat(c)}</td>`).join('')}<td><small>${n0(t.rarities[0].price[0])}–${n0(t.rarities[0].price[1])} → ${n0(t.rarities[3].price[0])}–${n0(t.rarities[3].price[1])} gold</small></td></tr>`).join('')}
      </tbody></table></div>
      <details><summary>Affixes this item can roll (${T.pool.length})</summary><div class="scroll"><table class="grid"><thead><tr><th>Affix</th><th>Item level 1</th><th>Item level 8</th><th>Item level 15</th><th>${rar(3)} at level 15</th></tr></thead><tbody>
        ${T.pool.map(k => `<tr><td>${esc(AFFIXES[k].label('#'))}</td>${[1, 8, 15].map(l => `<td>${esc(affixText(k, affixRange(k, l, 1)))}</td>`).join('')}<td>${esc(affixText(k, affixRange(k, 15, 3)))}</td></tr>`).join('')}
      </tbody></table></div><p class="note">Normal and Rare roll the same values; Unique ×1.25, Legendary ×1.5.</p></details>
    </article>`;
  }).join('');
}
function rollExample(base, r, at) {
  const lvl = 1 + Math.floor(Math.random() * 15), it = genItem(lvl, { base, rarity: r }), pop = $('#pop');
  pop.innerHTML = `<div class="tip r${r}"><b class="rar r${r}">${esc(it.name)}</b><small>${RARITIES[r].name} ${esc(ITEMS.find(T => T.id === base).label)} · item level ${it.lvl} · ${n0(it.value)} gold</small>
    <ul>${itemLines(it).map(L => `<li class="${L.base ? 'base' : ''}">${esc(L.t)}</li>`).join('')}</ul><p class="note">Click again for another roll.</p></div>`;
  pop.hidden = false; const rc = at.getBoundingClientRect(), w = 280;
  pop.style.left = Math.min(innerWidth - w - 12, Math.max(12, rc.left)) + 'px'; pop.style.top = (rc.bottom + scrollY + 6) + 'px';
}

// ---------------------------------------------------------------- world
function world() {
  const byKind = {}; for (const e of ENEMY_SPAWNS) { const k = byKind[e.kind] ||= { n: 0, lo: 99, hi: 0, where: new Set() }; k.n++; k.lo = Math.min(k.lo, e.lvl[0]); k.hi = Math.max(k.hi, e.lvl[1]);
    const R = REGIONS.reduce((b, R) => { const d = Math.hypot(e.x - R.x, e.z - R.z) / R.r; return d < b.d ? { R, d } : b; }, { R: null, d: 9 }).R; if (R) k.where.add(R.name); }
  return `<div class="two"><section class="panel"><h2>Regions</h2><table class="grid"><thead><tr><th>Region</th><th>Lives there</th><th>Levels</th><th>From the gate</th></tr></thead><tbody>
    ${[...REGIONS].sort((a, b) => a.lvl[0] - b.lvl[0]).map(R => `<tr><td>${esc(R.name)}</td><td>${R.kind === 'wolf' ? 'Wolves' : R.kind === 'bear' ? 'Bears' : 'Raiders'}</td><td>${R.lvl[0]}–${R.lvl[1]}</td><td>${Math.round(Math.hypot(R.x - 34, R.z))} m</td></tr>`).join('')}</tbody></table></section>
  <section class="panel"><h2>Creatures</h2><div class="scroll"><table class="grid"><thead><tr><th>Creature</th><th>On map</th><th>Levels</th><th>Life</th><th>Hit</th><th>Speed</th><th>Notices you</th><th>Where</th></tr></thead><tbody>
    ${Object.entries(byKind).map(([k, v]) => { const E = ENEMY[k]; return `<tr><td>${esc(E.name)}${E.elite ? ' <span class="rar r3">elite</span>' : ''}${E.resist ? ` <small>resists ${Object.keys(E.resist).join(', ')}</small>` : ''}</td><td>${v.n}</td><td>${v.lo}–${v.hi}</td><td>${E.hp}</td><td>${E.dmg[0]}–${E.dmg[1]}</td><td>${E.speed} m/s</td><td>${E.aggro} m</td><td><small>${[...v.where].join(', ')}</small></td></tr>`; }).join('')}
  </tbody></table></div><p class="note">Life and hit are at level 1; each level adds 30% life and 18% damage. Slain creatures return after 5 minutes.</p></section></div>`;
}

// ---------------------------------------------------------------- shell
const TABS = { overview: ['Overview', overview], quests: ['Quests', quests], items: ['Items', items], world: ['World', world] };
function render() {
  const tab = TABS[location.hash.slice(1)] ? location.hash.slice(1) : 'overview';
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, [l]]) => `<a href="#${k}" class="${k === tab ? 'on' : ''}">${l}</a>`).join('');
  $('#view').innerHTML = TABS[tab][1](); $('#pop').hidden = true; document.title = `${TABS[tab][0]} · Ravenhold Dashboard`;
}
addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
document.addEventListener('input', e => {
  if (e.target.id === 'qsearch') { QS.q = e.target.value; $('#qlist').innerHTML = questList(); }
  if (e.target.id === 'isearch') { IS.q = e.target.value; $('#ilist').innerHTML = itemList(); }
});
document.addEventListener('click', e => {
  const t = e.target.closest('button, a[data-jump]'); if (!t) { if (!e.target.closest('#pop')) $('#pop').hidden = true; return; }
  if (t.dataset.qt) { QS.type = t.dataset.qt; render(); }
  else if (t.dataset.ic) { IS.cls = t.dataset.ic; render(); }
  else if (t.dataset.is) { IS.slot = t.dataset.is; render(); }
  else if (t.dataset.roll) rollExample(t.dataset.roll, +t.dataset.r, t);
  else if (t.dataset.jump) { e.preventDefault(); QS.q = ''; QS.type = 'All'; render(); document.getElementById('q-' + t.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
});
render();
