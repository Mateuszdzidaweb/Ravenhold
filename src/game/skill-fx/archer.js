// The archer's skills (docs/archer-paths.md). Each path has its own look in Dark fantasy; the other themes have plainer
// ones, and so has whatever a path doesn't give a look of its own.
import { game } from '../events/shared.js';
import { drawBow, RELEASE, shootAtTarget } from './arrows.js';
import { fireSkills } from './fire.js';
import { frostSkills, shatterIceShot } from './frost.js';
import { lightningSkills } from './lightning.js';
import { plainSkills } from './other-themes.js';
import { poisonSkills } from './poison.js';
import { shootShaped } from './shaped-shots.js';
import { drawLater } from './shared.js';

const DARK_SKILLS = { ...fireSkills, ...frostSkills, ...lightningSkills, ...poisonSkills };
const SHAPED_KINDS = new Set(['single', 'cone']); // what a Shape gem (shared/gems.js) turns into other arrows
const GROUND_KINDS = new Set(['groundAoe', 'zone']);
const FLASH_LEAD = 60; // milliseconds before the arrow leaves

export function drawArcherSkill(cast) {
  const { event, skill, target, spot } = cast;
  if (event.ballista) {
    setTurret(cast);
    return;
  }
  flashAtBow(cast);
  if (event.shape && target && SHAPED_KINDS.has(skill.kind)) {
    shootShaped(cast, event.s === 'iceshot' ? shatterIceShot(cast) : null);
    return;
  }
  if (GROUND_KINDS.has(skill.kind) && !spot) return;
  const draw = (game.DARK && DARK_SKILLS[event.s]) || plainSkills[event.s] || shootAtTarget;
  draw(cast);
}

// A Ballista gem: he crouches and sets the turret. The zone draws it, and its shots are 'bshot' events.
function setTurret({ caster }) {
  drawBow(caster, 'trap');
  game.snd.play('anvil', caster, { gain: 0.4, rate: 1.3 });
}

// Dark fantasy's fire and lightning gather in his hand instead.
function flashAtBow({ caster, skill: { el: element } }) {
  const gathersInHand = game.DARK && (element === 'fire' || element === 'lightning');
  if (!element || gathersInHand) return;
  drawLater(caster, RELEASE - FLASH_LEAD, () => game.fx.castFlash(game.handPos(caster), element));
}
