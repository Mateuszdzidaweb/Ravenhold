// What the server is started with (environment variables) and where its files are.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const PORT = +process.env.PORT || 5173;
export const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Test commands (devCmd, shared/sim/creatures.js) and the map editor. Never on a real server.
export const IS_DEV_SERVER = process.env.RAVENHOLD_DEV === '1';

export const DATA_FOLDER = process.env.DATA_DIR || path.join(ROOT, 'data');
export const OLD_SAVES_FOLDER = process.env.SAVE_DIR; // the JSON saves from before the database, if they moved
export const BUILT_FOLDER = path.join(ROOT, 'dist');
export const MAPS_FOLDER = path.join(ROOT, 'shared', 'maps');
