// Which skills a gem works on, and how many of a family a skill takes.
import { ACTIVE } from '../skills.js';
import { GEMS } from './all.js';
import { gemId } from './items.js';
import { KINDS_IN_WORDS, WARRIOR_HITS } from './skill-kinds.js';

export const FAM_NAME = {
  shape: 'Shape gem',
  strike: 'Strike gem',
  arrow: 'Arrow gem',
  sig: 'Signature gem',
  react: 'Reaction gem',
  might: 'Might gem',
};

// The families a skill may hold more than one gem of.
export const FAM_MANY = new Set(['strike', 'arrow', 'might']);

export const gemFam = item => GEMS[gemId(item)]?.fam || null;

// Whether a gem does anything on a skill of that kind and element. Without the skill's id, the class isn't checked.
export function gemFits(id, kind, element, skillId) {
  const gem = GEMS[id];
  if (!gem) return false;
  if (gem.kinds && !(gem.kinds.has(kind) && isOfItsClass(gem, skillId))) return false;
  if (gem.needEl && !element) return false;
  if (gem.el && gem.el !== element) return false;
  if (gem.not?.has(skillId)) return false;
  return !gem.skills || !!gem.skills[skillId];
}

// The two classes share kinds of skill: an archer's Multiply does nothing on a sword.
function isOfItsClass(gem, skillId) {
  const skill = skillId && ACTIVE[skillId];
  return !skill || skill.cls === (gem.cls || 'archer');
}

// Where it can be set, in words.
export function gemWhere(id) {
  const { kinds, skills, el, needEl, notText } = GEMS[id] || {};
  const butNot = notText ? `, ${notText}` : '';
  if (skills) return `${inWords(Object.values(skills))} only`;
  if (el) return `${el} skills that hit enemies (not the buffs${butNot})`;
  if (kinds === WARRIOR_HITS) return `the warrior's attacks (not his buffs${butNot})`;
  if (KINDS_IN_WORDS.has(kinds)) return KINDS_IN_WORDS.get(kinds);
  return needEl ? 'skills with an element (fire, lightning, poison or frost)' : 'any skill';
}

const inWords = names => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names.join());
