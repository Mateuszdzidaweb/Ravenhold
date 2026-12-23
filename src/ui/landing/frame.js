// What the signed-in pages share: the bar along the top, the links along the bottom, and form fields.
import { ICONS } from './icons.js';
import { getField, onClick } from './dom.js';
import { signOut } from './session.js';
import { escapeHtml } from './text.js';

const GUEST_NOTICE = `<div class="db-guest">${ICONS.devices}
  <span>Guest progress is saved only in this browser.</span>
  <span class="r"><a href="#" data-go="register">Create account</a><i></i><a href="#" data-go="login">Log in</a></span>
</div>`;
const GUEST_MENU = '<button data-go="login">Log in</button><button data-go="register">Create account</button>';
const ACCOUNT_MENU = '<button data-go="account">Account</button><button data-act="logout">Log out</button>';

export function drawTopBar({ view, isGuest, session }) {
  const drawTab = (page, label, isOpen) =>
    `<button data-go="${page}" class="${isOpen ? 'on' : ''}">${label}</button>`;
  return `<nav class="ld-nav db-nav">
    <a class="db-logo" href="#" data-go="dash">
      <img src="/img/dash/logo.webp" alt="Ravenhold" draggable="false"></a>
    <span class="db-div"></span>
    <div class="db-tabs">
      ${drawTab('dash', 'Dashboard', view === 'dash')}
      ${drawTab('chars', 'Characters', view === 'chars' || view === 'new')}
      ${drawTab('account', 'Account', view === 'account')}
    </div>
    <div class="ld-user db-user" id="ldUser">
      ${ICONS.user}<span>${isGuest ? 'Guest' : escapeHtml(session?.user)}</span>${ICONS.chevron}
      <div class="menu">${isGuest ? GUEST_MENU : ACCOUNT_MENU}</div>
    </div>
  </nav>
  ${isGuest ? GUEST_NOTICE : ''}`;
}

export const FOOTER = `<footer class="ld-foot">
  <span>© Ravenhold. All rights reserved.</span>
  <div class="links">
    <button data-modal="terms">Terms</button>
    <button data-modal="privacy">Privacy Policy</button>
    <button data-modal="support">Support</button>
  </div>
</footer>`;

// `attributes`: HTML for the input. `hint`: a line under it.
export function drawField({ id, label, type = 'text', attributes = '', hint }) {
  const eye = `<button type="button" class="eye" data-eye="${id}" aria-label="Show password">${ICONS.eye}</button>`;
  return `<label class="ld-field"><span>${label}</span>
    <div class="in"><input id="${id}" type="${type}" ${attributes}>${type === 'password' ? eye : ''}</div>
    ${hint ? `<small>${hint}</small>` : ''}
  </label>`;
}

// `use`: 'current-password', or 'new-password' for one they are choosing.
export function drawPasswordField({ id, label, use, attributes = '', hint }) {
  const all = `${attributes} maxlength="200" autocomplete="${use}" required`;
  return drawField({ id, label, type: 'password', attributes: all, hint });
}

// The links and buttons any page may have.
export function wireFrame(landing) {
  const { root } = landing;
  onClick(root, '[data-go]', ({ dataset }) => landing.go(dataset.go));
  onClick(root, '.ld-page [data-modal]', ({ dataset }) => landing.modals.open(dataset.modal));
  onClick(root, '[data-act="logout"]', () => signOut(landing));
  onClick(root, '[data-eye]', button => togglePassword(root, button));
  const user = getField(root, 'ldUser');
  if (!user) return;
  user.onclick = event => {
    if (!event.target.closest('.menu')) user.classList.toggle('open');
  };
}

function togglePassword(root, button) {
  const input = getField(root, button.dataset.eye);
  const isShown = input.type === 'password';
  input.type = isShown ? 'text' : 'password';
  button.innerHTML = isShown ? ICONS.hidden : ICONS.eye;
}
