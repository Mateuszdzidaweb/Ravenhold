// npm run quests:md [out.md] — writes quest.md (the Act 1 quest list, as Markdown) at the project root,
// straight from shared/quests.js, so it always matches the game. Same content as the quest page.
import { writeFileSync } from 'node:fs';
import { QUESTS, ACT1, QUEST_NPCS, CHAPTERS, WORLD_LORE } from '../shared/quests.js';
import {
  objective,
  rewardParts,
  typesOf,
  lastingRewards,
  TUTORIAL,
  whoText,
  afterIds,
  blurbOf,
  ACT_STORY,
  levelSpan,
} from './quest-text.mjs';

const out = process.argv[2] || new URL('../quest.md', import.meta.url).pathname;
const md = s => String(s).replace(/\|/g, '\\|');

const reward = r => {
  const R = rewardParts(r);
  return R.text || `${R.rarityName} ${R.what}${R.lvl ? ` (item level ${R.lvl})` : ''}`;
};

const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

const total = { xp: 0, gold: 0, items: 0 };

for (const id of ACT1) {
  const reward = QUESTS[id].reward;
  total.xp += reward.xp;
  total.gold += reward.gold;
  total.items += reward.items.length;
}

// numbered chapter by chapter, the main story's missions first in each
const ORDER = Object.keys(CHAPTERS).flatMap(key =>
  ACT1.filter(id => QUESTS[id].chapter === +key).sort((a, b) => !!QUESTS[b].main - !!QUESTS[a].main),
);
const num = Object.fromEntries(ORDER.map((id, index) => [id, index + 1]));

const lines = [
  '# Ravenhold, Act 1: Smoke over Ravenhold',
  '',
  '<!-- Generated from shared/quests.js by `npm run quests:md`. Edit the quests there, then run it again. -->',
  '',
  ACT_STORY,
  '',
  `**${ACT1.length} quests** · levels ${levelSpan()} · ${total.gold.toLocaleString(
    'en-GB',
  )} gold · ${total.xp.toLocaleString('en-GB')} experience · ${total.items} item rewards`,
  '',
  '## All quests',
  '',
  '| # | Quest | Chapter | Level | Given by | Type |',
  '|---|---|---|---|---|---|',
  ...ORDER.map(id => {
    const quest = QUESTS[id];
    return `| ${num[id]} | [${md(quest.title)}](#${num[id]}-${quest.title
      .toLowerCase()
      .replace(/[^a-z0-9 -]/g, '')
      .replace(/ /g, '-')}) | ${ROMAN[quest.chapter - 1]}. ${md(CHAPTERS[quest.chapter])} | ${quest.level} | ${
      quest.auto ? 'starts by itself' : md(QUEST_NPCS[quest.from].name)
    } | ${typesOf(quest).join(', ')} |`;
  }),
  '',
];

for (const [key, title] of Object.entries(CHAPTERS)) {
  const ids = ACT1.filter(id => QUESTS[id].chapter === +key).sort((a, b) => !!QUESTS[b].main - !!QUESTS[a].main);
  const levels = ids.map(id => QUESTS[id].level);
  lines.push(
    `## Chapter ${ROMAN[key - 1]}: ${title}`,
    '',
    `Levels ${Math.min(...levels)}–${Math.max(...levels)} · ${ids.length} quests`,
    '',
  );
  for (const id of ids) {
    const quest = QUESTS[id];
    const R = quest.reward;
    const after = afterIds(quest);
    lines.push(`### ${num[id]}. ${quest.title}`, '');
    lines.push(
      `**Level ${quest.level}** · ${whoText(quest)}${
        after.length ? ` · after ${after.map(q => `*${QUESTS[q].title}*`).join(' and ')}` : ''
      } · ${typesOf(quest).join(', ')}`,
      '',
    );
    const blurb = blurbOf(quest);
    if (blurb) lines.push(`> ${blurb}`, '');
    lines.push('**Objectives**', '');
    quest.steps.forEach((step, index) => {
      lines.push(`${index + 1}. ${objective(step)}`);
      if (step.hint && TUTORIAL.concat('reach').includes(step.type)) lines.push(`   *${step.hint}*`);
    });
    lines.push(
      '',
      '**Rewards**',
      '',
      ...(R.gold ? [`- ${R.gold} gold`] : []),
      `- ${R.xp} experience`,
      ...lastingRewards(R).map(bonus => `- ${bonus}`),
      ...(R.mats?.scrap ? [`- ${R.mats.scrap} Iron Scrap`] : []),
      ...(R.mats?.gstone ? [`- ${R.mats.gstone} Golden Stone${R.mats.gstone > 1 ? 's' : ''}`] : []),
      ...R.items.map(r => `- ${reward(r)}`),
      '',
    );
  }
}

lines.push('## The world of Ravenhold', '', 'The history behind Act 1, as its story quests reveal it. (Spoilers.)', '');
for (const L of WORLD_LORE) {
  lines.push(`### ${L.title}`, '', L.text, '');
}
lines.push('## The people of Act 1', '');
for (const questNpc of Object.values(QUEST_NPCS)) {
  lines.push(`- **${questNpc.name}**: *${questNpc.idle}*`);
}
lines.push('');

writeFileSync(out, lines.join('\n'));
console.log(`wrote ${out}: ${ACT1.length} quests`);
