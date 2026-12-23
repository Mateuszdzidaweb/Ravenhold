// Compresses the built game once, in the background after the server starts: a .br and a .gz beside each file in dist/,
// made again when the file is newer.
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import zlib from 'node:zlib';
import { BUILT_FOLDER } from '../config.js';

export const COMPRESSED = new Set(['.html', '.js', '.css', '.json', '.svg', '.glb', '.wasm', '.hdr']);

const BROTLI_QUALITY = 9; // of 11: the last two take many times as long for a little less
const GZIP_LEVEL = 9;
const MB = 1024 * 1024;

const toBrotli = promisify(zlib.brotliCompress);
const toGzip = promisify(zlib.gzip);

export function isCompressed(file, suffix) {
  try {
    return fs.statSync(file + suffix).mtimeMs >= fs.statSync(file).mtimeMs;
  } catch {
    return false;
  }
}

export async function compressBuiltFiles() {
  const startedAt = Date.now();
  let count = 0;
  let before = 0; // bytes
  let after = 0;
  // one at a time: the game is already running
  for (const file of listFiles(BUILT_FOLDER)) {
    if (isCompressed(file, '.br') && isCompressed(file, '.gz')) continue;
    const sizes = await compressFile(file);
    count++;
    before += sizes.before;
    after += sizes.after;
  }
  if (!count) return;
  const megabytes = `${(before / MB).toFixed(1)} -> ${(after / MB).toFixed(1)} MB (brotli)`;
  const seconds = ((Date.now() - startedAt) / 1000).toFixed(0);
  console.log(`compressed ${count} files in dist/: ${megabytes}, ${seconds} s`);
}

function listFiles(folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) return listFiles(file);
    return COMPRESSED.has(path.extname(file)) ? [file] : [];
  });
}

async function compressFile(file) {
  const content = await fs.promises.readFile(file);
  const params = {
    [zlib.constants.BROTLI_PARAM_QUALITY]: BROTLI_QUALITY,
    [zlib.constants.BROTLI_PARAM_SIZE_HINT]: content.length,
  };
  const [brotli, gzip] = await Promise.all([toBrotli(content, { params }), toGzip(content, { level: GZIP_LEVEL })]);
  await fs.promises.writeFile(`${file}.br`, brotli);
  await fs.promises.writeFile(`${file}.gz`, gzip);
  return { before: content.length, after: brotli.length };
}
