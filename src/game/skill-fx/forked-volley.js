// Forked Volley in Dark fantasy: while he draws, two arrows of lightning are nocked one above the other. They leave
// half a metre apart, each on its own enemy's side, trailing light and joined by a crackling tether. Into one enemy
// they strike two places on it, so their lanes stay apart all the way.
import { lightningStyle, volleyWake } from '../../render/lightning-path.js';
import { elementColor, game } from '../events/shared.js';
import { ARROW_SPEED, playShot, RELEASE, SHORTEST_FLIGHT } from './arrows.js';
import { alongBowstring } from './bowstring.js';
import { directionTo, drawLater, sideOf } from './shared.js';
import { aimForkedVolley } from './volleys.js';

const TETHER = { w: 0.022, life: 0.045, br: 0, rough: 0.3, every: 1 }; // a bolt's look (src/render/lightning/)
const TETHER_GAP = 0.034; // seconds between two flickers of it
const LANE = 0.22; // metres either side of his hand
const HIT_LANE = 0.25; // metres either side of one enemy's middle

export function shootForkedVolley(cast) {
  const { caster, target } = cast;
  const { light } = game.fx;
  playShot(caster);
  if (!target) return;
  light.charge(game.handPos(caster), 0.2);
  const aim = directionTo(caster, target);
  light._run(RELEASE / 1000, alongBowstring(caster, ({ pull }, progress) => light.twinNock(pull, aim, progress)));
  drawLater(caster, RELEASE, () => looseVolley(cast));
}

function looseVolley(cast) {
  const { event, caster, skill } = cast;
  const from = game.handPos(caster);
  const arrows = aimForkedVolley(cast, from);
  const direction = directionTo(from, arrows[0].end);
  const style = lightningStyle(event.rank, event.mt);
  spreadLanes(arrows, from, direction);
  const seconds = Math.max(SHORTEST_FLIGHT, from.distanceTo(arrows[0].end) / ARROW_SPEED);
  game.fx.light.muzzle(from, direction);
  const meshes = arrows.map(({ start, end, lane }) => {
    const current = volleyWake(game.fx, start, end, style, lane);
    return game.fx.arrow(start, end, false, elementColor(skill.el), skill.el, { tail: true, current });
  });
  tetherArrows(meshes, seconds, style.tier ? style.filament : TETHER);
}

// Gives each arrow its `lane` (-1 or 1, the side it flies on) and its `start`, and moves two hits on one enemy apart.
function spreadLanes(arrows, from, direction) {
  const side = sideOf(direction);
  const secondLane = arrows[1] && !arrows[1].isSameEnemy ? laneOf(arrows[1].end, from, side) : 1;
  const sharesEnemy = arrows.some(arrow => arrow.isSameEnemy);
  arrows.forEach((arrow, index) => {
    arrow.lane = index % 2 ? secondLane : -secondLane;
    arrow.start = from.clone().addScaledVector(side, arrow.lane * LANE);
    arrow.start.y += index ? -0.1 : 0.1;
    if (arrow.isSameEnemy || (index === 0 && sharesEnemy)) arrow.end.addScaledVector(side, arrow.lane * HIT_LANE);
  });
}

const laneOf = (end, from, side) => Math.sign((end.x - from.x) * side.x + (end.z - from.z) * side.z) || 1;

function tetherArrows(meshes, seconds, look) {
  const { light } = game.fx;
  let nextFlicker = 0;
  light._run(seconds, progress => {
    if (progress < nextFlicker) return;
    nextFlicker = progress + TETHER_GAP / seconds;
    for (let index = 1; index < meshes.length; index++) {
      const first = meshes[index - 1];
      const second = meshes[index];
      const areFlying = first.parent && second.parent;
      if (areFlying) light.bolt(first.position, second.position, look);
    }
  });
}
