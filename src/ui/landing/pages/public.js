// The pages before signing in: a card over the painting. Log in, create an account, reset a password, and the recovery
// code. Each page is { draw, wire }: its HTML, then what its buttons and forms do.
import { getField, onClick, onSubmit } from '../dom.js';
import { drawField, drawPasswordField } from '../frame.js';
import { callServer } from '../server.js';
import { playAsGuest, signIn } from '../session.js';
import { escapeHtml } from '../text.js';

const COPIED_FOR = 1500; // milliseconds
const USERNAME = 'maxlength="16" autocomplete="username" required';

function drawCard(inner, shape) {
  return `<nav class="lg-nav">
      <a href="/the-world">The World</a>
      <a href="/how-to-play">How to play</a>
      <button data-modal="news">News</button>
    </nav>
    <main class="lg-main">
      <h1 class="lg-brand">
        <img src="/img/dash/logo.webp" width="900" height="383" alt="Ravenhold">
        <span>A harbour town at the edge of war.</span>
      </h1>
      <section class="lg-card ${shape}">
        ${inner}
        <div class="lg-links">
          <button data-modal="terms">Terms</button>
          <button data-modal="privacy">Privacy</button>
          <button data-modal="support">Support</button>
        </div>
      </section>
    </main>`;
}

export const LOGIN = {
  draw() {
    const username = drawField({ id: 'acUser', label: 'Username', attributes: `name="username" ${USERNAME}` });
    const password = drawPasswordField({
      id: 'acPass',
      label: 'Password',
      use: 'current-password',
      attributes: 'name="password"',
    });
    return drawCard(
      `<h2 class="lg-welcome">Welcome back</h2>
      <form id="ldLogin" autocomplete="on">
        ${username}${password}
        <div class="ld-row">
          <label class="ld-check">
            <input type="checkbox" id="acRemember" checked><span class="box"></span> Remember me</label>
          <a href="#" data-go="reset">Forgot password?</a>
        </div>
        <div class="ld-err" id="acErr"></div>
        <button class="lg-btn" type="submit" id="acGo">Log in</button>
      </form>
      <button class="lg-btn lg-guest" type="button" data-act="guest">Play as guest</button>
      <a class="lg-new" href="#" data-go="register">Create account</a>`,
      'login',
    );
  },

  wire(landing) {
    const { root } = landing;
    onClick(root, '[data-act="guest"]', () => playAsGuest(landing));
    onSubmit(root, 'ldLogin', 'acErr', async () => {
      const answer = await callServer(landing, 'POST', '/api/login', {
        user: getField(root, 'acUser').value.trim(),
        pass: getField(root, 'acPass').value,
      });
      await signIn(landing, answer, getField(root, 'acRemember').checked);
    });
  },
};

export const REGISTER = {
  draw() {
    const fields = [
      drawField({
        id: 'rgUser',
        label: 'Username',
        attributes: `name="username" ${USERNAME}`,
        hint: '3–16 letters, numbers or _. You name your character later.',
      }),
      drawField({
        id: 'rgEmail',
        label: 'Email address <em>(optional)</em>',
        type: 'email',
        attributes: 'name="email" maxlength="120" autocomplete="email"',
        hint: 'Kept for account recovery later. Nothing is sent to it.',
      }),
      drawPasswordField({
        id: 'rgPass',
        label: 'Password',
        use: 'new-password',
        attributes: 'name="password"',
        hint: 'At least 8 characters; 12 or more is better.',
      }),
      drawPasswordField({ id: 'rgPass2', label: 'Confirm password', use: 'new-password' }),
    ];
    return drawCard(
      `<h2>Create your account</h2><p class="lg-sub">Your first step into Ravenhold.</p>
      <form id="ldRegister" autocomplete="on">
        ${fields.join('')}
        <label class="ld-check lg-terms">
          <input type="checkbox" id="rgTerms"><span class="box"></span>
          <span>I agree to the <a href="#" data-modal="terms">Terms</a> and
            <a href="#" data-modal="privacy">Privacy Policy</a>.</span>
        </label>
        <div class="ld-err" id="rgErr"></div>
        <button class="lg-btn" type="submit" id="rgGo">Create account</button>
      </form>
      <p class="lg-alt">Already have an account? <a href="#" data-go="login">Log in</a></p>`,
      'tall',
    );
  },

  wire(landing) {
    const { root } = landing;
    onSubmit(root, 'ldRegister', 'rgErr', async () => {
      const password = getField(root, 'rgPass').value;
      if (password !== getField(root, 'rgPass2').value) throw new Error("The two passwords don't match.");
      if (!getField(root, 'rgTerms').checked) throw new Error('Please agree to the Terms and the Privacy Policy.');
      const answer = await callServer(landing, 'POST', '/api/register', {
        user: getField(root, 'rgUser').value.trim(),
        pass: password,
        email: getField(root, 'rgEmail').value.trim(),
      });
      await signIn(landing, answer);
    });
  },
};

export const RESET = {
  draw() {
    const code =
      'maxlength="40" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" autocomplete="off" spellcheck="false" required';
    return drawCard(
      `<h2>Reset your password</h2>
      <p class="lg-sub">Enter your username, the recovery code you saved when you made the account, and a new
        password.</p>
      <form id="ldReset">
        ${drawField({ id: 'rsUser', label: 'Username', attributes: USERNAME })}
        ${drawField({ id: 'rsCode', label: 'Recovery code', attributes: code })}
        ${drawPasswordField({ id: 'rsPass', label: 'New password', use: 'new-password' })}
        <div class="ld-err" id="rsErr"></div>
        <button class="lg-btn" type="submit">Reset password</button>
      </form>
      <a class="lg-new" href="#" data-go="login">Back to log in</a>`,
      'tall',
    );
  },

  wire(landing) {
    const { root } = landing;
    onSubmit(root, 'ldReset', 'rsErr', async () => {
      const answer = await callServer(landing, 'POST', '/api/reset', {
        user: getField(root, 'rsUser').value.trim(),
        code: getField(root, 'rsCode').value,
        pass: getField(root, 'rsPass').value,
      });
      await signIn(landing, answer);
    });
  },
};

// `landing.recovery`: see showRecoveryCode in session.js.
export const RECOVERY_CODE = {
  draw({ recovery }) {
    return drawCard(
      `<h2>Your recovery code</h2>
      <p class="lg-sub">If you forget your password, this code is the only way back into your account. Write it down or
        keep it in a password manager. It won't be shown again, and it works once.</p>
      <div class="ld-code" id="rcCode">${escapeHtml(recovery?.code)}</div>
      <button class="lg-btn lg-guest" id="rcCopy" type="button">Copy</button>
      <button class="lg-btn lg-done" id="rcDone" type="button">I've saved it</button>`,
      'tall',
    );
  },

  wire(landing) {
    onClick(landing.root, '#rcCopy', button => copyCode(button, getField(landing.root, 'rcCode').textContent));
    onClick(landing.root, '#rcDone', () => {
      const { recovery } = landing;
      landing.recovery = null;
      recovery?.resolve();
    });
  },
};

async function copyCode(button, code) {
  try {
    await navigator.clipboard.writeText(code);
    button.textContent = 'Copied';
    setTimeout(() => {
      button.textContent = 'Copy';
    }, COPIED_FOR);
  } catch {
    button.textContent = 'Select and copy it';
  }
}
