// The account: its password, its recovery code and logging out everywhere. A guest is told how to keep their progress.
import { getField, onClick, onSubmit, showFormMessage } from '../dom.js';
import { FOOTER, drawPasswordField, drawTopBar } from '../frame.js';
import { CLASS_ICONS, ICONS } from '../icons.js';
import { getCharacters } from '../roster.js';
import { callServer } from '../server.js';
import { changeSession, showRecoveryCode, signOutEverywhere } from '../session.js';
import { escapeHtml, getClassName } from '../text.js';

export const ACCOUNT = {
  draw(landing) {
    return `${drawTopBar(landing)}<main class="ld-app">
      ${landing.isGuest ? drawGuest(landing) : drawAccount(landing)}
    </main>${FOOTER}`;
  },

  wire(landing) {
    if (landing.isGuest) return;
    const { root } = landing;
    onClick(root, '[data-act="logoutAll"]', () => signOutEverywhere(landing));
    onSubmit(root, 'ldPw', 'pwErr', () => changePassword(landing));
    onSubmit(root, 'ldRc', 'rcErr', () => makeRecoveryCode(landing));
  },
};

function drawGuest(landing) {
  const characters = getCharacters(landing).map(drawListed).join('');
  return `<header class="ld-head"><span class="ld-tag">Guest</span><h1>Your account</h1>
      <p>Guest progress is saved only in this browser.</p></header>
    <div class="ld-account">
      <section class="ld-panel"><h3>${ICONS.shield}Keep your progress</h3>
        <p class="ld-note">Create an account or log in to move your guest characters to it.
          You can then continue playing on another device.</p>
        <div class="ld-split"><button class="ld-btn" data-go="register">Create account</button>
          <button class="ld-btn quiet" data-go="login">Log in</button></div>
      </section>
      <section class="ld-panel"><h3>${ICONS.user}On this browser</h3>
        ${characters ? `<ul>${characters}</ul>` : '<p class="ld-note">No guest characters yet.</p>'}
        <button class="ld-manage" data-go="chars">Manage characters ${ICONS.arrow}</button>
      </section>
    </div>`;
}

function drawListed({ cls, name, level }) {
  return `<li>${CLASS_ICONS[cls] || ICONS.raven}<strong>${escapeHtml(name)}</strong>
    <span>Level ${level || 1} · ${getClassName(cls)}</span></li>`;
}

function drawAccount({ session, hasRecovery }) {
  const user = escapeHtml(session?.user);
  const use = 'current-password';
  const aboutCode = hasRecovery
    ? 'You have a recovery code. Making a new one stops the old one from working.'
    : 'This account has no recovery code yet. Make one so you can get back in if you forget your password.';
  // The hidden name tells a password manager whose password this is.
  return `<header class="ld-head"><span class="ld-tag">Account</span><h1>${user}</h1>
      <p>Manage your password, recovery code and active sessions.</p></header>
    <div class="ld-account">
      <section class="ld-panel"><h3>${ICONS.shield}Change password</h3>
        <form id="ldPw">
          <input type="text" autocomplete="username" value="${user}" hidden>
          ${drawPasswordField({ id: 'pwOld', label: 'Current password', use })}
          ${drawPasswordField({ id: 'pwNew', label: 'New password', use: 'new-password' })}
          <div class="ld-err" id="pwErr"></div>
          <button class="ld-btn quiet" type="submit">Change password</button>
        </form>
      </section>
      <section class="ld-panel"><h3>${ICONS.scroll}Recovery code</h3>
        <p class="ld-note">${aboutCode}</p>
        <form id="ldRc">
          ${drawPasswordField({ id: 'rcPass', label: 'Password', use })}
          <div class="ld-err" id="rcErr"></div>
          <button class="ld-btn quiet" type="submit">Make a new recovery code</button>
        </form>
        <div style="margin-top:18px">
          <button class="ld-btn danger" data-act="logoutAll">Log out on all devices</button></div>
      </section>
    </div>`;
}

async function changePassword(landing) {
  const { root } = landing;
  const current = getField(root, 'pwOld');
  const wanted = getField(root, 'pwNew');
  const answer = await callServer(landing, 'POST', '/api/password', { old: current.value, pass: wanted.value });
  changeSession(landing, answer);
  current.value = '';
  wanted.value = '';
  showFormMessage(root, 'pwErr', 'Password changed. Other devices have been logged out.', true);
}

async function makeRecoveryCode(landing) {
  const pass = getField(landing.root, 'rcPass').value;
  const { recovery } = await callServer(landing, 'POST', '/api/recovery', { pass });
  landing.hasRecovery = true;
  await showRecoveryCode(landing, recovery);
  landing.show('account');
}
