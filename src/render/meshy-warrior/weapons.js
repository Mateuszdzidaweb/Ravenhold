// His weapon and shield: their models in his hands, both hands on a two-handed one, and all of it on his back while he
// isn't fighting.
import * as THREE from 'three';
import { createBackCarry } from '../back-carry.js';
import { hasModel, itemModel, onItemModel, tierOfCode, variantOfCode } from '../item-models.js';
import { createTwoHandHold } from '../two-hand-hold.js';
import { POSES } from '../two-hand-moves.js';
import { haftGrip, shieldGrip, weaponGrip } from './grips.js';

const TWO_HANDED = new Set(['sword2', 'hammer']);
const NOTHING = { kind: null, hasShield: false, code: 0, shieldCode: 0, legend: null };
const DEFAULT_REACH = 1; // metres from the grip to the tip

// How he holds a two-handed weapon when his move doesn't say.
const ON_GUARD = [POSES.guard];
const ON_THE_MOVE = [POSES.carry];
const ON_SHOW = [POSES.shown];

// `hands` and `fists`: his closed hands' frames, and the radius of each (closed-hands.js).
export function createWeapons({ root, bones, spine, addHolder }, { hands, fists }) {
  const bone = name => bones[name];
  const rightHolder = addHolder(bones.RightHand);
  const leftHolder = addHolder(bones.LeftHand);
  const carry = createBackCarry(addHolder(bones.Spine), bone);
  const grips = {
    right: haftGrip(hands.RightHand, fists.RightHand),
    left: haftGrip(hands.LeftHand, fists.LeftHand),
  };
  const twoHandHold = createTwoHandHold({ bone, spine, grips });
  let gear = NOTHING;
  let weapon = null; // { group, kind, reach, marks }
  let shield = null; // its group
  let isOnShow = false;

  function set(next) {
    if (Object.keys(NOTHING).every(key => next[key] === gear[key])) return;
    gear = next;
    build();
  }

  function build() {
    weapon?.group.removeFromParent();
    shield?.removeFromParent();
    const { kind, code, hasShield, shieldCode } = gear;
    weapon = kind && buildWeapon(kind, code);
    shield = hasShield ? hang('shield', shieldCode, leftHolder, shieldGrip(hands.LeftHand)) : null;
    carry.setItems(weapon?.group ?? null, shield);
  }

  // Null while the model is loading.
  function buildWeapon(kind, code) {
    const group = hang(kind, code, rightHolder, weaponGrip(hands.RightHand, fists.RightHand));
    if (!group) return null;
    const marks = { base: group.getObjectByName('trail_base'), tip: group.getObjectByName('trail_tip') };
    return { group, kind, marks, reach: marks.tip?.position.y ?? DEFAULT_REACH };
  }

  // Before the clips move him, and after: see createTwoHandHold.
  const { restoreClip, saveClip } = twoHandHold;

  // Both hands onto a two-handed weapon, over the clip. `player`: see createMovePlayer.
  function hold(seconds, player, isStanding) {
    if (!weapon || !TWO_HANDED.has(weapon.kind)) return;
    if (!carry.weaponInHand) {
      twoHandHold.reset();
      return;
    }
    const { move, piece } = player.sequence;
    twoHandHold.update(
      seconds,
      weapon,
      wayOfHolding(move, piece, isStanding),
      piece?.hold ? player.progress : 0,
      root.matrixWorld.elements[13],
    );
  }

  function wayOfHolding(move, piece, isStanding) {
    if (move?.isEveryday) return 'right'; // he needs the left hand, or is thrown about
    if (piece?.hold) return piece.hold;
    if (!isStanding) return ON_THE_MOVE;
    return isOnShow ? ON_SHOW : ON_GUARD;
  }

  // The character window's figure always has them in hand.
  function keepInHand() {
    isOnShow = true;
    carry.keepInHand();
  }

  function isModelled() {
    const isWeaponThere = weapon || !gear.kind || !hasModel(gear.kind);
    return Boolean(isWeaponThere && (shield || !gear.hasShield));
  }

  const stopListening = onItemModel(() => {
    if (!isModelled()) build();
  });

  return {
    carry,
    set,
    hold,
    restoreClip,
    saveClip,
    keepInHand,
    isModelled,
    dispose: stopListening,
    get kind() {
      return gear.kind;
    },
    get isTwoHanded() {
      return TWO_HANDED.has(gear.kind);
    },
    get weapon() {
      return weapon;
    },
    get shield() {
      return shield;
    },
  };
}

// An item's model in one of his hands, or null while it is loading.
function hang(kind, code, holder, { position, rotation }) {
  const model = itemModel(kind, variantOfCode(code), tierOfCode(code));
  if (!model) return null;
  const group = new THREE.Group();
  group.add(model);
  group.position.copy(position);
  group.quaternion.copy(rotation);
  holder.add(group);
  return group;
}
