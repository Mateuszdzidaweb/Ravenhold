// Spoken NPC dialogue (18 Nov 2026). Every line a quest giver says in the dialogue box is spoken:
//   1. by a recorded file, when public/audio/voice/index.json lists one for that line (tools/voice-lines.mjs lists every
//      line with its id; the files are to be recorded later, NPC by NPC), or else
//   2. by the browser's own speech (speechSynthesis), with a voice, pitch and pace of the NPC's own.
// One line at a time: a new line, closing the dialogue or walking away stops the one before. Volume = Sound × Voices
// (the Settings sliders); voices can be switched off there too. Dark fantasy only (src/main.js).

// who speaks how: g = man / woman (picks from the browser's voices), pitch and rate tune the built-in speech
export const CAST = {
  wend: { g: 'm', pitch: 0.78, rate: 0.88 },     // Harbourmaster Wend: old, weathered
  hale: { g: 'f', pitch: 0.9, rate: 1.04 },      // Captain Edda Hale: clipped, short of time
  aldous: { g: 'm', pitch: 0.72, rate: 0.84 },   // Brother Aldous: tired, slow
  hesk: { g: 'm', pitch: 0.66, rate: 0.95 },     // Hesk the Tanner: gruff
  fenn: { g: 'm', pitch: 0.8, rate: 0.86 },      // Old Fenn: an old carter
  tamsin: { g: 'f', pitch: 1.08, rate: 1.08 },   // Tamsin Reed: a young scout
  corin: { g: 'm', pitch: 1.0, rate: 1.06 },     // Corin Vael: a brisk clerk
  ysolde: { g: 'f', pitch: 0.97, rate: 0.98 },   // Ysolde Marr: the town clerk, dry
  bram: { g: 'm', pitch: 1.04, rate: 1.0 },      // Bram: the smith's apprentice
  orla: { g: 'f', pitch: 1.02, rate: 1.0 },      // Orla Venn: a scholar
  jory: { g: 'm', pitch: 1.16, rate: 1.1 },      // Jory: a lad
  sentinel: { g: 'f', pitch: 0.82, rate: 0.9 },  // the Hooded Sentinel: low, unhurried (15 Dec 2026: she gives Chapter V)
  haldane: { g: 'm', pitch: 0.82, rate: 0.92 },  // Abel Haldane: a farmer, slow to speak
  marta: { g: 'f', pitch: 1.04, rate: 1.1 },     // Marta Haldane: quick, sharp
  pell: { g: 'm', pitch: 0.9, rate: 1.02 },      // Sergeant Pell: dry
  gerrit: { g: 'm', pitch: 0.7, rate: 0.9 },     // Gerrit the woodcutter: deep, old
  nan: { g: 'f', pitch: 0.8, rate: 0.85 },       // Old Nan: old, tired
};

// a short, stable id for a line, so a recorded file keeps matching while the text stays the same
export function lineId(npc, text) {
  let h = 2166136261; const s = npc + '|' + text;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

// the browser's English voices sorted man / woman (the API doesn't say which: known names, else unsorted), best first
const MEN = /daniel|arthur|oliver|george|rishi|fred|alex|aaron|gordon|\blee\b|thomas|ryan|guy|male|jamie|liam|ralph|reed|eddy|rocko|grandpa|james|brian|eric|christopher|david|mark/i;
const WOMEN = /kate|serena|moira|fiona|karen|samantha|tessa|victoria|martha|female|hazel|libby|sonia|susan|flo|sandy|shelley|grandma|zira|aria|jenny|emma|amy|ava|allison|susan|catherine|nicky/i;
const SILLY = /bells|bubbles|zarvox|whisper|bad news|boing|cellos|good news|jester|organ|superstar|trinoids|wobble|albert|bahh|junior|kathy|princess/i;
// robotic voices (Apple's Eloquence and old MacInTalk ones): only when there's nothing better of that kind
const ROBOT = /\b(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|fred|ralph)\b/i;
function rankVoices(all) {
  const en = all.filter(v => /^en(-|_|$)/i.test(v.lang) && !SILLY.test(v.name));
  const score = v => (ROBOT.test(v.name) ? -10 : 0) + (/en[-_](GB|IE)/i.test(v.lang) ? 4 : /en[-_](AU|NZ|ZA)/i.test(v.lang) ? 2 : 0) + (/premium|enhanced|natural|neural|google/i.test(v.name) ? 3 : 0) + (v.localService ? 1 : 0);
  const sorted = en.sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
  const kind = re => { const k = sorted.filter(re), good = k.filter(v => !ROBOT.test(v.name)); return good.length ? good : k; };
  return { m: kind(v => MEN.test(v.name) && !WOMEN.test(v.name)), f: kind(v => WOMEN.test(v.name)), any: sorted };
}

export function createVoices({ snd }) {
  const syn = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
  let pool = null, files = {}, audio = null, on = true;
  try { on = localStorage.getItem('rh-voices') !== 'off'; } catch {}
  if (snd.vol.voice == null) snd.vol.voice = 0.9;
  // recorded lines: { "<npc>:<lineId>": "wend/abc123.mp3", ... }; none yet, so a missing list is fine
  fetch('/audio/voice/index.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).then(j => { files = j || {}; }).catch(() => {});
  const voices = () => { if (!syn) return null; if (!pool || !pool.any.length) pool = rankVoices(syn.getVoices()); return pool; };
  syn?.addEventListener?.('voiceschanged', () => { pool = null; });
  // each NPC its own voice: the n-th man (or woman) in the cast takes the n-th voice of that kind, wrapping round
  const pick = npc => { const P = voices(), c = CAST[npc]; if (!P || !c) return null; const list = P[c.g].length ? P[c.g] : P.any;
    const n = Object.keys(CAST).filter(k => CAST[k].g === c.g).indexOf(npc); return list.length ? list[n % list.length] : null; };
  const level = () => Math.max(0, Math.min(1, snd.vol.voice ?? 0.9));   // its own slider only (17 Dec 2026: no master volume above it any more)
  function stop() { if (audio) { audio.pause(); audio = null; } syn?.cancel(); }
  function say(npc, text) {
    stop(); if (!on || !text || !CAST[npc] || level() <= 0) return;
    const f = files[npc + ':' + lineId(npc, text)];
    if (f) { audio = new Audio('/audio/voice/' + f); audio.volume = level(); audio.play().catch(() => {}); return; }
    if (!syn) return;
    const u = new SpeechSynthesisUtterance(text.replace(/[*_]/g, '')), c = CAST[npc], v = pick(npc);
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
    u.pitch = c.pitch; u.rate = c.rate; u.volume = level(); syn.speak(u);
  }
  return {
    say, stop,
    get on() { return on; },
    setOn(v) { on = !!v; try { localStorage.setItem('rh-voices', on ? 'on' : 'off'); } catch {} if (!on) stop(); },
    setVolume(v) { snd.setVolume('voice', v); if (audio) audio.volume = level(); },
    who: npc => pick(npc)?.name || null,   // which browser voice an NPC gets (for testing)
  };
}
