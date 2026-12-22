// Dark fantasy player warrior made with Meshy (public/models/player_warrior.glb): a skinned body with motion-captured
// clips from Meshy's library, driven like the archer (meshy-hero.js) through the same interface as the code-built hero
// (hero.js): swing / play / skill / hurt / setDead / setGear / setArmour / update. The sword or hammer sits in his
// closed right hand (the slash clips are right-handed), the shield on his left forearm; his worn armour is the shared
// Blender sets fitted to his skeleton (meshy-armour.js), his weapons the item models (item-models.js). Clip pieces:
// [clip, from s, to s] (the clips are long; each move plays a trimmed piece, rescaled to the game's timing)
import * as THREE from 'three';
import { WARRIOR_TIER_MODELS } from '../../shared/gear-models.js';
import { BACK_DEPTH, createBackCarry } from './back-carry.js';
import { createForgeGlints } from './forge-glints.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MODELS, gltfLoader } from './models.js';
import { addRim } from './hero.js';
import { itemModel, variantOfCode, tierOfCode, hasModel, onItemModel } from './item-models.js';
import { makeArmour } from './armour.js';
import { fitArmourJoints } from './meshy-armour.js';
import { attachArmourDetails, removeArmour } from './armour-details.js';
import { makeSwingTrail } from './swing-trail.js';
import {
  handVerts,
  handFrame,
  curlFingers,
  polish,
  dressPiece,
  hideZones,
  blobTexture,
  worldScale,
  HEAD_SCALE,
  UPPER,
  ONESHOT_W,
  FIDGET_AFTER,
  AMBIENT,
  STOP_TO_PLAY,
  walkOffAfter,
  SPINE,
} from './meshy-hero.js';

// ---- his own armour: Meshy pieces fitted and skinned to his body (tools/blender_archer_armour.py
// with BODY=warrior → public/models/warrior/<slot>_r0.glb), one look per slot worn at every rarity and tier (the
// premium pass shows those: the rarity's glow and the tier's wear or polish), except a set's own pieces
// (WARRIOR_TIER_MODELS). A slot without a piece falls back to the shared Blender sets (armour.js). Loaded once, shared
// by every warrior
const WARRIOR_SLOTS = ['helmet', 'body', 'gloves', 'boots', 'legs'];
const pieceLoader = gltfLoader();
const pieceCache = new Map();
let pieceIndex = null;

const warriorIndex = () =>
  (pieceIndex ||= fetch('/models/warrior/index.json', { cache: 'no-cache' })
    .then(response => (response.ok ? response.json() : {}))
    .catch(() => ({})));

const warriorPiece = (key, v) => {
  if (!pieceCache.has(key)) {
    pieceCache.set(
      key,
      pieceLoader
        .loadAsync(`/models/warrior/${key}.glb${v ? '?v=' + v : ''}`)
        .then(g => g.scene)
        .catch(() => null),
    );
  }
  return pieceCache.get(key);
};

const PI = Math.PI;
export const MESHY_WARRIOR = 'player_warrior';

// pieces of the library clips: [clip, from s, to s]; `at`: when the blow lands within the piece (0..1), for the game's
// timing
// (clip lengths: slash 1.5 s, slash2 3.17, heavy 2.2, upslash 3.17, hammer 1.83, slam 3.0, leap 2.73, spin 2.5, bash
// 2.37, block 3.47, cry 6.17, taunt 4.83, charge 0.63 loop, hit 1.63, roll 2.4)
export const SEG = {
  slash: ['slash', 0.0, 1.3], // a right-hand sword slash
  slash2: ['slash2', 0.6, 2.0], // a slash the other way
  heavy: ['heavy', 0.3, 2.0], // a charged slash: the wind-up, then the blow (Heavy Strike)
  upslash: ['upslash', 0.6, 2.4], // a charged upward slash (Execute)
  hammer: ['hammer', 0.1, 1.7], // a heavy hammer swing
  slam: ['slam', 1.1, 2.7], // a charged ground slam: fist raised, driven into the ground (Ground Slam)
  leapUp: ['leap', 0.2, 1.1], // jump and slam back down: the spring (Leap Slam; the server lifts him 0.55 s)
  leapDown: ['leap', 1.1, 2.0], // the landing
  spin: ['spin', 0.2, 2.2], // an axe spin (Whirlwind)
  bash: ['bash', 0.3, 1.6], // a shield push (Shield Bash)
  block: ['block', 0.2, 1.6], // a block (Shield Wall, Unbreakable)
  cry: ['cry', 0.5, 2.6], // a sword raised with a shout (War Cry, Berserker Rage)
  taunt: ['taunt', 0.5, 2.6], // a chest-pound taunt (Riposte)
  charge: ['charge', 0.0, 0.63], // a forward charge (Shield Charge)
  hit: ['hit', 0.0, 1.25],
  hit1: ['hit1', 0.0, 1.0], // a second flinch, the arm thrown up to cover the face (Meshy #179)
  drink: ['drink', 2.0, 4.8],
  pickup: ['pickup', 0.5, 2.6],
  cheer: ['cheer', 0.0, 1.5],
  talk: ['talk', 0.2, 2.8],
  fidget: ['fidget', 0.0, 5.5],
  fidget2: ['fidget2', 0.0, 4.5],
  roll: ['roll', 0.45, 1.05],
  rise: ['roll', 1.05, 1.5], // the dodge roll (its clip comes with the last batch)
  // two-handed clips (Meshy library #4, #99, #102): plain attacks and skills with a greatsword or a maul, both hands on
  // the haft
  two: ['two', 0.15, 1.5], // an overhead two-handed cut (both hands on the grip throughout; the blow at 1.05 s)
  reap: ['reap', 2.3, 3.45], // the two-handed sweep of a reaping combo (the blow at 3.2 s)
  judge: ['judge', 0.3, 1.3], // a leaping two-handed strike (Heavy Strike with a two-hander; the blow at 0.95 s)
};

// bend radius of the fingers, metres: a fist on the grip, half closed on the shield strap
export const CURL = { RightHand: 0.03, LeftHand: 0.045 };
// where the grip sits in the right fist and how the shield hangs on the left forearm (by eye; metres)
// the shield: metres out of the back of the hand (-P), towards the wrist (-Y), along the fingers' row (K)
export const GRIP_TWEAK = [0, 0.01, 0.02];
export const SHIELD_TWEAK = [-0.07, -0.06, 0.02];
// two-handed weapons: whenever the left fist comes within TWO_HAND[0] m of the grip in the right one (a two-handed
// clip), the weapon turns in the right fist so its haft runs from grip to grip; the hold fades out by TWO_HAND[1] m
// (one-handed clips leave the left hand free)
export const TWO_HANDED = new Set(['sword2', 'hammer']);
export const TWO_HAND = [0.5, 0.8];
// ---- the moves. Each is a run of clip pieces { c: clip, a, e: its
// start and end in the clip, s, dur }; a piece with `imp` (a share of the piece) is the blow: a hit-stop (`stop` s, the
// clips held almost still) and a lunge (`lunge` m forward, out on the draw-back and in after the blow). The blows are
// the moment the blade (or the maul's head) crosses in front of him, measured on the model with the weapon in hand
// (slash 0.61 s, backslash 0.79, the triple combo's second cut 1.57, charged slash 1.22, upward slash 1.05, thrust
// 0.80, double combo 0.66 and 1.21, two-handed cut 1.10, reaping 2.60 and 4.13, leaping strike 1.03, hammer 1.62, blade
// spin 0.40, 1.10, 1.70, spin jump 0.93). They used to be the right hand's fastest moment, which came 0.2-0.8 s early,
// so the damage landed before the blade: slash 0.40 s, slash2 1.07, heavy 0.90, upslash 0.80, hammer 1.20, slam 1.27,
// leap 0.80, spin 0.70, bash 0.90, two 0.83, reap 2.60 and 3.37, judge 0.77, cry (the raised sword) 0.87, taunt (the
// pound) 1.70. Each blow lands when the server's hit does (shared/skills.js windup; 0.25 s for plain attacks and the
// others)
const X = (c, a, e, dur, more) => ({ c, a, e, dur, ...more });
// (lunges kept small: his feet don't step with them)
const STRIKE = { stop: 0.06, lunge: 0.12 };
const HEAVY = { stop: 0.11, lunge: 0.2 };
const SLAM = { stop: 0.13, lunge: 0 };

export const MOVES = {
  // plain attacks: the triple combo's three cuts (blows at 0.57, 1.20, 1.77 s, Meshy #105), two cuts and a reaping
  // finisher with a greatsword, the hammer's swing for a maul
  combo1: [X('slash', 0.3, 0.61, 0.25, { imp: 1, ...STRIKE }), X('slash', 0.61, 1.0, 0.3)],
  combo2: [X('slash2', 0.5, 0.79, 0.25, { imp: 1, ...STRIKE }), X('slash2', 0.79, 1.15, 0.3)],
  combo3: [X('combo', 1.25, 1.57, 0.25, { imp: 1, stop: 0.09, lunge: 0.18 }), X('combo', 1.57, 2.0, 0.38)],
  two1: [X('two', 0.75, 1.1, 0.25, { imp: 1, stop: 0.08, lunge: 0.14 }), X('two', 1.1, 1.6, 0.36)],
  two2: [X('reap', 2.3, 2.6, 0.25, { imp: 1, ...STRIKE }), X('reap', 2.6, 3.0, 0.3)],
  two3: [X('reap', 3.8, 4.13, 0.25, { imp: 1, stop: 0.09, lunge: 0.15 }), X('reap', 4.13, 4.6, 0.36)],
  // a second string for a sword and shield (Meshy #199 Weapon Combo): a rising cut, a diagonal cut down over the
  // shield, a wide sweep; the blade crosses in front at 0.69, 1.35 and 2.27 s, and the three run on from each other in
  // the clip
  wcombo1: [X('wcombo', 0.4, 0.69, 0.25, { imp: 1, ...STRIKE }), X('wcombo', 0.69, 1.05, 0.32)],
  wcombo2: [X('wcombo', 1.08, 1.35, 0.25, { imp: 1, ...STRIKE }), X('wcombo', 1.35, 1.75, 0.32)],
  wcombo3: [X('wcombo', 1.92, 2.27, 0.25, { imp: 1, stop: 0.09, lunge: 0.18 }), X('wcombo', 2.27, 2.75, 0.4)],
  hammer1: [X('hammer', 1.25, 1.62, 0.26, { imp: 1, stop: 0.09, lunge: 0.14 }), X('hammer', 1.62, 1.83, 0.3)],
  // the skills
  // the charged axe chop (#237: the blow at 3.50 s)
  heavy: [X('heavy', 0.75, 1.22, 0.4, { imp: 1, ...HEAVY }), X('heavy', 1.22, 1.7, 0.45)],
  heavyTwo: [X('judge', 0.6, 1.03, 0.4, { imp: 1, ...HEAVY }), X('judge', 1.03, 1.6, 0.45)],
  // (the head comes through in front at 1.53 s, sampled)
  heavyHammer: [X('hammer', 1.0, 1.55, 0.4, { imp: 1, ...HEAVY }), X('hammer', 1.55, 1.83, 0.4)],
  cleave: [
    X('combo2', 0.38, 0.72, 0.22, { imp: 1, stop: 0.07, lunge: 0.12 }),
    X('combo2', 0.72, 1.21, 0.36, { imp: 1, stop: 0.05 }),
    X('combo2', 1.21, 1.6, 0.35),
  ], // the double combo: two sweeps (#92; the blade across his front at 0.71 and 1.19 s, sampled)
  cleaveTwo: [X('reap', 2.3, 2.6, 0.22, { imp: 1, stop: 0.07, lunge: 0.12 }), X('reap', 2.6, 3.05, 0.35)],
  bash: [
    X('charge', 0.0, 0.25, 0.1),
    X('bash', 0.55, 0.9, 0.2, { imp: 1, stop: 0.1, lunge: 0.22 }),
    X('bash', 0.9, 1.5, 0.4),
  ],
  // (the fist on the ground at 1.78 s: see Earthbreaker below)
  slam: [X('slam', 0.25, 0.45, 0.15), X('slam', 1.22, 1.78, 0.3, { imp: 1, ...SLAM }), X('slam', 1.78, 2.5, 0.5)],
  // the jump attack (#86), re-cut (sampled: crouched until 1.5 s, off the ground at 1.68, highest at 2.03,
  // feet down at 2.40, the weapon in the ground at 2.5). It used to play the crouch through the flight and spring up as
  // he landed. Now: the take-off and the flight while the server carries him (0.55 s; it doesn't lift him: the clip's
  // own jump is his height), the weapon driven in on landing
  leap: [X('jumpatk', 1.5, 2.4, 0.55)],
  land: [X('jumpatk', 2.4, 2.5, 0.08, { imp: 1, ...SLAM }), X('jumpatk', 2.5, 3.2, 0.5)],
  // the thrust-slash (#240)
  execute: [X('thrust', 0.4, 0.8, 0.4, { imp: 1, stop: 0.14, lunge: 0.2 }), X('thrust', 0.8, 1.3, 0.45)],
  executeTwo: [X('two', 0.6, 1.1, 0.4, { imp: 1, stop: 0.14, lunge: 0.18 }), X('two', 1.1, 1.6, 0.45)],
  warcry: [X('rage', 0.35, 0.87, 0.35, { imp: 1, stop: 0.06 }), X('rage', 0.87, 2.1, 0.8)], // shouting in fury (#51)
  berserk: [X('taunt', 1.3, 2.7, 0.75), X('rage', 0.35, 0.87, 0.3, { imp: 1, stop: 0.08 }), X('rage', 0.87, 2.2, 0.8)],
  wall: [X('block', 0.15, 0.77, 0.3, { imp: 1, stop: 0.05 }), X('block', 0.77, 1.7, 0.75)],
  riposte: [
    X('parry', 0.0, 0.4, 0.28),
    X('slash', 0.38, 0.68, 0.18, { imp: 1, ...STRIKE }),
    X('slash', 0.68, 1.0, 0.26),
  ], // (the cut fastest at 0.69 s, sampled)
  unbreakable: [
    X('stomp', 0.0, 0.27, 0.3, { imp: 1, stop: 0.08 }),
    X('block', 0.15, 0.77, 0.25),
    X('block', 0.77, 1.8, 0.75),
  ], // an angry stamp (#255; the foot down at 0.27 s), then braced
  // a fighting run, shield first (#10; was #510's plain charge)
  charge: [X('frunr', 0.0, 0.54, 0.25), X('frunr', 0.0, 0.54, 0.25)],
  chargeHit: [X('bash', 0.75, 0.9, 0.06, { imp: 1, stop: 0.12, lunge: 0.14 }), X('bash', 0.9, 1.5, 0.4)],
  // Earthbreaker (docs/warrior-paths.md): the blows land on each skill's windup (fault 0.35 s, tremor and rift 0.45,
  // spires 0.4)
  // the hammer brought down into the ground (the tip on the ground at 1.74 s)
  fault: [X('hammer', 1.15, 1.74, 0.35, { imp: 1, ...SLAM }), X('hammer', 1.74, 1.83, 0.3)],
  // Each blow's piece now ends on the frame the weapon reaches the ground (or the foot lands), sampled from the clips
  // with the weapon in hand: hammer 1.74 s, slam 1.78 (raised from 0.45 to 1.17, the hold skipped), stomp's feet down
  // at 0.27 and 0.84, the leaping strike's landing 1.08. Before, the ground burst while the weapon was still overhead
  // (up to 0.5 s early).
  tremor: [X('slam', 0.25, 0.45, 0.15), X('slam', 1.22, 1.78, 0.3, { imp: 1, ...SLAM }), X('slam', 1.78, 2.5, 0.5)],
  rift: [X('slam', 0.25, 0.45, 0.15), X('slam', 1.22, 1.78, 0.3, { imp: 1, ...SLAM }), X('slam', 1.78, 2.5, 0.5)],
  // the angry stomp (#255): its second stamp
  spires: [X('stomp', 0.48, 0.84, 0.4, { imp: 1, ...SLAM }), X('stomp', 0.84, 1.33, 0.45)],
  roar: [
    X('stomp', 0.0, 0.27, 0.3, { imp: 1, stop: 0.08 }),
    X('rage', 0.35, 0.87, 0.3, { imp: 1, stop: 0.06 }),
    X('rage', 0.87, 2.1, 0.8),
  ], // a stamp, then the shout
  // the leaping strike, as the maul forms above the spot
  titan: [X('judge', 0.25, 1.08, 0.5, { imp: 1, stop: 0.16, lunge: 0 }), X('judge', 1.08, 1.8, 0.6)],
};

// Whirlwind: a blade-spin piece for each of its hits, 0.25 s apart (#91, its blows at 0.30, 0.63, 1.20 s), then a 360°
// spin jump to end it (#397)
const SPIN_PIECES = [
  [0.05, 0.4],
  [0.4, 1.1],
  [1.1, 1.7],
]; // (each ends as the blade sweeps past in front: 0.40, 1.10, 1.70 s)

const spins = n =>
  [...Array(n)]
    .map((_, index) => {
      const [a, e] = SPIN_PIECES[index % 3];
      return X('bladespin', a, e, 0.25, { imp: 1, stop: 0.04, lunge: 0 });
    })
    .concat([X('powerspin', 0.5, 0.93, 0.25, { imp: 1, stop: 0.08 }), X('powerspin', 0.93, 1.5, 0.35)]);

const prepared = new WeakMap();

// trimmed clips, shared by every warrior on screen; his hands closed once on the geometry
function prepare(m) {
  if (prepared.has(m)) return prepared.get(m);
  const src = Object.fromEntries(m.gltf.animations.map(animation => [animation.name, animation]));
  // every clip but the walk, the run and the idle is played in place: its hips held over his standing spot, the idle's,
  // all the way through. (They used to be held at the clip's own first frame, which in the combos and the thrust is a
  // metre off: he jumped there as the move began and back as it ended.) The game moves him itself
  const rest = src.idle?.tracks.find(track => track.name === 'Hips.position')?.values;
  // (the walks and runs step in place already)
  if (rest) {
    for (const [key, value] of Object.entries(src)) {
      if (/^(walk|run|idle|fwalk|frunl|frunr)$/.test(key)) continue;
      const track = value.tracks.find(track => track.name === 'Hips.position');
      if (!track) continue;
      const v = track.values;
      for (let index = 0; index < v.length; index += 3) {
        v[index] = rest[0];
        v[index + 2] = rest[2];
      }
    }
  }

  const sub = (name, [clip, a, b], upper) => {
    const c = src[clip];
    if (!c) return null;
    const s = THREE.AnimationUtils.subclip(c, name, Math.round(a * 30), Math.round(Math.min(b, c.duration) * 30), 30);
    if (upper) s.tracks = s.tracks.filter(track => UPPER.test(track.name));
    return s;
  };
  const P = { full: {}, upper: {}, src, hands: {} };
  for (const [key, value] of Object.entries(SEG)) {
    P.full[key] = sub(key, value, false);
    P.upper[key] = sub(key + '_u', value, true);
  }
  const skinned = [];
  m.gltf.scene.updateMatrixWorld(true);
  m.gltf.scene.traverse(part => {
    if (part.isSkinnedMesh) skinned.push(part);
  });
  for (const name of Object.keys(CURL)) {
    const bone = skinned[0]?.skeleton.bones.find(bone => bone.name === name);
    if (!bone) continue;
    const unit = new THREE.Vector3().setFromMatrixScale(bone.matrixWorld).x * m.scale;
    let best = null;
    for (const sm of skinned) {
      const hv = handVerts(sm, bone);
      if (hv && (!best || hv.verts.length > best.verts.length)) best = hv;
    }
    if (!best || best.verts.length < 60) continue;
    const fr = (P.hands[name] = handFrame(best.verts, unit));
    for (const sm of skinned) {
      curlFingers(sm, bone, fr, CURL[name]);
    }
  }
  prepared.set(m, P);
  return P;
}

// where the grip sits in the closed right hand: along the fingers' row (K, towards the thumb, so the blade stands out
// past it), the edges towards the palm and the back of the hand (P), in the hollow of the fist
function gripPose(fr) {
  const { K, P: Pn, F, y0, unit } = fr;
  const C = new THREE.Vector3(F.x, y0, F.z).multiplyScalar(unit).addScaledVector(Pn, CURL.RightHand);
  const e2 = K.clone();
  const e1 = Pn.clone();
  const e3 = new THREE.Vector3().crossVectors(e1, e2);
  const pos = C.clone()
    .addScaledVector(Pn, GRIP_TWEAK[0])
    .addScaledVector(new THREE.Vector3(0, 1, 0), GRIP_TWEAK[1])
    .addScaledVector(K, GRIP_TWEAK[2]);
  return { pos, quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(e1, e2, e3)) };
}

// the shield on the left hand: its face (+Z) out of the back of the hand (-P, away from the palm that grips it), its
// top (+Y) up the forearm (-Y of the hand), held a little out from the hand and back towards the wrist
function shieldPose(fr) {
  const { K, P: Pn, F, y0, unit } = fr;
  const Y = new THREE.Vector3(0, 1, 0);
  const e3 = Pn.clone().negate();
  const e2 = Y.clone().negate();
  const e1 = new THREE.Vector3().crossVectors(e2, e3);
  const pos = new THREE.Vector3(F.x, y0, F.z)
    .multiplyScalar(unit)
    .addScaledVector(Pn, SHIELD_TWEAK[0])
    .addScaledVector(Y, SHIELD_TWEAK[1])
    .addScaledVector(K, SHIELD_TWEAK[2]);
  return { pos, quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(e1, e2, e3)) };
}

export function makeMeshyWarrior(lookId) {
  if (!/^warrior/.test(lookId)) return null;
  const character = MODELS.characters[MESHY_WARRIOR];
  if (!character) return null;
  const P = prepare(character);
  const root = new THREE.Group();
  const body = cloneSkinned(character.gltf.scene);
  body.scale.setScalar(character.scale);
  body.position.y = -character.minY * character.scale;
  root.add(body);
  // hideU: the chest, the hair and the shins stop drawing under worn body armour, a helm and boots (meshy-armour.js
  // zones), so his own cuirass can't poke through them
  const mats = [];
  const hideU = { value: new THREE.Vector3(0, 0, 0) };
  const coverU = { value: new THREE.Vector4(0, 0, 0, 0) };
  const headHidden = { value: 0 };
  body.traverse(part => {
    if (part.isMesh) {
      part.material = addRim(polish(hideZones(part.material.clone(), hideU, coverU, headHidden)));
      mats.push(part.material);
      part.frustumCulled = false;
      part.castShadow = true;
      part.receiveShadow = true;
    }
  });
  const headBone = body.getObjectByName('Head');
  const neckBone = body.getObjectByName('neck');
  // his eyes on the fight: the motion capture turns the head up to 90° aside and 70° down in the swings and flinches,
  // and with a blow every second that read as a head thrown about. In a fight the neck and head are turned most of the
  // way back towards where he faces (a little down, to the enemy), over the clips. FACE: the way the face looks in the
  // head bone's own frame, from the bind pose (he faces +Z there)
  body.rotation.y = character.yaw || 0;
  body.updateMatrixWorld(true);
  const FACE = headBone
    ? new THREE.Vector3(0, 0, 1).applyQuaternion(headBone.getWorldQuaternion(new THREE.Quaternion()).invert())
    : null;
  // moves that leave the sword and shield on his back
  const KEEPS_STOWED = new Set(['roll', 'drink']);
  const NO_LOOK = new Set(['whirl', 'spin', 'roll', 'fidget', 'drink', 'pickup', 'cheer', 'talk']);
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 1.05),
    new THREE.MeshBasicMaterial({
      map: blobTexture(),
      color: 0x000000,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    }),
  );
  blob.rotation.x = -PI / 2;
  blob.position.y = 0.012;
  blob.renderOrder = 1;
  root.add(blob);
  const bone = n => {
    let b = null;
    body.traverse(part => {
      if (!b && part.isBone && part.name === n) b = part;
    });
    return b;
  };
  const lHand = bone('LeftHand');
  const rHand = bone('RightHand');
  const spine = SPINE.map(bone).filter(Boolean);
  const holder = (b, name) => {
    const group = new THREE.Group();
    group.name = name;
    if (b) {
      group.scale.setScalar(1 / (character.scale * worldScale(b, body)));
      b.add(group);
    } else {
      root.add(group);
    }
    return group;
  };
  const mainG = holder(rHand, 'main');
  const offG = holder(lHand, 'off');
  const carry = createBackCarry(holder(bone('Spine'), 'back'), bone);

  const mixer = new THREE.AnimationMixer(body);
  const act = clip => (clip ? mixer.clipAction(clip) : null);
  // (#580: his guard up, sword and shield ready)
  const stanceClip = P.src.stance ? THREE.AnimationUtils.subclip(P.src.stance, 'stance_loop', 2, 12, 30) : null;
  const A = {
    stance: stanceClip ? act(stanceClip) : null,
    idle: act(P.src.idle),
    walk: act(P.src.walk),
    fwalk: act(P.src.fwalk),
    run: act(P.src.run),
    death: act(P.src.death),
  };
  // (a few frames of the guard, rocking gently)
  if (A.stance) {
    A.stance.setLoop(THREE.LoopPingPong, Infinity);
    A.stance.timeScale = 0.35;
  }
  if (A.death) {
    A.death.setLoop(THREE.LoopOnce, 1);
    A.death.clampWhenFinished = true;
  }
  // ground speed of the walk and run clips at 1x (the archer's clips)
  const GAIT_WALK = 1.1;
  const GAIT_RUN = 3.5;
  const state = { combat: 0, dead: false, lift: 0, sit: false };
  let base = null;
  let speedS = 0;
  let hitT = 0;
  let gait = 'idle';
  let idleT = 0;
  let fidgetAt = FIDGET_AFTER[0] + Math.random() * (FIDGET_AFTER[1] - FIDGET_AFTER[0]);
  let swingN = 0;
  let seq = null;
  let segI = 0;
  let segT = 0;
  let cur = null;
  let seqStart = 0;
  let clock = 0;
  let upperOnly = false;
  const fadeBase = n => {
    const next = A[n];
    if (!next || base === next) return;
    next.reset().setEffectiveWeight(1).fadeIn(0.22).play();
    if (base) base.fadeOut(0.22);
    base = next;
  };
  fadeBase('idle');
  // a clip piece of a move, cut once and shared by every warrior on screen (upper: the upper body only, while he walks)
  const pieceOf = (s, upper) => {
    const K = (upper ? 'u:' : 'f:') + s.c + ':' + s.a + ':' + s.e;
    const C = (P.cut ||= {});
    if (K in C) return C[K];
    const src = P.src[s.c];
    if (!src) return (C[K] = null);
    const c = THREE.AnimationUtils.subclip(
      src,
      K,
      Math.round(s.a * 30),
      Math.max(Math.round(s.a * 30) + 1, Math.round(Math.min(s.e, src.duration) * 30)),
      30,
    );
    if (upper) c.tracks = c.tracks.filter(track => UPPER.test(track.name));
    return (C[K] = c);
  };
  // the blow's hit-stop, lunge and lean
  const fx = { stop: 0, lunge: 0, lungeT: 0, lungeIn: 0, out: 0, lean: 0, leanT: 9, leanS: 0 };
  // timing within a piece. The clips are squeezed to the game's timing (a plain swing's draw-back plays at up to 2x),
  // and played evenly that made the blade cross faster than the man in the motion capture ever swung it. Now a blow's
  // piece plays its draw-back quicker and slows into the contact, so the blade crosses at the recorded speed, and the
  // follow-through leaves the contact at the recorded speed too and takes up the squeeze after it; the contact still
  // falls at the piece's end, with the server's hit. p(k) = a k + (1 - a) k^2: p'(0) = a, p'(1) = 2 - a
  const ramp = a => {
    a = THREE.MathUtils.clamp(a, 0.15, 1.85);
    return k => a * k + (1 - a) * k * k;
  };
  const LIN = k => k;
  function startSeg() {
    const s = seq[segI];
    const clip = s.c ? pieceOf(s, upperOnly) : (upperOnly ? P.upper : P.full)[s.seg];
    if (!clip) {
      endSeq();
      return;
    }
    s.hit = false;
    if (s.lunge && !upperOnly) {
      fx.lunge = s.lunge;
      fx.lungeT = 0;
      fx.lungeIn = s.dur * (s.imp ?? 1);
    }
    // r: how much faster than recorded
    s.pt = 0;
    s.cd = clip.duration;
    const r = clip.duration / Math.max(0.05, s.dur);
    // (a blow straight after a blow, Whirlwind's spins and Cleave's second sweep: evenly)
    const after = segI && seq[segI - 1].imp === 1;
    if (s.imp === 1) {
      if (after) {
        s.warp = LIN;
      } else {
        s.warp = ramp(2 - 1 / r);
      }
    } else if (after) {
      s.warp = ramp(1 / r);
    } else {
      s.warp = LIN;
    }
    const a = mixer.clipAction(clip);
    a.stopFading();
    a.reset();
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
    // (its time is set each frame by the piece's warp)
    a.timeScale = 0;
    a.time = 0;
    a.play();
    // into the move: the move's layer fades in over the loop beneath; from one piece to the next: the two cross within
    // the layer
    // (the piece going out plays on)
    if (lay.cur && lay.cur !== a) {
      if (lay.prev && lay.prev !== a) lay.prev.stop();
      lay.prev = lay.cur;
      lay.prev.timeScale = lay.prev.getClip().duration / Math.max(0.05, seq[segI - 1]?.dur || s.dur);
    } else if (lay.prev === a) lay.prev = null;
    lay.cur = a;
    lay.x = lay.prev ? 0 : 1;
    lay.xd = 0.1;
    layTo(seq.share ?? 1, lay.share > 0.5 ? 0.1 : 0.15);
    cur = a;
    segT = 0;
    tickLayer(0);
  }
  function endSeq(fade = 0.22) {
    if (cur) {
      const s = seq?.[Math.min(segI, seq.length - 1)];
      cur.timeScale = cur.getClip().duration / Math.max(0.05, s?.dur || 0.3);
      layTo(0, Math.max(0.28, fade));
    }
    cur = null;
    seq = null;
  }
  // the move's layer (reworked 3 Dec): a move outweighs the loop beneath it with a heavy weight (ONESHOT_W), and fading
  // that weight straight down made the whole change land in the last frame or two (a pop); so the share of the pose the
  // move holds runs smoothly, and the weight comes from it (share s ⇒ weight s / (1 - s) against the loop's 1). Its
  // pieces cross inside that share: fading each piece by its own share let the guard stance beneath take a third of the
  // pose halfway through every change of piece (the sword arm dipped towards it and back, up to 14 cm in a frame, even
  // during the hit-stop)
  const lay = { cur: null, prev: null, share: 0, from: 0, to: 0, t: 0, d: 1, x: 1, xd: 0.1 };
  const weightOf = s => (s >= 0.975 ? ONESHOT_W : s / (1 - s));
  function layTo(to, d) {
    lay.from = lay.share;
    lay.to = to;
    lay.t = 0;
    lay.d = d;
  }
  function tickLayer(dt) {
    if (!lay.cur) return;
    lay.t += dt;
    const k = Math.min(1, lay.t / lay.d);
    lay.share = lay.from + (lay.to - lay.from) * k * k * (3 - 2 * k);
    if (lay.prev) {
      lay.x = Math.min(1, lay.x + dt / lay.xd);
      if (lay.x >= 1) {
        lay.prev.stop();
        lay.prev = null;
      }
    }
    const x = lay.prev ? lay.x * lay.x * (3 - 2 * lay.x) : 1;
    const W = weightOf(lay.share);
    lay.cur.setEffectiveWeight(W * x);
    lay.prev?.setEffectiveWeight(W * (1 - x));
    if (k >= 1 && !lay.to) {
      lay.cur.stop();
      lay.prev?.stop();
      lay.cur = lay.prev = null;
      lay.share = 0;
    }
  }
  function play(list, kind) {
    if (state.dead) return true;
    // (a clip the model doesn't have)
    if (!list.some(s => (s.c ? !!P.src[s.c] : !!P.full[s.seg]))) return false;
    const ambient = AMBIENT.has(kind);
    upperOnly =
      !['roll', 'charge', 'leap', 'land', 'chargeHit', 'slam'].includes(kind) &&
      !STOP_TO_PLAY.has(kind) &&
      speedS > 0.4;
    seq = list;
    segI = 0;
    seqStart = clock;
    seq.kind = kind;
    startSeg();
    if (!ambient) state.combat = 4;
    if (!ambient && !KEEPS_STOWED.has(kind)) carry.draw();
    idleT = 0;
    return true;
  }
  // plain blows: a sword and shield alternate the two slashes; a greatsword the overhead cut and the sweep; a maul its
  // swing and the cut
  const has = seg => !!P.full[seg];
  // plain attacks: a three-blow combo for a sword (slash, backslash, a heavy finisher), two cuts and a reaping finisher
  // for a greatsword, the hammer's swing for a maul; it starts over when he hasn't swung for 1.4 s
  let comboN = 0;
  let lastSwing = -9;
  let string = 0; // which of the sword's two strings: taken in turn each time a combo starts over
  const swing = () => {
    const weapon = api.weapon;
    comboN = clock - lastSwing > 1.4 ? 0 : (comboN + 1) % 3;
    lastSwing = clock;
    swingN++;
    if (!comboN && P.src.wcombo) string ^= 1;
    let k;
    if (weapon === 'hammer') {
      if (comboN === 2 && has('two')) {
        k = 'two1';
      } else {
        k = 'hammer1';
      }
    } else if (weapon === 'sword2' && has('two') && has('reap')) {
      k = ['two1', 'two2', 'two3'][comboN];
    } else {
      k = [string ? 'wcombo' : 'combo', comboN + 1].join('');
    }
    return play(MOVES[k], 'swing');
  };

  // ---- weapons and the shield
  let held = null;
  let shieldGroup = null;
  // the swing trail (swing-trail.js): drawn between the weapon's trail marks through the striking part of a blow
  const marks = { base: null, tip: null };
  const trail = makeSwingTrail();
  const STRIKE = new Set(['swing', 'heavy', 'cleave', 'upslash', 'spin']);
  const SLAMS = new Map([
    ['fault', 'hot'],
    ['tremor', 'hot'],
    ['rift', 'hot'],
    ['titan', 'hot'],
    ['land', 'fury'],
  ]);
  // the weapon slams: a molten trail through the blow and just after it (Earthbreaker; Leap Slam's landing in Fury's
  // red, 8 Dec)
  // the trail's colour for the rest (swing-trail.js; Fury's blows red-hot, Bulwark's cuts cold steel)
  const STYLE = { cleave: 'fury', execute: 'fury', whirl: 'fury', riposte: 'steel' };
  function buildWeapon(kind, shield, wq, sq, wl) {
    for (const item of [held?.g, shieldGroup]) {
      item?.removeFromParent();
      item?.traverse(part => {
        if (!part.userData.shared) part.geometry?.dispose();
      });
    }
    held = null;
    shieldGroup = null;
    marks.base = marks.tip = null;
    const object =
      kind && kind !== 'bow' && kind !== 'crossbow' ? itemModel(kind, variantOfCode(wq), tierOfCode(wq)) : null;
    if (object) {
      object.traverse(part => {
        part.userData.shared = true;
      });
      const group = new THREE.Group();
      mainG.add(group);
      group.add(object);
      if (P.hands.RightHand) {
        const gp = gripPose(P.hands.RightHand);
        group.position.copy(gp.pos);
        group.quaternion.copy(gp.quat);
      } else {
        group.rotation.set(PI / 2 - 0.2, 0, 0);
      }
      held = {
        g: group,
        kind,
        pos: group.position.clone(),
        q: group.quaternion.clone(),
        two: TWO_HANDED.has(kind) && !!P.hands.LeftHand && !!P.hands.RightHand,
      };
      marks.base = object.getObjectByName('trail_base') || null;
      marks.tip = object.getObjectByName('trail_tip') || null;
    }
    const sm = shield ? itemModel('shield', variantOfCode(sq), tierOfCode(sq)) : null;
    if (sm) {
      sm.traverse(part => {
        part.userData.shared = true;
      });
      const group = new THREE.Group();
      shieldGroup = group;
      offG.add(group);
      group.add(sm);
      if (P.hands.LeftHand) {
        const sp = shieldPose(P.hands.LeftHand);
        group.position.copy(sp.pos);
        group.quaternion.copy(sp.quat);
      } else {
        group.position.set(-0.07, 0.02, 0.02);
        group.rotation.set(0, -PI / 2, 0);
      }
    }
    carry.setItems(held?.g || null, shieldGroup);
    api.weapon = kind;
    api.shield = !!shield;
    api.wq = wq;
    api.sq = sq;
    api.wl = wl || null;
    api.modelled = (!kind || !hasModel(kind) || !!object) && (!shield || !!sm);
  }

  // the two-hand hold (TWO_HAND above): the left fist's hollow in the left holder's metres, the right grip in the right
  // holder's; scratch vectors
  const LGRIP = P.hands.LeftHand
    ? (({ F, y0, unit, P: Pn }) =>
        new THREE.Vector3(F.x, y0, F.z).multiplyScalar(unit).addScaledVector(Pn, CURL.LeftHand))(P.hands.LeftHand)
    : null;
  const look = { w: 0, at: new THREE.Vector3(), to: new THREE.Vector3() };
  // (the lean's scratch)
  const rotation = new THREE.Quaternion();
  const qP = new THREE.Quaternion();
  const qB = new THREE.Quaternion();
  const axL = new THREE.Vector3();
  const axB = new THREE.Vector3();
  const lw = new THREE.Vector3();
  const rw = new THREE.Vector3();
  const dirL = new THREE.Vector3();
  const yL = new THREE.Vector3();
  const inv = new THREE.Matrix4();
  const qA = new THREE.Quaternion();
  const qT = new THREE.Quaternion();
  function twoHandHold() {
    mainG.updateWorldMatrix(true, false);
    offG.updateWorldMatrix(true, false);
    lw.copy(LGRIP).applyMatrix4(offG.matrixWorld);
    rw.copy(held.pos).applyMatrix4(mainG.matrixWorld);
    const distance = lw.distanceTo(rw);
    let w = 1 - THREE.MathUtils.smoothstep(distance, TWO_HAND[0], TWO_HAND[1]);
    // grip to grip, in the right holder's frame
    dirL.copy(lw).applyMatrix4(inv.copy(mainG.matrixWorld).invert()).sub(held.pos).normalize();
    yL.set(0, 1, 0).applyQuaternion(held.q); // the weapon's length as the fist holds it
    // the left hand behind the pommel: not a hold
    if (dirL.dot(yL) < 0.2) w = 0;
    if (w <= 0) {
      held.g.quaternion.copy(held.q);
      return;
    }
    qT.copy(held.q).premultiply(qA.setFromUnitVectors(yL, dirL));
    held.g.quaternion.copy(held.q).slerp(qT, w);
  }

  const glints = createForgeGlints(root, bone);
  const api = {
    setGlints: glints.setLevels,
    root,
    body,
    mats,
    state,
    weapon: null,
    shield: false,
    skinned: true,
    meshy: true,
    onStep: null,
    bowFx: null,
    bowPos: new THREE.Vector3(),
    swing() {
      return swing();
    },
    play(name, dur) {
      if (name === 'roll') {
        return play(
          [
            { seg: 'roll', dur: (dur || 0.42) * 1.12 },
            { seg: 'rise', dur: 0.26 },
          ],
          'roll',
        );
      }
      if (name === 'drink') return play([{ seg: 'drink', dur: dur || 1.4 }], 'drink');
      if (name === 'pickup') return play([{ seg: 'pickup', dur: 1.15 }], 'pickup');
      if (name === 'cheer') return play([{ seg: 'cheer', dur: 1.5 }], 'cheer');
      if (name === 'talk') return play([{ seg: 'talk', dur: 2.6 }], 'talk');
      if (name === 'slam') return play([{ seg: 'slam', dur: dur ? dur * 1.6 : 0.95 }], 'slam');
      if (name === 'cry') {
        return play([{ seg: 'cry', dur: Math.max(0.9, (dur || 0.7) * 1.4) }], 'cry');
      }
      if (name === 'spin') return play([{ seg: 'spin', dur: Math.max(0.8, dur || 0.85) }], 'spin');
      if (name === 'hit') return play([{ seg: 'hit', dur: 0.6 }], 'hit');
      return false;
    },
    skill(name, n) {
      const two = TWO_HANDED.has(api.weapon);
      const hammer = api.weapon === 'hammer';
      const M =
        {
          heavy: hammer ? 'heavyHammer' : two && has('judge') ? 'heavyTwo' : 'heavy',
          cleave: two && has('reap') ? 'cleaveTwo' : 'cleave',
          execute: two && has('two') ? 'executeTwo' : 'execute',
          upslash: two && has('two') ? 'executeTwo' : 'execute',
          block: 'wall',
        }[name] || name;
      if (name === 'whirl' || name === 'spin') return play(spins(Math.max(1, n | 0 || 3)), 'whirl');
      return MOVES[M] ? play(MOVES[M], name) : false;
    },
    handR(out) {
      return rHand ? rHand.getWorldPosition(out) : null;
    },
    stringPts() {
      return false;
    },
    // the weapons always in hand (the character window's figure)
    holdOut() {
      carry.keepInHand();
    },
    hurt() {
      hitT = 0.18;
      state.combat = 4;
      carry.draw();
      if (!seq && !state.dead) {
        upperOnly = true;
        seq = [{ seg: 'hit', dur: 0.6 }];
        seq.share = 0.45;
        segI = 0;
        seqStart = clock;
        seq.kind = 'hit';
        startSeg();
      }
    },
    setDead(d) {
      if (d && !state.dead) {
        state.dead = true;
        endSeq();
        if (base) base.fadeOut(0.12);
        if (A.death) {
          A.death.reset().setEffectiveWeight(1).fadeIn(0.12).play();
          base = A.death;
        }
      } else if (!d && state.dead) {
        state.dead = false;
        A.death?.stop();
        base = null;
        fadeBase('idle');
      }
    },
    setSit(v) {
      state.sit = v;
    },
    setStyle() {},
    setWard() {},
    setLift(y) {
      state.lift = y;
    },
    setGear(kind, shield, wq = 0, sq = 0, wl = null) {
      if (
        kind !== api.weapon ||
        !!shield !== api.shield ||
        (wq | 0) !== (api.wq | 0) ||
        (sq | 0) !== (api.sq | 0) ||
        (wl || null) !== api.wl
      ) {
        buildWeapon(kind, shield, wq | 0, sq | 0, wl || null);
      }
    },
    // worn armour (ar: helmet, body, gloves, boots, legs, each tier * 4 + rarity + 1): a set's own piece at its tier,
    // his standard Meshy piece where the slot has one, the shared Blender set otherwise
    setArmour(ar) {
      const key = String(ar || '');
      if (key === wornKey) return;
      wornKey = key;
      lastAr = ar;
      const rest = [...(ar || [0, 0, 0, 0])];
      WARRIOR_SLOTS.forEach((slot, index) => {
        const code = ar?.[index] | 0;
        if (slot === 'helmet' || pieceFor(slot, code)) rest[index] = 0;
        wearPiece(slot, code);
      });
      armour.set(rest);
      hideCovered();
      for (const material of mats) {
        addRim(material);
      }
      api.legendary = (ar || []).some(v => v && (v - 1) % 4 === 3);
    },
    cutRoll() {
      if (seq?.kind === 'roll' && clock - seqStart > 0.3) endSeq(0.1);
    },
    update(dt, speed) {
      dt = Math.max(1e-4, Math.min(dt || 0, 0.05));
      clock += dt;
      speedS += (speed - speedS) * Math.min(1, dt * 10);
      state.combat = Math.max(0, state.combat - dt);
      if (!state.dead) {
        if (gait === 'run') {
          if (speedS < 1.5) {
            gait = 'walk';
          } else {
            gait = 'run';
          }
        } else if (speedS > 1.9) {
          gait = 'run';
        } else if (gait === 'walk') {
          if (speedS < 0.3) {
            gait = 'idle';
          } else {
            gait = 'walk';
          }
        } else if (speedS > 0.5) {
          gait = 'walk';
        } else {
          gait = 'idle';
        }
        // in a fight he stands on guard, and walks on guard (#21 Walk Fight Forward)
        const onGuard = state.combat > 0 && carry.inHand;
        const guard = onGuard && !TWO_HANDED.has(api.weapon);
        fadeBase(
          gait === 'idle' && onGuard && A.stance
            ? 'stance'
            : gait === 'walk' && guard && A.fwalk
            ? 'fwalk'
            : gait,
        );
        if (gait === 'run' && A.run) {
          A.run.timeScale = THREE.MathUtils.clamp(speedS / GAIT_RUN, 0.55, 1.6);
        }
        if (gait === 'walk') {
          for (const w of [A.walk, A.fwalk]) {
            if (w) w.timeScale = THREE.MathUtils.clamp(speedS / GAIT_WALK, 0.6, 2.2);
          }
        }
        let g;
        if (gait === 'run') {
          g = A.run;
        } else if (gait === 'walk') {
          if (base === A.fwalk) {
            g = A.fwalk;
          } else {
            g = A.walk;
          }
        } else {
          g = null;
        }
        if (g && api.onStep) {
          const ph = Math.floor((g.time / g.getClip().duration) * 2);
          if (ph !== api._ph) {
            api._ph = ph;
            api.onStep(ph & 1);
          }
        }
      }
      if (seq) {
        segT += dt;
        const s = seq[segI];
        // the blow: a hit-stop,
        if (s.imp != null && !s.hit && segT >= s.dur * s.imp) {
          s.hit = true;
          fx.stop = s.stop || 0;
          api.onBlow?.(seq.kind);
          // and his weight thrown after it
          if (seq.kind !== 'whirl' || segI === seq.length - 2) {
            fx.leanT = 0;
            fx.leanS = 0.06 + (s.stop || 0) * 0.9;
          }
        }
        if (segT >= s.dur) {
          segI++;
          if (segI < seq.length) startSeg();
          else endSeq();
        }
      }
      // the lunge: out over the draw-back to the blow, held through the hit-stop, back over 0.3 s (along his facing;
      // the game keeps his real place)
      if (fx.lunge) {
        fx.lungeT += dt;
        const k =
          fx.lungeT < fx.lungeIn
            ? fx.lungeT / Math.max(0.01, fx.lungeIn)
            : Math.max(0, 1 - (fx.lungeT - fx.lungeIn - fx.stop) / 0.3);
        fx.out = fx.lunge * (k < 1 && fx.lungeT < fx.lungeIn ? k * k * (3 - 2 * k) : Math.min(1, k));
        if (fx.lungeT > fx.lungeIn + fx.stop + 0.3) {
          fx.lunge = 0;
          fx.out = 0;
        }
      }
      if (seq && AMBIENT.has(seq.kind) && !upperOnly && speedS > 0.8 && clock - seqStart > walkOffAfter(seq.kind)) {
        endSeq(0.15);
      }
      if (!seq && !state.dead && gait === 'idle' && state.combat <= 0 && !state.sit) {
        idleT += dt;
        if (idleT > fidgetAt) {
          idleT = 0;
          fidgetAt = FIDGET_AFTER[0] + Math.random() * (FIDGET_AFTER[1] - FIDGET_AFTER[0]);
          const two = Math.random() < 0.5;
          play([{ seg: two ? 'fidget2' : 'fidget', dur: two ? 4.5 : 5.5 }], 'fidget');
        }
      } else if (!seq || seq.kind !== 'fidget') idleT = 0;
      body.position.y = -character.minY * character.scale + state.lift;
      body.rotation.y = character.yaw || 0;
      if (hitT > 0) {
        hitT -= dt;
        for (const material of mats) {
          material.emissive?.setRGB(Math.max(0, hitT) * 3, 0, 0);
        }
      }
      tickLayer(dt);
      const rate = fx.stop > 0 ? 0.06 : 1;
      if (seq && cur) {
        const s = seq[segI];
        s.pt += dt * rate;
        cur.time = s.cd * s.warp(Math.min(1, s.pt / Math.max(0.05, s.dur)));
      }
      if (fx.stop > 0) fx.stop -= dt;
      mixer.update(dt * rate); // a hit-stop: the clips all but still for a few frames
      body.position.z = fx.out;
      // his weight: the chest drawn back a little as a blow winds up, thrown forward through the contact and settling
      // back over 0.3 s; a hurt jolts it back. Added to the spine over the clips (no new objects; three bones)
      fx.leanT += dt * rate;
      const leanT = fx.leanT;
      fx.lean = fx.leanS * (leanT < 0.07 ? leanT / 0.07 : Math.max(0, 1 - (leanT - 0.07) / 0.33) ** 2);
      if (seq && seq[segI].imp === 1 && seq.kind !== 'whirl') {
        const s = seq[segI];
        const k = Math.min(1, segT / s.dur);
        fx.lean -= (0.03 + (s.stop || 0) * 0.3) * Math.sin(PI * Math.min(1, k * 1.25));
      }
      if (hitT > 0.1) fx.lean = -0.1 * Math.sin((PI * (0.18 - hitT)) / 0.08);
      if (Math.abs(fx.lean) > 1e-3 && spine.length && !state.dead) {
        // his right-to-left axis: a turn about it bends him forward
        root.getWorldQuaternion(rotation);
        axL.set(1, 0, 0).applyQuaternion(rotation);
        for (let index = 0; index < 2 && index < spine.length; index++) {
          const object = spine[spine.length - 1 - index];
          object.parent.getWorldQuaternion(qP);
          qB.setFromAxisAngle(axB.copy(axL).applyQuaternion(qP.invert()), fx.lean * 0.5);
          object.quaternion.premultiply(qB);
        }
      }
      if (!state.dead) carry.update(dt, !!seq);
      if (held?.two && carry.weaponInHand && !state.dead) twoHandHold();
      const slam = !!seq && SLAMS.has(seq.kind);
      const blowI = slam ? (seq.blowI ??= seq.findIndex(x => x.imp === 1)) : -1;
      const slamOn =
        slam && (segI === blowI ? segT > seq[segI].dur * (blowI ? 0.1 : 0.4) : segI === blowI + 1 && segT < 0.12);
      trail.tick(
        dt,
        !!(
          seq &&
          (slam ? slamOn : (STRIKE.has(seq.kind) || STYLE[seq.kind]) && segT > seq[segI].dur * 0.2) &&
          marks.base &&
          marks.tip &&
          !state.dead
        ),
        marks.base,
        marks.tip,
        root.visible !== false,
        root,
        slam ? SLAMS.get(seq.kind) : (seq && STYLE[seq.kind]) || false,
      );
      const lookTo = !state.dead && (state.combat > 0 || seq) && !(seq && NO_LOOK.has(seq.kind)) ? 0.75 : 0;
      look.w += (lookTo - look.w) * Math.min(1, dt * 6);
      // ahead, 8° down
      if (look.w > 0.02 && FACE && neckBone) {
        root.getWorldQuaternion(rotation);
        look.to.set(0, -0.14, 1).normalize().applyQuaternion(rotation);
        for (const [object, k] of [
          [neckBone, 0.4],
          [headBone, 0.65],
        ]) {
          object.getWorldQuaternion(qB);
          look.at.copy(FACE).applyQuaternion(qB);
          const ang = look.at.angleTo(look.to);
          if (ang < 0.02) continue;
          // (fades out past 115°: never wrings the neck round)
          qA.setFromUnitVectors(look.at, look.to);
          qT.identity().slerp(qA, look.w * k * (ang > 2 ? Math.max(0, (2.6 - ang) / 0.6) : 1));
          object.parent.getWorldQuaternion(qP);
          object.quaternion.copy(qP.invert().multiply(qT.multiply(qB)));
        }
      }
      if (!state.dead) api.townCast?.pose();
      if (headBone) headBone.scale.setScalar(HEAD_SCALE);
      glints.update(dt, state.dead, held?.g, shieldGroup);
    },
  };
  const fit = fitArmourJoints(root, body);
  const armour = makeArmour({ ...fit, allMats: mats });
  const worn = {};
  let wornKey = null;
  let lastAr = null;
  let pieceIdx = null;

  const setPieceFor = (slot, code) => {
    const name = WARRIOR_TIER_MODELS[slot][Math.floor((code - 1) / 4)];
    return pieceIdx?.[name] ? name : null;
  };

  // the standard helmet is a crown drawn by attachArmourDetails, not a model
  function pieceFor(slot, code) {
    if (!code) return null;
    const standard = `${slot}_r0`;
    const hasStandard = slot !== 'helmet' && pieceIdx?.[standard];
    return setPieceFor(slot, code) || (hasStandard ? standard : null);
  }

  function wearPiece(slot, code) {
    const key = pieceFor(slot, code);
    const before = worn[slot];
    if (before && before.key === key && before.code === code) return;
    removeArmour(before?.objs, mats);
    const current = { key, code, objs: [] };
    worn[slot] = current;
    if (!key) {
      if (slot === 'helmet' && code) attachArmourDetails(fit, slot, code, false, current.objs, mats);
      return;
    }
    current.fromSet = key === setPieceFor(slot, code);
    current.covers = pieceIdx[key].covers;
    current.loading = warriorPiece(key, pieceIdx[key].v).then(scene => {
      if (!scene || worn[slot] !== current) return;
      current.objs = fit.wear(slot, scene);
      if (slot === 'gloves') current.objs.forEach(closeFists);
      dressPiece(current.objs, slot, code, mats, current.fromSet);
      if (!current.fromSet) attachArmourDetails(fit, slot, code, false, current.objs, mats);
      hideCovered();
    });
  }

  function closeFists(glove) {
    for (const [name, hand] of [
      ['LeftHand', lHand],
      ['RightHand', rHand],
    ]) {
      if (hand && P.hands[name]) curlFingers(glove, hand, P.hands[name], CURL[name]);
    }
  }

  // his chest, hair and shins stop drawing under a body piece, a helm and boots (the zones of meshy-armour.js). A set's
  // breastplate sits outside his jerkin, which shows behind the shoulders, so that stays. A set piece says in its index
  // entry what else it covers; that is hidden once the piece has loaded
  function hideCovered() {
    const wears = slot => +Boolean(worn[slot]?.code);
    hideU.value.set(worn.body?.fromSet ? 0 : wears('body'), wears('helmet'), wears('boots'));
    const covered = Object.values(worn).flatMap(piece => (piece.objs.length && piece.covers) || []);
    coverU.value.fromArray(['arms', 'hips', 'hands', 'trousers'].map(part => +covered.includes(part)));
    headHidden.value = +covered.includes('head');
    carry.setBackDepth(worn.body?.fromSet ? BACK_DEPTH.setArmour : BACK_DEPTH.ordinary);
  }

  const indexReady = warriorIndex().then(index => {
    pieceIdx = index;
    if (!lastAr) return;
    wornKey = null;
    api.setArmour(lastAr);
  });
  api.whenArmourReady = async () => {
    await indexReady;
    const pieces = Object.values(worn);
    await Promise.all(pieces.map(piece => piece.loading));
    return WARRIOR_SLOTS.every((slot, index) => !lastAr?.[index] || worn[slot]?.objs.length > 0);
  };
  onItemModel(() => {
    if (api.modelled === false) buildWeapon(api.weapon, api.shield, api.wq, api.sq, api.wl);
  });
  api.debug = {
    mixer,
    P,
    A,
    rHand,
    lHand,
    mainG,
    offG,
    carry,
    held: () => held,
    play: (list, kind) => play(list, kind),
  };
  return api;
}
