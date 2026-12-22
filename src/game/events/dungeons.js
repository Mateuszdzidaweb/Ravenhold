// Every dungeon's events, from walking in to the way out, and the Rift Stones that open in the wild.
import { CAVE, DUNGEONS, GLACIER } from '../../../shared/dungeon.js';
import { game, groundPoint, isHere, withSubtitle } from './shared.js';
import { getDungeon } from '../places/where.js';
import { dungeonRun } from '../places/dungeon-run.js';

const NEAR_RIFT = 30; // metres

export const dungeonEvents = {
  dgstart: enterDungeon,
  bossrise: bossRises,
  dgclear: clearDungeon,
  wayout: openWayOut,
  knock: knockBack,
  stonewave: crackRiftStone,
  stonebreak: riftStoneBroken,
};

function enterDungeon(event, entity, isMine) {
  if (!isMine) return;
  if (event.dk === 'glacier') {
    enterGlacier();
    return;
  }
  const dungeon = DUNGEONS[event.dk] || CAVE;
  const where = dungeon.theme === 'ice' ? 'here' : 'in the cave';
  game.toast(withSubtitle(dungeon.name, `Kill all the monsters ${where}`));
  game.log(`You enter <b>${dungeon.name}</b>. Kill every creature ${where}.`, 'quest');
}

function enterGlacier() {
  game.toast(withSubtitle(GLACIER.name, 'Light the three braziers to melt the Ice Wall'));
  const task = 'An Ice Wall seals the way on from the Frozen Lake: light the three braziers on the lake to melt it.';
  game.log(`You enter <b>${GLACIER.name}</b>. ${task}`, 'quest');
  dungeonRun.isNew = true;
}

function bossRises(event, entity, isMine) {
  if (!isMine) return;
  const isIce = getDungeon(game.myZone)?.theme === 'ice';
  game.snd.ui('roar', { rate: 0.55, gain: 1 });
  game.toast(withSubtitle(`${event.name} awakens`, bossOmen(isIce)));
  game.log(`<b>${event.name}</b> has woken in the deepest chamber.`, 'quest');
  game.shake = 0.6;
  game.fx.shock(groundPoint(event), 6, isIce ? 0x9fd8f0 : 0x8a6a4a);
}

function bossOmen(isIce) {
  if (game.myZone === 'glacier') return 'The seal is broken. The ice itself stirs.';
  return isIce ? 'The ice is clear. Its master comes.' : 'The cave is clear. Its master comes.';
}

function clearDungeon(event, entity, isMine) {
  if (!isMine) return;
  const { name } = getDungeon(game.myZone) || CAVE;
  game.snd.ui('quest', { gain: 1 });
  game.snd.ui('levelup', { rate: 0.8 });
  game.toast(withSubtitle(`${event.name} has fallen`, `${name} is cleared`));
  const advice = 'take its treasure and leave the way you came in';
  game.log(`<b>${event.name}</b> has fallen. ${name} is cleared — ${advice}.`, 'quest');
}

function openWayOut(event, entity, isMine) {
  if (!isMine) return;
  game.notice('A way out has opened where the boss fell');
  game.log(
    "A golden portal has opened where the boss fell: step into it to leave, back to the dungeon's door.",
    'quest',
  );
  game.snd.ui('magic', { rate: 0.8, gain: 0.9 });
  game.fx.aura(groundPoint(event), 0xffb040);
}

function knockBack(event, entity, isMine) {
  if (!isMine) return;
  game.shake = 0.4;
  game.fx.dustBurst(groundPoint(event), 1);
}

function crackRiftStone(event, entity) {
  if (!isHere(entity)) return;
  entity.c.wave?.();
  game.snd.play('roar', entity, { rate: 0.7, gain: 0.8, far: 40 });
  game.snd.play('magic', entity, { rate: 0.6, gain: 0.7 });
  if (!isNearMe(entity)) return;
  const isLastWave = event.i === 2;
  game.notice(
    isLastWave ? 'The rift tears wide: its last wave comes out' : 'The Rift Stone cracks, and creatures pour out',
  );
}

function riftStoneBroken(event, entity) {
  if (!isHere(entity) || !isNearMe(entity)) return;
  game.toast(withSubtitle('The Rift Stone breaks', 'Its treasure lies scattered'));
  game.log('The <b>Rift Stone</b> breaks, and its treasure spills out.', 'quest');
  game.snd.ui('quest', { gain: 0.6 });
}

function isNearMe(entity) {
  return Math.hypot(entity.x - (game.me?.x ?? 0), entity.z - (game.me?.z ?? 0)) < NEAR_RIFT;
}
