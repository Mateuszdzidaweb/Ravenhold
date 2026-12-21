// The character's growth: skills, books, gems, passives, levels, and running out of mana or stamina.
import { ACTIVE, P_RANK, pathCol, pathName, rankName } from '../../../shared/skills.js';
import { THEME } from '../../theme.js';
import { game, plural, skillName, withSubtitle } from './shared.js';

const LEVEL_REWARDS = '+1 skill point · +1 passive point · the smith has new stock';

export const progressEvents = {
  skillup: skillMastered,
  book: readBook,
  gem: changeGem,
  potkeep: keepPotion,
  qpassive: gainPassivePoint,
  unpassive: refundPassive,
  mana: restoreMana,
  heal,
  xp: gainExperience,
  lvl: levelUp,
  nomana: lackMana,
  nostam: lackStamina,
  respec: resetSkillTree,
  pathpick: unlockSkill,
};

function skillMastered(event, entity, isMine) {
  if (!isMine) return;
  const name = skillName(event.s);
  const rank = rankName(event.r);
  game.snd.ui('levelup', { gain: 0.8, rate: 1.15 });
  if (entity) game.fx.levelUp(game.headPos(entity, 0));
  game.toast(withSubtitle(`${name} mastered: ${rank}`, 'from here it takes skill books'), 4200);
  game.log(`<b>${name}</b> is mastered (${rank}). Skill books raise it from here.`, 'sys');
}

// a skill book read (shared/books.js): it works, or it is used up for nothing
function readBook(event, entity, isMine) {
  if (!isMine) return;
  const name = skillName(event.s);
  const booksLeft = event.left ? ` <small>(${event.left} book${plural(event.left)} left)</small>` : '';
  if (event.ok) {
    learnFromBook({ event, entity, name, booksLeft });
    return;
  }
  game.snd.ui('deny');
  game.notice(`The book taught you nothing: ${name} stays at ${rankName(event.r)}`);
  game.log(`The book of <b>${name}</b> taught you nothing.${booksLeft}`, 'sys');
}

function learnFromBook({ event, entity, name, booksLeft }) {
  const isPerfect = event.r >= P_RANK;
  game.snd.ui('levelup', { gain: isPerfect ? 1 : 0.6, rate: isPerfect ? 1 : 1.3 });
  if (entity && isPerfect) game.fx.levelUp(game.headPos(entity, 0));
  else if (entity) game.fx.sparkle(game.headPos(entity, 0), 0xffd27a);
  const rank = rankName(event.r);
  game.toast(isPerfect ? `${name} is perfect` : `${name} reaches ${rank}`, 2600);
  const outcome = isPerfect ? 'is perfect' : `is now ${rank}`;
  game.log(`The book teaches you: <b>${name}</b> ${outcome}.${booksLeft}`, 'loot');
}

// a gem socket opened, or a skill gem set or taken out (shared/gems.js)
function changeGem(event, entity, isMine) {
  if (!isMine) return;
  game.snd.ui('drop', { rate: event.op === 'unset' ? 0.8 : 1.25, gain: 0.7 });
  game.log(gemMessage(event), 'sys');
}

function gemMessage(event) {
  const skill = skillName(event.s);
  if (event.op === 'socket') return `${skill} has ${event.n === 1 ? 'its first' : 'a second'} gem socket.`;
  if (event.op === 'set') return `${game.esc(event.name)} set into ${skill}.`;
  return `${game.esc(event.name)} taken out of ${skill}.`;
}

function keepPotion(event, entity, isMine) {
  if (isMine) game.log('Thrifty: <b>the potion was not used up</b>');
}

function gainPassivePoint(event, entity, isMine) {
  if (!isMine) return;
  game.toast(withSubtitle(`+${event.n} Passive Point`, 'for a boss quest'));
  game.log(`A boss quest gave you <b class="gold">${event.n} passive point</b>.`, 'quest');
}

function refundPassive(event, entity, isMine) {
  if (!isMine) return;
  game.snd.ui('coins');
  game.log(`You refunded a passive for <b>${event.cost} gold</b>.`);
}

function restoreMana(event, entity, isMine) {
  if (isMine) game.snd.ui('potion');
  if (entity) game.floatText(game.headPos(entity, 2.1), '+' + event.amt + ' mana', 'xp');
}

function heal(event, entity, isMine) {
  if (isMine) game.snd.ui('potion');
  if (!entity) return;
  game.fx.heal(game.headPos(entity, 0.2));
  game.floatText(game.headPos(entity, 2.1), '+' + event.amt, 'heal');
}

function gainExperience(event, entity, isMine) {
  if (isMine) game.floatText(game.headPos(entity, 2.4), '+' + event.amt + ' xp', 'xp');
}

function levelUp(event, entity, isMine) {
  if (isMine) game.snd.ui('levelup', { gain: 1 });
  if (!entity) return;
  entity.c.play?.('cheer');
  game.fx.levelUp(game.headPos(entity, 0));
  if (isMine) game.toast(levelMessage(event.lvl), 3600);
  else game.log(`${game.esc(entity.d.n)} reached level ${event.lvl}.`, 'sys');
}

function levelMessage(level) {
  if (THEME.id !== 'dark') return withSubtitle(`Level ${level}`, LEVEL_REWARDS);
  return `<div class="lvlup"><em>Level</em><b>${level}</b><small>${LEVEL_REWARDS}</small></div>`;
}

function lackMana(event, entity, isMine) {
  if (!isMine) return;
  game.notice('Not enough mana');
  game.snd.ui('deny');
}

function lackStamina(event, entity, isMine) {
  if (!isMine) return;
  game.snd.ui('deny');
  game.notice('Too winded to roll');
  game.ui.winded?.();
}

function resetSkillTree(event, entity, isMine) {
  if (!isMine) return;
  game.toast(withSubtitle('Skill tree reset', `${event.cost} gold · choose again`));
  game.log(`You reset your skill tree for <b>${event.cost} gold</b>.`, 'quest');
}

function unlockSkill(event, entity, isMine) {
  if (!isMine) return;
  const { name } = ACTIVE[event.s];
  game.toast(withSubtitle(name, `${pathName(event.el)} skill unlocked`));
  game.log(`You unlocked <b style="color:${pathCol(event.el)}">${name}</b>.`, 'quest');
}
