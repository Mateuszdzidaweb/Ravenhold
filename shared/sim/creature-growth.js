// How creatures grow with their level. Their table (../bestiary.js) is for level 1.
//
// Each curve has what a level above the first adds to life (hp, and hp2 for each level squared) and damage (dmg).
// The bots of tools/play-balance.mjs change these tables to try other numbers.

// In the dungeons, whose packs are dense. Armour grows the same everywhere.
export const ENEMY_GROW = { hp: 0.13, dmg: 0.1, armor: 2 };
// In the wilds packs are three or four, so each hits harder.
export const WILD_GROW = { hp: 0.15, dmg: 0.15 };
// The lone elites that lead them: their life keeps pace with an archer's damage, which compounds as skills, passives
// and gear stack up.
export const WILD_ELITE_GROW = { hp: 0.45, hp2: 0.02, dmg: 0.15 };
// Bosses and guardians.
export const BOSS_GROW = { hp: 0.18, dmg: 0.12 };

// Everything that fights has this much of its life and damage, at every level.
export const ENEMY_EASE = { hp: 0.88, dmg: 0.85 };
// ...and everything, Rift Stones too, this much of its life.
const ENEMY_HP = 0.9;

// Above level `from`, life and damage gain `pct` a level, up to `max`.
// Creatures expect gear that is kept up to date: someone in plain or outdated gear struggles.
const GEAR_CHECK = { from: 3, pct: 0.03, max: 0.45 };
const LATE_GAME = { from: 15, pct: 0.06, max: 0.36 };

const XP_PER_LEVEL = 0.25;
const KILL_XP = 0.42; // the share of the table's experience a kill gives
// A dungeon copy is at its party's level and full of creatures: without this, one clear was worth over six levels.
const DUNGEON_XP = 0.25;

// What a creature has at a level. `hunt`: how much more a bounty's named creature has, { hp, dmg }, if it is one.
export function growCreature(kind, level, { isInDungeon, hunt = { hp: 1, dmg: 1 } }) {
  const above = level - 1;
  const curve = getCurve(kind, isInDungeon);
  const life = (1 + curve.hp * above + (curve.hp2 || 0) * above ** 2) * ENEMY_HP;
  const ease = kind.still ? 1 : ENEMY_EASE.hp * getBonus(GEAR_CHECK, level);
  const damage = (1 + curve.dmg * above) * ENEMY_EASE.dmg;
  const late = getBonus(LATE_GAME, level);
  return {
    maxHp: Math.round(kind.hp * (life * ease * late) * hunt.hp),
    armor: ENEMY_GROW.armor * level,
    dmgMul: damage * late * getBonus(GEAR_CHECK, level) * hunt.dmg,
    xp: Math.round(kind.xp * (1 + XP_PER_LEVEL * above) * KILL_XP * (isInDungeon ? DUNGEON_XP : 1)),
  };
}

function getCurve({ boss, mini, elite }, isInDungeon) {
  if (boss || mini) return BOSS_GROW;
  if (isInDungeon) return ENEMY_GROW;
  return elite ? WILD_ELITE_GROW : WILD_GROW;
}

const getBonus = ({ from, pct, max }, level) => 1 + Math.min(max, Math.max(0, level - from) * pct);
