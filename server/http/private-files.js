// Files the dev server must never hand out: the players' data, hidden files (.env, .git) and the server's own code.
// Vite would serve anything in the project's folder. In production only the built game is served (built-files.js).
import fs from 'node:fs';
import path from 'node:path';
import { DATA_FOLDER, ROOT } from '../config.js';

const PRIVATE = /^\/(data|server|server\.js|\.[^/]*)(\/|$)/;
const TRICKS = /[#\0]|(^|\/)\.\.(\/|$)/; // no address the game asks for has these
const VITE_PREFIX = /^\/@(fs|id)(?=\/)/; // before a file's whole path

const toAddress = folder => path.resolve(folder).toLowerCase();
const toRealAddress = folder => (fs.existsSync(folder) ? toAddress(fs.realpathSync(folder)) : toAddress(folder));

const ROOTS = [toAddress(ROOT), toRealAddress(ROOT)];
const isIn = (file, folder) => file === folder || file.startsWith(`${folder}/`);
const isPlayersData = file => [toAddress(DATA_FOLDER), toRealAddress(DATA_FOLDER)].some(folder => isIn(file, folder));

// `address`: as normaliseAddress gives it; `asked`: as it came, decoded.
export function isPrivateFile(address, asked) {
  if (TRICKS.test(asked)) return true;
  const file = address.replace(VITE_PREFIX, '');
  if (isPlayersData(file)) return true;
  const root = ROOTS.find(folder => isIn(file, folder));
  const isWholePath = address.startsWith('/@fs/');
  if (isWholePath && !root) return true;
  return PRIVATE.test(root ? file.slice(root.length) || '/' : file);
}
