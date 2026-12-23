// What he is doing: a move is a run of clip pieces, one after the other. How a piece is blended in is the figure's own.
//
// A move: { kind, pieces } and what the figure needs to know about it. Both figures read `isWholeBody` (his legs stop
// for it), `isEveryday` (not fighting: it leaves his weapons where they are) and `isCasual` (everyday, and he drops it
// when he walks off).
const LEGS_FREE_SPEED = 0.4; // metres a second: faster than this, most moves leave the legs to the walk
const FADE_SECONDS = 0.22;

// `startPiece` is called as each piece begins, `finishPiece` as it has run its time, `fadeOut` (seconds) as a move
// ends.
export function createSequence({ startPiece, finishPiece, fadeOut }) {
  let clock = 0;
  let startedAt = 0;

  const sequence = {
    move: null,
    piece: null,
    index: 0, // of the piece
    seconds: 0, // into the piece
    isUpperBody: false, // plays from the waist up, over the walk

    // seconds since the move began
    get age() {
      return clock - startedAt;
    },

    // `speed`: how fast he is going, metres a second.
    start(move, speed) {
      sequence.isUpperBody = !move.isWholeBody && speed > LEGS_FREE_SPEED;
      begin(move);
    },

    // From the waist up even when he stands still.
    startUpperBody(move) {
      sequence.isUpperBody = true;
      begin(move);
    },

    end(seconds = FADE_SECONDS) {
      if (!sequence.move) return;
      fadeOut(seconds);
      sequence.move = null;
      sequence.piece = null;
    },

    update(seconds) {
      clock += seconds;
      if (!sequence.move) return;
      sequence.seconds += seconds;
      if (sequence.seconds < sequence.piece.seconds) return;
      finishPiece?.();
      if (sequence.index + 1 < sequence.move.pieces.length) goTo(sequence.index + 1);
      else sequence.end();
    },
  };

  function begin(move) {
    sequence.move = move;
    startedAt = clock;
    goTo(0);
  }

  function goTo(index) {
    sequence.index = index;
    sequence.piece = sequence.move.pieces[index];
    sequence.seconds = 0;
    startPiece();
  }

  return sequence;
}
