// How an item's numbers grow with its level.
export const scale = (level, growth) => 1 + growth * (level - 1);

const DAMAGE_GROWTH = 0.14;
export const ARMOUR_GROWTH = 0.18;

export function damageAt([least, most], level, { baseMul }) {
  const size = scale(level, DAMAGE_GROWTH) * baseMul;
  return { dmgMin: Math.round(least * size), dmgMax: Math.round(most * size) };
}

export const armourAt = (armour, level, { baseMul }) => Math.round(armour * scale(level, ARMOUR_GROWTH) * baseMul);

export const valueAt = (level, rarity) => Math.round(10 * level ** 1.3 * rarity.value);
