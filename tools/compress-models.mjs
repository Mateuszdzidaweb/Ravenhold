// Draco-compresses the shapes of .glb models that aren't yet (download size): positions at 16 bits per axis of each
// mesh's own box (a tenth of a millimetre on a 2 m figure, 3 mm across the whole town), texture coordinates at 14
// (tiled walls repeat many times), normals 12, skin weights and joints 12. Textures and animations are left as they
// are. Every loader in the game decodes Draco (src/render/models/gltf-loader.js). Files already compressed are skipped,
// so it can run again after any re-export from Blender (npm run items / armour / creatures / buildings write plain
// .glb).
//   npm run compress-models [-- public/models/wolf.glb ...]      (default: all of public/models; --dry: only report)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const DRY = args.includes('--dry');
const targets = args.filter(a => !a.startsWith('--'));
const files = [];

const walk = p => {
  if (fs.statSync(p).isDirectory()) {
    for (const f of fs.readdirSync(p)) {
      walk(path.join(p, f));
    }
  } else if (p.endsWith('.glb')) files.push(p);
};

for (const t of targets.length ? targets : [path.join(ROOT, 'public/models')]) {
  walk(t);
}
const cli = path.join(ROOT, 'node_modules/.bin/gltf-transform');

if (!fs.existsSync(cli)) {
  console.error('gltf-transform is missing: npm install');
  process.exit(2);
}

const json = b => JSON.parse(b.slice(20, 20 + b.readUInt32LE(12)).toString());
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'compress-models-'));
let before = 0;
let after = 0;
let n = 0;

for (const file of files) {
  const fileSync = fs.readFileSync(file);
  const j = json(fileSync);
  if ((j.extensionsUsed || []).includes('KHR_draco_mesh_compression') || !(j.meshes || []).length) {
    continue;
  }
  const out = path.join(tmp, path.basename(file));
  execFileSync(
    cli,
    [
      'draco',
      file,
      out,
      '--quantize-position',
      '16',
      '--quantize-texcoord',
      '14',
      '--quantize-normal',
      '12',
      '--quantize-generic',
      '12',
      '--quantize-color',
      '10',
    ],
    { stdio: 'ignore' },
  );
  // not worth a decode
  const o = fs.readFileSync(out);
  if (o.length >= fileSync.length * 0.97) continue;
  before += fileSync.length;
  after += o.length;
  n++;
  console.log(
    `${path.relative(ROOT, file)}: ${(fileSync.length / 1024).toFixed(0)} -> ${(o.length / 1024).toFixed(0)} KB`,
  );
  if (!DRY) fs.copyFileSync(out, file);
}

fs.rmSync(tmp, { recursive: true, force: true });

console.log(
  `${n} models, ${(before / 1048576).toFixed(1)} -> ${(after / 1048576).toFixed(1)} MB${
    DRY ? ' (dry run, nothing written)' : ''
  }`,
);
