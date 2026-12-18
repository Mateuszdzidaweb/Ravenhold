// npm run quests:md [out.md] — writes quest.md (the Act 1 quest list, as Markdown) at the project root,
// straight from shared/quests.js, so it always matches the game. Same content as the quest page.
import { writeFileSync } from 'node:fs';
import { QUESTS, ACT1, QUEST_NPCS, CHAPTERS, WORLD_LORE } from '../shared/quests.js';
import { objective, rewardParts, typesOf, lastingRewards, TUTORIAL, whoText, afterIds, blurbOf, ACT_STORY, levelSpan } from './quest-text.mjs';

const out = process.argv[2] || new URL('../quest.md', import.meta.url).pathname;
const md = s => String(s).replace(/\|/g, '\\|');
const reward = r => { const R = rewardParts(r); return R.text || `${R.rarityName} ${R.what}${R.lvl ? ` (item level ${R.lvl})` : ''}`; };
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

const total = { xp: 0, gold: 0, items: 0 };
for (const id of ACT1) { const R = QUESTS[id].reward; total.xp += R.xp; total.gold += R.gold; total.items += R.items.length; }
// numbered chapter by chapter, the main story's missions first in each (15 Dec 2026)
const ORDER = Object.keys(CHAPTERS).flatMap(c => ACT1.filter(id => QUESTS[id].chapter === +c).sort((a, b) => !!QUESTS[b].main - !!QUESTS[a].main));
const num = Object.fromEntries(ORDER.map((id, i) => [id, i + 1]));

const lines = [
  '# Ravenhold, Act 1: Smoke over Ravenhold', '',
  '<!-- Generated from shared/quests.js by `npm run quests:md`. Edit the quests there, then run it again. -->', '',
  ACT_STORY, '',
  `**${ACT1.length} quests** · levels ${levelSpan()} · ${total.gold.toLocaleString('en-GB')} gold · ${total.xp.toLocaleString('en-GB')} experience · ${total.items} item rewards`, '',
  '## All quests', '',
  '| # | Quest | Chapter | Level | Given by | Type |', '|---|---|---|---|---|---|',
  ...ORDER.map(id => { const Q = QUESTS[id]; return `| ${num[id]} | [${md(Q.title)}](#${num[id]}-${Q.title.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-')}) | ${ROMAN[Q.chapter - 1]}. ${md(CHAPTERS[Q.chapter])} | ${Q.level} | ${Q.auto ? 'starts by itself' : md(QUEST_NPCS[Q.from].name)} | ${typesOf(Q).join(', ')} |`; }),
  '',
];

for (const [c, title] of Object.entries(CHAPTERS)) {
  const ids = ACT1.filter(id => QUESTS[id].chapter === +c).sort((a, b) => !!QUESTS[b].main - !!QUESTS[a].main), levels = ids.map(id => QUESTS[id].level);
  lines.push(`## Chapter ${ROMAN[c - 1]}: ${title}`, '', `Levels ${Math.min(...levels)}–${Math.max(...levels)} · ${ids.length} quests`, '');
  for (const id of ids) {
    const Q = QUESTS[id], R = Q.reward, after = afterIds(Q);
    lines.push(`### ${num[id]}. ${Q.title}`, '');
    lines.push(`**Level ${Q.level}** · ${whoText(Q)}${after.length ? ` · after ${after.map(q => `*${QUESTS[q].title}*`).join(' and ')}` : ''} · ${typesOf(Q).join(', ')}`, '');
    const blurb = blurbOf(Q); if (blurb) lines.push(`> ${blurb}`, '');
    lines.push('**Objectives**', '');
    Q.steps.forEach((s, i) => { lines.push(`${i + 1}. ${objective(s)}`); if (s.hint && TUTORIAL.concat('reach').includes(s.type)) lines.push(`   *${s.hint}*`); });
    lines.push('', '**Rewards**', '', ...(R.gold ? [`- ${R.gold} gold`] : []), `- ${R.xp} experience`, ...lastingRewards(R).map(bonus => `- ${bonus}`), ...(R.mats?.scrap ? [`- ${R.mats.scrap} Iron Scrap`] : []), ...(R.mats?.gstone ? [`- ${R.mats.gstone} Golden Stone${R.mats.gstone > 1 ? 's' : ''}`] : []), ...R.items.map(r => `- ${reward(r)}`), '');
  }
}

lines.push('## The world of Ravenhold', '', 'The history behind Act 1, as its story quests reveal it. (Spoilers.)', '');
for (const L of WORLD_LORE) lines.push(`### ${L.title}`, '', L.text, '');
lines.push('## The people of Act 1', '');
for (const N of Object.values(QUEST_NPCS)) lines.push(`- **${N.name}**: *${N.idle}*`);
lines.push('');

writeFileSync(out, lines.join('\n'));
console.log(`wrote ${out}: ${ACT1.length} quests`);
