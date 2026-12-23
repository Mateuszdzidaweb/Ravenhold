// The built game's files (production: the dev server's Vite serves its own).
// Models, scripts, styles and data go out compressed, brotli or gzip, whichever the browser takes; images, sounds and
// videos already are, and go out as they are. Browsers keep Vite's hashed files (/assets/) for a year and ask about the
// rest at each visit (an ETag, answered 304 when unchanged), so a returning player downloads only what changed.
import fs from 'node:fs';
import path from 'node:path';
import { BUILT_FOLDER } from '../config.js';
import { COMPRESSED, isCompressed } from './compress-built.js';

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.webm': 'video/webm',
  '.glb': 'model/gltf-binary',
  '.webp': 'image/webp',
  '.ogg': 'audio/ogg',
  '.wasm': 'application/wasm',
  '.hdr': 'application/octet-stream',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
};

const HOME_PAGE = path.join(BUILT_FOLDER, 'index.html');
const HASHED_FOLDER = path.join(BUILT_FOLDER, 'assets') + path.sep;

// Anything that isn't a file gets the game's page.
export function serveBuiltFile(req, res) {
  sendFile(req, res, findBuiltFile(req.url.split('?')[0]) || HOME_PAGE);
}

// The file at an address, or null when there is none or it isn't one of the game's.
export function findBuiltFile(address) {
  let decoded;
  try {
    decoded = decodeURIComponent(address);
  } catch {
    return null; // not a real address ('/%ff')
  }
  const file = path.join(BUILT_FOLDER, decoded);
  const isInside = file.startsWith(BUILT_FOLDER + path.sep);
  return isInside && fs.existsSync(file) && fs.statSync(file).isFile() ? file : null;
}

function sendFile(req, res, file) {
  const { size, mtimeMs } = fs.statSync(file);
  const extension = path.extname(file);
  const headers = {
    'Content-Type': TYPES[extension] || 'application/octet-stream',
    ETag: `"${size.toString(36)}-${Math.floor(mtimeMs).toString(36)}"`,
    'Cache-Control': file.startsWith(HASHED_FOLDER) ? 'public, max-age=31536000, immutable' : 'no-cache',
  };
  if (req.headers['if-none-match'] === headers.ETag) {
    res.writeHead(304, headers);
    res.end();
    return;
  }
  let sent = file;
  if (COMPRESSED.has(extension)) {
    headers.Vary = 'Accept-Encoding';
    const encoding = pickEncoding(req.headers['accept-encoding'] || '', file);
    if (encoding) {
      sent = file + encoding.suffix;
      headers['Content-Encoding'] = encoding.name;
    }
  }
  headers['Content-Length'] = sent === file ? size : fs.statSync(sent).size;
  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(sent)
    .on('error', () => res.destroy()) // the file went while it was being sent, as when the game is built again
    .pipe(res);
}

function pickEncoding(accepted, file) {
  if (/\bbr\b/.test(accepted) && isCompressed(file, '.br')) return { name: 'br', suffix: '.br' };
  if (/\bgzip\b/.test(accepted) && isCompressed(file, '.gz')) return { name: 'gzip', suffix: '.gz' };
  return null;
}
