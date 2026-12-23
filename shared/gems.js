// Skill gems, and the sockets on a skill that hold them: everything the server and the page share about them. This
// is only the door: the parts are in gems/, and gems/gem.js says what a gem is made of. Each family's file has its gems
// and their numbers. The design is in docs/design/combat.md.
export { GEMS } from './gems/all.js';
export { GEM_DROP, gemCls, gemDrops, gemGrade, gemsFor, pickGem } from './gems/drops.js';
export { POTENCY, TEMPO } from './gems/families/adaptive.js';
export { BALLISTA, FUSE, PIERCE_W } from './gems/families/arrow.js';
export { OVERLOAD, ROT, SHATTER, WILDFIRE } from './gems/families/reaction.js';
export { RAIN, SALVO } from './gems/families/shape.js';
export {
  CASCADE_SHARE,
  CLUSTER,
  COMET,
  DOWNPOUR,
  MIASMA,
  MINEFIELD,
  SHOWER,
  SINGULARITY,
  SNARE,
  TETHER,
  VORTEX,
} from './gems/families/signature.js';
export { CHAIN, CHARGE, CHARGE_IMB } from './gems/families/strike.js';
export { ECHO_DELAY, FRENZY, LOW_LIFE } from './gems/families/tuning.js';
export { AFTERSHOCK, CHARGE_W, CONCUSSION, SUNDER } from './gems/families/warrior-signature.js';
export { FAM_MANY, FAM_NAME, gemFam, gemFits, gemWhere } from './gems/fits.js';
export { GRADE_CAP, GRADES, liveGrades } from './gems/grades.js';
export { GEM_FAMS, GEM_FAMS_LIVE, gemLive, liveGems } from './gems/in-play.js';
export {
  gemDesc,
  gemDescFor,
  gemGradeName,
  gemId,
  genGem,
  genSocket,
  isGem,
  isSocketItem,
  MAX_SOCKETS,
  migrateGem,
  SOCKET_STACK,
  SOCKETS,
} from './gems/items.js';
export { gemMods, NO_GEMS } from './gems/mods.js';
export { DEV_PRICE, devStock, TRADE, tradeGems } from './gems/trade.js';
