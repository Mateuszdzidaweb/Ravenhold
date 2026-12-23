// The light behind his weapon through the striking part of a blow (swing-trail.js). Which moves have one, and in what
// colour, is in moves.js.
import { makeSwingTrail } from '../swing-trail.js';

const SWING_STARTS = 0.2; // share of each piece that goes by first
// A slam's shows through its blow and for a moment after. One that starts with its blow has more wind-up in it.
const SLAM_STARTS = 0.1;
const FIRST_SLAM_STARTS = 0.4;
const SLAM_LINGERS = 0.12; // seconds

export function createWeaponTrail(root) {
  const ribbon = makeSwingTrail();

  // `weapon`: see createWeapons, or null.
  function update(seconds, sequence, weapon) {
    const trail = sequence.move?.trail;
    const { base, tip } = weapon?.marks ?? {};
    const isOn = Boolean(trail && base && tip && isStriking(sequence, trail));
    ribbon.tick(seconds, isOn, base, tip, root.visible, root, trail?.style);
  }

  return { update, dispose: ribbon.dispose };
}

function isStriking({ move, piece, index, seconds }, { isSlam }) {
  if (!isSlam) return seconds > piece.seconds * SWING_STARTS;
  const blow = move.pieces.findIndex(({ isBlow }) => isBlow);
  if (index === blow) return seconds > piece.seconds * (blow > 0 ? SLAM_STARTS : FIRST_SLAM_STARTS);
  return index === blow + 1 && seconds < SLAM_LINGERS;
}
