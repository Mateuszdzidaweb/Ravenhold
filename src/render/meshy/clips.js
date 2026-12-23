// Pieces of the library's motion-captured clips. The clips are long (a full archery shot is 5 s), so a move plays a
// trimmed piece of one, squeezed to the game's timing. A piece is cut the first time it is played and shared by every
// figure of the model.
import * as THREE from 'three';

const FRAMES = 30; // a second

// Shots and blows play on these alone while he walks, so that the legs keep stepping.
const UPPER_BODY =
  /^(Spine|Spine01|Spine02|neck|Head|head_end|headfront|(Left|Right)(Shoulder|Arm|ForeArm|Hand))\./;

// `from` and `to`: seconds in the library's clip. `seconds`: how long it takes in the game.
export const piece = (clip, from, to, seconds, more) => ({ clip, from, to, seconds, ...more });

// `sources`: the model's clips by name. Returns a function that cuts a piece.
export function createClipCutter(sources) {
  const pieces = new Map();
  return ({ clip, from, to }, isUpperBody) => {
    const source = sources[clip];
    const key = `${isUpperBody ? 'upper' : 'full'}:${clip}:${from}:${to}`;
    if (!pieces.has(key)) pieces.set(key, cutPiece(source, key, { from, to, isUpperBody }));
    return pieces.get(key);
  };
}

function cutPiece(source, name, { from, to, isUpperBody }) {
  const start = Math.round(from * FRAMES);
  const end = Math.max(start + 1, Math.round(Math.min(to, source.duration) * FRAMES));
  const piece = THREE.AnimationUtils.subclip(source, name, start, end, FRAMES);
  if (isUpperBody) piece.tracks = piece.tracks.filter(track => UPPER_BODY.test(track.name));
  return piece;
}

// The game moves the figure itself, so a clip that travels is held over one spot: [x, z] in the hips' own units.
export function keepInPlace(clip, spot) {
  const track = hipsTrack(clip);
  if (!track) return;
  const { values } = track;
  for (let index = 0; index < values.length; index += 3) {
    values[index] = spot[0];
    values[index + 2] = spot[1];
  }
}

export function hipsStart(clip) {
  const values = hipsTrack(clip)?.values;
  return values && [values[0], values[2]];
}

const hipsTrack = clip => clip?.tracks.find(track => track.name === 'Hips.position');
