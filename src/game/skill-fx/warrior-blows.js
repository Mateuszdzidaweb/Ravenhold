// The warrior's blows and moves. In Dark fantasy the particle kit draws them, each on the moment its clip makes contact
// (src/render/meshy-warrior.js), and the weapon's own trail shows the swing; the other themes get flat arcs, sparks and
// cracks. A landing is drawn by the 'land' event (events/landings.js).
import { game } from '../events/shared.js';
import { directionTo, drawLater, kickOwn, particleKit, shakeOwn } from './shared.js';

const SHORTEST_REACH = 1.4; // metres
const FIRST_SWEEP = 200; // milliseconds into Cleave's clip
const SECOND_SWEEP = 560;
const FIRST_SWEEP_COLOR = [1.3, 0.5, 0.2];
const SECOND_SWEEP_COLOR = [1.2, 0.4, 0.15];
const FURY_ORANGE = 0xe8703a;
const SHIELD_BLUE = 0x8ab0d0;

export const warriorBlows = {
  heavy: heavyStrike,
  execute,
  bash: shieldBash,
  cleave,
  slam: groundSlam,
  whirl: whirlwind,
  leap,
  charge,
};

function heavyStrike(cast) {
  const { caster } = cast;
  if (!caster.c.skill?.('heavy')) caster.c.swing();
  onContact(cast, () => {
    if (!strikeWithKit(cast, 'heavy', 1)) {
      const { fx, headPos } = game;
      sweepThroughTarget(cast, 0xffb060, { arc: 1.2, y: 1, tilt: 0.35, dur: 0.24 });
      fx.knock(headPos(cast.target, 1), 0xffd8a0, 1, 14);
      fx.dust(headPos(cast.target, 0));
    }
    shakeOwn(cast, 0.16);
    kickOwn(cast, 0.35);
  });
}

function execute(cast) {
  const { caster } = cast;
  if (!caster.c.skill?.('execute') && !caster.c.skill?.('upslash')) caster.c.swing();
  onContact(cast, () => {
    if (!strikeWithKit(cast, 'execute', 1)) {
      const { fx, headPos } = game;
      sweepThroughTarget(cast, 0xd03030, { arc: 1, y: 1.1, tilt: -0.7, dur: 0.28, sparks: 14 });
      fx.knock(headPos(cast.target, 1), 0xff6060, 1.2, 10);
      fx.blood(headPos(cast.target, 1), 16);
    }
    shakeOwn(cast, 0.22);
    kickOwn(cast, 0.45);
  });
}

function shieldBash(cast) {
  const { caster } = cast;
  if (!caster.c.skill?.('bash')) caster.c.swing();
  onContact(cast, () => {
    if (!strikeWithKit(cast, 'bash', 1.1)) {
      const { fx, headPos } = game;
      fx.knock(headPos(cast.target, 1.1), 0xd8e4f0, 1.1, 18);
      fx.shock(headPos(cast.target, 0), 1.6, SHIELD_BLUE);
    }
    shakeOwn(cast, 0.2);
    kickOwn(cast, 0.3);
  });
}

function cleave(cast) {
  const { caster, skill, feet } = cast;
  if (!caster.c.skill?.('cleave')) caster.c.swing();
  drawLater(caster, FIRST_SWEEP, () => {
    if (particleKit()) {
      sweepWithKit(caster, { reach: skill.radius + 0.3, arc: 1.5, color: FIRST_SWEEP_COLOR, count: 110 });
    } else {
      game.fx.sweep(feet, caster.rot, skill.radius + 0.3, FURY_ORANGE, { arc: 1.5, y: 1, dur: 0.32, sparks: 16 });
    }
    kickOwn(cast, 0.2);
  });
  if (!particleKit()) return;
  drawLater(caster, SECOND_SWEEP, () => {
    sweepWithKit(caster, { turn: Math.PI, reach: skill.radius, arc: 1.3, color: SECOND_SWEEP_COLOR, count: 60 });
  });
}

function groundSlam(cast) {
  const { caster, skill, feet } = cast;
  if (!caster.c.skill?.('slam')) caster.c.play('slam', 0.6);
  drawLater(caster, skill.windup * 1000, () => {
    if (particleKit()) {
      particleKit().impact(feet, skill.radius, 'slam');
      game.fx.earth.erupt(feet, { radius: skill.radius * 0.6, rocks: 7, hasSpikes: false });
    } else {
      game.fx.cracks(feet, skill.radius, 0xffa040);
    }
    shakeOwn(cast, 0.4);
    kickOwn(cast, 0.5);
  });
}

function whirlwind({ caster, skill, event }) {
  const spins = 3 + (event.n || 0);
  const duration = 0.15 + spins * 0.25; // seconds
  const place = caster.c.root.position;
  if (!caster.c.skill?.('whirl', spins)) caster.c.play('spin', 0.85);
  if (particleKit()) particleKit().spin(place, skill.radius, duration);
  else game.fx.whirl(place, skill.radius, duration, FURY_ORANGE);
}

function leap({ caster, feet }) {
  caster.c.skill?.('leap');
  if (particleKit()) particleKit().impact(feet, 1.6, 'hop');
  else game.fx.dustBurst(feet, 0.8);
}

function charge({ caster, target, spot, feet }) {
  caster.c.skill?.('charge');
  const end = target ? game.headPos(target, 0) : spot;
  if (end) game.fx.chargeRun(feet, end, SHIELD_BLUE);
  else game.fx.dustBurst(feet, 1.6);
  particleKit()?.charge(caster.c.root.position, 0.45);
}

// when a blow at one enemy lands
function onContact({ caster, skill, target }, draw) {
  if (target) drawLater(caster, skill.windup * 1000, draw);
}

// Returns whether there is a kit to draw it.
function strikeWithKit({ caster, target }, kind, height) {
  const kit = particleKit();
  kit?.strike(game.headPos(target, height), directionTo(caster, target), kind);
  return !!kit;
}

function sweepWithKit(caster, { turn = 0, reach, arc, color, count }) {
  particleKit().sweep({
    place: caster.c.root.position,
    facing: caster.rot + turn,
    reach,
    arc,
    duration: 0.3,
    color,
    count,
  });
}

// the arc of a swing, just long enough to pass through the enemy
function sweepThroughTarget({ caster, target }, color, look) {
  const x = target.x - caster.x;
  const z = target.z - caster.z;
  const reach = Math.max(SHORTEST_REACH, Math.hypot(x, z) + 0.4);
  game.fx.sweep(game.headPos(caster, 0), Math.atan2(x, z), reach, color, look);
}
