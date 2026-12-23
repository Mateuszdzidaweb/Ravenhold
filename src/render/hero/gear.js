// What the figure holds: its weapon and shield, as models once they have loaded and drawn in code until then.
import * as THREE from 'three';
import { hasModel, itemModel, onItemModel, tierOfCode, variantOfCode } from '../item-models.js';
import { drawShield, drawWeapon } from './drawn-weapons.js';
import { createJoint } from './shapes.js';

const QUARTER_TURN = Math.PI / 2;
const RANGED = ['bow', 'crossbow'];
const TWO_HANDED = ['sword2', 'hammer'];
const BLADE_TILT = -0.2; // radians: a weapon leans forward in the hand

// `hands`: the weapon hand and the off hand. Codes hold an item's look and tier (item-models.js).
export function createGear(hands, materials) {
  const weaponHolder = createJoint(hands.weapon);
  const offHolder = createJoint(hands.off);
  const gear = {
    weapon: null,
    hasShield: false,
    weaponCode: 0,
    shieldCode: 0,
    isModelled: true, // false while something is still drawn in code
    streak: null, // the points on the weapon its streak runs between: { base, tip }

    isTwoHanded: () => TWO_HANDED.includes(gear.weapon),
    isRanged: () => RANGED.includes(gear.weapon),
    dispose: null, // stops it waiting for models

    hold(weapon, hasShield, weaponCode, shieldCode) {
      const isSame =
        weapon === gear.weapon &&
        hasShield === gear.hasShield &&
        weaponCode === gear.weaponCode &&
        shieldCode === gear.shieldCode;
      if (isSame) return;
      Object.assign(gear, { weapon, hasShield, weaponCode, shieldCode });
      rebuild();
    },
  };

  function rebuild() {
    empty(weaponHolder);
    empty(offHolder);
    const isWeaponDone = addWeapon();
    const isShieldDone = addShield();
    gear.isModelled = isWeaponDone && isShieldDone;
  }

  // Both return whether the item is shown as it should be.
  function addWeapon() {
    const { weapon, weaponCode } = gear;
    gear.streak = null;
    offHolder.rotation.set(0, weapon === 'bow' ? QUARTER_TURN : 0, 0);
    if (!weapon) return true;
    const holder = weapon === 'bow' ? offHolder : weaponHolder;
    weaponHolder.rotation.set(QUARTER_TURN + (weapon === 'crossbow' ? 0 : BLADE_TILT), 0, 0);

    const model = itemModel(weapon, variantOfCode(weaponCode), tierOfCode(weaponCode));
    if (!model) {
      gear.streak = addStreakPoints(holder, drawWeapon(weapon, holder, materials));
      return !hasModel(weapon);
    }
    holder.add(markShared(model));
    const [base, tip] = [model.getObjectByName('trail_base'), model.getObjectByName('trail_tip')];
    if (base && tip && !gear.isRanged()) gear.streak = { base, tip };
    return true;
  }

  function addShield() {
    if (!gear.hasShield) return true;
    const strap = createJoint(offHolder, -0.07, 0.02, 0.02);
    strap.rotation.set(0, -QUARTER_TURN, 0);
    const model = itemModel('shield', variantOfCode(gear.shieldCode), tierOfCode(gear.shieldCode));
    if (model) strap.add(markShared(model));
    else drawShield(strap, materials);
    return !!model;
  }

  gear.dispose = onItemModel(() => {
    if (!gear.isModelled) rebuild();
  });
  return gear;
}

function addStreakPoints(holder, reach) {
  if (!reach) return null;
  return { base: createJoint(holder, 0, reach.base, 0), tip: createJoint(holder, 0, reach.tip, 0) };
}

// Every figure uses the same loaded geometry, so it must not be freed with one of them.
function markShared(model) {
  model.traverse(part => {
    part.userData.shared = true;
  });
  return model;
}

function empty(holder) {
  for (const item of [...holder.children]) {
    holder.remove(item);
    item.traverse(part => {
      if (!part.userData.shared) part.geometry?.dispose();
    });
  }
}
