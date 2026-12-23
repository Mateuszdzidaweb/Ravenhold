// Ravenhold's game server: runs the game (WebSocket, /ws) and serves its pages. The parts are in server/.
// Dev:  node server.js                      (Vite on the same port, with hot reload)
// Prod: NODE_ENV=production node server.js  (serves dist/, after `npm run build`)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createAccounts } from './server/accounts.js';
import { createChannels } from './server/channels.js';
import {
  BUILT_FOLDER,
  DATA_FOLDER,
  IS_DEV_SERVER,
  IS_PRODUCTION,
  OLD_SAVES_FOLDER,
  PORT,
  ROOT,
} from './server/config.js';
import { openDb } from './server/db.js';
import { createFriends } from './server/friends.js';
import { startGameLoop } from './server/game-loop.js';
import { createAccountApi } from './server/http/account-api.js';
import { compressBuiltFiles } from './server/http/compress-built.js';
import { createEditorApi } from './server/http/editor-api.js';
import { createRequestHandler } from './server/http/requests.js';
import { createLeaderboard } from './server/leaderboard.js';
import { createLiveStashes } from './server/live-stashes.js';
import { createMarket } from './server/market.js';
import { createParties } from './server/parties.js';
import { createPerfLog } from './server/perf-log.js';
import { canMove, createChannelSwitch, moveToChannel } from './server/players/change-channel.js';
import { acceptPlayers } from './server/players/connections.js';
import { createJoining } from './server/players/join.js';
import { createMessageHandler } from './server/players/messages.js';
import { createSaveStore } from './server/saves.js';
import { createSaving } from './server/saving.js';
import { saveBeforeStopping } from './server/shutdown.js';
import { createStashStore } from './server/stashes.js';
import { createWhispers } from './server/whispers.js';
import { Sim } from './shared/sim.js';

const vite = IS_PRODUCTION ? null : await startVite();
if (IS_DEV_SERVER) console.log('RAVENHOLD_DEV: test commands are on');

const playing = new Map(); // save key -> connection

// what is kept
const db = openDb(DATA_FOLDER, OLD_SAVES_FOLDER ? { saveDir: OLD_SAVES_FOLDER } : {});
const saves = createSaveStore(db);
const accounts = createAccounts(db, saves);
const perfLog = createPerfLog(path.join(DATA_FOLDER, 'perf'));

// the worlds, and what goes on across them
const channels = createChannels(Sim, sim => {
  sim.dev = IS_DEV_SERVER;
  sim.partyOf = id => parties.partyOf(id);
});
const stashes = createLiveStashes({ channels, db, store: createStashStore(db) });
const saving = createSaving({ db, saves, stashes, playing });
const parties = createParties({ channels, moveToChannel, canMove });
const switchChannel = createChannelSwitch({ channels, parties });
const friends = createFriends({ accounts, channels, switchChannel });
const whispers = createWhispers({ channels });
const market = createMarket({ channels, db, save: saving.savePlayer });
const leaderboard = createLeaderboard({ db, onlineKeys: () => playing.keys() });

const server = http.createServer(
  createRequestHandler({
    handleAccountApi: createAccountApi({ accounts, saves, stashes, channels, playing }),
    handleEditorApi: createEditorApi({ channels }),
    vite,
  }),
);

const joining = createJoining({
  accounts,
  saves,
  stashes,
  saving,
  channels,
  parties,
  friends,
  market,
  playing,
  countOnline: () => countOnline(),
});
const handleMessage = createMessageHandler({
  joining,
  channels,
  switchChannel,
  parties,
  friends,
  leaderboard,
  whispers,
  market,
  perfLog,
});
const countOnline = acceptPlayers({ server, onMessage: handleMessage, onLeave: joining.leave });

startGameLoop({ channels, saving });
saving.startAutosave();
saveBeforeStopping({ db, saveEveryone: saving.saveEveryone, playing });

// empty channels close, invitations lapse, parties gather
setInterval(() => {
  channels.sweep(1);
  parties.tick();
  friends.tick();
}, 1000);

if (!vite && fs.existsSync(BUILT_FOLDER)) {
  compressBuiltFiles().catch(error => console.error('compressing dist/ failed:', error.message));
}

server.listen(PORT, () => {
  console.log(`Ravenhold running on http://localhost:${PORT}  (${IS_PRODUCTION ? 'production' : 'dev'})`);
});

async function startVite() {
  const { createServer } = await import('vite');
  return createServer({
    root: ROOT,
    server: { middlewareMode: true, hmr: { port: PORT + 1 } },
    appType: 'spa',
  });
}
