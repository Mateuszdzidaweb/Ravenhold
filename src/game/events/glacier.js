// The Hollow Deep's own events: braziers, runes and seals, the Colossus's phases, and the Matron's crystals.
import * as THREE from 'three';
import { game, groundPoint, isHere, withSubtitle } from './shared.js';
import { showWhiteout } from '../../ui/whiteout.js';

const FIRST_CLEAR_DELAY = 2600; // milliseconds, after the boss's own message

export const glacierEvents = {
  brazier: lightBrazier,
  gate: openGate,
  rune: takeRune,
  regrow: regrowPillar,
  minidown: guardianFalls,
  phase: startPhase,
  armour: changeIceArmour,
  whiteout: startWhiteout,
  enrage,
  firstclear: firstClear,
};

function lightBrazier(event, entity, isMine) {
  if (!isMine) return;
  const place = { x: event.x, z: event.z };
  const progress = `(${event.n}/${event.of})`;
  game.snd.play('fire', place, { gain: 1, rate: 0.85 });
  game.snd.play('thump', place, { gain: 0.5 });
  game.fx.boom(new THREE.Vector3(event.x, 1.2, event.z), 0xff7a2a);
  game.notice(`Brazier lit ${progress}`);
  const isLast = event.n >= event.of;
  game.log(isLast ? 'The third brazier flares up.' : `A brazier flares up on the lake ${progress}.`, 'quest');
}

function openGate(event, entity, isMine) {
  if (!isMine) return;
  const name = `<b>${event.name}</b>`;
  if (event.g === 'colossus') {
    game.toast(withSubtitle(`${event.name} breaks`, "The way into the Colossus's hall is open"));
    game.log(`${name} breaks under the three runes. The way into the Hall of the Colossus is open.`, 'quest');
  } else {
    game.toast(withSubtitle(`${event.name} melts`, 'The ways north and east are open'));
    const ways = 'The ways north to the Crystal Grotto and east to the Crevasse are open.';
    game.log(`${name} melts away. ${ways}`, 'quest');
  }
  game.snd.ui('quest', { gain: 0.8 });
  const wall = game.world.glacierObj?.walls.find(candidate => candidate.gate.id === event.g);
  if (wall) shatterWall(wall);
  game.shake = 0.35;
}

function shatterWall(wall) {
  const [firstX, firstZ] = wall.pts[0];
  game.snd.play('icecrack', { x: firstX, z: firstZ }, { gain: 1, rate: 0.8, far: 60 });
  const everyOtherPoint = wall.pts.filter((point, index) => index % 2 === 0);
  for (const [x, z] of everyOtherPoint) {
    game.fx.shatter(new THREE.Vector3(x, 0, z), 0.9);
  }
}

function takeRune(event, entity, isMine) {
  if (!isMine) return;
  const progress = `(${event.n}/${event.of})`;
  const isLast = event.n >= event.of;
  const allTaken = 'You hold all three Frost Runes. The Colossus Seal gives way.';
  game.snd.play('icecast', game.me, { gain: 0.9, rate: 1.2 });
  game.notice(`Frost Rune ${progress}`);
  game.log(isLast ? allTaken : `You take a Frost Rune ${progress}.`, 'quest');
}

function regrowPillar(event, entity) {
  if (game.myZone !== 'glacier') return;
  game.fx.sparkle(groundPoint(event), 0xb890ff);
  game.snd.play('icecrack', { x: event.x, z: event.z }, { gain: 0.6, rate: 1.3 });
  if (entity?.d.aggro !== undefined) game.notice('The Matron grows a crystal pillar back');
}

function guardianFalls(event, entity, isMine) {
  if (!isMine) return;
  game.toast(withSubtitle(`${event.name} falls`, 'Take the Frost Rune'));
  game.log(`<b>${event.name}</b> falls, and a Frost Rune lies where it stood.`, 'quest');
  game.snd.ui('quest', { gain: 0.7 });
}

function startPhase(event, entity) {
  if (!isHere(entity)) return;
  game.shake = 0.5;
  game.snd.play('roar', entity, { rate: 0.55, gain: 1.1, far: 60 });
  if (event.n === 2) {
    game.toast(withSubtitle('His ice armour forms', 'Lead him past a burning brazier to melt it'));
    game.log('The Colossus grows a shell of ice. It melts beside the burning braziers in his hall.', 'quest');
  }
  if (event.n === 3) {
    game.toast(withSubtitle('The storm breaks', 'Whiteouts, and golems out of the snow'));
    game.log(
      'The Colossus calls the storm: whiteouts, and Shard Golems out of the snow. He strikes faster now.',
      'quest',
    );
  }
}

function changeIceArmour(event, entity) {
  if (!isHere(entity)) return;
  if (event.on) {
    game.notice('His ice armour forms again');
    return;
  }
  game.notice('His ice armour shatters!');
  game.fx.shatter(groundPoint(event), 2.2);
  game.snd.play('shatter', entity, { gain: 1, rate: 0.8, far: 60 });
  game.snd.play('icecrack', entity, { gain: 0.8, far: 60 });
  game.shake = 0.3;
}

function startWhiteout(event, entity, isMine) {
  if (isMine) showWhiteout(event.t);
}

function enrage(event, entity) {
  if (!isHere(entity)) return;
  game.toast(withSubtitle('The Colossus rages', 'His blows are far harder now'));
  game.log('The Colossus rages: every blow far harder now.', 'quest');
  game.snd.play('roar', entity, { rate: 0.5, gain: 1.2, far: 80 });
  game.shake = 0.6;
}

function firstClear(event, entity, isMine) {
  if (!isMine) return;
  const reward = `+${event.xp} experience, and a Unique`;
  setTimeout(() => {
    game.toast(withSubtitle(`First clear of ${event.name}`, `${reward} at the Colossus's feet`));
  }, FIRST_CLEAR_DELAY);
  game.log(`Your first clear of <b>${event.name}</b>: ${reward} lies at the Colossus's feet.`, 'quest');
}
