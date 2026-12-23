// The Dark fantasy warrior: a Meshy model (public/models/player_warrior.glb) with motion-captured clips from Meshy's
// library, driven by the game through the same functions as the figure drawn in code (hero.js). What he shares with the
// archer is in meshy/; his moves, his weapons, his armour and the weight of his blows are in meshy-warrior/.
import * as THREE from 'three';
import { createForgeGlints } from './forge-glints.js';
import { freeSkeletons } from './free-figure.js';
import { createWarriorArmour } from './meshy-warrior/armour.js';
import { createBlowWeight } from './meshy-warrior/blow-weight.js';
import { createGaze } from './meshy-warrior/gaze.js';
import { createMovePlayer } from './meshy-warrior/move-player.js';
import { createCombo, skillMove } from './meshy-warrior/moves.js';
import { createWeaponTrail } from './meshy-warrior/weapon-trail.js';
import { createWeapons } from './meshy-warrior/weapons.js';
import { createBody } from './meshy/body.js';
import { hipsStart, keepInPlace } from './meshy/clips.js';
import { calmDown, createCondition, frameSeconds, startFighting } from './meshy/condition.js';
import { createCoveredBody } from './meshy/covered-body.js';
import { FLINCH, everydayMove } from './meshy/everyday-moves.js';
import { createGait } from './meshy/gait.js';
import { createHitFlash } from './meshy/hit-flash.js';
import { createIdling } from './meshy/idling.js';
import { createLoops } from './meshy/loops.js';
import { prepareModel } from './meshy/shared-model.js';
import { MODELS } from './models.js';

const FISTS = { RightHand: 0.03, LeftHand: 0.045 }; // metres: a fist on the grip, half closed on the shield's strap
const SHADOW_SIZE = 1.05; // metres
const STEPS_IN_PLACE = /^(walk|run|idle|fwalk|frunl|frunr)$/; // clips that don't travel
const GUARD = { from: 2, to: 12, framesPerSecond: 30, pace: 0.35 }; // a few frames of the guard, rocking gently

// Returns null for anyone but the warrior, and until the model has loaded.
export function makeMeshyWarrior(lookId) {
  const model = lookId?.startsWith('warrior') && MODELS.characters.player_warrior;
  if (!model) return null;
  const { sources, cutClip, hands } = prepareModel(model, { steady: steadyClips, fists: FISTS });

  const covered = createCoveredBody();
  const figure = createBody(model, { dressMaterial: covered.dress, shadowSize: SHADOW_SIZE });
  const { root, bones } = figure;
  const mixer = new THREE.AnimationMixer(figure.body);
  const { idle, walk, fwalk, run, death } = sources;
  const loops = createLoops(mixer, { stance: guardClip(sources.stance), idle, walk, fwalk, run, death });
  const { stance } = loops.actions;
  stance.setLoop(THREE.LoopPingPong, Infinity);
  stance.timeScale = GUARD.pace;
  const gait = createGait(loops, ['walk', 'fwalk']);
  const weight = createBlowWeight(figure);
  const player = createMovePlayer(mixer, cutClip, { onPiece: weight.startPiece, onBlow: weight.land });
  const { sequence } = player;
  const state = createCondition();
  const idling = createIdling({ state, gait, sequence, start });
  const combo = createCombo();
  const gaze = createGaze(figure);
  const weapons = createWeapons(figure, { hands, fists: FISTS });
  const { carry } = weapons;
  const trail = createWeaponTrail(root);
  const armour = createWarriorArmour({ figure, hands, fists: FISTS, covered, carry });
  const flash = createHitFlash(figure.materials);
  const glints = createForgeGlints(root, name => bones[name]);

  // Returns whether he has this move.
  function start(move) {
    if (!move) return false;
    if (state.dead) return true;
    sequence.start(move, gait.speed);
    if (!move.isCasual) startFighting(state);
    if (!move.isEveryday) carry.draw();
    return true;
  }

  // In a fight he stands on guard, and walks on guard unless both his hands are on the weapon.
  function showLoop() {
    const isOnGuard = state.combat > 0 && carry.inHand;
    if (isOnGuard && gait.name === 'idle') loops.show('stance');
    else if (isOnGuard && gait.name === 'walk' && !weapons.isTwoHanded) loops.show('fwalk');
    else loops.show(gait.name);
  }

  // How far round he is in a piece that turns him on the spot (Whirlwind with a two-handed weapon).
  function spinAngle() {
    const { piece, index, seconds } = sequence;
    return piece?.turn ? piece.turn * (index + Math.min(1, seconds / piece.seconds)) : 0;
  }

  function isWatchingTheFight() {
    const { move } = sequence;
    if (state.dead || move?.isEveryday || move?.looksAway) return false;
    return state.combat > 0 || Boolean(move);
  }

  // What is laid over the clips once they have posed him.
  function adjustPose(seconds, rate) {
    weight.bend(seconds * rate, sequence, { hit: flash.strength, isDead: state.dead });
    if (!state.dead) {
      carry.update(seconds, Boolean(sequence.move));
      weapons.hold(seconds * rate, player, gait.name === 'idle');
    }
    trail.update(seconds, sequence, weapons.weapon);
    gaze.update(seconds, isWatchingTheFight());
    if (!state.dead) warrior.townCast?.pose();
    figure.enlargeHead();
  }

  const warrior = {
    root,
    state,
    skinned: true,
    onStep: null, // called with each footstep
    townCast: null, // the Town Portal's gesture (travel-marks.js)
    setGlints: glints.setLevels,
    whenArmourReady: armour.whenReady,
    holdOut: weapons.keepInHand,
    cutRoll: idling.cutRoll,

    get weapon() {
      return weapons.kind;
    },
    get modelled() {
      return weapons.isModelled();
    },
    get legendary() {
      return armour.isLegendary;
    },

    swing: () => start(combo.next(weapons.isTwoHanded)),

    play(name, seconds) {
      return start(everydayMove(name, seconds));
    },

    // `hits`: how many times Whirlwind strikes.
    skill(name, hits) {
      return start(skillMove(name, { hits, isTwoHanded: weapons.isTwoHanded }));
    },

    hurt() {
      flash.start();
      startFighting(state);
      carry.draw();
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

    // The codes: each item's tier and rarity in one number. `legend`: the weapon's Legendary or set id.
    setGear(kind, hasShield, code, shieldCode, legend) {
      weapons.set({
        kind,
        hasShield: Boolean(hasShield),
        code: code | 0,
        shieldCode: shieldCode | 0,
        legend: legend || null,
      });
    },

    setArmour: armour.set,

    // where his weapon hand is
    handR(out) {
      return bones.RightHand.getWorldPosition(out);
    },

    stringPts: () => false, // he has no bow

    update(frame, groundSpeed) {
      const seconds = frameSeconds(frame);
      gait.follow(seconds, groundSpeed);
      calmDown(state, seconds);
      combo.update(seconds);
      if (!state.dead) {
        gait.change();
        showLoop();
        gait.step(warrior.onStep);
      }
      sequence.update(seconds);
      weight.step(seconds);
      idling.update(seconds);
      figure.setHeight(state.lift);
      figure.setTurn(spinAngle());
      flash.update(seconds);

      const rate = weight.takeRate(seconds);
      player.pose(seconds, rate);
      weapons.restoreClip();
      mixer.update(seconds * rate);
      weapons.saveClip();
      adjustPose(seconds, rate);
      glints.update(seconds, state.dead, weapons.weapon?.group, weapons.shield);
    },

    // Once he has left.
    dispose() {
      weapons.dispose();
      armour.dispose();
      trail.dispose();
      freeSkeletons(root);
    },
  };
  return warrior;
}

function guardClip(stance) {
  return THREE.AnimationUtils.subclip(stance, 'guard', GUARD.from, GUARD.to, GUARD.framesPerSecond);
}

// The game moves him itself, so the clips that travel are held over the spot he stands on. Holding each where it starts
// made him jump: some of them start a metre off.
function steadyClips(sources) {
  const spot = hipsStart(sources.idle);
  for (const [name, clip] of Object.entries(sources)) {
    if (!STEPS_IN_PLACE.test(name)) keepInPlace(clip, spot);
  }
}
