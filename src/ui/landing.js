// The pages before the game: logging in or playing as a guest, then the dashboard with the character to play, the list
// of characters, making a new one, and the account. start-screen.js opens them; src/game/entry/enter-game.js takes over
// at Play. Art in public/img, styles in landing.css and landing/style/.
//   Logged in: characters live on the account, in any browser.
//   Guest: this browser keeps a secret key for each character and the server keeps the character. Without a server,
//   the game itself keeps it in this browser.
// What the pages know is on `landing`; each page is a file in landing/pages/.
import { finishJourney } from './journey.js';
import { drawBackground, keepFitting } from './landing/background.js';
import { wireFrame } from './landing/frame.js';
import { createModals } from './landing/modals.js';
import { ACCOUNT } from './landing/pages/account.js';
import { CHARACTERS } from './landing/pages/characters.js';
import { DASHBOARD } from './landing/pages/dashboard.js';
import { NEW_CHARACTER } from './landing/pages/new-character.js';
import { LOGIN, RECOVERY_CODE, REGISTER, RESET } from './landing/pages/public.js';
import { goStraightIn, leaveGame, openAfterGame, playAgain } from './landing/play.js';
import { createPortrait } from './landing/portrait.js';
import { getCurrent, isSummaryLoading } from './landing/roster.js';
import { checkForServer } from './landing/server.js';
import { refreshAccount, restoreTabSession } from './landing/session.js';
import { DRAFT_CLASS, DRAFT_NAME, LAST_CHARACTER, SESSION, readStored, store } from './landing/storage.js';

export { touchChar } from './landing/storage.js';

const PUBLIC_PAGES = { login: LOGIN, register: REGISTER, reset: RESET, code: RECOVERY_CODE };
const PAGES = { ...PUBLIC_PAGES, dash: DASHBOARD, chars: CHARACTERS, new: NEW_CHARACTER, account: ACCOUNT };

// `options`:
//   root                   the element the pages go in
//   lookColors, lookNames  a swatch for each look a new character can have, and its name, if it has one
//   lookId                 (class, look) => which figure that is
//   onPlay                 called with the character to play
//   questRows              (character, whole journal?) => their quests, as the tracker lists them
//   status                 () => { ready, msg }: how far the game has loaded
export function createLanding(options) {
  const session = readStored(SESSION);
  const landing = {
    ...options,
    session, // { user, token }, or null
    isGuest: false,
    hasServer: true,
    hasRecovery: true,
    accountCharacters: null, // until they are fetched
    summaries: new Map(), // see roster.js
    chosenId: null,
    draft: makeDraft(),
    recovery: null, // the code being shown: { code, resolve }
    view: session ? 'dash' : 'login',
    isStarting: false, // Play has been pressed
    playingId: null, // who is in the game
    goesStraightInAs: null, // back after a lost connection: who to go in with, without pressing it
    isReady: () => options.status().ready,
    render: () => render(landing),
    show: view => show(landing, view),
    go: view => go(landing, view),
  };
  landing.portrait = createPortrait(landing);
  landing.modals = createModals(landing);
  document.onkeydown = landing.modals.closeOnEscape;
  keepFitting(landing.root, landing.portrait.fit);
  checkForServer(landing);
  restoreTabSession(landing);
  openAfterGame(landing);
  open(landing);

  return {
    refresh: () => refresh(landing),
    leaveGame: destination => leaveGame(landing, destination),
    playAgain: () => playAgain(landing),
    noteChar(id) {
      if (!id) return;
      landing.playingId = id;
      store(LAST_CHARACTER, id);
    },
  };
}

const makeDraft = () => ({
  name: readStored(DRAFT_NAME) || '',
  cls: localStorage.getItem(DRAFT_CLASS) || 'warrior',
  look: 0,
});

async function open(landing) {
  landing.render();
  await refreshAccount(landing);
  landing.isAccountKnown = true;
  endLoadingPicture(landing);
}

// The picture shown while coming back from the game goes once the dashboard has everything, or stays on the way in.
function endLoadingPicture(landing) {
  if (!landing.isReady() || !landing.isAccountKnown) return;
  if (landing.goesStraightInAs) {
    goStraightIn(landing);
    if (landing.isStarting) return;
  }
  if (!isSummaryLoading(landing, getCurrent(landing))) finishJourney('return');
}

// A page that can't be drawn must not stop what called for it.
function render(landing) {
  try {
    drawPage(landing);
  } catch (error) {
    console.error(error);
  }
}

function drawPage(landing) {
  const { root, view, portrait, modals } = landing;
  const page = PAGES[view];
  const html = page.draw(landing);
  if (!root.querySelector(':scope > .ld')) root.innerHTML = drawBackground();
  const isPublic = view in PUBLIC_PAGES;
  const { classList } = root.querySelector('.ld');
  classList.toggle('lg', isPublic);
  classList.toggle('dbp', !isPublic);
  root.querySelector('.ld-page').innerHTML = html;
  modals.draw();
  portrait.mount(root.querySelector('#ldPortrait'));
  wireFrame(landing);
  page.wire(landing);
  endLoadingPicture(landing);
}

function show(landing, view) {
  landing.view = view;
  landing.render();
}

// To another page by a link: the log-in pages are for those who aren't signed in, and the dashboard for those who are.
function go(landing, wanted) {
  const { session, isGuest, modals } = landing;
  modals.forget();
  const view = session || isGuest || wanted !== 'dash' ? wanted : 'login';
  show(landing, session && view in PUBLIC_PAGES ? 'dash' : view);
  if (landing.view === 'dash' || landing.view === 'chars') refreshAccount(landing);
}

// The game has loaded a little more. Only what changes is redrawn, so that nothing typed is lost.
function refresh(landing) {
  const page = PAGES[landing.view];
  if (!landing.wasReady && landing.isReady()) {
    landing.wasReady = true;
    if (page.refresh) landing.render(); // the real figure, instead of the stand-in
  }
  page.refresh?.(landing);
}
