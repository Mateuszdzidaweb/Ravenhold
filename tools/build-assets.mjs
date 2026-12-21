// One command: Meshy generation (resumable) -> Blender clean-up -> public/models/index.json
//   npm run assets            (all assets in assets/manifest.json)
//   npm run assets -- hero    (only some)
//   MANIFEST=assets/manifest.month1.json npm run assets -- captain   (from another list)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ids = process.argv.slice(2);
// MANIFEST=... picks another list (meshy.mjs inherits it)
const man = JSON.parse(fs.readFileSync(path.resolve(ROOT, process.env.MANIFEST || 'assets/manifest.json'), 'utf8'));

try {
  execFileSync('node', [path.join(ROOT, 'tools/meshy.mjs'), ...ids], { stdio: 'inherit' });
} catch {
  console.log('(some Meshy tasks failed; continuing with what is ready)');
}

const BLENDER =
  process.env.BLENDER ||
  (fs.existsSync('/Applications/Blender.app/Contents/MacOS/Blender')
    ? '/Applications/Blender.app/Contents/MacOS/Blender'
    : 'blender');

const idxFile = path.join(ROOT, 'public/models/index.json');
const index = fs.existsSync(idxFile) ? JSON.parse(fs.readFileSync(idxFile, 'utf8')) : { characters: {}, props: {} };

const todo = [
  ...man.characters.map(character => ({ ...character, kind: 'character' })),
  ...(man.creatures || []).map(creature => ({ ...creature, kind: 'creature' })),
  ...man.props.map(a => ({ ...a, kind: 'prop' })),
].filter(a => !ids.length || ids.includes(a.id));

for (const a of todo) {
  const raw = path.join(ROOT, 'assets/raw', a.id);
  const ready =
    a.kind === 'character' ? fs.existsSync(path.join(raw, 'animated.glb')) : fs.existsSync(path.join(raw, 'model.glb'));
  if (!ready) {
    console.log(`skip ${a.id} (no Meshy output yet)`);
    continue;
  }
  console.log(`blender: ${a.id}`);
  const out = execFileSync(
    BLENDER,
    [
      '-b',
      '-P',
      path.join(ROOT, 'tools/blender_prep.py'),
      '--',
      a.id,
      a.kind,
      String(a.height),
      ...(a.animations || []),
    ],
    { encoding: 'utf8' },
  );
  const clips = (out.match(/CLIPS: \[(.*)\]/)?.[1] || '')
    .split(',')
    .map(s => s.trim().replace(/'/g, ''))
    .filter(Boolean);
  let group;
  if (a.kind === 'character') {
    group = 'characters';
  } else if (a.kind === 'creature') {
    group = 'creatures';
  } else {
    group = 'props';
  }
  index[group] ||= {};
  const entry = { yaw: 0, ...(index[group][a.id] || {}), file: `/models/${a.id}.glb`, height: a.height };
  if (a.kind === 'character') entry.clips = clips;
  // creatures are static here; tools/blender_creature.py (to do) adds the skeleton and clips
  index[group][a.id] = entry;
  console.log(
    out
      .split('\n')
      .filter(l => /EXPORTED|CLIPS|PREVIEW/.test(l))
      .join('\n'),
  );
}

fs.writeFileSync(idxFile, JSON.stringify(index, null, 2));
console.log('wrote public/models/index.json');
