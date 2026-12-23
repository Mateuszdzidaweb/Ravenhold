// Every creature, what it does and where to find it. The pictures were drawn by the game itself.
import { ENEMY, ENEMY_SKILL } from '../../../shared/bestiary.js';
import { DUNGEONS } from '../../../shared/dungeon.js';
import { escapeHtml, image } from '../html.js';
import { ELEMENT_NAMES } from '../names.js';
import { CREATURES, dungeonPlacesOf, placeName, wildPlacesOf } from './creature-places.js';

const PLACES_SHOWN = 5;

function creatureGroup(title, kinds) {
  if (!kinds.length) return '';
  return `<h3 class="sub">${title}</h3><div class="ggrid">${kinds.map(creatureCard).join('')}</div>`;
}

function creatureCard(kind) {
  const creature = ENEMY[kind];
  const skills = (ENEMY_SKILL[kind] || [])
    .map(skill => `<p class="esk"><b>${escapeHtml(skill.n)}</b>: ${escapeHtml(skill.txt)}</p>`)
    .join('');
  const places = [...dungeonPlacesOf(kind).map(dungeonPlace), wildPlaceList(wildPlacesOf(kind))].join('');
  return `<article class="gear beast" id="e-${kind}">
    <div class="gi">${image(`/img/bestiary/${kind}.webp`)}</div>
    <div class="gb"><h3>${escapeHtml(creature.name)}</h3><div class="can">${tags(creature)}</div>${skills}
      <p class="who">Where to find it</p><ul class="where">${places}</ul></div></article>`;
}

function tags(creature) {
  const resistances = Object.entries(creature.resist || {}).map(([element, amount]) =>
    tag(`Resists ${ELEMENT_NAMES[element] || element} ${amount}%`, `el-${element}`),
  );
  return [
    rankTag(creature),
    creature.ranged && tag(creature.arrow ? 'Shoots arrows' : 'Throws from range'),
    creature.pack && tag('Comes in packs'),
    creature.frost && tag('Frost in its blows', 'el-frost'),
    creature.fire && tag('Fire in its blows', 'el-fire'),
    ...resistances,
  ]
    .filter(Boolean)
    .join('');
}

function rankTag({ boss, mini, elite }) {
  if (boss) return tag('Boss', 'boss');
  if (mini) return tag('Guardian', 'boss');
  return elite && tag('Elite', 'elite');
}

function tag(text, className) {
  return `<span class="${className ? `chip ${className}` : 'chip'}">${text}</span>`;
}

function dungeonPlace({ dungeon, role }) {
  const level = dungeon.minLevel > 1 ? ` <small>(level ${dungeon.minLevel}+)</small>` : '';
  return `<li><b>${escapeHtml(dungeon.name)}</b>${role ? `: ${escapeHtml(role)}` : ''}${level}</li>`;
}

function wildPlaceList(names) {
  if (!names.length) return '';
  const [most, ...others] = names.slice(0, PLACES_SHOWN).map(escapeHtml);
  const left = names.length - PLACES_SHOWN;
  const more = left > 0 ? ` and ${left} more place${left > 1 ? 's' : ''}` : '';
  return `<li>${[`<b>${most}</b>`, ...others].join(', ')}${more}</li>`;
}

function dungeonTitle({ name, mouth, minLevel }) {
  const door = mouth ? `in ${escapeHtml(placeName(mouth.x, mouth.z))}` : 'in the wilds';
  const level = minLevel > 1 ? ` · level ${minLevel}+` : '';
  return `${escapeHtml(name)} <small>· its door ${door}${level}</small>`;
}

const inTheWilds = CREATURES.filter(kind => wildPlacesOf(kind).length);
const onlyInDungeons = CREATURES.filter(kind => !wildPlacesOf(kind).length);

const dungeonGroups = Object.values(DUNGEONS).map(dungeon => {
  const kinds = onlyInDungeons.filter(kind => dungeonPlacesOf(kind)[0].dungeon === dungeon);
  return creatureGroup(dungeonTitle(dungeon), kinds);
});

export const bestiary = {
  id: 'bestiary',
  name: 'Enemies',
  title: 'Enemies and where to find them',
  intro:
    'Out in the wilds creatures leave you alone until you strike one; then its pack joins in. They grow to your level, so anywhere is worth a fight. In the dungeons they attack on sight. The first place named is where you find most of them. Each has a skill of its own: a red shape on the ground warns you first, so step or roll out of it. A stun or a freeze lasts a second or so, and you can drink a potion through it.',
  body: creatureGroup('The wilds', inTheWilds) + dungeonGroups.join(''),
};
