// The archer's moves: pieces of the library's clips, timed so that the arrow leaves the string when the game sends it
// off (220 ms after the shot begins).
//
// `turn`: how far he turns to his left for the shot to point ahead, in radians: Meshy's archery clips stand side-on and
// aim off the left shoulder. On a piece, `string`: his hand is on the bowstring, drawing it or holding it drawn.
import { piece } from '../meshy/clips.js';

export const AIM_TURN = -1.45; // standing with the bow raised
const SHOT_TURN = -1.43;

const draw = seconds => piece('shot2', 0.55, 1, seconds, { string: 'drawing' }); // from the waist up to full draw
const hold = seconds => piece('multi', 0, 0.5, seconds, { string: 'drawn' });
const release = seconds => piece('shot', 3.9, 4.65, seconds);
const crouch = seconds => piece('rain', 0.55, 1.45, seconds);

// `seconds`: how long the game takes over the shot.
export const shot = seconds => ({
  kind: 'bow',
  turn: SHOT_TURN,
  pieces: [draw(0.2), hold(0.06), release(Math.max(0.3, seconds * 0.8))],
});

// One arrow straight after another: he is still at full draw, and only looses again.
export const NEXT_SHOT = { kind: 'bow', turn: SHOT_TURN, pieces: [hold(0.1), release(0.3)] };

// Back over his shoulder with the bow.
export const STOW = { kind: 'stow', pieces: [piece('shot', 0.3, 1.1, 0.62)] };

// The skills' own moves. The effects in src/game/skill-fx/ are timed to them.
export const SKILLS = {
  power: {
    kind: 'power',
    turn: -0.9,
    pieces: [
      piece('power', 3.3, 4.3, 0.2, { string: 'drawing' }), // the slow, heavy last part of a deep draw
      hold(0.06),
      piece('power', 6.75, 7.6, 0.45),
    ],
  },
  // Hail Barrage: one draw, held while the six hailstones stream off the bow.
  barrage: { kind: 'barrage', turn: SHOT_TURN, pieces: [draw(0.16), hold(0.56), release(0.3)] },
  // both arms thrown up at the sky
  rain: { kind: 'rain', turn: -0.5, pieces: [piece('rain', 1.45, 2.55, 0.6)] },
  // crouched, gathering
  focus: { kind: 'focus', pieces: [crouch(0.7)] },
  // Flame Vault (the server lifts him for 0.55 s): arms thrown up as he springs, landing in a crouch
  leap: { kind: 'leap', pieces: [piece('rain', 0.3, 0.75, 0.5), crouch(0.3)] },

  // Frost Nova: a fist raised, then driven into the ground (the burst about a third of the way in)
  nova: { kind: 'nova', pieces: [piece('slam', 1.1, 2.7, 0.95)] },
  // Frost Ward: arms flung out and up, then a crouch as the dome closes over him
  ward: { kind: 'ward', pieces: [piece('sweep', 0, 1.04, 0.85)] },
  // Frost Trap: a crouch and a throw along the ground (it leaves his hand about 60% in)
  trap: { kind: 'trap', pieces: [piece('throw', 0.3, 1.9, 0.75)] },
  // both arms hurl the orb at the sky, halfway in
  blizzard: { kind: 'blizzard', pieces: [piece('hurl', 2.4, 4.4, 1.1)] },

  // Storm Rod: a lunge and an overhand throw (it leaves his hand 0.32 s in)
  rod: { kind: 'rod', turn: 0.38, pieces: [piece('javelin', 0.1, 1.3, 0.8)] },
  // Ball Lightning: hands drawn in, then a lunge pushing both out (0.45 s in)
  orb: { kind: 'orb', pieces: [piece('push', 0.45, 1.6, 0.8)] },
  // Stormcaller: the right hand thrust up at the sky (the bolt meets it 0.5 s in)
  storm: { kind: 'storm', turn: 0.4, pieces: [piece('summon', 0.15, 1.3, 0.85)] },
};
