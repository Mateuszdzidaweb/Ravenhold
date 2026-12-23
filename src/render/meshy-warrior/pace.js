// The timing within a piece. The clips are squeezed to the game's timing, a draw-back to twice its speed, and played
// evenly the blade crossed faster than the man in the motion capture ever swung it. So a blow's piece plays its
// draw-back quicker and slows into the contact, which still falls at the piece's end with the server's hit; and what
// follows a blow leaves the contact at the recorded speed and takes up the squeeze after it.
import * as THREE from 'three';

const EARTH_STRIKE = 0.65; // an Earthbreaker blow gathers speed into the ground
const SLOWEST = 0.15;
const FASTEST = 1.85;

const evenly = share => share;

// `clipSeconds`: how long the piece is as recorded. Returns a function from the share of the piece's time that has
// passed to the share of its clip, both 0 to 1.
export function paceOf({ pieces, rest }, index, clipSeconds) {
  const { seconds, isBlow } = pieces[index];
  const followsBlow = Boolean(pieces[index - 1]?.isBlow);
  if (rest) return earthPace(isBlow, followsBlow ? rest / seconds : 0);
  if (Boolean(isBlow) === followsBlow) return evenly; // blow after blow (Whirlwind, Cleave), or none
  const recordedSpeed = seconds / clipSeconds;
  return startingAt(isBlow ? 2 - recordedSpeed : recordedSpeed);
}

// The weapon first rests in the ground for the share `held`.
function earthPace(isBlow, held) {
  const strike = startingAt(EARTH_STRIKE);
  return share => {
    const moved = Math.max(0, (share - held) / (1 - held));
    return isBlow ? strike(moved) : THREE.MathUtils.smoothstep(moved, 0, 1);
  };
}

// Starts at `speed` times the even one and ends at 2 - `speed` times.
function startingAt(speed) {
  const start = THREE.MathUtils.clamp(speed, SLOWEST, FASTEST);
  return share => start * share + (1 - start) * share * share;
}
