// Character saves on disk: data/saves/<sha256(key)>.json, one file per character.
// The client keeps a random secret key per character; the file name is its hash, so
// the folder never reveals the keys. Writes go to a temp file first, then rename.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function createSaveStore(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const valid = key => typeof key === 'string' && /^[A-Za-z0-9-]{16,64}$/.test(key);
  const file = key => path.join(dir, crypto.createHash('sha256').update(key).digest('hex').slice(0, 40) + '.json');
  return {
    valid,
    load(key) {
      if (!valid(key)) return null;
      try { return JSON.parse(fs.readFileSync(file(key), 'utf8')); } catch { return null; }
    },
    remove(key) { if (valid(key)) try { fs.unlinkSync(file(key)); } catch {} },
    save(key, data) {
      if (!valid(key) || !data) return;
      const f = file(key), tmp = f + '.tmp';
      try { fs.writeFileSync(tmp, JSON.stringify(data)); fs.renameSync(tmp, f); }
      catch (e) { console.error('save failed:', e.message); }
    },
  };
}
