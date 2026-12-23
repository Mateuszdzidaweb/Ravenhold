// A skill's ranks: 1 to 10, then M1 to M10 (11 to 20) and P, perfect (21). Skill points raise it to M1 and skill books
// (../books.js) from there. A rank's strength is counted in steps of power, to which gear can add.
import { ACTIVE } from './all.js';

const LAST_NUMBERED = 10;
export const M_RANK = 11;
export const P_RANK = 21;
export const MAX_RANK = P_RANK;
export const POINT_RANKS = M_RANK;

// In steps of power, 1 being a skill's plain numbers: at rank 1, gained by rank 10, at M1, for each M after it, at P.
const POWER = { first: -0.3, toTenth: 5.3, atM1: 5.3, perM: 0.27, perfect: 9 };
const SKILL_DAMAGE = 1.15; // every skill hits harder than its own numbers say

export const maxRank = id => (ACTIVE[id] ? MAX_RANK : 0);

export function rankPower(rank) {
  if (rank <= 0) return 0;
  if (rank >= P_RANK) return POWER.perfect;
  if (rank > LAST_NUMBERED) return POWER.atM1 + POWER.perM * (rank - M_RANK);
  return POWER.first + (POWER.toTenth * (rank - 1)) / (LAST_NUMBERED - 1);
}

export function rankName(rank) {
  if (rank >= P_RANK) return 'P';
  return rank >= M_RANK ? `M${rank - LAST_NUMBERED}` : String(rank);
}

// How a skill looks: 0 plain, 1 mastered, 2 perfect.
export function rankTier(rank) {
  if (rank >= P_RANK) return 2;
  return rank >= M_RANK ? 1 : 0;
}

// The skill points in a rank. The first rank comes free, and books aren't points.
export const rankRefund = rank => Math.max(0, Math.min(rank, POINT_RANKS) - 1);

// The level it takes: one more for each rank up to 10.
export const rankReq = (id, rank) => ACTIVE[id].req + Math.min(rank, LAST_NUMBERED) - 1;

// In weapon damages.
export function skillMult(id, power) {
  const { mult, per } = ACTIVE[id];
  return mult ? (mult + per * (power - 1)) * SKILL_DAMAGE : 0;
}

// The radius of its blast or its ground in metres, or null.
export function skillRadius(id, power) {
  const { zone, radius, rPer = 0 } = ACTIVE[id] || {};
  const base = zone?.r ?? radius;
  return base == null ? null : +(base + rPer * (Math.max(1, power) - 1)).toFixed(2);
}
