// The warrior's shouts and guards: a gesture, and power rising round him. In Dark fantasy the particle kit draws it as
// the clip reaches the shout; the other themes get a ring and motes at once.
import { game } from '../events/shared.js';
import { drawLater, kickOwn, particleKit, shakeOwn } from './shared.js';

// clips         the figure's own moves for it, the first it has
// gestureTime   seconds of the plain cry, for a figure with none of them
// delay         milliseconds until the kit draws; `shake` and `kick` come with it
// plain         the other themes' rally: its colour, look and shake
const SHOUTS = {
  warcry: {
    clips: ['warcry'],
    gestureTime: 0.7,
    delay: 300,
    shake: 0.12,
    kick: 0.2,
    plain: { color: 0xff5a2a, look: { r: 3.2, h: 3.4 }, shake: 0.12 },
  },
  berserk: {
    clips: ['berserk', 'taunt'],
    gestureTime: 0.8,
    delay: 1050,
    shake: 0.25,
    kick: 0.35,
    plain: { color: 0xff3a2a, look: { r: 3.6, h: 5, motes: 50 }, shake: 0.2 },
  },
  wall: {
    clips: ['wall', 'block'],
    gestureTime: 0.5,
    delay: 250,
    plain: { color: 0x8ab0d0, look: { r: 2.6, h: 2.8, motes: 28 } },
  },
  riposte: {
    clips: ['riposte', 'taunt'],
    gestureTime: 0.5,
    delay: 250,
    plain: { color: 0xb8c8d8, look: { r: 2.2, h: 2.4, motes: 20, shell: false } },
  },
};
const STAMP_CONTACT = 300; // milliseconds into Unbreakable's own clip, as his foot comes down

export const warriorShouts = {
  warcry: shout,
  berserk: shout,
  wall: shout,
  riposte: shout,
  unbreakable,
};

function shout(cast) {
  const { event, caster, feet } = cast;
  const { clips, gestureTime, delay, shake, kick, plain } = SHOUTS[event.s];
  if (!clips.some(clip => caster.c.skill?.(clip))) caster.c.play('cry', gestureTime);
  if (!particleKit()) {
    game.fx.rally(feet, plain.color, plain.look);
    if (plain.shake) shakeOwn(cast, plain.shake);
    return;
  }
  drawLater(caster, delay, () => {
    particleKit().rally(game.headPos(caster, 0), event.s);
    if (shake) shakeOwn(cast, shake);
    if (kick) kickOwn(cast, kick);
  });
}

// He stamps, if his figure has the clip for it; else he only raises his guard.
function unbreakable(cast) {
  const { caster, feet } = cast;
  const isStamping = !!caster.c.skill?.('unbreakable');
  if (!isStamping && !caster.c.skill?.('block')) caster.c.play('cry', 0.7);
  drawLater(caster, isStamping ? STAMP_CONTACT : 0, () => {
    if (particleKit()) particleKit().rally(game.headPos(caster, 0), 'unbreakable');
    else game.fx.rally(feet, 0xf0d890, { r: 3.4, h: 4.5, motes: 44 });
    shakeOwn(cast, isStamping ? 0.2 : 0.1);
    if (isStamping) kickOwn(cast, 0.3);
  });
}
