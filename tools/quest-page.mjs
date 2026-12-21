// npm run quests:page [out.html] — writes the Act 1 quest list (docs/act1-quests.html by default)
// straight from shared/quests.js, so the page always matches the game.
import { writeFileSync } from 'node:fs';
import { QUESTS, ACT1, QUEST_NPCS, CHAPTERS, WORLD_LORE } from '../shared/quests.js';
import { objective, rewardParts, typesOf, lastingRewards, TUTORIAL, npc, ACT_STORY, levelSpan } from './quest-text.mjs';

const out = process.argv[2] || new URL('../docs/act1-quests.html', import.meta.url).pathname;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : w.endsWith('s') ? '' : 's'}`;

function reward(r) {
  const item = rewardParts(r);
  if (item.text) return item.text;
  return `<span class="rar r${item.rarity}">${item.rarityName}</span> ${item.what}${
    item.lvl ? ` <small>item level ${item.lvl}</small>` : ''
  }`;
}

const total = { xp: 0, gold: 0, items: 0 };

for (const id of ACT1) {
  const reward = QUESTS[id].reward;
  total.xp += reward.xp;
  total.gold += reward.gold;
  total.items += reward.items.length;
}

const allTypes = ['Tutorial', 'Hunt', 'Loot', 'Search', 'Escort', 'Story', 'Explore', 'Dungeon'].filter(t =>
  ACT1.some(id => typesOf(QUESTS[id]).includes(t)),
);

let n = 0;

const chapters = Object.entries(CHAPTERS)
  .map(([c, title]) => {
    const ids = ACT1.filter(id => QUESTS[id].chapter === +c).sort((a, b) => !!QUESTS[b].main - !!QUESTS[a].main);
    const levels = ids.map(id => QUESTS[id].level);
    const cards = ids
      .map(id => {
        const quest = QUESTS[id];
        const R = quest.reward;
        const types = typesOf(quest);
        n++;
        const who = quest.auto ? 'Starts by itself' : `From ${npc(quest.from)}`;
        const to = quest.to ? `hand in to ${npc(quest.to)}` : 'completes by itself';
        const blurb = quest.offer?.[0] || quest.steps.find(step => step.say)?.say[0] || quest.steps[0].hint || '';
        return `<article class="quest" data-types="${types.join(' ')}" id="${id}">
  <header><span class="num">${n}</span><div class="qh"><h3>${esc(quest.title)}</h3><p class="who">${who} · ${to}${
          quest.after
            ? ` · after ${[]
                .concat(quest.after)
                .map(q => `<a href="#${q}">${esc(QUESTS[q].title)}</a>`)
                .join(' and ')}`
            : ''
        }</p></div><span class="lvl" title="Level required">Lv ${quest.level}</span></header>
  <p class="blurb">${esc(blurb)}</p>
  <div class="cols">
    <div><h4>Objectives</h4><ol>${quest.steps
      .map(
        step =>
          `<li>${esc(objective(step))}${
            step.hint && TUTORIAL.concat('reach').includes(step.type)
              ? `<span class="hint">${esc(step.hint)}</span>`
              : ''
          }</li>`,
      )
      .join('')}</ol></div>
    <div><h4>Rewards</h4><ul class="rw">${R.gold ? `<li><b>${R.gold}</b> gold</li>` : ''}<li><b>${
          R.xp
        }</b> experience</li>${lastingRewards(R)
          .map(bonus => `<li>${bonus}</li>`)
          .join('')}${R.items.map(r => `<li>${reward(r)}</li>`).join('')}</ul></div>
  </div>
  <footer>${types.map(type => `<span class="tag t-${type.toLowerCase()}">${type}</span>`).join('')}</footer>
</article>`;
      })
      .join('\n');
    return `<section class="chapter"><div class="ch-head"><span class="ch-num">Chapter ${
      ['I', 'II', 'III', 'IV', 'V'][c - 1]
    }</span><h2>${esc(title)}</h2><span class="ch-lv">Levels ${Math.min(...levels)}–${Math.max(...levels)} · ${plural(
      ids.length,
      'quest',
    )}</span></div>\n${cards}</section>`;
  })
  .join('\n');

const lore = WORLD_LORE.map(L => `<article class="lore"><h3>${esc(L.title)}</h3><p>${esc(L.text)}</p></article>`).join(
  '',
);
const cast = Object.entries(QUEST_NPCS)
  .map(([id, N]) => `<li><b>${esc(N.name)}</b><span>${esc(N.idle)}</span></li>`)
  .join('');

const html = `<title>Ravenhold Act 1 Quests</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=Alegreya+Sans:ital,wght@0,400;0,500;0,700;1,400&display=swap">
<style>
/* layout: a quest journal in the game's own look; chapters run down the page, quests as entries with objectives beside rewards */
:root {
  --bg: #e7e4dc; --panel: #f4f1ea; --ink: #1e1b17; --muted: #5d564b; --line: #c9c1b0;
  --gilt: #7a5a1e; --blood: #8a2420; --chip: #ddd7ca;
  --r0: #4d4a45; --r1: #8a6a00; --r2: #a5541a; --r3: #b0281a;
  --head: 'Cinzel', 'Trajan Pro', Georgia, serif; --body: 'Alegreya Sans', 'Segoe UI', system-ui, sans-serif;
}
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) {
  --bg: #0e0d0b; --panel: #17140f; --ink: #e8dfcc; --muted: #a39780; --line: #3a3022;
  --gilt: #d9c08a; --blood: #c8402a; --chip: #241f17;
  --r0: #cfc8bb; --r1: #f2d24a; --r2: #e08a3a; --r3: #ff6a4a; color-scheme: dark } }
:root[data-theme="dark"] {
  --bg: #0e0d0b; --panel: #17140f; --ink: #e8dfcc; --muted: #a39780; --line: #3a3022;
  --gilt: #d9c08a; --blood: #c8402a; --chip: #241f17;
  --r0: #cfc8bb; --r1: #f2d24a; --r2: #e08a3a; --r3: #ff6a4a; color-scheme: dark }
body { background: var(--bg); color: var(--ink); font: 17px/1.55 var(--body); }
.wrap { max-width: 1040px; margin: 0 auto; padding-block: 40px 64px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); display: grid; gap: 40px; }
h1, h2, h3, h4 { font-family: var(--head); text-wrap: balance; margin: 0; }
a { color: var(--gilt); }
.intro { display: grid; gap: 14px; border-bottom: 1px solid var(--line); padding-bottom: 28px; }
.eyebrow { font: 600 13px var(--head); letter-spacing: .18em; text-transform: uppercase; color: var(--blood); }
h1 { font-size: clamp(30px, 5vw, 46px); font-weight: 700; letter-spacing: .02em; color: var(--gilt); }
.story { max-width: 68ch; color: var(--ink); margin: 0; }
.facts { display: flex; flex-wrap: wrap; gap: 8px 28px; color: var(--muted); font-size: 15px; font-variant-numeric: tabular-nums; }
.facts b { color: var(--ink); font-weight: 700; }
.filters { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.filters span { font-size: 14px; color: var(--muted); margin-right: 4px; }
.filters button { font: 500 14px var(--body); color: var(--ink); background: var(--chip); border: 1px solid var(--line); padding: 5px 12px; cursor: pointer; border-radius: 2px; }
.filters button[aria-pressed="true"] { background: var(--gilt); border-color: var(--gilt); color: var(--bg); }
.filters button:focus-visible, .quest a:focus-visible { outline: 2px solid var(--gilt); outline-offset: 2px; }
.chapter { display: grid; gap: 14px; }
.ch-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 16px; border-bottom: 2px solid var(--gilt); padding-bottom: 8px; }
.ch-num { font: 600 13px var(--head); letter-spacing: .16em; text-transform: uppercase; color: var(--blood); }
.ch-head h2 { font-size: 26px; color: var(--ink); }
.ch-lv { margin-left: auto; font-size: 14px; color: var(--muted); }
.quest { background: var(--panel); border: 1px solid var(--line); padding: 18px 20px; display: grid; gap: 10px; }
.quest[hidden] { display: none; }
.quest header { display: grid; grid-template-columns: auto 1fr auto; gap: 14px; align-items: start; }
.num { font: 700 15px var(--head); color: var(--gilt); min-width: 2ch; padding-top: 3px; font-variant-numeric: tabular-nums; }
.qh { min-width: 0; }
.quest h3 { font-size: 20px; color: var(--ink); }
.who { margin: 2px 0 0; font-size: 14px; color: var(--muted); }
.lvl { font: 700 14px var(--head); color: var(--bg); background: var(--blood); padding: 3px 9px; white-space: nowrap; }
.blurb { margin: 0; font-style: italic; color: var(--muted); max-width: 72ch; }
.cols { display: grid; grid-template-columns: 1.4fr 1fr; gap: 20px; }
.cols > div { min-width: 0; }
h4 { font-size: 12px; letter-spacing: .14em; text-transform: uppercase; color: var(--gilt); margin-bottom: 6px; }
ol, ul { margin: 0; padding-left: 20px; display: grid; gap: 4px; }
.hint { display: block; font-size: 14px; color: var(--muted); }
.rw { list-style: none; padding: 0; font-variant-numeric: tabular-nums; }
.rw b { font-weight: 700; }
.rw small { color: var(--muted); }
.rar { font-weight: 700; } .r0 { color: var(--r0); } .r1 { color: var(--r1); } .r2 { color: var(--r2); } .r3 { color: var(--r3); }
.quest footer { display: flex; flex-wrap: wrap; gap: 6px; }
.tag { font-size: 12px; letter-spacing: .06em; text-transform: uppercase; padding: 2px 8px; border: 1px solid var(--line); color: var(--muted); }
.history { display: grid; gap: 12px; }
.history h2 { font-size: 24px; color: var(--ink); }
.history .sub { margin: 0; color: var(--muted); font-size: 15px; }
.lore-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 14px; }
.lore { background: var(--panel); border: 1px solid var(--line); border-top: 3px solid var(--gilt); padding: 14px 16px; display: grid; gap: 6px; }
.lore h3 { font-size: 17px; color: var(--gilt); }
.lore p { margin: 0; font-size: 15px; }
.quest[data-types~="Story"] .num { color: var(--blood); }
.cast { display: grid; gap: 12px; }
.cast h2 { font-size: 24px; color: var(--ink); }
.cast ul { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 10px 24px; }
.cast li { display: grid; gap: 2px; border-left: 2px solid var(--gilt); padding-left: 12px; }
.cast li span { font-size: 15px; color: var(--muted); font-style: italic; }
@media (max-width: 640px) { .cols { grid-template-columns: 1fr; } .quest header { grid-template-columns: auto 1fr; } .lvl { grid-column: 2; justify-self: start; } .ch-lv { margin-left: 0; } }
@media (prefers-reduced-motion: no-preference) { .quest { transition: opacity .15s; } }
</style>
<div class="wrap">
  <section class="intro">
    <span class="eyebrow">Ravenhold · Act 1</span>
    <h1>Smoke over Ravenhold</h1>
    <p class="story">${ACT_STORY}</p>
    <div class="facts"><span><b>${
      ACT1.length
    }</b> quests</span><span>Levels <b>${levelSpan()}</b></span><span><b>${total.gold.toLocaleString(
  'en-GB',
)}</b> gold</span><span><b>${total.xp.toLocaleString('en-GB')}</b> experience</span><span><b>${
  total.items
}</b> item rewards</span></div>
    <div class="filters" role="group" aria-label="Filter quests by type"><span>Show</span><button id="f-all" aria-pressed="true" data-t="">All</button>${allTypes
      .map(
        allType =>
          `<button id="f-${allType.toLowerCase()}" aria-pressed="false" data-t="${allType}">${allType}</button>`,
      )
      .join('')}</div>
  </section>
${chapters}
  <section class="history"><h2>The world of Ravenhold</h2><p class="sub">The history behind Act 1, as its story quests reveal it. (Spoilers.)</p><div class="lore-grid">${lore}</div></section>
  <section class="cast"><h2>The people of Act 1</h2><ul>${cast}</ul></section>
</div>
<script>
const buttons = [...document.querySelectorAll('.filters button')];
for (const b of buttons) b.addEventListener('click', () => {
  for (const o of buttons) o.setAttribute('aria-pressed', String(o === b));
  const t = b.dataset.t;
  for (const q of document.querySelectorAll('.quest')) q.hidden = !!t && !q.dataset.types.split(' ').includes(t);
  for (const c of document.querySelectorAll('.chapter')) c.hidden = ![...c.querySelectorAll('.quest')].some(q => !q.hidden);
});
</script>
`;

writeFileSync(out, html);
console.log(`wrote ${out}: ${ACT1.length} quests`);
