// The Dark fantasy archer: a Meshy model (public/models/player_archer.glb) with motion-captured clips from Meshy's
// library, driven by the game through the same functions as the figure drawn in code (hero.js). What he shares with the
// warrior is in meshy/; his moves, his bow, his armour and his coat of ice are in meshy-hero/.
import * as THREE from 'three';
import { BOW_T } from './bow-look.js';
import { createForgeGlints } from './forge-glints.js';
import { freeSkeletons } from './free-figure.js';
import { LOOKS } from './looks.js';
import { createArcherArmour } from './meshy-hero/armour.js';
import { tintCloth } from './meshy-hero/cloth-tint.js';
import { createFrostCoat } from './meshy-hero/frost-coat.js';
import { createMovePlayer } from './meshy-hero/move-player.js';
import { AIM_TURN, NEXT_SHOT, SKILLS, STOW, shot } from './meshy-hero/moves.js';
import { createStance } from './meshy-hero/stance.js';
import { createWeapon } from './meshy-hero/weapon.js';
import { createBody } from './meshy/body.js';
import { hipsStart, keepInPlace } from './meshy/clips.js';
import { calmDown, createCondition, frameSeconds, startFighting } from './meshy/condition.js';
import { createCoveredBody } from './meshy/covered-body.js';
import { FLINCH, everydayMove } from './meshy/everyday-moves.js';
import { RUN_PACE, createGait } from './meshy/gait.js';
import { createHitFlash } from './meshy/hit-flash.js';
import { createIdling } from './meshy/idling.js';
import { createLoops } from './meshy/loops.js';
import { prepareModel } from './meshy/shared-model.js';
import { MODELS } from './models.js';

const FISTS = { LeftHand: 0.032, RightHand: 0.055 }; // metres: a fist on the bow, half closed on the string
const SHADOW_SIZE = 0.95; // metres
const SHOT_SECONDS = 0.5;
const RAPID_FIRE = 0.32; // seconds between shots: closer together, and he stays at full draw

// Returns null for anyone but the archer, and until the model has loaded.
export function makeMeshyHero(lookId) {
  const model = lookId?.startsWith('archer') && MODELS.characters.player_archer;
  if (!model) return null;
  const { sources, cutClip, hands } = prepareModel(model, { steady: steadyClips, fists: FISTS });

  const covered = createCoveredBody();
  const figure = createBody(model, {
    dressMaterial: material => covered.dress(tintCloth(material, LOOKS[lookId]?.coat)),
    shadowSize: SHADOW_SIZE,
  });
  const { root, bones } = figure;
  const mixer = new THREE.AnimationMixer(figure.body);
  const { idle, aim, walk, run, death } = sources;
  const loops = createLoops(mixer, { idle, aim, walk, run, death });
  const gait = createGait(loops, ['walk']);
  const sequence = createMovePlayer(mixer, cutClip);
  const state = createCondition();
  const idling = createIdling({ state, gait, sequence, start });
  const weapon = createWeapon(figure, { frame: hands.LeftHand, radius: FISTS.LeftHand, sequence });
  const armour = createArcherArmour({ figure, hands, fists: FISTS, covered });
  const stance = createStance(figure);
  const flash = createHitFlash(figure.materials);
  const frost = createFrostCoat(figure);
  const glints = createForgeGlints(root, name => bones[name]);

  // Returns whether he has this move.
  function start(move) {
    if (!move) return false;
    if (state.dead) return true;
    if (!move.isEveryday) weapon.carry.draw();
    if (!move.isCasual) {
      weapon.carry.stayReady();
      startFighting(state);
    }
    sequence.start(move, gait.speed);
    return true;
  }

  function shoot(seconds = SHOT_SECONDS) {
    const isRapid = sequence.move?.kind === 'bow' && sequence.age < RAPID_FIRE;
    return start(isRapid ? NEXT_SHOT : shot(seconds));
  }

  function showLoop() {
    const isReady = state.combat > 0 && !weapon.carry.isStowed;
    loops.show(gait.name === 'idle' && isReady ? 'aim' : gait.name);
  }

  const isAiming = () => !sequence.move && loops.shown === loops.actions.aim;

  // How far he turns side-on for what he is doing; null to stay as he is.
  function wantedTurn() {
    if (state.dead) return 0;
    if (sequence.move === FLINCH) return null;
    return sequence.move?.turn ?? (isAiming() ? AIM_TURN : 0);
  }

  const archer = {
    root,
    state,
    skinned: true,
    muzzle: weapon.muzzle,
    onStep: null, // called with each footstep
    townCast: null, // the Town Portal's gesture (travel-marks.js)
    setGlints: glints.setLevels,
    setWard: frost.set,
    whenArmourReady: armour.whenReady,
    holdOut: weapon.carry.keepInHand,
    cutRoll: idling.cutRoll,
    bowPos: weapon.glowPosition,

    get weapon() {
      return weapon.kind;
    },
    get modelled() {
      return weapon.isModelled;
    },
    get legendary() {
      return armour.isLegendary;
    },
    // the colour of a Legendary bow's embers, which rise from `bowPos`; null for none
    get bowFx() {
      return weapon.glow;
    },

    swing: () => shoot(),
    shoot: () => shoot(),

    play(name, seconds) {
      return name === 'bow' || name === 'xbow' ? shoot(seconds) : start(everydayMove(name, seconds));
    },

    skill(name) {
      return start(SKILLS[name]);
    },

    hurt() {
      flash.start();
      startFighting(state);
      weapon.carry.stayReady();
      if (!sequence.move && !state.dead) sequence.startUpperBody(FLINCH);
    },

    setDead(isDead) {
      if (Boolean(isDead) === state.dead) return;
      state.dead = Boolean(isDead);
      if (isDead) {
        sequence.end();
        loops.fall();
      } else {
        loops.rise();
      }
    },

    setSit(isSitting) {
      state.sit = isSitting;
    },

    setLift(height) {
      state.lift = height;
    },

    setStyle() {},

    // `code`: the weapon's tier and rarity in one number. `legend`: its Legendary or set id.
    setGear(kind, _shield, code, _shieldCode, legend) {
      weapon.set(kind, code | 0, legend || null);
    },

    setArmour: armour.set,

    // where his string hand is
    handR(out) {
      return bones.RightHand.getWorldPosition(out);
    },

    // The bowstring's three points in the world: the top nock, where it is pulled to and the bottom nock. Returns false
    // for a bow whose string is part of its model, or no bow.
    stringPts(top, pulled, bottom) {
      weapon.string?.readPoints(top, pulled, bottom);
      return Boolean(weapon.string);
    },

    update(frame, groundSpeed) {
      const seconds = frameSeconds(frame);
      gait.follow(seconds, groundSpeed);
      calmDown(state, seconds);
      if (!state.dead) {
        gait.change();
        showLoop();
        gait.step(archer.onStep);
      }
      sequence.update(seconds);
      idling.update(seconds);
      figure.setHeight(state.lift);
      stance.update(seconds, wantedTurn(), gait.speed);
      flash.update(seconds);
      armour.moveCape(seconds, gait.speed / RUN_PACE, state.dead);

      mixer.update(seconds);
      figure.enlargeHead();
      BOW_T.value = performance.now() / 1000;
      weapon.trackGlow();
      stance.twistSpine();
      if (!state.dead) {
        archer.townCast?.pose();
        if (weapon.update(seconds)) sequence.startUpperBody(STOW);
      }
      weapon.place(seconds, { isDead: state.dead, isAiming: isAiming() });
      glints.update(seconds, state.dead, weapon.object, null);
      frost.update(seconds, flash.strength);
    },

    // Once he has left.
    dispose() {
      weapon.dispose();
      armour.dispose();
      freeSkeletons(root);
    },
  };
  return archer;
}

// The game moves him itself: the roll and the fall are held where they start.
function steadyClips({ roll, death }) {
  for (const clip of [roll, death]) keepInPlace(clip, hipsStart(clip));
}
