// Every line the quest givers speak, with the id the game looks recorded files up by (src/audio/voice.js lineId):
// their idle words, each quest's offer (the giver), turn-in (the quest's `to`), in-progress line (the giver) and the
// lines of its talk steps (that step's npc). Writes assets/voice/lines.json; record a line as
// public/audio/voice/<npc>/<id>.mp3 and list it in public/audio/voice/index.json as "<npc>:<id>": "<npc>/<id>.mp3".
//   node tools/voice-lines.mjs        (prints a count per NPC)
import fs from 'node:fs';
import { QUESTS, QUEST_NPCS, ACT1 } from '../shared/quests.js';
import { CAST, lineId } from '../src/audio/voice.js';
const out = [], add = (npc, kind, quest, text) => { if (npc && typeof text === 'string' && text.trim()) out.push({ npc, id: lineId(npc, text), kind, quest, text }); };
for (const [npc, N] of Object.entries(QUEST_NPCS)) add(npc, 'idle', null, N.idle);
for (const q of ACT1) { const Q = QUESTS[q];
  for (const t of Q.offer || []) add(Q.from, 'offer', q, t);
  for (const t of Q.turnIn || []) add(Q.to, 'turnIn', q, t);
  add(Q.from, 'active', q, Q.active);
  for (const s of Q.steps || []) if (s.type === 'talk') for (const t of s.say || []) add(s.npc, 'talk', q, t);
}
const seen = new Set(), lines = out.filter(l => { const k = l.npc + ':' + l.id; if (seen.has(k)) return false; seen.add(k); return true; });
fs.mkdirSync(new URL('../assets/voice/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('../assets/voice/lines.json', import.meta.url), JSON.stringify(lines, null, 1));
const per = {}; for (const l of lines) { per[l.npc] ||= { lines: 0, chars: 0 }; per[l.npc].lines++; per[l.npc].chars += l.text.length; }
console.log(lines.length, 'lines,', lines.reduce((a, l) => a + l.text.length, 0), 'characters'); console.table(per);
const missing = [...new Set(lines.map(l => l.npc))].filter(n => !CAST[n]); if (missing.length) console.log('no voice cast for:', missing.join(', '));
