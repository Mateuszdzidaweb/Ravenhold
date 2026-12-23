// When the connection to the server is gone, a panel over the game says so. After a lost connection the page asks for
// the server until it answers, then loads again and goes straight back in with the same character.
import { playAgainAfterReload } from '../../ui/start-screen.js';

const ASK_EVERY = 3000; // milliseconds
const SPREAD = 2000; // so that everyone doesn't come back at the same moment

let panel = null;

export function showLostConnection() {
  if (!showPanel('Connection lost', 'Trying to reach the server. You go back in as soon as it answers.')) return;
  askAgain();
}

export function showOpenedElsewhere() {
  showPanel('Playing in another window', 'This character was opened in another window, and plays on there.');
}

// False when one is up already.
function showPanel(title, text) {
  if (panel) return false;
  panel = document.createElement('div');
  panel.className = 'lost-connection';
  panel.setAttribute('role', 'alert');
  panel.innerHTML = `<div><h2>${title}</h2><p>${text}</p></div>`;
  document.body.append(panel);
  return true;
}

function askAgain() {
  setTimeout(
    async () => {
      if (await isServerThere()) playAgainAfterReload();
      else askAgain();
    },
    ASK_EVERY + Math.random() * SPREAD,
  );
}

async function isServerThere() {
  try {
    const answer = await fetch('/api/ping', { cache: 'no-store' });
    return answer.ok && (await answer.json()).ok === true;
  } catch {
    return false;
  }
}
