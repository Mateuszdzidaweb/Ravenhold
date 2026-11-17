// Stashes on disk (17 Nov 2026): data/stashes/<sha256(owner)>.json, one per owner: an account ('a:<user>', shared by
// all its characters) or a guest character ('g:<save key>', its own). The name is a hash, so the folder never reveals
// usernames or save keys. Writes go to a temp file first, then rename (like server/saves.js).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function createStashStore(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = owner => path.join(dir, crypto.createHash('sha256').update(owner).digest('hex').slice(0, 40) + '.json');
  return {
    load(owner) { try { return JSON.parse(fs.readFileSync(file(owner), 'utf8')); } catch { return null; } },
    save(owner, st) {
      const f = file(owner), tmp = f + '.tmp';
      try { fs.writeFileSync(tmp, JSON.stringify({ v: 1, tabs: st.tabs, savedAt: Date.now() })); fs.renameSync(tmp, f); }
      catch (e) { console.error('stash save failed:', e.message); }
    },
    remove(owner) { try { fs.unlinkSync(file(owner)); } catch {} },
  };
}
