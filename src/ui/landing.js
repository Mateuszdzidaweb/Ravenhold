// The pages before the game (14 Nov 2026, after the painted mock-ups): "Welcome back" (log in), "Create your account",
// the recovery code and the password reset; then, signed in or as a guest, the player dashboard (the character with a
// live portrait and numbers, playtime, the current quest, Play), the character list, a new-character page and the
// account page. Art in public/img, styles in landing.css. main.js hands over `onPlay` and takes it from there.
//   Logged in: characters live on the account (any browser). Guest: this browser keeps a secret key per character
//   and the server keeps the character (or only localStorage when there is no server).
import { CLASSES } from '../../shared/skills.js';
import { createPreview } from '../render/preview.js';

const CHARS_KEY = 'rh-chars', SESSION_KEY = 'rh-session';
const lsGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export const loadChars = () => { const a = lsGet(CHARS_KEY, []); return Array.isArray(a) ? a.filter(c => c && c.key) : []; };
const storeChars = a => lsSet(CHARS_KEY, a);
const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''));
export function touchChar(key, patch) { const a = loadChars(); const c = a.find(x => x.key === key); if (c) { Object.assign(c, patch); storeChars(a); } }
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const armourCode = it => it ? Math.min(4, Math.floor((it.lvl - 1) / 4)) * 4 + it.rarity + 1 : 0;
const hm = s => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h}h ${String(m).padStart(2, '0')}m` : m ? `${m}m` : s ? '<1m' : '0m'; };
const PLACE = { town: 'Lower Town', tavern: 'The Drowned Raven', home: 'Your House', cave: 'The Hollow Deep' };

// ---- the raven crest and the small icons (inline SVG, currentColor)
const CREST = `<svg viewBox="0 0 40 46" fill="none"><path d="M20 2 L37 8 V24 C37 34 29 41 20 44 C11 41 3 34 3 24 V8 Z" fill="#3a1a18" stroke="#c9a24a" stroke-width="2"/><path d="M20 5 L34 10 V24 C34 32 28 38 20 41 C12 38 6 32 6 24 V10 Z" fill="#5a2320"/><path d="M14 30 C13 24 15 19 20 17 C22 16 23 13 26 12 C27 12 28 13 28 14 L26 15 L29 16 L26 17 C26 20 25 23 23 25 L24 31 L21 29 L20 32 L18 29 L14 31 Z" fill="#e8cf8a"/></svg>`;
const I = {
  eye: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 3l18 18M10 10a3 3 0 004 4M6.5 6.7C4 8.3 2 12 2 12s3.5 6 10 6c1.6 0 3-.3 4.3-.9M9.5 6.3A10 10 0 0112 6c6.5 0 10 6 10 6s-1 1.8-2.9 3.5"/></svg>',
  swords: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 4l11 11M20 4L9 15M4 4h4v4M20 4h-4v4M14 17l3 3M10 17l-3 3M16 19l3-3M8 19l-3-3"/></svg>',
  bars: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="14" width="4" height="7"/><rect x="10" y="9" width="4" height="12"/><rect x="17" y="3" width="4" height="18"/></svg>',
  devices: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="4" width="15" height="11" rx="1"/><path d="M6 19h7M9.5 15v4"/><rect x="17" y="9" width="5" height="10" rx="1"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-8-5.3-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 10c0 5.7-8 11-8 11z"/></svg>',
  drop: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2s7 8 7 13a7 7 0 01-14 0c0-5 7-13 7-13z"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.6 7.1.7-5.4 4.8 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.3l7.1-.7z"/></svg>',
  sword: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 20l12-12M16 8l4-4v4h-4M8 16l-2 2M9 19l-4-4"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/></svg>',
  crit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></svg>',
  arm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 18c1-5 4-8 7-9l2-5 3 1-1 4c3 0 5 2 5 5v4H4z"/></svg>',
  feather: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M20 4c-6 0-11 4-13 10l-3 6 6-3c6-2 10-7 10-13zM8 16l6-6"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19V5M8 7h8"/></svg>',
  coin: '<svg viewBox="0 0 24 24" fill="currentColor"><ellipse cx="12" cy="8" rx="8" ry="3.5" opacity=".9"/><path d="M4 8v4c0 2 3.6 3.5 8 3.5s8-1.5 8-3.5V8c0 2-3.6 3.5-8 3.5S4 10 4 8z" opacity=".75"/><path d="M4 12v4c0 2 3.6 3.5 8 3.5s8-1.5 8-3.5v-4c0 2-3.6 3.5-8 3.5S4 14 4 12z" opacity=".6"/></svg>',
  hourglass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3h12M6 21h12M8 3c0 5 4 6 4 9s-4 4-4 9M16 3c0 5-4 6-4 9s4 4 4 9"/></svg>',
  scroll: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 4h12a2 2 0 012 2v12a2 2 0 01-2 2H6M6 4a2 2 0 00-2 2v2h4V6a2 2 0 00-2-2zM9 9h8M9 13h8M9 17h5"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 22s7-7 7-12a7 7 0 10-14 0c0 5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l14 8-14 8z"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M20 12a8 8 0 01-14 5.3M4 12a8 8 0 0114-5.3M18 3v4h-4M6 21v-4h4"/></svg>',
  raven: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 17c-1-5 1-9 6-11 2-1 3-3 6-3 1 0 1 1 1 2l-2 1 3 1-3 1c0 3-1 6-3 8l1 5-3-2-1 3-2-3-3 2z"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.2-7 8-7s7 2.5 8 7z"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>',
  turnL: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M20 10c-2-3-6-4-10-3-3 1-5 3-5 6M5 13l-2-3M5 13l3-2"/></svg>',
  turnR: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 10c2-3 6-4 10-3 3 1 5 3 5 6M19 13l2-3M19 13l-3-2"/></svg>',
  bow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 3c8 3 12 9 14 18M5 3v18M5 3l3 2M5 21l3-2"/></svg>',
};
const CLS_ICON = { warrior: I.sword, archer: I.bow };

export function createLanding({ root, lookColors, lookNames, lookId, themes, themeId, setTheme, onPlay, helpHtml, questRows, status }) {
  let session = lsGet(SESSION_KEY, null);        // { user, token }
  let acctChars = null, hasServer = true, hasRecovery = true, afterCode = null, guest = false;
  let view = session ? 'dash' : 'login';         // login | register | reset | code | dash | chars | new | account
  let chosenChar = null, draft = { name: lsGet('rh-name', '') || '', cls: localStorage.getItem('rh-cls') || 'warrior', look: 0 };
  const sums = new Map();                        // char id -> { at, d } the server's view of a character
  let preview = null, previewKey = null, modal = null, busyPlay = false;
  const r = () => { try { render(); } catch (e) { console.error(e); } };
  const ready = () => !status || status().ready;

  // ---- the server
  async function api(method, url, body) {
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json', ...(session ? { Authorization: 'Bearer ' + session.token } : {}) }, body: body ? JSON.stringify(body) : undefined });
    let j = {}; try { j = await res.json(); } catch {}
    if (res.status === 401 && session && !url.endsWith('/login')) { session = null; lsSet(SESSION_KEY, null); view = 'login'; }
    if (!res.ok) throw new Error(j.error || 'Something went wrong.');
    return j;
  }
  async function refreshAccount() {
    if (!session) return;
    try { const me = await api('GET', '/api/me'); acctChars = me.chars; hasRecovery = me.hasRecovery; } catch { acctChars = acctChars || []; }
    r();
  }
  const chars = () => guest ? loadChars().sort((a, b) => (b.last || 0) - (a.last || 0)).map(c => ({ ...c, id: c.key })) : acctChars || [];
  const current = () => { const list = chars(); if (chosenChar && list.some(c => c.id === chosenChar)) return list.find(c => c.id === chosenChar); const last = lsGet('rh-lastchar'); return list.find(c => c.id === last) || list[0] || null; };
  function summary(c) {   // cached 20 s; renders again when it arrives
    if (!c || !hasServer) return null; const S = sums.get(c.id); if (S && Date.now() - S.at < 20000) return S.d;
    if (!S?.loading) { sums.set(c.id, { at: 0, d: S?.d || null, loading: true });
      api('POST', '/api/summary', guest ? { key: c.key } : { char: c.id }).then(d => { sums.set(c.id, { at: Date.now(), d }); r(); }).catch(() => sums.set(c.id, { at: Date.now(), d: null })); }
    return S?.d || null;
  }

  // ---- the live portrait (the same figure as in the game, src/render/preview.js); kept across renders, stopped off the page
  function portrait(c, d) {
    if (!preview) { try { preview = createPreview(270, 350, { pixelRatio: Math.min(3, devicePixelRatio * bigZ()) }); } catch { return null; } }
    // the models finish loading after the page opens when you come back from the game (the page reloads), so the figure is
    // built again then: before, it kept the plain stand-in body
    const key = (ready() ? 'r:' : 'w:') + (c ? c.id + ':' + (d?.savedAt || 0) : 'draft:' + draft.cls + draft.look);
    if (key !== previewKey) { const wasReady = previewKey?.startsWith('r:'); previewKey = key;
      preview.setLook(lookId(c ? c.cls : draft.cls, c ? c.look | 0 : draft.look), !wasReady && ready());
      const eq = d?.equip || {}; preview.setEquip(eq.weapon?.base || (c ? (c.cls === 'archer' ? 'bow' : 'sword1') : (draft.cls === 'archer' ? 'bow' : 'sword1')), eq.offhand?.base === 'shield' || (!d && (c ? c.cls : draft.cls) === 'warrior'), ['helmet', 'body', 'gloves', 'boots'].map(k => armourCode(eq[k])), armourCode(eq.weapon), armourCode(eq.offhand)); }
    preview.start(); return preview.el;
  }
  const stopPreview = () => { preview?.stop(); };

  // ---- pieces
  const field = (id, label, type, extra = '', hint = '') => `<label class="ld-field"><span>${label}</span><div class="in"><input id="${id}" type="${type}" ${extra}>${type === 'password' ? `<button type="button" class="eye" data-eye="${id}" aria-label="Show password">${I.eye}</button>` : ''}</div>${hint ? `<small>${hint}</small>` : ''}</label>`;
  // the signed-in top bar (17 Dec 2026, the user's dashboard mock-up): the Ravenhold logo (public/img/dash/logo.webp), the tabs
  // underlined in gold, the user with a person icon on the right, and for a guest the notice under it
  const navApp = () => { const who = guest ? 'Guest' : session?.user || ''; return `<nav class="ld-nav db-nav"><a class="db-logo" href="#" data-go="dash"><img src="/img/dash/logo.webp" alt="Ravenhold" draggable="false"></a><span class="db-div"></span>
    <div class="db-tabs"><button data-go="dash" class="${view === 'dash' ? 'on' : ''}">Dashboard</button><button data-go="chars" class="${view === 'chars' || view === 'new' ? 'on' : ''}">Characters</button><button data-go="account" class="${view === 'account' ? 'on' : ''}">Account</button></div>
    <div class="ld-user db-user" id="ldUser">${I.user}<span>${esc(who)}</span>${I.chev}
      <div class="menu">${guest ? '<button data-go="login">Log in</button><button data-go="register">Create account</button>' : '<button data-go="account">Account</button><button data-act="logout">Log out</button>'}</div></div></nav>
    ${guest ? `<div class="db-guest">${I.devices}<span>Guest progress is saved only in this browser.</span><span class="r"><a href="#" data-go="register">Create account</a><i></i><a href="#" data-go="login">Log in</a></span></div>` : ''}`; };
  const foot = () => `<footer class="ld-foot"><span>© Ravenhold. All rights reserved.</span>
    <div class="links"><button data-modal="terms">Terms</button><button data-modal="privacy">Privacy Policy</button><button data-modal="support">Support</button></div></footer>`;

  // ---- the public pages
  // the public pages, rebranded (17 Dec 2026, the user's mock-up "use this design for the login screen, want to do a bit of
  // rebrand", then "Yes, match them", then the user's own art): the harbour painting with the Ravenhold logo painted into its sky
  // (public/img/login_bg.webp), the links and the number online top right, and the leather card with brass corners
  // on the right (login_panel.webp)
  const lgPage = (inner, cls = '') => `<nav class="lg-nav"><button data-modal="world">The World</button><button data-modal="how">How to play</button><button data-modal="news">News</button></nav>
    <main class="lg-main"><h1 class="lg-sr">Ravenhold: a harbour town at the edge of war</h1>
    <section class="lg-card ${cls}">${inner}
      <div class="lg-links"><button data-modal="terms">Terms</button><button data-modal="privacy">Privacy</button><button data-modal="support">Support</button></div></section></main>`;
  const pageLogin = () => lgPage(`<h2 class="lg-welcome">Welcome back</h2>
      <form id="ldLogin" autocomplete="on">${field('acUser', 'Username', 'text', 'name="username" maxlength="16" autocomplete="username" required')}${field('acPass', 'Password', 'password', 'name="password" maxlength="200" autocomplete="current-password" required')}
      <div class="ld-row"><label class="ld-check"><input type="checkbox" id="acRemember" checked><span class="box"></span> Remember me</label><a href="#" data-go="reset">Forgot password?</a></div>
      <div class="ld-err" id="acErr"></div><button class="lg-btn" type="submit" id="acGo">Log in</button></form>
      <button class="lg-btn lg-guest" type="button" data-act="guest">Play as guest</button><a class="lg-new" href="#" data-go="register">Create account</a>`, 'login');
  const pageRegister = () => lgPage(`<h2>Create your account</h2><p class="lg-sub">Your first step into Ravenhold.</p>
      <form id="ldRegister" autocomplete="on">${field('rgUser', 'Username', 'text', 'name="username" maxlength="16" autocomplete="username" required', '3–16 letters, numbers or _. You name your character later.')}
      ${field('rgEmail', 'Email address <em>(optional)</em>', 'email', 'name="email" maxlength="120" autocomplete="email"', 'Kept for account recovery later. Nothing is sent to it.')}
      ${field('rgPass', 'Password', 'password', 'name="password" maxlength="200" autocomplete="new-password" required', 'At least 8 characters; 12 or more is better.')}${field('rgPass2', 'Confirm password', 'password', 'maxlength="200" autocomplete="new-password" required')}
      <label class="ld-check lg-terms"><input type="checkbox" id="rgTerms"><span class="box"></span> <span>I agree to the <a href="#" data-modal="terms">Terms</a> and <a href="#" data-modal="privacy">Privacy Policy</a>.</span></label>
      <div class="ld-err" id="rgErr"></div><button class="lg-btn" type="submit" id="rgGo">Create account</button></form>
      <p class="lg-alt">Already have an account? <a href="#" data-go="login">Log in</a></p>`, 'tall');
  const pageReset = () => lgPage(`<h2>Reset your password</h2><p class="lg-sub">Enter your username, the recovery code you saved when you made the account, and a new password.</p>
      <form id="ldReset">${field('rsUser', 'Username', 'text', 'maxlength="16" autocomplete="username" required')}${field('rsCode', 'Recovery code', 'text', 'maxlength="40" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" autocomplete="off" spellcheck="false" required')}${field('rsPass', 'New password', 'password', 'maxlength="200" autocomplete="new-password" required')}
      <div class="ld-err" id="rsErr"></div><button class="lg-btn" type="submit">Reset password</button></form><a class="lg-new" href="#" data-go="login">Back to log in</a>`, 'tall');
  const pageCode = (code) => lgPage(`<h2>Your recovery code</h2><p class="lg-sub">If you forget your password, this code is the only way back into your account. Write it down or keep it in a password manager. It won't be shown again, and it works once.</p>
      <div class="ld-code" id="rcCode">${esc(code)}</div><button class="lg-btn lg-guest" id="rcCopy" type="button">Copy</button><button class="lg-btn lg-done" id="rcDone" type="button">I've saved it</button>`, 'tall');

  // ---- the dashboard
  // the dashboard (17 Dec 2026, the user's mock-up and art in public/img/dash): the harbour banner with the welcome, the live
  // figure, the character's numbers, the Return card with the gold Play plate, and the playtime (forest) and current quest
  // (the hooded watcher) along the bottom
  function pageDash() {
    const c = current(), d = c && summary(c), S = d?.stats || {}, who = c?.name || (guest ? 'traveller' : session?.user || 'traveller');
    const list = chars(), play = d?.play || { total: 0, days: {}, last: 0 };
    const days = []; for (let i = 6; i >= 0; i--) { const t = new Date(Date.now() - i * 864e5); days.push({ k: t.toISOString().slice(0, 10), n: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][t.getDay()] }); }
    const week = days.reduce((s, x) => s + (play.days?.[x.k] || 0), 0), peak = Math.max(60, ...days.map(x => play.days?.[x.k] || 0));
    const quest = questRows ? questRows(d || { level: c?.level || 1, quests: {}, qstate: {} }) : [];
    const first = quest[0];
    const bar = (cls, ic, k, pct, v, tip = '') => `<div class="db-bar ${cls}"${tip ? ` title="${tip}"` : ''}>${ic}<span>${k}</span><div class="track"><i style="width:${pct}%"></i></div><b>${v}</b></div>`;   // XP shows as a percentage (17 Dec 2026, the user), the exact numbers on hover
    const tile = (ic, k, v) => `<div class="db-tile">${ic}<div><span>${k}</span><b>${v}</b></div></div>`;
    return `${navApp()}<main class="db">
      <header class="db-banner"><h1>${c ? `Welcome back, ${esc(who)}` : 'Welcome to Ravenhold'}</h1></header>
      <div class="db-mid">
        <div class="db-portrait" id="ldPortrait">${c ? `<span class="turn">${I.turnL}${I.turnR}</span>` : `<div class="cls-icon">${I.raven}</div><span class="hint">No character yet</span>`}</div>
        <div class="db-stats">${c ? `<div class="db-name"><h2>${esc(c.name)}</h2><span class="db-gold">${I.coin}${d ? (d.gold || 0).toLocaleString('en-GB') : '…'}</span></div>
          <div class="db-lvl">${CLS_ICON[c.cls] || ''}Level ${d?.level ?? c.level ?? 1} ${esc(CLASSES[c.cls]?.name || c.cls)}${d?.online ? ' <em>· in the world now</em>' : ''}</div>
          ${bar('db-hp', I.heart, 'Life', 100, `${S.maxHp ?? '–'} / ${S.maxHp ?? '–'}`)}${bar('db-mp', I.drop, 'Mana', 100, `${S.maxMp ?? '–'} / ${S.maxMp ?? '–'}`)}${bar('db-xp', I.star, 'XP', d ? Math.min(100, 100 * (d.xp || 0) / Math.max(1, d.xpn)) : 0, d ? `${(Math.floor(1000 * (d.xp || 0) / Math.max(1, d.xpn)) / 10).toFixed(1)}%` : '–', d ? `${(d.xp || 0).toLocaleString('en-GB')} / ${(d.xpn || 0).toLocaleString('en-GB')} XP to the next level` : '')}
          <div class="db-tiles">${tile(I.sword, 'Damage', S.dmgMin != null ? `${S.dmgMin} – ${S.dmgMax}` : '–')}${tile(I.shield, 'Armour', S.armor ?? '–')}${tile(I.crit, 'Crit chance', S.crit != null ? S.crit + '%' : '–')}${tile(I.arm, 'Strength', S.str ?? '–')}${tile(I.feather, 'Dexterity', S.dex ?? '–')}${tile(I.book, 'Intelligence', S.int ?? '–')}</div>
          <div class="db-switch"><button data-go="chars">${I.refresh}Switch character</button></div>`
          : `<h2 class="db-empty">No one has walked through the gate yet.</h2><p class="db-note">Choose Warrior or Archer, give them a name, and enter the town. ${guest ? 'As a guest the character is kept in this browser; an account keeps them on any device.' : 'An account holds up to 8 characters.'}</p>`}</div>
        <section class="db-return"><div class="pic"></div><h3>Return to Ravenhold</h3><div class="place">${I.pin}${esc(PLACE[d?.zone] || 'Lower Town')}</div>
          ${list.length ? `<div class="db-sel"><select id="ldPick">${list.map(x => `<option value="${esc(x.id)}" ${c && x.id === c.id ? 'selected' : ''}>${esc(x.name)} · Level ${x.level || 1} ${esc(CLASSES[x.cls]?.name || '')}</option>`).join('')}</select>${I.chev}</div>` : ''}
          <button class="db-play" id="ldPlay" ${busyPlay || !ready() ? 'disabled' : ''}>${I.play}<span>${c ? 'Play game' : 'Create a character'}</span></button><p class="under" id="ldPlayMsg">${status?.().msg || ''}</p></section>
      </div>
      <div class="db-low">
        <section class="db-time"><h3>${I.hourglass}<span>Playtime</span></h3>
          <div class="db-tw"><div class="kv"><span>Total</span><b>${hm(play.total)}</b></div><div class="kv"><span>This week</span><b>${hm(week)}</b></div><div class="kv"><span>Last session</span><b>${hm(play.last)}</b></div>
            <div class="db-chart" title="${hasServer ? 'Counted while you play' : 'Needs the server'}">${days.map((x, i) => `<div class="${i === 6 ? 'today' : ''}" title="${hm(play.days?.[x.k] || 0)}"><i style="height:${Math.max(4, Math.round(100 * (play.days?.[x.k] || 0) / peak))}%"></i>${x.n}</div>`).join('')}</div></div></section>
        <section class="db-quest"><h3>${I.scroll}<span>Current quest</span></h3>
          ${first ? `<h4>${first.title}</h4><p>${first.task}${first.count ? `<span class="qn">${first.count}</span>` : ''}</p>` : `<h4>${c ? 'The road is open' : 'Landfall'}</h4><p>${c ? 'No quest in hand. Speak with the people of the town.' : 'Walk to the harbourmaster on the quay.'}</p>`}
          <button class="db-journal" data-modal="journal">Open journal ${I.arrow}</button></section>
      </div></main>`;
  }
  function pageChars() {
    const list = chars(), c = current();
    return `${navApp()}<main class="ld-app"><header class="ld-head"><span class="ld-tag">${guest ? 'GUEST · THIS BROWSER' : `ACCOUNT · ${esc(session?.user || '')}`}</span><h1>Your characters</h1><p>${list.length ? 'Pick one to return to, or make another.' : 'No one yet. Make your first character.'}</p></header>
      <div class="ld-chars">${list.map(x => `<button class="ld-cc ${c && x.id === c.id ? 'sel' : ''}" data-pick="${esc(x.id)}"><span class="ld-av">${CLS_ICON[x.cls] || I.raven}</span><div><b>${esc(x.name)}</b><span>LEVEL ${x.level || 1} · ${esc((CLASSES[x.cls]?.name || x.cls).toUpperCase())}</span></div><span class="del" data-del="${esc(x.id)}" title="${guest ? 'Forget this character' : 'Delete this character'}">✕</span></button>`).join('')}
        <button class="ld-cc new" data-go="new">+ New character</button></div></main>${foot()}`;
  }
  function pageNew() {
    return `${navApp()}<main class="ld-app"><header class="ld-head"><span class="ld-tag">NEW CHARACTER</span><h1>Who walks through the gate?</h1><p>Choose a class and a look. You can change nothing but the name later, and not even that.</p></header>
      <div class="ld-new"><section class="ld-panel"><div class="ld-portrait" id="ldPortrait" style="min-height:360px"><span class="hint">LIVE FIGURE</span></div></section>
      <section class="ld-panel"><form id="ldNew">${field('ncName', 'Name', 'text', `maxlength="18" value="${esc(draft.name)}" placeholder="A name for the town to remember" required`)}
        <span style="display:block;margin:0 0 7px;font-weight:700">Class</span><div class="ld-classes">${Object.entries(CLASSES).map(([k, C]) => `<button type="button" data-cls="${k}" class="${draft.cls === k ? 'sel' : ''}"><b>${C.name}</b><small>${C.desc}</small></button>`).join('')}</div>
        <span style="display:block;margin:0 0 7px;font-weight:700">Look</span><div class="ld-looks">${lookColors.map((col, i) => `<button type="button" data-look="${i}" class="${draft.look === i ? 'sel' : ''}" title="${esc(lookNames?.[i] || '')}" style="background:radial-gradient(circle at 35% 30%, #fff4, ${col})"></button>`).join('')}</div>
        <div class="ld-err" id="ncErr"></div><button class="ld-btn" type="submit" ${ready() ? '' : 'disabled'}>${I.play.replace('<svg', '<svg width="20" height="20" style="vertical-align:-3px;margin-right:8px"')}ENTER THE TOWN</button><p class="ld-alt small" id="ldNewMsg" style="margin-top:8px">${esc(status?.().msg || '')}</p></form>
        <div class="ld-alt small"><a href="#" data-go="${chars().length ? 'chars' : 'dash'}">Back</a></div></section></div></main>${foot()}`;
  }
  function pageAccount() {
    if (guest) return `${navApp()}<main class="ld-app"><header class="ld-head"><span class="ld-tag">GUEST</span><h1>No account yet</h1><p>Your characters live in this browser. An account keeps them safe and lets you play from any device.</p></header>
      <section class="ld-panel" style="max-width:560px"><p class="ld-note">When you create an account or log in, you can move this browser's guest characters into it.</p><div class="ld-split"><button class="ld-btn" style="height:48px;font-size:16px" data-go="register">Create account</button><button class="ld-btn quiet" data-go="login">Log in</button></div></section></main>${foot()}`;
    return `${navApp()}<main class="ld-app"><header class="ld-head"><span class="ld-tag">ACCOUNT</span><h1>${esc(session?.user || '')}</h1><p>Your password and the recovery code that gets you back in.</p></header>
      <div class="ld-grid" style="grid-template-columns:1fr 1fr">
        <section class="ld-panel"><h3>Change password</h3><form id="ldPw"><input type="text" autocomplete="username" value="${esc(session?.user || '')}" hidden>${field('pwOld', 'Current password', 'password', 'maxlength="200" autocomplete="current-password" required')}${field('pwNew', 'New password', 'password', 'maxlength="200" autocomplete="new-password" required')}<div class="ld-err" id="pwErr"></div><button class="ld-btn quiet" type="submit">Change password</button></form></section>
        <section class="ld-panel"><h3>Recovery code</h3><p class="ld-note">${hasRecovery ? 'You have a recovery code. Making a new one stops the old one from working.' : 'This account has no recovery code yet. Make one so you can get back in if you forget your password.'}</p>
          <form id="ldRc">${field('rcPass', 'Password', 'password', 'maxlength="200" autocomplete="current-password" required')}<div class="ld-err" id="rcErr"></div><button class="ld-btn quiet" type="submit">Make a new recovery code</button></form>
          <div style="margin-top:18px"><button class="ld-btn danger" data-act="logoutAll">Log out on all devices</button></div></section></div></main>${foot()}`;
  }

  // ---- modals
  const MODALS = {
    world: ['The World', `<p><b>Ravenhold</b> is a harbour town at the edge of the war: a lower town of timber and stone around the quay, the Drowned Raven tavern, the smith and the herbalist, and the castle on the cliff above. East of the gate lie the wilds: copses and ruins where wolves, bears and bandits roam, and the mouth of the Hollow Deep, a cave whose chambers are never the same twice and whose king waits in the deepest.</p><p>Day turns to night over the town, portals carry you home and back, and the people on the quay have work for a sellsword: Landfall, the harbourmaster's errands, the wolf dens, and what lies beneath.</p>`],
    how: ['How to Play', `<p>Two classes: the <b>Warrior</b> (swords, hammers, a shield) and the <b>Archer</b> (bows and crossbows, with four paths of skills: fire, lightning, poison and frost). Level up, spend skill and passive points, find and forge gear, and buy from the town's vendors.</p>${helpHtml ? `<h4>Controls</h4><p>${helpHtml}</p>` : ''}<h4>Items</h4><p>What every piece of gear, affix, crafting stone and potion does: <a href="/guide" target="_blank" rel="noopener">the Item Guide ↗</a>.</p><h4>Saving</h4><p>Your character is saved on the server as you play. With an account, you can continue from any device; as a guest, from this browser only.</p>`],
    news: ['News', `<h4>14 November 2026</h4><ul><li>A new front door: log in, create an account and a player dashboard with a live portrait, playtime and your current quest.</li><li>Frost skills reworked: their own casting moves, solid-ice effects (domes, bursts, hail) and recorded sounds; freezes last longer.</li><li>The archer now holds his bows and crossbows in a closed hand.</li><li>Five Meshy bows and two crossbows with their own models in hand and on the ground.</li><li>The passive tree redrawn: 151 nodes, four branches, keystones.</li><li>Items: elemental affixes, Legendaries with their own pictures, item quality and rerolling at Oswin's forge.</li></ul><h4>13 November 2026</h4><ul><li>Recorded sound throughout the game, day and night, town portals, a bigger Hollow Deep with monsters in every tunnel.</li></ul>`],
    terms: ['Terms', `<p>Ravenhold is a game in development, offered as it is. Characters, items and progress may be reset between versions. Don't share your password or recovery code; the account is yours to look after. Be decent to the other people in the town: names and chat that harass others may be removed.</p>`],
    privacy: ['Privacy Policy', `<p>Ravenhold keeps what it needs to run the game: your username, a salted hash of your password, your characters and their progress, and the optional email address you give when you create an account (it is only stored, nothing is sent to it). Guest characters are tied to a secret key kept in your browser. Nothing is sold or shared, and there is no tracking beyond the game's own saves.</p>`],
    support: ['Support', `<p>Lost your password? Use <b>Forgot password?</b> on the log-in page with the recovery code you saved. Lost the code too? There is no other way in: make a new account.</p><p>Playing as a guest and want to keep your character? Create an account: you will be offered to move this browser's characters into it.</p>`],
  };
  function modalHtml() {
    if (!modal) return '';
    if (modal === 'journal') { const c = current(), d = c && sums.get(c.id)?.d; const rows = questRows ? questRows(d || { level: c?.level || 1, quests: {}, qstate: {} }, true) : [];
      return `<div class="ld-modal" data-close><div class="ld-box"><button class="close" data-close>✕</button><h2>Journal</h2>${rows.length ? rows.map(q => `<div class="qt">${q.title}</div><div class="qo ${q.done ? 'done' : ''}">${q.task}${q.count ? `<span class="qn">${q.count}</span>` : ''}</div>${q.hint ? `<div class="qh">${q.hint}</div>` : ''}`).join('<div class="qsep"></div>') : '<p>Nothing in hand. Speak with the people of the town.</p>'}</div></div>`; }
    const [t, h] = MODALS[modal] || ['', '']; return `<div class="ld-modal" data-close><div class="ld-box"><button class="close" data-close>✕</button><h2>${t}</h2>${h}</div></div>`;
  }

  // ---- render and wire
  const PUBLIC = new Set(['login', 'register', 'reset', 'code']);
  function renderModal() {
    const box = root.querySelector('#ldModal'); if (!box) return; box.innerHTML = modalHtml();
    box.querySelectorAll('[data-close]').forEach(a => a.onclick = e => { if (e.target === a) { modal = null; renderModal(); } });
    box.querySelectorAll('[data-modal]').forEach(a => a.onclick = e => { e.preventDefault(); modal = a.dataset.modal; renderModal(); });
  }
  // the loading status changes many times while the game loads: update just those bits, so nothing typed is lost
  // big screens (17 Dec 2026, the user's 4K monitor): the log-in card and the dashboard were laid out for about 1680 × 945 and
  // stayed that size, small in the middle of a large screen. Past that they grow with the window (CSS zoom, --z on #start),
  // keeping the same proportions; never below 1, so laptops are unchanged.
  // grows a little over half as fast as the window (17 Dec 2026, the user: everything looked too big on 4K): 1.25 at 2560 × 1440, about 1.65 at 3840 × 2160
  const bigZ = () => Math.max(1, 1 + (Math.min(innerWidth / 1680, innerHeight / 990) - 1) * 0.55);
  const fitBig = () => { root.style.setProperty('--z', bigZ().toFixed(3)); preview?.setPixelRatio(Math.min(3, devicePixelRatio * bigZ())); };
  fitBig(); addEventListener('resize', fitBig); try { new ResizeObserver(fitBig).observe(document.documentElement); } catch {}
  let figReady = false;
  function refresh() {
    if (!figReady && ready()) { figReady = true; if (view === 'dash' || view === 'new') r(); }   // the models are in: put the real figure up
    const msg = status?.().msg || '', b = root.querySelector('#ldPlay'), n = root.querySelector('#ldNew button[type=submit]');
    if (b) { b.disabled = busyPlay || !ready(); const u = root.querySelector('#ldPlayMsg'); if (u) u.textContent = msg; }
    if (n) { n.disabled = !ready(); const m = root.querySelector('#ldNewMsg'); if (m) m.textContent = msg; }
  }
  let online = null;
  const onlineLine = () => online == null ? '<p class="ld-online" id="ldOnline"></p>' : `<p class="ld-online" id="ldOnline"><i></i>${online ? `${online} ${online === 1 ? 'adventurer' : 'adventurers'} in Ravenhold right now` : 'The harbour is quiet tonight'}</p>`;
  function render() {
    const page = view === 'login' ? pageLogin() : view === 'register' ? pageRegister() : view === 'reset' ? pageReset() : view === 'code' ? pageCode(afterCode?.code || '') : view === 'chars' ? pageChars() : view === 'new' ? pageNew() : view === 'account' ? pageAccount() : pageDash();
    if (!root.querySelector(':scope > .ld')) {
      const embers = Array.from({ length: 18 }, () => `<i style="left:${(Math.random() * 100).toFixed(1)}%;--dx:${(Math.random() * 80 - 40).toFixed(0)}px;animation-duration:${(7 + Math.random() * 8).toFixed(1)}s;animation-delay:-${(Math.random() * 14).toFixed(1)}s;width:${(2 + Math.random() * 2.5).toFixed(1)}px;height:${(2 + Math.random() * 2.5).toFixed(1)}px"></i>`).join('');
      root.innerHTML = `<div class="ld"><div class="ld-bg"><i class="pic"></i><i class="mist"></i><div class="embers">${embers}</div></div><div class="ld-page"></div></div><div id="ldModal"></div>`;
    }
    root.querySelector('.ld').classList.toggle('pub', PUBLIC.has(view)); root.querySelector('.ld').classList.toggle('dbp', !PUBLIC.has(view)); root.querySelector('.ld').classList.toggle('lg', PUBLIC.has(view));
    root.querySelector('.ld-page').innerHTML = page;
    renderModal();
    // the portrait canvas is kept, not rebuilt
    const slot = root.querySelector('#ldPortrait');
    if (slot && (view === 'dash' || view === 'new')) { const c = view === 'new' ? null : current(); if (c || view === 'new') { if (!ready()) { slot.classList.add('loading'); if (!slot.querySelector('.db-fig-load')) slot.insertAdjacentHTML('afterbegin', '<div class="db-fig-load"><i></i><span>Loading…</span></div>'); stopPreview(); }   /* the models are still loading (e.g. straight after leaving the game): a loader, not the plain stand-in body */
      else { const el = portrait(c, c ? sums.get(c.id)?.d : null); if (el) slot.prepend(el); } } else stopPreview(); } else stopPreview();
    wire();
  }
  function wire() {
    const $ = id => root.querySelector('#' + id);
    document.onkeydown = e => { if (e.key === 'Escape' && modal) { modal = null; renderModal(); } };
    root.querySelectorAll('[data-go]').forEach(a => a.onclick = e => { e.preventDefault(); go(a.dataset.go); });
    root.querySelectorAll('.ld-page [data-modal]').forEach(a => a.onclick = e => { e.preventDefault(); e.stopPropagation(); modal = a.dataset.modal; renderModal(); });
    root.querySelectorAll('[data-eye]').forEach(b => b.onclick = () => { const i = $(b.dataset.eye); i.type = i.type === 'password' ? 'text' : 'password'; b.innerHTML = i.type === 'password' ? I.eye : I.eyeOff; });
    root.querySelectorAll('[data-act]').forEach(b => b.onclick = e => { e.preventDefault(); act(b.dataset.act); });
    root.querySelectorAll('[data-pick]').forEach(b => b.onclick = e => { if (e.target.dataset.del) return; chosenChar = b.dataset.pick; view = 'dash'; r(); });
    root.querySelectorAll('[data-del]').forEach(b => b.onclick = async e => { e.stopPropagation(); await delChar(b.dataset.del); });
    root.querySelectorAll('[data-cls]').forEach(b => b.onclick = () => { draft.cls = b.dataset.cls; localStorage.setItem('rh-cls', draft.cls); draft.name = $('ncName')?.value ?? draft.name; r(); });
    root.querySelectorAll('[data-look]').forEach(b => b.onclick = () => { draft.look = +b.dataset.look; draft.name = $('ncName')?.value ?? draft.name; r(); });
    const user = $('ldUser'); if (user) { user.onclick = e => { if (e.target.closest('.menu')) return; user.classList.toggle('open'); }; }
    const pick = $('ldPick'); if (pick) pick.onchange = () => { chosenChar = pick.value; r(); };
    const playBtn = $('ldPlay'); if (playBtn) playBtn.onclick = () => { if (!current()) { view = 'new'; r(); return; } play(); };
    const login = $('ldLogin'); if (login) login.onsubmit = e => { e.preventDefault(); busy(login, 'acErr', async () => {
      const res = await api('POST', '/api/login', { user: $('acUser').value.trim(), pass: $('acPass').value });
      await signedIn(res, $('acRemember').checked); }); };
    const reg = $('ldRegister'); if (reg) reg.onsubmit = e => { e.preventDefault(); busy(reg, 'rgErr', async () => {
      if ($('rgPass').value !== $('rgPass2').value) throw new Error('The two passwords don\'t match.');
      if (!$('rgTerms').checked) throw new Error('Please agree to the Terms and the Privacy Policy.');
      const res = await api('POST', '/api/register', { user: $('rgUser').value.trim(), pass: $('rgPass').value, email: $('rgEmail').value.trim() });
      await signedIn(res, true); }); };
    const rs = $('ldReset'); if (rs) rs.onsubmit = e => { e.preventDefault(); busy(rs, 'rsErr', async () => {
      const res = await api('POST', '/api/reset', { user: $('rsUser').value.trim(), code: $('rsCode').value, pass: $('rsPass').value });
      await signedIn(res, true); }); };
    const copy = $('rcCopy'); if (copy) copy.onclick = async () => { try { await navigator.clipboard.writeText($('rcCode').textContent); copy.textContent = 'Copied'; setTimeout(() => copy.textContent = 'Copy', 1500); } catch { copy.textContent = 'Select and copy it'; } };
    const done = $('rcDone'); if (done) done.onclick = () => { const f = afterCode?.resolve; afterCode = null; f?.(); };
    const nf = $('ldNew'); if (nf) nf.onsubmit = e => { e.preventDefault(); draft.name = $('ncName').value.trim(); if (!draft.name) { $('ncErr').textContent = 'Give them a name.'; return; } lsSet('rh-name', draft.name); createAndPlay(); };
    const pw = $('ldPw'); if (pw) pw.onsubmit = e => { e.preventDefault(); busy(pw, 'pwErr', async () => {
      const res = await api('POST', '/api/password', { old: $('pwOld').value, pass: $('pwNew').value }); session = { user: res.user, token: res.token }; lsSet(SESSION_KEY, session);
      $('pwOld').value = $('pwNew').value = ''; const el = $('pwErr'); el.textContent = 'Password changed. Other devices have been logged out.'; el.classList.add('ok'); }); };
    const rc = $('ldRc'); if (rc) rc.onsubmit = e => { e.preventDefault(); busy(rc, 'rcErr', async () => {
      const res = await api('POST', '/api/recovery', { pass: $('rcPass').value }); hasRecovery = true; await showCode(res.recovery); view = 'account'; r(); }); };
  }
  const busy = async (form, errId, fn) => { const btn = form.querySelector('button[type=submit]'), el = root.querySelector('#' + errId); if (el) { el.textContent = ''; el.classList.remove('ok'); } btn.disabled = true;
    try { await fn(); } catch (err) { const e2 = root.querySelector('#' + errId); if (e2) e2.textContent = err.message; } finally { btn.disabled = false; } };
  function go(where) {
    if (where === 'dash' && !session && !guest) where = 'login';
    if ((where === 'login' || where === 'register' || where === 'reset') && session) { /* already signed in: the dashboard */ where = 'dash'; }
    if (where === 'new') { draft.look = Math.min(draft.look, lookColors.length - 1); }
    view = where; modal = null; r();
    if (where === 'dash' || where === 'chars') refreshAccount();
  }
  async function act(a) {
    if (a === 'guest') { guest = true; session = null; view = 'dash'; r(); return; }
    if (a === 'logout') { try { await api('POST', '/api/logout'); } catch {} session = null; acctChars = null; guest = false; lsSet(SESSION_KEY, null); sums.clear(); view = 'login'; r(); return; }
    if (a === 'logoutAll') { if (!confirm('Log out on every device, including this one?')) return; try { await api('POST', '/api/logout-all'); } catch {} session = null; acctChars = null; lsSet(SESSION_KEY, null); sums.clear(); view = 'login'; r(); }
  }
  function showCode(code) { return new Promise(resolve => { afterCode = { code, resolve }; view = 'code'; r(); }); }
  async function signedIn(res, remember) {
    session = { user: res.user, token: res.token }; guest = false; acctChars = null; sums.clear();
    lsSet(SESSION_KEY, remember === false ? null : session);
    if (remember === false) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    if (res.recovery) await showCode(res.recovery);   // a new account (or a reset): save the recovery code first
    view = 'dash'; r();
    const local = loadChars();
    if (local.length && confirm(`Move your ${local.length} guest character${local.length > 1 ? 's' : ''} from this browser into the account "${res.user}"? Then you can play ${local.length > 1 ? 'them' : 'it'} from any device.`)) {
      try { const c = await api('POST', '/api/claim', { keys: local.map(x => x.key) }); const done = new Set([...c.claimed, ...c.gone]); storeChars(loadChars().filter(x => !done.has(x.key)));
        if (c.claimed.length < local.length - c.gone.length) alert('Some characters did not fit: an account holds at most ' + c.maxChars + '. They stay on this browser as guests.'); } catch (e) { alert(e.message); }
    }
    await refreshAccount();
  }
  async function delChar(id) {
    const c = chars().find(x => x.id === id); if (!c) return;
    if (guest) { if (!confirm(`Forget ${c.name} on this browser? You won't be able to play this character again.`)) return; storeChars(loadChars().filter(x => x.key !== c.key)); }
    else { if (!confirm(`Delete ${c.name} (level ${c.level || 1}) for good? Their items and progress cannot be recovered.`)) return; try { acctChars = (await api('DELETE', '/api/chars/' + c.id)).chars; } catch (e) { alert(e.message); } }
    if (chosenChar === id) chosenChar = null; sums.delete(id); r();
  }
  function play() {
    const c = current(); if (!c || busyPlay) return; busyPlay = true; r();
    leave(); onPlay(guest ? { name: c.name, cls: c.cls, look: c.look | 0, key: c.key, guest: true } : { name: c.name, cls: c.cls, look: c.look | 0, token: session.token, char: c.id });
  }
  function createAndPlay() {
    const { name, cls, look } = draft; if (busyPlay) return; busyPlay = true;
    if (guest || !session) { const key = newKey(); storeChars([...loadChars(), { key, name, cls, look, level: 1, last: Date.now() }]); leave(); onPlay({ name, cls, look, key, guest: true }); }
    else { leave(); onPlay({ name, cls, look, token: session.token, create: { name, cls, look } }); }
  }
  function leave() { stopPreview(); root.style.display = 'none'; }

  // no server (static hosting): guests only
  fetch('/api/ping').then(async res => { if (!(res.headers.get('content-type') || '').includes('json')) throw 0; const j = await res.json().catch(() => ({}));
      if (Number.isFinite(j.online)) { online = j.online; const el = root.querySelector('#ldOnline'); if (el) el.outerHTML = onlineLine(); } })
    .catch(() => { hasServer = false; session = null; guest = true; view = 'dash'; r(); });
  if (!session) { try { const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); if (s?.token) { session = s; view = 'dash'; } } catch {} }   // "remember me" off: this tab only
  // back from the game's Esc menu (leave() below): the dashboard (as the guest you were, or your account) or the log-in page
  { let after = null; try { after = sessionStorage.getItem('rh-after'); sessionStorage.removeItem('rh-after'); } catch {}
    if (after === 'guest') { guest = true; session = null; view = 'dash'; } else if (after === 'dash' && session) view = 'dash'; else if (after === 'login') view = 'login'; }
  r(); refreshAccount();
  // Leaving the game from its Esc menu (18 Nov 2026): the page reloads (the server saves the character when the connection
  // closes) and opens on the dashboard, or, after logging out, on the log-in page. A guest's characters stay in this browser.
  async function leaveGame(to) {
    if (to === 'logout') { if (session) { try { await api('POST', '/api/logout'); } catch {} } lsSet(SESSION_KEY, null); try { sessionStorage.removeItem(SESSION_KEY); } catch {} }
    try { sessionStorage.setItem('rh-after', to === 'logout' ? 'login' : guest ? 'guest' : 'dash'); } catch {}
    location.reload();
  }
  return { touchChar, refresh, leaveGame, get guest() { return guest; }, noteChar(id) { if (id) lsSet('rh-lastchar', id); } };
}
