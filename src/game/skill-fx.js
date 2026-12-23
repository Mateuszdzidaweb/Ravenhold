// Skills as seen: each skill's animation, projectiles and effects when the server says it was used (the 'skill' event,
// events/attacks.js). The parts are in skill-fx/, by subject. What a mastered skill adds is in mastery-fx.js.
//
// Every skill's function gets the same `cast`:
//   event      the server's 'skill' event (its fields: shared/sim/combat/fire.js)
//   caster     who used it
//   skill      its entry in shared/skills.js
//   target     the enemy it was aimed at, if any
//   spot       the point on the ground it was aimed at, if any
//   feet       where the caster stood when using it
//   isMine     whether it is this player's own
import { ACTIVE } from '../../shared/skills.js';
import { game, groundPoint, isHere } from './events/shared.js';
import { drawArcherSkill } from './skill-fx/archer.js';
import { earthbreakerSkills } from './skill-fx/earthbreaker.js';
import { warriorBlows } from './skill-fx/warrior-blows.js';
import { warriorShouts } from './skill-fx/warrior-shouts.js';

const WARRIOR_SKILLS = { ...warriorBlows, ...warriorShouts, ...earthbreakerSkills };

export function playSkill(event, caster, isMine) {
  const skill = ACTIVE[event.s];
  if (!skill || !isHere(caster)) return;
  const draw = WARRIOR_SKILLS[event.s] || drawArcherSkill;
  draw({
    event,
    caster,
    skill,
    target: event.tid && game.ents.get(event.tid),
    spot: event.x == null ? null : groundPoint(event),
    feet: groundPoint(caster),
    isMine,
  });
}
