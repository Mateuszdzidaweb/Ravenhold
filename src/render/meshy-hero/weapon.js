// The bow or crossbow he carries, from its model to his hands and back.
import * as THREE from 'three';
import { hasModel, onItemModel } from '../item-models.js';
import { createBowCarry } from './bow-carry.js';
import { createBowHand } from './bow-hand.js';
import { buildBow, removeBow } from './bow-model.js';

// `frame` and `radius`: his closed left hand (closed-hands.js). `sequence`: what he is doing.
export function createWeapon(figure, { frame, radius, sequence }) {
  const { root, bones, spine } = figure;
  const holder = figure.addHolder(bones.LeftHand);
  const muzzle = new THREE.Object3D(); // where his arrows leave from
  holder.add(muzzle);
  const bowHand = createBowHand({ root, hand: bones.LeftHand, frame, radius });
  const carry = createBowCarry({ root, handHolder: holder, upperSpine: spine[0] });
  const glowPosition = new THREE.Vector3();
  let held = null; // { group, string, glow, isModel, place }

  const weapon = {
    kind: null,
    code: 0,
    legend: null,
    carry,
    muzzle,
    glowPosition,

    get object() {
      return held?.group;
    },
    get glow() {
      return held?.glow ?? null;
    },
    get string() {
      return held?.string ?? null;
    },
    // false while a stand-in is shown
    get isModelled() {
      return !held || held.isModel || !hasModel(weapon.kind);
    },

    set(kind, code, legend) {
      const isSame = kind === weapon.kind && code === weapon.code && legend === weapon.legend;
      if (isSame) return;
      Object.assign(weapon, { kind, code, legend });
      build();
    },

    dispose() {
      stopListening();
      putDown();
    },

    // Leaves where the embers of a Legendary bow rise in `glowPosition`.
    trackGlow() {
      if (held?.glow) held.group.getWorldPosition(glowPosition);
    },

    // Returns true as he starts to put it away.
    update(seconds) {
      if (!held) return false;
      const isPuttingAway = carry.update(seconds, Boolean(sequence.move));
      if (!carry.isOnBack) bowHand.steady(weapon.kind, held.place);
      return isPuttingAway;
    },

    // Puts the weapon where it belongs and draws its string. `isAiming`: he stands with the bow drawn.
    place(seconds, { isDead, isAiming }) {
      if (!held) return;
      carry.placeWeapon(held.group, weapon.kind, held.place);
      if (!held.string) return;
      const { piece } = sequence;
      const isPulling = !isDead && (sequence.move ? Boolean(piece.string) : isAiming);
      const drawn = piece?.string === 'drawing' ? sequence.seconds / piece.seconds : 1;
      held.string.update(seconds, isPulling ? bones.RightHand : null, drawn);
    },
  };

  function build() {
    putDown();
    if (!weapon.kind) return;
    held = { ...buildBow(weapon.kind, weapon.code, weapon.legend), place: bowHand.placeOf(weapon.kind) };
    holder.add(held.group);
    held.group.position.copy(held.place.position);
    held.group.quaternion.copy(held.place.rotation);
    muzzle.position.copy(held.place.position);
  }

  function putDown() {
    if (held) removeBow(held);
    held = null;
  }

  const stopListening = onItemModel(() => {
    if (!weapon.isModelled) build();
  });
  return weapon;
}
