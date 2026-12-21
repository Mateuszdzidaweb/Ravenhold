// The sound of each skill: the warrior's by what the blow does, everyone else's by the skill's element.
import { ACTIVE } from '../../shared/skills.js';

// skill -> [sound, rate, delay in seconds]. Earthbreaker's eruptions and the maul's crash sound with their 'quake'
// events (events/).
const WARRIOR_SOUNDS = {
  heavy: ['swing', 0.8],
  cleave: ['swing', 0.9],
  slam: ['rubble', 0.8, 0.38],
  leap: ['roll', 0.8],
  warcry: ['warcry', 1],
  whirl: ['swing', 1.1],
  bash: ['thunk', 0.9],
  wall: ['warcry', 0.8],
  riposte: ['warcry', 0.9],
  charge: ['roll', 0.9],
  unbreakable: ['warcry', 0.7],
  execute: ['swing', 0.7],
  berserk: ['warcry', 1.1],
  fault: ['rubble', 1.1, 0.35],
  tremor: ['thump', 0.9, 0.45],
  roar: ['warcry', 0.75],
  rift: ['rubble', 0.8, 0.45],
  spires: ['crack', 0.8, 0.4],
  titan: ['swing', 0.6],
};

// skill -> what sounds along with it: [sound, options]
const EXTRA_WARRIOR_SOUNDS = {
  slam: [['thump', { at: 0.38 }]],
  fault: [['crack', { gain: 0.6, rate: 1.2, at: 0.38 }]],
  tremor: [['rubble', { gain: 0.6, at: 0.45 }]],
  spires: [['rubble', { gain: 0.6, at: 0.45 }]],
  whirl: [
    ['swing', { rate: 1.2, at: 0.25 }],
    ['swing', { rate: 1.3, at: 0.5 }],
  ],
};

const BIG_LIGHTNING_RATES = { rod: 1.05, orb: 0.85, storm: 0.7 }; // the bigger the cast, the deeper it gathers
const BOW_KINDS = ['multishot', 'barrage', 'pierce'];

let game; // src/main.js's shared state

export function initSkillSounds(sharedState) {
  game = sharedState;
}

export function skillSound(event, caster) {
  const skill = ACTIVE[event.s];
  if (!skill || !caster) return;
  const place = { x: caster.x, z: caster.z };
  if (WARRIOR_SOUNDS[event.s]) playWarriorSkill(event.s, place);
  else playElement(event.el || skill.el, event.s, skill, place);
}

function playWarriorSkill(skillId, place) {
  const [sound, rate, delay = 0] = WARRIOR_SOUNDS[skillId];
  game.snd.play(sound, place, { rate, at: delay });
  for (const [extraSound, options] of EXTRA_WARRIOR_SOUNDS[skillId] || []) {
    game.snd.play(extraSound, place, options);
  }
}

function playElement(element, skillId, skill, place) {
  const { snd } = game;
  if (element === 'frost') {
    // a cold rush, with a faint chime
    snd.play('icecast', place);
    snd.play('frost', place, { gain: 0.35 });
  } else if (element === 'fire' || element === 'poison') {
    snd.play(element, place);
  } else if (element === 'lightning') {
    playLightning(skillId, place);
  } else if (BOW_KINDS.includes(skill.kind)) {
    snd.play('bow', place);
    snd.play('arrow', place, { at: 0.08, rate: 1.1 });
  } else {
    snd.play('magic', place);
  }
}

// In Dark fantasy power gathers first; the thunder comes with the strike (skill-fx.js).
function playLightning(skillId, place) {
  const { snd } = game;
  if (!game.DARK) {
    snd.play('lightning', place, { gain: 0.7 });
    snd.play('magic', place, { rate: 1.3, gain: 0.6 });
    return;
  }
  const bigCastRate = BIG_LIGHTNING_RATES[skillId];
  if (bigCastRate) {
    snd.play('charge', place, { rate: bigCastRate, gain: 0.55 });
    return;
  }
  snd.play('charge', place, { rate: 1.6, gain: 0.32 });
  snd.play('bow', place, { at: 0.2 });
  snd.play('zap', place, { at: 0.22, gain: 0.35, rate: 1.4 });
}
