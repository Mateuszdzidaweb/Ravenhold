// Which piece of music plays where. Dark fantasy has its own; the other themes share three older ones, of which it
// keeps the inn's tune for indoors.
const FADE = 2.5; // seconds
const LEVEL = 0.9;
const BOSS_LEVEL = 1.2;

const SHARED_PIECES = ['mus_town', 'mus_wilds', 'mus_cave'];

// `level` brings each down to the loudness of the old piece for the wilds, -20.9 dB on average.
const OWN_PIECES = {
  mus_main: { url: '/music/ravenhold.mp3', level: 0.62 }, // Ravenhold, -16.5 dB
  mus_lone: { url: '/music/lone-path.mp3', level: 0.58 }, // Lone Path, -16.1 dB
  mus_night: { url: '/music/nocturne-stillness.mp3', level: 0.63 }, // Nocturne Stillness, -16.9 dB
  mus_ice: { url: '/music/frozen-slumber.mp3', level: 0.62 }, // Frozen Slumber, -16.8 dB
  mus_deep: { url: '/music/depths-below.mp3', level: 0.59 }, // Depths Below, -16.3 dB
  mus_grey: { url: '/music/greyhaven.mp3', level: 0.63 }, // Greyhaven, -16.7 dB
};

// How far into the night (0 to 1) the wilds' night piece comes in, and goes again. Apart, so that it can't flicker.
const NIGHT_STARTS = 0.6;
const NIGHT_ENDS = 0.4;
const OVERLAP = 4; // seconds the wilds' day pieces share as they take turns

export function createMusic({ streams, output, hasOwnMusic }) {
  const pieces = [...SHARED_PIECES];
  for (const name of SHARED_PIECES) {
    streams.add(name, `/sfx/${name}.ogg`, { output, fade: FADE });
  }
  if (hasOwnMusic) {
    for (const [name, { url }] of Object.entries(OWN_PIECES)) {
      streams.add(name, url, { output, fade: FADE });
      pieces.push(name);
    }
  }
  const pickPiece = hasOwnMusic ? createOwnChoice(streams) : pickSharedPiece;

  return {
    update(scene) {
      const picked = pickPiece(scene);
      const level = scene.boss ? BOSS_LEVEL : LEVEL;
      for (const name of pieces) {
        streams.setLevel(name, name === picked ? level * (OWN_PIECES[name]?.level ?? 1) : 0);
      }
    },
  };
}

function pickSharedPiece({ zone, inTown }) {
  if (zone === 'cave') return 'mus_cave';
  if (zone === 'glacier' || (zone === 'town' && !inTown)) return 'mus_wilds';
  return 'mus_town';
}

function createOwnChoice(streams) {
  const pickForWilds = createWildsChoice(streams);
  return scene => {
    if (scene.zone === 'cave') return 'mus_deep';
    if (scene.zone === 'glacier') return 'mus_ice';
    if (scene.zone !== 'town') return 'mus_town';
    return scene.inTown ? 'mus_grey' : pickForWilds(scene.night);
  };
}

// By day two pieces take turns: shortly before one ends the other starts from the top, and they cross-fade. By night
// there is one of its own. After the town or the night, the day piece goes on where it stopped.
function createWildsChoice(streams) {
  let dayPiece = 'mus_main';
  let isNight = false;
  return night => {
    if (streams.isHeard(dayPiece) && streams.getTimeLeft(dayPiece) < OVERLAP) {
      dayPiece = dayPiece === 'mus_main' ? 'mus_lone' : 'mus_main';
      streams.rewind(dayPiece);
    }
    if (!isNight && night > NIGHT_STARTS) {
      isNight = true;
      if (!streams.isHeard('mus_night')) streams.rewind('mus_night');
    } else if (night < NIGHT_ENDS) {
      isNight = false;
    }
    return isNight ? 'mus_night' : dayPiece;
  };
}
