// Spoken NPC dialogue. Every line a quest giver says in the dialogue box is spoken:
// 1. by a recorded file, when public/audio/voice/index.json lists one for that line (tools/voice-lines.mjs lists every
//      line with its id; the files are to be recorded later, NPC by NPC), or else
//   2. by the browser's own speech (speechSynthesis), with a voice, pitch and pace of the NPC's own.
// One line at a time: a new line, closing the dialogue or walking away stops the one before. Volume = Sound × Voices
// (the Settings sliders); voices can be switched off there too. Dark fantasy only (src/main.js).

// who speaks how: g = man / woman (picks from the browser's voices), pitch and rate tune the built-in speech
export const CAST = {
  wend: { g: 'm', pitch: 0.78, rate: 0.88 }, // Harbourmaster Wend: old, weathered
  hale: { g: 'f', pitch: 0.9, rate: 1.04 }, // Captain Edda Hale: clipped, short of time
  aldous: { g: 'm', pitch: 0.72, rate: 0.84 }, // Brother Aldous: tired, slow
  hesk: { g: 'm', pitch: 0.66, rate: 0.95 }, // Hesk the Tanner: gruff
  fenn: { g: 'm', pitch: 0.8, rate: 0.86 }, // Old Fenn: an old carter
  tamsin: { g: 'f', pitch: 1.08, rate: 1.08 }, // Tamsin Reed: a young scout
  corin: { g: 'm', pitch: 1.0, rate: 1.06 }, // Corin Vael: a brisk clerk
  ysolde: { g: 'f', pitch: 0.97, rate: 0.98 }, // Ysolde Marr: the town clerk, dry
  bram: { g: 'm', pitch: 1.04, rate: 1.0 }, // Bram: the smith's apprentice
  orla: { g: 'f', pitch: 1.02, rate: 1.0 }, // Orla Venn: a scholar
  jory: { g: 'm', pitch: 1.16, rate: 1.1 }, // Jory: a lad
  sentinel: { g: 'f', pitch: 0.82, rate: 0.9 }, // the Hooded Sentinel: low, unhurried (she gives Chapter V)
  haldane: { g: 'm', pitch: 0.82, rate: 0.92 }, // Abel Haldane: a farmer, slow to speak
  marta: { g: 'f', pitch: 1.04, rate: 1.1 }, // Marta Haldane: quick, sharp
  pell: { g: 'm', pitch: 0.9, rate: 1.02 }, // Sergeant Pell: dry
  gerrit: { g: 'm', pitch: 0.7, rate: 0.9 }, // Gerrit the woodcutter: deep, old
  nan: { g: 'f', pitch: 0.8, rate: 0.85 }, // Old Nan: old, tired
};

// ---------------------------------------------------------------- delivery ("improve the voices, add
// some expressions so it doesn't sound like reading"). The browser's speech can't act, but each piece of a line can
// have its own pitch, pace and pause after it. So a line is cut where a speaker would breathe (. ? !;: ... and around a
// quoted note), and each piece is shaped: a question lifts, an exclamation pushes, a trailing "..." slows and drops, a
// short blunt sentence ("He was alive.") is given weight, the first piece starts a little high and the last one
// settles, words read from a note are read a touch higher and slower, and grim or warm words tint the whole line. A
// small wobble, fixed per line, keeps two sentences from sounding stamped from one mould. Pauses scale with the speaker
// (slow speakers take longer breaths).
const GRIM =
  /\b(dead|death|died|dying|blood|grave|graves|buried|bury|corpse|bodies|killed|burn(ed|ing|t)?|ash|lost|gone|never came back|hang|hanged|rot)\b/i;
const WARM = /\b(thank|thanks|well done|good work|bless|glad|grateful|proud|welcome)\b/i;
const URGENT = /\b(hurry|quickly|quick|now|at once|run)\b[.!]/i;

const SHAPE = {
  // by the mark that ends a piece: [pitch, pace, pause in ms]
  '?': [1.1, 1.03, 380],
  '!': [1.08, 1.1, 330],
  '.': [1, 1, 430],
  ';': [0.98, 1, 270],
  ':': [1, 1, 320],
  '...': [0.92, 0.86, 650],
  '': [1, 1, 300],
};

function seeded(seed) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return ((x >>> 0) % 10000) / 10000;
  };
}

export function deliver(npc, text) {
  const c = CAST[npc] || { pitch: 1, rate: 1 };
  const t = String(text).replace(/[*_]/g, '').replace(/\s+/g, ' ').trim();
  if (!t) return [];
  // pieces: quoted notes on their own, then cut after. ? !;: and ... (keeping the mark)
  const parts = [];
  for (const [index, chunk] of t.split(/("[^"]+")/).entries()) {
    if (!chunk.trim()) continue;
    if (index % 2) {
      const inner = chunk.slice(1, -1).trim();
      const m = inner.match(/(\.\.\.|[.?!;:])$/);
      parts.push({ text: inner, end: m ? m[1] : '', quote: true });
      continue;
    }
    const re = /[^.?!;:]+?(\.\.\.|[.?!;:]+|$)/g;
    let m;
    while ((m = re.exec(chunk)) && m[0]) {
      const piece = m[0].trim();
      if (!piece || /^[.?!;:]+$/.test(piece)) {
        if (piece && parts.length) {
          parts[parts.length - 1].end = piece.slice(0, 3) === '...' ? '...' : piece[0];
        }
        continue;
      }
      parts.push({ text: piece, end: m[1] === '...' ? '...' : (m[1] || '')[0] || '' });
    }
  }
  const rnd = seeded(parseInt(lineId(npc, t), 36));
  let mood;
  if (GRIM.test(t)) {
    mood = [0.96, 0.94];
  } else if (WARM.test(t)) {
    mood = [1.04, 1];
  } else if (URGENT.test(t)) {
    mood = [1.02, 1.06];
  } else {
    mood = [1, 1];
  }
  const breath = c.pause ?? Math.min(1.35, Math.max(0.8, 1 / c.rate));
  return parts.map((part, index) => {
    const [sp, sr, pause] = SHAPE[part.end] ?? SHAPE[''];
    let pitch = c.pitch * sp * mood[0];
    let rate = c.rate * sr * mood[1];
    if (index === 0 && parts.length > 1) pitch *= 1.03;
    if (index === parts.length - 1 && part.end !== '?') {
      pitch *= 0.95;
      rate *= 0.94;
    }
    if (part.text.split(' ').length <= 3) rate *= 0.9;
    if (part.quote) {
      pitch *= 1.09;
      rate *= 0.9;
    }
    pitch *= 1 + (rnd() - 0.5) * 0.05;
    rate *= 1 + (rnd() - 0.5) * 0.06;
    return {
      text: part.text,
      pitch: +Math.min(2, Math.max(0.1, pitch)).toFixed(3),
      rate: +Math.min(2, Math.max(0.5, rate)).toFixed(3),
      pause: index === parts.length - 1 ? 0 : Math.round(pause * breath),
    };
  });
}

// a short, stable id for a line, so a recorded file keeps matching while the text stays the same
export function lineId(npc, text) {
  let h = 2166136261;
  const s = npc + '|' + text;
  for (let index = 0; index < s.length; index++) {
    h ^= s.charCodeAt(index);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

// the browser's English voices sorted man / woman (the API doesn't say which: known names, else unsorted), best first
const MEN =
  /daniel|arthur|oliver|george|rishi|fred|alex|aaron|gordon|\blee\b|thomas|ryan|guy|male|jamie|liam|ralph|reed|eddy|rocko|grandpa|james|brian|eric|christopher|david|mark/i;
const WOMEN =
  /kate|serena|moira|fiona|karen|samantha|tessa|victoria|martha|female|hazel|libby|sonia|susan|flo|sandy|shelley|grandma|zira|aria|jenny|emma|amy|ava|allison|susan|catherine|nicky/i;
const SILLY =
  /bells|bubbles|zarvox|whisper|bad news|boing|cellos|good news|jester|organ|superstar|trinoids|wobble|albert|bahh|junior|kathy|princess/i;
// robotic voices (Apple's Eloquence and old MacInTalk ones): only when there's nothing better of that kind
const ROBOT = /\b(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|fred|ralph)\b/i;

function rankVoices(all) {
  const en = all.filter(v => /^en(-|_|$)/i.test(v.lang) && !SILLY.test(v.name));
  const score = v =>
    (ROBOT.test(v.name) ? -10 : 0) +
    (/en[-_](GB|IE)/i.test(v.lang) ? 4 : /en[-_](AU|NZ|ZA)/i.test(v.lang) ? 2 : 0) +
    (/premium|enhanced|natural|neural|google/i.test(v.name) ? 3 : 0) +
    (v.localService ? 1 : 0);
  const sorted = en.sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
  const kind = re => {
    const k = sorted.filter(re);
    const good = k.filter(v => !ROBOT.test(v.name));
    return good.length ? good : k;
  };
  return { m: kind(v => MEN.test(v.name) && !WOMEN.test(v.name)), f: kind(v => WOMEN.test(v.name)), any: sorted };
}

export function createVoices({ snd }) {
  const syn = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
  let pool = null;
  let files = {};
  let audio = null;
  let on = true;
  try {
    on = localStorage.getItem('rh-voices') !== 'off';
  } catch {}
  if (snd.vol.voice == null) snd.vol.voice = 0.9;
  // recorded lines: { "<npc>:<lineId>": "wend/abc123.mp3", ... }; none yet, so a missing list is fine
  fetch('/audio/voice/index.json', { cache: 'no-cache' })
    .then(response => (response.ok ? response.json() : {}))
    .then(j => {
      files = j || {};
    })
    .catch(() => {});
  const voices = () => {
    if (!syn) return null;
    if (!pool || !pool.any.length) pool = rankVoices(syn.getVoices());
    return pool;
  };
  syn?.addEventListener?.('voiceschanged', () => {
    pool = null;
  });
  // each NPC its own voice: the n-th man (or woman) in the cast takes the n-th voice of that kind, wrapping round
  const pick = npc => {
    const P = voices();
    const c = CAST[npc];
    if (!P || !c) return null;
    const list = P[c.g].length ? P[c.g] : P.any;
    const n = Object.keys(CAST)
      .filter(key => CAST[key].g === c.g)
      .indexOf(npc);
    return list.length ? list[n % list.length] : null;
  };
  // its own slider only (no master volume above it any more)
  const level = () => Math.max(0, Math.min(1, snd.vol.voice ?? 0.9));
  // the line being spoken piece by piece, the pause before the next piece, a watchdog
  let run = null;
  let gapT = 0;
  let dogT = 0;
  function stop() {
    run = null;
    clearTimeout(gapT);
    clearTimeout(dogT);
    if (audio) {
      audio.pause();
      audio = null;
    }
    syn?.cancel();
  }
  function say(npc, text) {
    stop();
    if (!on || !text || !CAST[npc] || level() <= 0) return;
    const file = files[npc + ':' + lineId(npc, text)];
    if (file) {
      audio = new Audio('/audio/voice/' + file);
      audio.volume = level();
      audio.play().catch(() => {});
      return;
    }
    if (!syn) return;
    const pieces = deliver(npc, text);
    const v = pick(npc);
    const me = (run = {});
    // one piece at a time, each with its own pitch and pace, and a breath between them; a watchdog moves on if the
    // browser never reports the end of a piece (Chrome sometimes doesn't)
    const next = i => {
      if (run !== me || i >= pieces.length) return;
      const piece = pieces[i];
      const speechSynthesisUtterance = new SpeechSynthesisUtterance(piece.text);
      if (v) {
        speechSynthesisUtterance.voice = v;
        speechSynthesisUtterance.lang = v.lang;
      } else {
        speechSynthesisUtterance.lang = 'en-GB';
      }
      speechSynthesisUtterance.pitch = piece.pitch;
      speechSynthesisUtterance.rate = piece.rate;
      speechSynthesisUtterance.volume = level();
      let done = false;
      const on = () => {
        if (done || run !== me) return;
        done = true;
        clearTimeout(dogT);
        gapT = setTimeout(() => next(i + 1), piece.pause);
      };
      speechSynthesisUtterance.onend = on;
      speechSynthesisUtterance.onerror = on;
      clearTimeout(dogT);
      dogT = setTimeout(on, (piece.text.split(' ').length / (2.6 * piece.rate) + 2.5) * 1000);
      syn.speak(speechSynthesisUtterance);
    };
    syn.cancel();
    next(0);
  }
  return {
    say,
    stop,
    get on() {
      return on;
    },
    setOn(v) {
      on = !!v;
      try {
        localStorage.setItem('rh-voices', on ? 'on' : 'off');
      } catch {}
      if (!on) stop();
    },
    setVolume(v) {
      snd.setVolume('voice', v);
      if (audio) audio.volume = level();
    },
    who: npc => pick(npc)?.name || null, // which browser voice an NPC gets (for testing)
    deliver, // how a line is cut and shaped (for testing)
  };
}
