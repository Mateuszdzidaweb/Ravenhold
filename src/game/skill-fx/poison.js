// The archer's Poison path (src/render/poison-path.js and the particle kit). Toxic Rain and Venom Collapse are drawn in
// every theme, without the venom outside Dark fantasy.
import { leechDraw, poisonStyle, venomSplash, venomTrail } from '../../render/poison-path.js';
import { elementColor, game } from '../events/shared.js';
import { drawBow, shootArrow, shootAtSky, shootAtTarget } from './arrows.js';
import { directionTo, drawLater, particleKit, shakeOwnAtLeast } from './shared.js';

const CLOUD_GATHERS = 380; // milliseconds
const LEECH_RISES = 330;

export const poisonSkills = {
  venom: venomShot,
  contagion: venomShot, // Widow's Snare; its threads come with the snare (src/render/poison-path.js widowThreads)
  rain: toxicRain,
  gas: gasArrow,
  leech,
  swarm: venomCollapse,
};

function venomShot(cast) {
  const { event, caster, target } = cast;
  shootAtTarget(cast, {
    ...venomousFlight(cast),
    onHit() {
      const place = game.headPos(target, 1);
      particleKit().poisonHit(place, directionTo(caster, place), 'venom');
      venomSplash(game.fx, place, poisonStyle(event.rank));
    },
  });
}

function gasArrow(cast) {
  drawBow(cast.caster, 'rain');
  shootArrow(cast, cast.spot.clone().setY(0.2), venomousFlight(cast));
}

// An arrow at the sky and a sickly cloud over the spot. The waves are 'wave' events (events/zones.js), so that a
// Downpour gem's can follow the enemy.
export function toxicRain(cast) {
  const { caster, spot } = cast;
  drawBow(caster, 'rain');
  shootAtSky(cast);
  drawLater(caster, CLOUD_GATHERS, () => game.fx.toxicCloud(spot));
}

// blast after blast, each closer to the middle
export function venomCollapse(cast) {
  const { event, caster, skill, spot } = cast;
  drawBow(caster, 'power');
  shootArrow(cast, spot.clone().setY(0.3), game.DARK ? venomousFlight(cast) : {});
  const firstBlast = (event.flight ?? 0) + skill.delay; // seconds
  skill.pulses.forEach(({ scale }, index) => {
    const isLast = index === skill.pulses.length - 1;
    drawLater(caster, (firstBlast + index * skill.gap) * 1000, () => {
      burstVenom(cast, (event.r ?? skill.radius) * scale);
      game.snd.play(isLast ? 'thump' : 'poison', spot, { rate: 1.2 - index * 0.2 });
      if (isLast) shakeOwnAtLeast(cast, 0.32);
    });
  });
}

function burstVenom({ event, skill, spot }, radius) {
  game.fx.shock(spot, radius, elementColor(skill.el));
  if (!game.DARK) return;
  venomSplash(game.fx, spot.clone().setY(0.4), poisonStyle(event.rank), true);
  particleKit().poisonBurst(spot, radius, 'small');
}

function leech(cast) {
  const { event, caster } = cast;
  drawBow(caster, 'focus');
  drawLater(caster, LEECH_RISES, () => {
    const place = game.headPos(caster, 0);
    particleKit().rally(place, 'leech');
    leechDraw(game.fx, place, poisonStyle(event.rank));
  });
}

// what shootArrow needs for an arrow that drips venom on its way
function venomousFlight({ event }) {
  return {
    getLook(from, to) {
      const trail = venomTrail(game.fx, event.s, event.rank, from, to);
      return trail ? { venomTrail: trail } : null;
    },
  };
}
