import { weaponLook } from '../../shared/looks.js';
// The pages before the game (after the painted mock-ups): "Welcome back" (log in), "Create your account", the recovery
// code and the password reset; then, signed in or as a guest, the player dashboard (the character with a live portrait
// and numbers, playtime, the current quest, Play), the character list, a new-character page and the account page. Art
// in public/img, styles in landing.css. start-screen.js opens it; src/game/entry/enter-game.js takes over at Play.
//   Logged in: characters live on the account (any browser). Guest: this browser keeps a secret key per character
//   and the server keeps the character (or only localStorage when there is no server).
import { screenFit } from './ui-scale.js';
import { startJourney, finishJourney } from './journey.js';
import { CLASSES } from '../../shared/skills.js';
import { armourCode, forgeGlints } from '../../shared/items.js';
import { createPreview } from '../render/preview.js';

const CHARS_KEY = 'rh-chars';
const SESSION_KEY = 'rh-session';

const lsGet = (k, d) => {
  try {
    const v = JSON.parse(localStorage.getItem(k) || 'null');
    return v ?? d;
  } catch {
    return d;
  }
};

const lsSet = (k, v) => {
  try {
    if (v == null) localStorage.removeItem(k);
    else localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};

export const loadChars = () => {
  const a = lsGet(CHARS_KEY, []);
  return Array.isArray(a) ? a.filter(c => c && c.key) : [];
};

const storeChars = a => lsSet(CHARS_KEY, a);

const newKey = () =>
  crypto.randomUUID
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');

export function touchChar(key, patch) {
  const chars = loadChars();
  const char = chars.find(x => x.key === key);
  if (char) {
    Object.assign(char, patch);
    storeChars(chars);
  }
}

const esc = s =>
  String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const hm = s => {
  s = Math.round(s || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m) return `${m}m`;
  return s ? '<1m' : '0m';
};

const statHints = {
  Life: 'Maximum life. At zero life, your character falls.',
  Mana: 'Maximum mana available for skills.',
  XP: 'Experience towards the next level.',
  Damage: 'The damage range of a normal attack.',
  Armour: 'Reduces incoming physical damage.',
  'Crit chance': 'Chance for a hit to deal extra damage.',
  Strength: 'Increases melee damage, armour and life.',
  Dexterity: 'Improves ranged damage, attack speed and critical chance.',
  Intelligence: 'Increases elemental damage, mana and mana regeneration.',
};

function playtimeChart(play, hasServer) {
  const today = Date.now();
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today - (6 - index) * 86400000);
    const seconds = play.days?.[date.toISOString().slice(0, 10)] || 0;
    const label = date.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });
    const day = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    return { label, day, seconds };
  });
  const week = days.reduce((sum, day) => sum + day.seconds, 0);
  const peak = Math.max(60, ...days.map(day => day.seconds));
  const duration = value => {
    const seconds = Math.round(value || 0);
    if (!hasServer) return 'Playtime unavailable offline';
    if (!seconds) return 'No time played';
    return seconds < 60 ? `${seconds}s` : `${hm(seconds)} ${seconds % 60}s`;
  };
  const metric = (label, value) => `<div class="kv" tabindex="0" data-tip="${label} · ${duration(value)}">
    <span>${label}</span><b>${esc(hm(value))}</b></div>`;
  const columns = days.map(({ label, day, seconds }) => {
    const tip = `${label}, ${day} · ${duration(seconds)}`;
    const height = Math.max(4, Math.round((100 * seconds) / peak));
    return `<div tabindex="0" data-tip="${tip}"><i style="height:${height}%"></i>${label}</div>`;
  });
  return `<div class="db-tw">
    ${metric('Total', play.total)}${metric('Last 7 days', week)}${metric('Last session', play.last)}
    <div class="db-chart">${columns.join('')}</div></div>`;
}

function wireDashboardTips(dashboard) {
  const tooltip = dashboard.querySelector('#db-tip');
  let active;
  function hide() {
    active?.removeAttribute('aria-describedby');
    tooltip.hidden = true;
    active = null;
  }
  function show(target) {
    hide();
    active = target;
    tooltip.textContent = target.dataset.tip;
    tooltip.hidden = false;
    target.setAttribute('aria-describedby', tooltip.id);
    const anchor = target.getBoundingClientRect();
    const bounds = dashboard.getBoundingClientRect();
    const size = tooltip.getBoundingClientRect();
    const zoom = bounds.width / dashboard.offsetWidth;
    const centre = anchor.left + anchor.width / 2 - size.width / 2;
    const left = Math.max(8, Math.min(centre, document.documentElement.clientWidth - size.width - 16));
    const above = anchor.top - size.height - 8;
    const top = above > 0 ? above : anchor.bottom + 8;
    tooltip.style.left = (left - bounds.left) / zoom + 'px';
    tooltip.style.top = (top - bounds.top) / zoom + 'px';
  }
  for (const target of dashboard.querySelectorAll('[data-tip]')) {
    target.onpointerenter = () => show(target);
    target.onpointerleave = event => {
      if (event.pointerType !== 'touch') hide();
    };
    target.onfocus = () => show(target);
    target.onblur = hide;
    target.onclick = () => show(target);
    target.onkeydown = event => {
      if (event.key === 'Escape') hide();
    };
  }
}

const PLACE = { town: 'Lower Town', tavern: 'The Drowned Raven', home: 'Your House', cave: 'The Hollow Deep' };

// ---- the raven crest and the small icons (inline SVG, currentColor)
const CREST = `<svg viewBox="0 0 40 46" fill="none"><path d="M20 2 L37 8 V24 C37 34 29 41 20 44 C11 41 3 34 3 24 V8 Z" fill="#3a1a18" stroke="#c9a24a" stroke-width="2"/><path d="M20 5 L34 10 V24 C34 32 28 38 20 41 C12 38 6 32 6 24 V10 Z" fill="#5a2320"/><path d="M14 30 C13 24 15 19 20 17 C22 16 23 13 26 12 C27 12 28 13 28 14 L26 15 L29 16 L26 17 C26 20 25 23 23 25 L24 31 L21 29 L20 32 L18 29 L14 31 Z" fill="#e8cf8a"/></svg>`;

const I = {
  eye: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff:
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 3l18 18M10 10a3 3 0 004 4M6.5 6.7C4 8.3 2 12 2 12s3.5 6 10 6c1.6 0 3-.3 4.3-.9M9.5 6.3A10 10 0 0112 6c6.5 0 10 6 10 6s-1 1.8-2.9 3.5"/></svg>',
  swords:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 4l11 11M20 4L9 15M4 4h4v4M20 4h-4v4M14 17l3 3M10 17l-3 3M16 19l3-3M8 19l-3-3"/></svg>',
  bars: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="14" width="4" height="7"/><rect x="10" y="9" width="4" height="12"/><rect x="17" y="3" width="4" height="18"/></svg>',
  devices:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="4" width="15" height="11" rx="1"/><path d="M6 19h7M9.5 15v4"/><rect x="17" y="9" width="5" height="10" rx="1"/></svg>',
  heart: `<svg viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#d92c32" stroke="#ffce73" stroke-width="3" stroke-linejoin="round"
      d="M24 43 6 25C-4 11 13-2 24 11 35-2 52 11 42 25Z"/>
    <path fill="#89142b" d="M24 40 10 26 24 30 40 25Z"/>
    <path fill="#ff5951" d="M7 18 14 9 24 15 17 22Z"/>
    <path fill="#ffb59b" d="M9 17 14 10 19 12 14 14Z"/>
    <path fill="#a81227" d="M24 15 35 9 40 15 33 13Z"/>
  </svg>`,
  drop: `<svg viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#2564db" stroke="#ffce73" stroke-width="3" stroke-linejoin="round"
      d="M24 3C21 11 8 20 8 29a16 16 0 0 0 32 0C40 20 27 11 24 3Z"/>
    <path fill="#62caff" d="M24 9 24 23 12 33Q9 26 24 9Z"/>
    <path fill="#163699" d="M24 42 13 34 24 36 36 27Q39 38 24 42Z"/>
    <path fill="#e0faff" d="M15 22 17 26 21 28 17 29 15 34 14 29 10 28 14 26Z"/>
  </svg>`,
  star: `<svg viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#ffc44c" stroke="#ffe698" stroke-width="2" stroke-linejoin="round"
      d="M24 2 31 16 46 18 35 29 38 44 24 37 10 44 13 29 2 18 17 16Z"/>
    <path fill="#ba6618" d="M24 24V4L31 16ZM24 24 44 19 35 29ZM24 24 37 42 24 37ZM24 24 11 42 13 29ZM24 24 4 19 17 16Z"/>
    <path fill="#fff6c2" d="M24 4V24L17 16ZM24 24 31 16 44 19Z"/>
    <path fill="#fff4b2" d="M24 17 26 22 31 24 26 26 24 31 22 26 17 24 22 22Z"/>
  </svg>`,

  shield:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/></svg>',

  coin: `<svg viewBox="0 0 48 48" role="img" aria-label="Gold">
    <defs>
      <linearGradient id="coin-edge">
        <stop stop-color="#a65a14"/><stop offset=".28" stop-color="#ffcc4d"/>
        <stop offset=".6" stop-color="#d88a1c"/><stop offset="1" stop-color="#783907"/>
      </linearGradient>
      <linearGradient id="coin-face" x2=".5" y2="1">
        <stop stop-color="#fff5ad"/><stop offset=".55" stop-color="#ffc544"/><stop offset="1" stop-color="#cf7013"/>
      </linearGradient>
    </defs>
    <path fill="url(#coin-edge)" d="M2 12H32V34C32 43 2 43 2 34Z"/>
    <path fill="none" stroke="#88430d" stroke-width="2" d="M2 19C2 27 32 27 32 19M2 27C2 35 32 35 32 27"/>
    <ellipse cx="17" cy="12" rx="15" ry="6.5" fill="url(#coin-face)" stroke="#ffe388" stroke-width="1.5"/>
    <ellipse cx="17" cy="12" rx="10" ry="3.4" fill="none" stroke="#cf861e" stroke-width="1.6"/>
    <circle cx="32" cy="30" r="14" fill="url(#coin-face)" stroke="#854008" stroke-width="2"/>
    <circle cx="32" cy="29" r="13" fill="none" stroke="#ffe683" stroke-width="2"/>
    <path fill="#a5570d" d="M32 20 39 29 32 38 25 29Z"/>
    <path fill="#fff2a3" d="M32 20 39 29 32 27 25 29Z"/>
    <path fill="#fff8cc" d="M38 1 40 8 46 10 40 12 38 18 36 12 30 10 36 8Z"/>
  </svg>`,
  hourglass:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3h12M6 21h12M8 3c0 5 4 6 4 9s-4 4-4 9M16 3c0 5-4 6-4 9s4 4 4 9"/></svg>',
  scroll:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 4h12a2 2 0 012 2v12a2 2 0 01-2 2H6M6 4a2 2 0 00-2 2v2h4V6a2 2 0 00-2-2zM9 9h8M9 13h8M9 17h5"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 22s7-7 7-12a7 7 0 10-14 0c0 5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l14 8-14 8z"/></svg>',
  arrow:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg>',
  refresh:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M20 12a8 8 0 01-14 5.3M4 12a8 8 0 0114-5.3M18 3v4h-4M6 21v-4h4"/></svg>',
  raven:
    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 17c-1-5 1-9 6-11 2-1 3-3 6-3 1 0 1 1 1 2l-2 1 3 1-3 1c0 3-1 6-3 8l1 5-3-2-1 3-2-3-3 2z"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.2-7 8-7s7 2.5 8 7z"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>',
  turnL:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M20 10c-2-3-6-4-10-3-3 1-5 3-5 6M5 13l-2-3M5 13l3-2"/></svg>',
  turnR:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 10c2-3 6-4 10-3 3 1 5 3 5 6M19 13l2-3M19 13l-3-2"/></svg>',
  bow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 3c8 3 12 9 14 18M5 3v18M5 3l3 2M5 21l3-2"/></svg>',
};

const statArt = {
  Damage: `<g transform="rotate(45 24 24)">
    <path fill="#fff0c1" d="M24 -5 30 6 28 30H20L18 6Z"/>
    <path fill="#b58952" d="M24 -5 30 6 28 30H24Z"/>
    <path fill="#6b351f" stroke="#e2a34d" stroke-width="2" d="M21 32H27V47H21Z"/>
    <path fill="#fac968" d="M9 35 12 27 24 29 36 27 39 35 32 32H16ZM24 44 29 49 24 54 19 49Z"/>
    <path fill="#b53121" stroke="#ffe29b" stroke-width="2" d="M24 25 30 31 24 37 18 31Z"/>
  </g>`,
  Armour: `<path fill="#f5c568" d="M24 2Q33 8 44 9Q44 36 24 46Q4 36 4 9Q15 8 24 2"/>
    <path fill="#384558" d="M24 7Q31 11 39 12Q38 32 24 41Q10 32 9 12Q17 11 24 7"/>
    <path fill="#192332" d="M24 7Q31 11 39 12Q38 32 24 41Z"/>
    <path fill="#ffe8a0" d="M24 7 27 19 38 21 27 24 24 41 21 24 10 21 21 19Z"/>
    <path fill="#69c9df" d="M24 16 28 21 24 26 20 21Z"/>`,
  'Crit chance': `<circle cx="21" cy="27" r="18" fill="#661e1a" stroke="#dd9b4b" stroke-width="3"/>
    <circle cx="21" cy="27" r="11" fill="#aa3221" stroke="#ffe1a1" stroke-width="3"/>
    <circle cx="21" cy="27" r="5" fill="#ffd672"/>
    <path stroke="#38150c" stroke-width="6" d="M21 27 40 8"/>
    <path stroke="#fff1c2" stroke-width="3" d="M21 27 40 8"/>
    <path fill="#f2b447" d="M32 14V8L40 1V8L47 8 40 15H33Z"/>`,
  Strength: `<g transform="rotate(-14 24 24)" stroke="#522712" stroke-width="1.5" stroke-linejoin="round">
    <path fill="#bd6b29" d="M6 14H43V26L36 34V43H13V34L6 26Z"/>
    <path fill="#ffda84" d="M6 20V9L13 7 15 18ZM14 18V6L22 4 24 17ZM23 17V5L32 6V18ZM32 18V8L40 10 42 20Z"/>
    <path fill="#ea9d3d" d="M6 26V18L25 15 26 22 17 25 20 32H13Z"/>
    <path fill="#ffda84" d="M11 33H38V43H11Z"/>
    <path fill="#b5351c" d="M24 32 30 38 24 44 18 38Z"/>
  </g>`,
  Dexterity: `<path fill="#56b7a7" stroke="#efc06b" stroke-width="2"
      d="M10 37Q8 29 13 21L15 26 16 16Q26 4 45 3L41 15 32 19 39 19 33 27 24 28 29 31Q20 38 10 37Z"/>
    <path fill="#205a59" d="M10 37 43 5 40 14 28 20 37 20 32 26 21 28 27 31Z"/>
    <path fill="#ffe294" d="M2 44 21 21 40 8 23 25 5 46Z"/>`,
  Intelligence: `<path fill="#77332b" stroke="#cf914b" stroke-width="2" d="M2 12 24 17 46 12V39L24 43 2 39Z"/>
    <path fill="#ffe3a0" d="M5 8Q16 7 24 14Q32 7 43 8V34Q33 33 24 40Q15 33 5 34Z"/>
    <path fill="#cc9350" d="M24 14Q32 7 43 8L24 40Z"/>
    <path fill="none" stroke="#86522e" stroke-width="2" d="M24 14V39M9 16 19 19M9 22 19 25M9 28 16 30"/>
    <path fill="#633682" d="M34 12 36 20 42 22 36 24 34 32 32 24 26 22 32 20Z"/>`,
};

const CLS_ICON = {
  warrior: `<svg viewBox="0 0 64 64" aria-hidden="true">
    <path fill="#945325" d="M7 32Q8 9 32 5Q56 9 57 32L54 49 39 60V38L49 31 36 34 32 55 28 34 15 31 25 38V60L10 49Z"/>
    <path fill="#edb65b" d="M7 29Q10 9 32 6L26 29 13 25 10 32ZM57 29Q54 9 32 6L38 29 51 25 54 32Z"/>
    <path fill="#ffe5a0" d="M32 1L38 9 32 55 26 9ZM7 26L30 32 28 36 9 30ZM57 26L34 32 36 36 55 30Z"/>
    <path fill="#c58339" d="M32 1L38 9 32 55ZM10 33L23 40 23 57 12 48ZM54 33L41 40 41 57 52 48Z"/>
    <path fill="#ffdc88" d="M10 33L17 37 18 53 12 48ZM54 33L47 37 46 53 52 48Z"/>
  </svg>`,
  archer: `<svg viewBox="0 0 64 64" aria-hidden="true">
    <path fill="none" stroke="#daaf6f" stroke-width="2" d="M5 7L13 51 57 59"/>
    <path fill="#ba7532" d="M2 3Q9 9 17 7Q35 6 42 22Q58 29 57 47Q55 55 61 62L51 56Q55 37 37 27Q27 9 8 13Z"/>
    <path fill="#ffe394" d="M2 3Q9 9 17 7Q35 6 42 22Q58 29 57 47L54 54Q57 34 39 25Q30 7 10 10Z"/>
    <path fill="#f4bf5c" d="M6 58L7 47 18 36 18 46 28 46 17 57Z"/>
    <path stroke="#ffe7af" stroke-width="3" d="M6 58L53 11"/>
    <path fill="#fff1bf" d="M61 3L53 23 50 14 41 11Z"/>
    <path fill="#d69340" d="M61 3L53 23 50 14Z"/>
  </svg>`,
};

export function createLanding({
  root,
  lookColors,
  lookNames,
  lookId,
  themes,
  themeId,
  setTheme,
  onPlay,
  questRows,
  status,
}) {
  let session = lsGet(SESSION_KEY, null); // { user, token }
  let acctChars = null;
  let hasServer = true;
  let hasRecovery = true;
  let afterCode = null;
  let guest = false;
  let view = session ? 'dash' : 'login'; // login | register | reset | code | dash | chars | new | account
  let chosenChar = null;
  let draft = { name: lsGet('rh-name', '') || '', cls: localStorage.getItem('rh-cls') || 'warrior', look: 0 };
  const sums = new Map(); // char id -> { at, d } the server's view of a character
  let preview = null;
  let previewKey = null;
  let modal = null;
  let busyPlay = false;
  const r = () => {
    try {
      render();
    } catch (error) {
      console.error(error);
    }
  };
  const ready = () => !status || status().ready;

  // ---- the server
  async function api(method, url, body) {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ...(session ? { Authorization: 'Bearer ' + session.token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    let j = {};
    try {
      j = await res.json();
    } catch {}
    if (res.status === 401 && session && !url.endsWith('/login')) {
      session = null;
      lsSet(SESSION_KEY, null);
      view = 'login';
    }
    if (!res.ok) throw new Error(j.error || 'Something went wrong.');
    return j;
  }
  async function refreshAccount() {
    if (!session) return;
    try {
      const me = await api('GET', '/api/me');
      acctChars = me.chars;
      hasRecovery = me.hasRecovery;
    } catch {
      acctChars = acctChars || [];
    }
    r();
  }
  const chars = () =>
    guest
      ? loadChars()
          .sort((a, b) => (b.last || 0) - (a.last || 0))
          .map(c => ({ ...c, id: c.key }))
      : acctChars || [];
  const current = () => {
    const list = chars();
    if (chosenChar && list.some(c => c.id === chosenChar)) {
      return list.find(c => c.id === chosenChar);
    }
    const last = lsGet('rh-lastchar');
    return list.find(c => c.id === last) || list[0] || null;
  };
  function summary(c) {
    // cached 20 s; renders again when it arrives
    if (!c || !hasServer) return null;
    const S = sums.get(c.id);
    if (S && Date.now() - S.at < 20000) return S.d;
    if (!S?.loading) {
      sums.set(c.id, { at: 0, d: S?.d || null, loading: true });
      api('POST', '/api/summary', guest ? { key: c.key } : { char: c.id })
        .catch(() => null)
        .then(data => {
          sums.set(c.id, { at: Date.now(), d: data });
          if (!busyPlay) r();
        });
    }
    return S?.d || null;
  }

  // ---- the live portrait (the same figure as in the game, src/render/preview.js); kept across renders, stopped off
  // the page
  function previewDensity() {
    const magnification = view === 'new' ? 1.25 : 1;
    return Math.min(3, devicePixelRatio * screenFit() * magnification);
  }

  function portrait(c, d) {
    if (!preview) {
      try {
        const pixelRatio = previewDensity();
        preview = createPreview(270, 350, { pixelRatio, cameraDistance: 5.15 });
      } catch {
        return null;
      }
    }
    // the models finish loading after the page opens when you come back from the game (the page reloads), so the figure
    // is built again then: before, it kept the plain stand-in body
    const key = (ready() ? 'r:' : 'w:') + (c ? c.id + ':' + (d?.savedAt || 0) : 'draft:' + draft.cls + draft.look);
    if (key !== previewKey) {
      const wasReady = previewKey?.startsWith('r:');
      previewKey = key;
      preview.setLook(lookId(c ? c.cls : draft.cls, c ? c.look | 0 : draft.look), !wasReady && ready());
      const equip = d?.equip || {};
      const heroClass = c ? c.cls : draft.cls;
      const weapon = equip.weapon?.base || (heroClass === 'archer' ? 'bow' : 'sword1');
      const shield = equip.offhand?.base === 'shield' || (!d && heroClass === 'warrior');
      const armour = ['helmet', 'body', 'gloves', 'boots', 'legs'].map(slot => armourCode(equip[slot]));
      preview.setEquip(
        weapon,
        shield,
        armour,
        armourCode(equip.weapon),
        armourCode(equip.offhand),
        weaponLook(equip.weapon),
        forgeGlints(equip),
      );
    }
    preview.setPixelRatio(previewDensity());
    if (!c) preview.start();
    return preview.el;
  }
  const stopPreview = () => {
    preview?.stop();
  };

  async function mountPortrait(slot) {
    const character = view === 'dash' ? current() : null;
    if (!slot || (!character && view !== 'new')) return stopPreview();
    const summaryState = character && sums.get(character.id);
    stopPreview();
    slot.classList.add('loading');
    slot.insertAdjacentHTML('afterbegin', '<div class="db-fig-load" role="status"><i></i><span>Loading…</span></div>');
    if (!ready() || summaryState?.loading) return;

    const loader = slot.querySelector('.db-fig-load');
    const missingSummary = character && hasServer && !summaryState?.d;
    const canvas = !missingSummary && portrait(character, summaryState?.d);
    const complete = canvas && (!character || (await preview.renderEquipped().catch(() => false)));
    if (!slot.isConnected) return;
    if (!complete) {
      loader.textContent = 'Character preview unavailable';
      return;
    }
    if (character) preview.start();
    slot.prepend(canvas);
    loader.remove();
    slot.classList.remove('loading');
  }

  // ---- pieces
  const field = (id, label, type, extra = '', hint = '') =>
    `<label class="ld-field"><span>${label}</span><div class="in"><input id="${id}" type="${type}" ${extra}>${
      type === 'password'
        ? `<button type="button" class="eye" data-eye="${id}" aria-label="Show password">${I.eye}</button>`
        : ''
    }</div>${hint ? `<small>${hint}</small>` : ''}</label>`;
  // the signed-in top bar (the dashboard mock-up): the Ravenhold logo (public/img/dash/logo.webp), the tabs underlined
  // in gold, the user with a person icon on the right, and for a guest the notice under it
  const navApp = () => {
    const who = guest ? 'Guest' : session?.user || '';
    return `<nav class="ld-nav db-nav"><a class="db-logo" href="#" data-go="dash"><img src="/img/dash/logo.webp" alt="Ravenhold" draggable="false"></a><span class="db-div"></span>
    <div class="db-tabs"><button data-go="dash" class="${
      view === 'dash' ? 'on' : ''
    }">Dashboard</button><button data-go="chars" class="${
      view === 'chars' || view === 'new' ? 'on' : ''
    }">Characters</button><button data-go="account" class="${view === 'account' ? 'on' : ''}">Account</button></div>
    <div class="ld-user db-user" id="ldUser">${I.user}<span>${esc(who)}</span>${I.chev}
      <div class="menu">${
        guest
          ? '<button data-go="login">Log in</button><button data-go="register">Create account</button>'
          : '<button data-go="account">Account</button><button data-act="logout">Log out</button>'
      }</div></div></nav>
    ${
      guest
        ? `<div class="db-guest">${I.devices}<span>Guest progress is saved only in this browser.</span><span class="r"><a href="#" data-go="register">Create account</a><i></i><a href="#" data-go="login">Log in</a></span></div>`
        : ''
    }`;
  };
  const foot = () => `<footer class="ld-foot"><span>© Ravenhold. All rights reserved.</span>
    <div class="links"><button data-modal="terms">Terms</button><button data-modal="privacy">Privacy Policy</button><button data-modal="support">Support</button></div></footer>`;

  // ---- the public pages

  const lgPage = (inner, cls = '') => `<nav class="lg-nav">
      <a href="/the-world">The World</a>
      <a href="/how-to-play">How to play</a>
      <button data-modal="news">News</button>
    </nav>
    <main class="lg-main">
      <h1 class="lg-brand">
        <img src="/img/dash/logo.webp" width="900" height="383" alt="Ravenhold">
        <span>A harbour town at the edge of war.</span>
      </h1>
    <section class="lg-card ${cls}">${inner}
      <div class="lg-links"><button data-modal="terms">Terms</button><button data-modal="privacy">Privacy</button><button data-modal="support">Support</button></div></section></main>`;
  const pageLogin = () =>
    lgPage(
      `<h2 class="lg-welcome">Welcome back</h2>
      <form id="ldLogin" autocomplete="on">${field(
        'acUser',
        'Username',
        'text',
        'name="username" maxlength="16" autocomplete="username" required',
      )}${field(
        'acPass',
        'Password',
        'password',
        'name="password" maxlength="200" autocomplete="current-password" required',
      )}
      <div class="ld-row"><label class="ld-check"><input type="checkbox" id="acRemember" checked><span class="box"></span> Remember me</label><a href="#" data-go="reset">Forgot password?</a></div>
      <div class="ld-err" id="acErr"></div><button class="lg-btn" type="submit" id="acGo">Log in</button></form>
      <button class="lg-btn lg-guest" type="button" data-act="guest">Play as guest</button><a class="lg-new" href="#" data-go="register">Create account</a>`,
      'login',
    );
  const pageRegister = () =>
    lgPage(
      `<h2>Create your account</h2><p class="lg-sub">Your first step into Ravenhold.</p>
      <form id="ldRegister" autocomplete="on">${field(
        'rgUser',
        'Username',
        'text',
        'name="username" maxlength="16" autocomplete="username" required',
        '3–16 letters, numbers or _. You name your character later.',
      )}
      ${field(
        'rgEmail',
        'Email address <em>(optional)</em>',
        'email',
        'name="email" maxlength="120" autocomplete="email"',
        'Kept for account recovery later. Nothing is sent to it.',
      )}
      ${field(
        'rgPass',
        'Password',
        'password',
        'name="password" maxlength="200" autocomplete="new-password" required',
        'At least 8 characters; 12 or more is better.',
      )}${field('rgPass2', 'Confirm password', 'password', 'maxlength="200" autocomplete="new-password" required')}
      <label class="ld-check lg-terms"><input type="checkbox" id="rgTerms"><span class="box"></span> <span>I agree to the <a href="#" data-modal="terms">Terms</a> and <a href="#" data-modal="privacy">Privacy Policy</a>.</span></label>
      <div class="ld-err" id="rgErr"></div><button class="lg-btn" type="submit" id="rgGo">Create account</button></form>
      <p class="lg-alt">Already have an account? <a href="#" data-go="login">Log in</a></p>`,
      'tall',
    );
  const pageReset = () =>
    lgPage(
      `<h2>Reset your password</h2><p class="lg-sub">Enter your username, the recovery code you saved when you made the account, and a new password.</p>
      <form id="ldReset">${field(
        'rsUser',
        'Username',
        'text',
        'maxlength="16" autocomplete="username" required',
      )}${field(
        'rsCode',
        'Recovery code',
        'text',
        'maxlength="40" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" autocomplete="off" spellcheck="false" required',
      )}${field('rsPass', 'New password', 'password', 'maxlength="200" autocomplete="new-password" required')}
      <div class="ld-err" id="rsErr"></div><button class="lg-btn" type="submit">Reset password</button></form><a class="lg-new" href="#" data-go="login">Back to log in</a>`,
      'tall',
    );
  const pageCode = code =>
    lgPage(
      `<h2>Your recovery code</h2><p class="lg-sub">If you forget your password, this code is the only way back into your account. Write it down or keep it in a password manager. It won't be shown again, and it works once.</p>
      <div class="ld-code" id="rcCode">${esc(
        code,
      )}</div><button class="lg-btn lg-guest" id="rcCopy" type="button">Copy</button><button class="lg-btn lg-done" id="rcDone" type="button">I've saved it</button>`,
      'tall',
    );

  // ---- the dashboard
  // the dashboard (the mock-up and art in public/img/dash): the harbour banner with the welcome, the live figure, the
  // character's numbers, the Return card with the gold Play plate, and the playtime (forest) and current quest (the
  // hooded watcher) along the bottom
  function pageDash() {
    const c = current();
    const d = c && summary(c);
    const stats = d?.stats || {};
    const who = c?.name || (guest ? 'traveller' : session?.user || 'traveller');
    const list = chars();
    const play = d?.play || { total: 0, days: {}, last: 0 };

    const quest = questRows ? questRows(d || { level: c?.level || 1, quests: {}, qstate: {} }) : [];
    const first = quest[0];
    const bar = (cls, icon, label, percent, value, tip) => `
      <div class="db-bar ${cls}" tabindex="0" data-tip="${esc(tip || statHints[label])}">
        ${icon}<span>${label}</span><div class="track"><i style="width:${percent}%"></i></div><b>${value}</b>
      </div>`;
    const tile = (label, value) => `<div class="db-tile" tabindex="0" data-tip="${statHints[label]}">
      <svg viewBox="0 0 48 48" aria-hidden="true">${statArt[label]}</svg>
      <div><span>${label}</span><b>${value}</b></div></div>`;
    return `${navApp()}<main class="db">
      <header class="db-banner"><h1>${c ? `Welcome back, ${esc(who)}` : 'Welcome to Ravenhold'}</h1></header>
      <div class="db-mid">
        <div class="db-portrait" id="ldPortrait">${
          c
            ? `<span class="turn">${I.turnL}${I.turnR}</span>`
            : `<div class="cls-icon">${I.raven}</div><span class="hint">No character yet</span>`
        }</div>
        <div class="db-stats">${
          c
            ? `<div class="db-name"><h2>${esc(c.name)}</h2><span class="db-gold">${I.coin}${
                d ? (d.gold || 0).toLocaleString('en-GB') : '…'
              }</span></div>
          <div class="db-lvl">${CLS_ICON[c.cls] || ''}Level ${d?.level ?? c.level ?? 1} ${esc(
                CLASSES[c.cls]?.name || c.cls,
              )}${d?.online ? ' <em>· in the world now</em>' : ''}</div>
          ${bar('db-hp', I.heart, 'Life', 100, `${stats.maxHp ?? '–'} / ${stats.maxHp ?? '–'}`)}${bar(
                'db-mp',
                I.drop,
                'Mana',
                100,
                `${stats.maxMp ?? '–'} / ${stats.maxMp ?? '–'}`,
              )}${bar(
                'db-xp',
                I.star,
                'XP',
                d ? Math.min(100, (100 * (d.xp || 0)) / Math.max(1, d.xpn)) : 0,
                d ? `${(Math.floor((1000 * (d.xp || 0)) / Math.max(1, d.xpn)) / 10).toFixed(1)}%` : '–',
                d
                  ? `${(d.xp || 0).toLocaleString('en-GB')} / ${(d.xpn || 0).toLocaleString(
                      'en-GB',
                    )} XP to the next level`
                  : '',
              )}
          <div class="db-tiles">
            ${tile('Damage', stats.dmgMin != null ? `${stats.dmgMin} – ${stats.dmgMax}` : '–')}
            ${tile('Armour', stats.armor ?? '–')}
            ${tile('Crit chance', stats.crit != null ? stats.crit + '%' : '–')}
            ${tile('Strength', stats.str ?? '–')}
            ${tile('Dexterity', stats.dex ?? '–')}
            ${tile('Intelligence', stats.int ?? '–')}
          </div>
          <div class="db-switch"><button data-go="chars">${I.refresh}Switch character</button></div>`
            : `<h2 class="db-empty">No one has walked through the gate yet.</h2><p class="db-note">Choose Warrior or Archer, give them a name, and enter the town. ${
                guest
                  ? 'As a guest the character is kept in this browser; an account keeps them on any device.'
                  : 'An account holds up to 8 characters.'
              }</p>`
        }</div>
        <section class="db-return"><div class="pic"></div><h3>Return to Ravenhold</h3><div class="place">${I.pin}${esc(
      PLACE[d?.zone] || 'Lower Town',
    )}</div>
          ${
            list.length
              ? `<div class="db-sel"><select id="ldPick">${list
                  .map(
                    x =>
                      `<option value="${esc(x.id)}" ${c && x.id === c.id ? 'selected' : ''}>${esc(x.name)} · Level ${
                        x.level || 1
                      } ${esc(CLASSES[x.cls]?.name || '')}</option>`,
                  )
                  .join('')}</select>${I.chev}</div>`
              : ''
          }
          <button class="db-play" id="ldPlay" ${busyPlay || !ready() ? 'disabled' : ''}>${I.play}<span>${
      c ? 'Play game' : 'Create a character'
    }</span></button><p class="under" id="ldPlayMsg">${status?.().msg || ''}</p></section>
      </div>
      <div class="db-low">
        <section class="db-time"><h3>${I.hourglass}<span>Playtime</span></h3>
          ${playtimeChart(play, hasServer)}</section>
        <section class="db-quest"><h3>${I.scroll}<span>Current quest</span></h3>
          ${
            first
              ? `<h4>${first.title}</h4><p>${first.task}${
                  first.count ? `<span class="qn">${first.count}</span>` : ''
                }</p>`
              : `<h4>${c ? 'The road is open' : 'Landfall'}</h4><p>${
                  c ? 'No quest in hand. Speak with the people of the town.' : 'Walk to the harbourmaster on the quay.'
                }</p>`
          }
          <button class="db-journal" data-modal="journal">Open journal ${I.arrow}</button></section>
      </div><div id="db-tip" role="tooltip" hidden></div></main>`;
  }
  function characterCard(character, selected) {
    const { id, cls, name, level } = character;
    const action = guest ? 'Forget' : 'Delete';
    return `<article class="ld-slot">
      <button class="ld-cc ${cls === 'archer' ? 'archer' : 'warrior'}" data-pick="${esc(id)}"
          aria-current="${selected}">
        <span class="ld-av">${CLS_ICON[cls] || I.raven}</span>
        <b>${esc(name)}</b>
        <span>Level ${level || 1} · ${esc(CLASSES[cls]?.name || cls)}</span>
        <span class="ld-choice">${selected ? '✓ Selected' : 'Select character'}</span>
      </button>
      <button class="del" data-del="${esc(id)}" aria-label="${action} ${esc(name)}"
          title="${action} this character">×</button>
    </article>`;
  }

  function pageChars() {
    const list = chars();
    const selected = current()?.id;
    return `${navApp()}<main class="ld-app">
      <header class="ld-head">
        <span class="ld-tag">${guest ? 'Guest' : esc(session?.user || '')} · ${list.length} ${
      list.length === 1 ? 'character' : 'characters'
    }</span>
        <h1>Your characters</h1>
        <p>${
          list.length ? 'Select a character to return to the dashboard.' : 'Create your first character to begin.'
        }</p>
      </header>
      <div class="ld-chars">${list.map(character => characterCard(character, character.id === selected)).join('')}
        <button class="ld-add" data-go="new"><span aria-hidden="true">+</span> New character</button>
      </div></main>${foot()}`;
  }
  const dyes = ['Crimson', 'Midnight', 'Moss', 'Plum'];
  const lookLabel = index => lookNames?.[index] || dyes[index] || `Look ${index + 1}`;

  function classChoice([id, definition]) {
    return `<button type="button" class="${id}" data-cls="${id}" aria-pressed="${draft.cls === id}">
      ${CLS_ICON[id] || ''}
      <b>${esc(definition.name)}</b>
      <small>${esc(definition.desc)}</small>
    </button>`;
  }

  function lookChoice(colour, index) {
    return `<button type="button" data-look="${index}" aria-pressed="${draft.look === index}">
      <span style="--dye:${colour}" aria-hidden="true">${I.raven}</span>
      ${esc(lookLabel(index))}
    </button>`;
  }

  function pageNew() {
    const nameOptions = `maxlength="18" value="${esc(draft.name)}" placeholder="Enter a name" required`;
    return `${navApp()}<main class="ld-app">
      <div class="ld-new">
        <section class="ld-stage" aria-label="Character preview">
          <div class="ld-portrait" id="ldPortrait"></div>
          <div class="ld-turn">
            <button data-turn="-1" aria-label="Rotate left">${I.turnL}</button>
            <span aria-live="polite">${esc(CLASSES[draft.cls]?.name)} · ${esc(lookLabel(draft.look))}</span>
            <button data-turn="1" aria-label="Rotate right">${I.turnR}</button>
          </div>
        </section>
        <form id="ldNew">
          <h1>Create your character</h1>
          <fieldset><legend>Choose your class</legend>
            <div class="ld-classes">${Object.entries(CLASSES).map(classChoice).join('')}</div>
          </fieldset>
          <fieldset><legend>Appearance</legend>
            <div class="ld-looks">${lookColors.map(lookChoice).join('')}</div>
          </fieldset>
          ${field('ncName', 'Character name', 'text', nameOptions)}
          <div class="ld-err" id="ncErr" role="alert"></div>
          <div class="ld-create-actions">
            <button type="button" data-go="${chars().length ? 'chars' : 'dash'}">Back</button>
            <button class="db-play" type="submit" ${ready() ? '' : 'disabled'}>${I.play}Enter the town</button>
          </div>
          <p id="ldNewMsg" role="status">${esc(status?.().msg || '')}</p>
        </form>
      </div></main>${foot()}`;
  }

  function updateDraft(button) {
    if (button.dataset.cls) {
      draft.cls = button.dataset.cls;
      localStorage.setItem('rh-cls', draft.cls);
    } else {
      draft.look = Number(button.dataset.look);
    }
    for (const choice of button.parentElement.children) {
      choice.setAttribute('aria-pressed', String(choice === button));
    }
    const label = root.querySelector('.ld-turn span');
    label.textContent = CLASSES[draft.cls].name + ' · ' + lookLabel(draft.look);
    if (ready()) portrait(null, null);
  }
  function pageAccount() {
    if (guest) {
      const roster = chars()
        .map(
          character => `<li>
        ${CLS_ICON[character.cls] || I.raven}<strong>${esc(character.name)}</strong>
        <span>Level ${character.level || 1} · ${esc(CLASSES[character.cls]?.name || character.cls)}</span>
      </li>`,
        )
        .join('');
      return `${navApp()}<main class="ld-app">
        <header class="ld-head"><span class="ld-tag">Guest</span><h1>Your account</h1>
          <p>Guest progress is saved only in this browser.</p></header>
        <div class="ld-account">
          <section class="ld-panel"><h3>${I.shield}Keep your progress</h3>
            <p class="ld-note">Create an account or log in to move your guest characters to it.
              You can then continue playing on another device.</p>
            <div class="ld-split"><button class="ld-btn" data-go="register">Create account</button>
              <button class="ld-btn quiet" data-go="login">Log in</button></div>
          </section>
          <section class="ld-panel"><h3>${I.user}On this browser</h3>
            ${roster ? `<ul>${roster}</ul>` : '<p class="ld-note">No guest characters yet.</p>'}
            <button class="ld-manage" data-go="chars">Manage characters ${I.arrow}</button>
          </section>
        </div></main>${foot()}`;
    }
    return `${navApp()}<main class="ld-app">
      <header class="ld-head"><span class="ld-tag">Account</span><h1>${esc(session?.user || '')}</h1>
        <p>Manage your password, recovery code and active sessions.</p></header>
      <div class="ld-account">
        <section class="ld-panel"><h3>${
          I.shield
        }Change password</h3><form id="ldPw"><input type="text" autocomplete="username" value="${esc(
      session?.user || '',
    )}" hidden>${field(
      'pwOld',
      'Current password',
      'password',
      'maxlength="200" autocomplete="current-password" required',
    )}${field(
      'pwNew',
      'New password',
      'password',
      'maxlength="200" autocomplete="new-password" required',
    )}<div class="ld-err" id="pwErr"></div><button class="ld-btn quiet" type="submit">Change password</button></form></section>
        <section class="ld-panel"><h3>${I.scroll}Recovery code</h3><p class="ld-note">${
      hasRecovery
        ? 'You have a recovery code. Making a new one stops the old one from working.'
        : 'This account has no recovery code yet. Make one so you can get back in if you forget your password.'
    }</p>
          <form id="ldRc">${field(
            'rcPass',
            'Password',
            'password',
            'maxlength="200" autocomplete="current-password" required',
          )}<div class="ld-err" id="rcErr"></div><button class="ld-btn quiet" type="submit">Make a new recovery code</button></form>
          <div style="margin-top:18px"><button class="ld-btn danger" data-act="logoutAll">Log out on all devices</button></div></section></div></main>${foot()}`;
  }

  // ---- modals
  const MODALS = {
    news: [
      'News',
      `<h4>14 November 2026</h4><ul><li>A new front door: log in, create an account and a player dashboard with a live portrait, playtime and your current quest.</li><li>Frost skills reworked: their own casting moves, solid-ice effects (domes, bursts, hail) and recorded sounds; freezes last longer.</li><li>The archer now holds his bows and crossbows in a closed hand.</li><li>Five Meshy bows and two crossbows with their own models in hand and on the ground.</li><li>The passive tree redrawn: 151 nodes, four branches, keystones.</li><li>Items: elemental affixes, Legendaries with their own pictures, item quality and rerolling at Oswin's forge.</li></ul><h4>13 November 2026</h4><ul><li>Recorded sound throughout the game, day and night, town portals, a bigger Hollow Deep with monsters in every tunnel.</li></ul>`,
    ],
    terms: [
      'Terms',
      `<p>Ravenhold is a game in development, offered as it is. Characters, items and progress may be reset between versions. Don't share your password or recovery code; the account is yours to look after. Be decent to the other people in the town: names and chat that harass others may be removed.</p>`,
    ],
    privacy: [
      'Privacy Policy',
      `<p>Ravenhold keeps what it needs to run the game: your username, a salted hash of your password, your characters and their progress, and the optional email address you give when you create an account (it is only stored, nothing is sent to it). Guest characters are tied to a secret key kept in your browser. Nothing is sold or shared, and there is no tracking beyond the game's own saves.</p>`,
    ],
    support: [
      'Support',
      `<p>Lost your password? Use <b>Forgot password?</b> on the log-in page with the recovery code you saved. Lost the code too? There is no other way in: make a new account.</p><p>Playing as a guest and want to keep your character? Create an account: you will be offered to move this browser's characters into it.</p>`,
    ],
  };
  function journalObjective(quest) {
    const amounts = quest.count?.match(/^(\d+)\/(\d+)$/);
    let label;
    if (quest.main) {
      label = 'Main story';
    } else if (quest.main === false) {
      label = 'Side quest';
    } else {
      label = 'Objective';
    }
    let status;
    if (quest.done) {
      status = '✓ Complete';
    } else if (quest.pin) {
      status = 'Tracked';
    } else {
      status = '';
    }
    const progress =
      amounts && Number(amounts[2]) > 0
        ? `<div class="journal-progress">
          <progress aria-label="${esc(quest.task)}" value="${amounts[1]}" max="${amounts[2]}"></progress>
          <b>${amounts[1]} / ${amounts[2]}</b>
        </div>`
        : '';
    return `<article class="journal-entry ${quest.done ? 'complete' : ''}">
      ${
        quest.title
          ? `<div class="journal-type">${label}${status ? `<strong>${status}</strong>` : ''}</div>
        <h3>${esc(quest.title)}</h3>`
          : ''
      }
      <p>${esc(quest.task)}</p>
      ${progress}
      ${quest.hint ? `<aside>${I.pin}<span>${esc(quest.hint)}</span></aside>` : ''}
    </article>`;
  }

  function journalHtml() {
    const character = current();
    const saved = character && sums.get(character.id)?.d;
    const state = saved || { level: character?.level || 1, quests: {}, qstate: {} };
    const rows = questRows?.(state, true) || [];
    const empty = character
      ? 'Speak with the people of Ravenhold to find your next quest.'
      : 'Create a character to begin your first quest.';
    return `<dialog class="ld-journal" aria-labelledby="journal-title" data-close>
      <div class="journal-frame">
        <header>
          <button type="button" data-close aria-label="Close journal">×</button>
          <h2 id="journal-title">${I.scroll}Quest journal</h2>
          ${character ? `<div>${CLS_ICON[character.cls] || ''}${esc(character.name)} · Level ${state.level}</div>` : ''}
        </header>
        <section tabindex="0" aria-label="Quest objectives">
          ${
            rows.length
              ? rows.map(journalObjective).join('')
              : `<article class="journal-entry">
            <h3>The road is open</h3><p>${empty}</p></article>`
          }
        </section>
      </div>
    </dialog>`;
  }

  function modalHtml() {
    if (!modal) return '';
    if (modal === 'journal') return journalHtml();
    const [t, h] = MODALS[modal] || ['', ''];
    return `<div class="ld-modal" data-close><div class="ld-box"><button class="close" data-close>✕</button><h2>${t}</h2>${h}</div></div>`;
  }

  // ---- render and wire
  const PUBLIC = new Set(['login', 'register', 'reset', 'code']);
  function renderModal() {
    const box = root.querySelector('#ldModal');
    if (!box) return;
    const previous = box.querySelector('.ld-journal');
    const scroll = previous?.querySelector('section').scrollTop || 0;
    previous?.close();
    box.innerHTML = modalHtml();
    const journal = box.querySelector('.ld-journal');
    if (journal) {
      journal.oncancel = () => {
        modal = null;
      };
      journal.showModal();
      journal.querySelector('section').scrollTop = scroll;
    }
    box.querySelectorAll('[data-close]').forEach(
      element =>
        (element.onclick = event => {
          if (event.target === element) {
            modal = null;
            renderModal();
          }
        }),
    );
    box.querySelectorAll('[data-modal]').forEach(
      element =>
        (element.onclick = event => {
          event.preventDefault();
          modal = element.dataset.modal;
          renderModal();
        }),
    );
  }
  // the loading status changes many times while the game loads: update just those bits, so nothing typed is lost
  function fitBig() {
    const zoom = screenFit();
    const density = devicePixelRatio || 1;
    const compact = matchMedia('(max-width: 900px), (max-aspect-ratio: 6/5)').matches;
    const paintedWidth = compact ? innerWidth : Math.max(innerWidth, (innerHeight * 1672) / 941);
    const pixels = paintedWidth * density;
    const width = [1672, 2560, 3840, 5120].find(size => size >= pixels) ?? 5120;
    const loginZoom = Math.min(1.65, 1 + (zoom - 1) * 0.64);
    root.style.setProperty('--login-art', `url(/img/overlook-${width}.webp)`);
    root.style.setProperty('--login-zoom', loginZoom.toFixed(3));

    root.style.setProperty('--logo-limit', `${900 / density}px`);
    root.style.setProperty('--banner-width', `${2000 / (density * zoom)}px`);
    root.style.setProperty('--z', zoom.toFixed(3));
    preview?.setPixelRatio(previewDensity());
  }
  fitBig();
  addEventListener('resize', fitBig);
  new ResizeObserver(fitBig).observe(document.documentElement);
  let figReady = false;
  function refresh() {
    // the models are in: put the real figure up
    if (!figReady && ready()) {
      figReady = true;
      if (view === 'dash' || view === 'new') r();
    }
    const msg = status?.().msg || '';
    const element = root.querySelector('#ldPlay');
    const n = root.querySelector('#ldNew button[type=submit]');
    if (element) {
      element.disabled = busyPlay || !ready();
      const u = root.querySelector('#ldPlayMsg');
      if (u) u.textContent = msg;
    }
    if (n) {
      n.disabled = !ready();
      const element = root.querySelector('#ldNewMsg');
      if (element) element.textContent = msg;
    }
  }
  let online = null;
  const onlineLine = () =>
    online == null
      ? '<p class="ld-online" id="ldOnline"></p>'
      : `<p class="ld-online" id="ldOnline"><i></i>${
          online
            ? `${online} ${online === 1 ? 'adventurer' : 'adventurers'} in Ravenhold right now`
            : 'The harbour is quiet tonight'
        }</p>`;
  let accountReady = false;
  function render() {
    let page;
    if (view === 'login') {
      page = pageLogin();
    } else if (view === 'register') {
      page = pageRegister();
    } else if (view === 'reset') {
      page = pageReset();
    } else if (view === 'code') {
      page = pageCode(afterCode?.code || '');
    } else if (view === 'chars') {
      page = pageChars();
    } else if (view === 'new') {
      page = pageNew();
    } else if (view === 'account') {
      page = pageAccount();
    } else {
      page = pageDash();
    }
    if (!root.querySelector(':scope > .ld')) {
      const embers = Array.from(
        { length: 18 },
        () =>
          `<i style="left:${(Math.random() * 100).toFixed(1)}%;--dx:${(Math.random() * 80 - 40).toFixed(
            0,
          )}px;animation-duration:${(7 + Math.random() * 8).toFixed(1)}s;animation-delay:-${(
            Math.random() * 14
          ).toFixed(1)}s;width:${(2 + Math.random() * 2.5).toFixed(1)}px;height:${(2 + Math.random() * 2.5).toFixed(
            1,
          )}px"></i>`,
      ).join('');
      root.innerHTML = `<div class="ld"><div class="ld-bg"><i class="pic"></i><i class="mist"></i><div class="embers">${embers}</div></div><div class="ld-page"></div></div><div id="ldModal"></div>`;
    }
    root.querySelector('.ld').classList.toggle('pub', PUBLIC.has(view));
    root.querySelector('.ld').classList.toggle('dbp', !PUBLIC.has(view));
    root.querySelector('.ld').classList.toggle('lg', PUBLIC.has(view));
    root.querySelector('.ld-page').innerHTML = page;
    renderModal();
    // the portrait canvas is kept, not rebuilt
    mountPortrait(root.querySelector('#ldPortrait'));
    wire();
    if (ready() && accountReady && !sums.get(current()?.id)?.loading) finishJourney('return');
  }
  function wire() {
    const dashboard = root.querySelector('.db');
    if (dashboard) wireDashboardTips(dashboard);
    const $ = id => root.querySelector('#' + id);
    document.onkeydown = event => {
      if (event.key === 'Escape' && modal) {
        modal = null;
        renderModal();
      }
    };
    root.querySelectorAll('[data-go]').forEach(
      element =>
        (element.onclick = event => {
          event.preventDefault();
          go(element.dataset.go);
        }),
    );
    root.querySelectorAll('.ld-page [data-modal]').forEach(
      element =>
        (element.onclick = event => {
          event.preventDefault();
          event.stopPropagation();
          modal = element.dataset.modal;
          renderModal();
        }),
    );
    root.querySelectorAll('[data-eye]').forEach(
      element =>
        (element.onclick = () => {
          const i = $(element.dataset.eye);
          i.type = i.type === 'password' ? 'text' : 'password';
          element.innerHTML = i.type === 'password' ? I.eye : I.eyeOff;
        }),
    );
    root.querySelectorAll('[data-act]').forEach(
      element =>
        (element.onclick = event => {
          event.preventDefault();
          act(element.dataset.act);
        }),
    );
    root.querySelectorAll('[data-pick]').forEach(
      button =>
        (button.onclick = () => {
          chosenChar = button.dataset.pick;
          view = 'dash';
          r();
        }),
    );
    root.querySelectorAll('[data-del]').forEach(
      element =>
        (element.onclick = async event => {
          event.stopPropagation();
          await delChar(element.dataset.del);
        }),
    );
    const nameField = $('ncName');
    if (nameField) {
      nameField.oninput = () => {
        draft.name = nameField.value;
      };
    }
    root.querySelectorAll('[data-cls], [data-look]').forEach(button => {
      button.onclick = () => updateDraft(button);
    });
    root.querySelectorAll('[data-turn]').forEach(button => {
      button.onclick = () => preview?.turn(Number(button.dataset.turn));
    });
    const user = $('ldUser');
    if (user) {
      user.onclick = event => {
        if (event.target.closest('.menu')) return;
        user.classList.toggle('open');
      };
    }
    const pick = $('ldPick');
    if (pick) {
      pick.onchange = () => {
        chosenChar = pick.value;
        r();
      };
    }
    const playBtn = $('ldPlay');
    if (playBtn) {
      playBtn.onclick = () => {
        if (!current()) {
          view = 'new';
          r();
          return;
        }
        play();
      };
    }
    const login = $('ldLogin');
    if (login) {
      login.onsubmit = event => {
        event.preventDefault();
        busy(login, 'acErr', async () => {
          const res = await api('POST', '/api/login', { user: $('acUser').value.trim(), pass: $('acPass').value });
          await signedIn(res, $('acRemember').checked);
        });
      };
    }
    const reg = $('ldRegister');
    if (reg) {
      reg.onsubmit = event => {
        event.preventDefault();
        busy(reg, 'rgErr', async () => {
          if ($('rgPass').value !== $('rgPass2').value) {
            throw new Error("The two passwords don't match.");
          }
          if (!$('rgTerms').checked) throw new Error('Please agree to the Terms and the Privacy Policy.');
          const res = await api('POST', '/api/register', {
            user: $('rgUser').value.trim(),
            pass: $('rgPass').value,
            email: $('rgEmail').value.trim(),
          });
          await signedIn(res, true);
        });
      };
    }
    const rs = $('ldReset');
    if (rs) {
      rs.onsubmit = event => {
        event.preventDefault();
        busy(rs, 'rsErr', async () => {
          const res = await api('POST', '/api/reset', {
            user: $('rsUser').value.trim(),
            code: $('rsCode').value,
            pass: $('rsPass').value,
          });
          await signedIn(res, true);
        });
      };
    }
    const copy = $('rcCopy');
    if (copy) {
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText($('rcCode').textContent);
          copy.textContent = 'Copied';
          setTimeout(() => (copy.textContent = 'Copy'), 1500);
        } catch {
          copy.textContent = 'Select and copy it';
        }
      };
    }
    const done = $('rcDone');
    if (done) {
      done.onclick = () => {
        const resolve = afterCode?.resolve;
        afterCode = null;
        resolve?.();
      };
    }
    const nf = $('ldNew');
    if (nf) {
      nf.onsubmit = event => {
        event.preventDefault();
        draft.name = $('ncName').value.trim();
        if (!draft.name) {
          $('ncErr').textContent = 'Give them a name.';
          return;
        }
        lsSet('rh-name', draft.name);
        createAndPlay();
      };
    }
    const pw = $('ldPw');
    if (pw) {
      pw.onsubmit = event => {
        event.preventDefault();
        busy(pw, 'pwErr', async () => {
          const res = await api('POST', '/api/password', { old: $('pwOld').value, pass: $('pwNew').value });
          session = { user: res.user, token: res.token };
          lsSet(SESSION_KEY, session);
          $('pwOld').value = $('pwNew').value = '';
          const element = $('pwErr');
          element.textContent = 'Password changed. Other devices have been logged out.';
          element.classList.add('ok');
        });
      };
    }
    const rc = $('ldRc');
    if (rc) {
      rc.onsubmit = event => {
        event.preventDefault();
        busy(rc, 'rcErr', async () => {
          const res = await api('POST', '/api/recovery', { pass: $('rcPass').value });
          hasRecovery = true;
          await showCode(res.recovery);
          view = 'account';
          r();
        });
      };
    }
  }
  const busy = async (form, errId, fn) => {
    const btn = form.querySelector('button[type=submit]');
    const element = root.querySelector('#' + errId);
    if (element) {
      element.textContent = '';
      element.classList.remove('ok');
    }
    btn.disabled = true;
    try {
      await fn();
    } catch (err) {
      const element = root.querySelector('#' + errId);
      if (element) element.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  };
  function go(where) {
    if (where === 'dash' && !session && !guest) where = 'login';
    if ((where === 'login' || where === 'register' || where === 'reset') && session) {
      /* already signed in: the dashboard */ where = 'dash';
    }
    if (where === 'new') {
      draft.look = Math.min(draft.look, lookColors.length - 1);
    }
    view = where;
    modal = null;
    r();
    if (where === 'dash' || where === 'chars') refreshAccount();
  }
  async function act(a) {
    if (a === 'guest') {
      guest = true;
      session = null;
      view = 'dash';
      r();
      return;
    }
    if (a === 'logout') {
      try {
        await api('POST', '/api/logout');
      } catch {}
      session = null;
      acctChars = null;
      guest = false;
      lsSet(SESSION_KEY, null);
      sums.clear();
      view = 'login';
      r();
      return;
    }
    if (a === 'logoutAll') {
      if (!confirm('Log out on every device, including this one?')) return;
      try {
        await api('POST', '/api/logout-all');
      } catch {}
      session = null;
      acctChars = null;
      lsSet(SESSION_KEY, null);
      sums.clear();
      view = 'login';
      r();
    }
  }
  function showCode(code) {
    return new Promise(resolve => {
      afterCode = { code, resolve };
      view = 'code';
      r();
    });
  }
  async function signedIn(res, remember) {
    session = { user: res.user, token: res.token };
    guest = false;
    acctChars = null;
    sums.clear();
    lsSet(SESSION_KEY, remember === false ? null : session);
    if (remember === false) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    // a new account (or a reset): save the recovery code first
    if (res.recovery) await showCode(res.recovery);
    view = 'dash';
    r();
    const local = loadChars();
    if (
      local.length &&
      confirm(
        `Move your ${local.length} guest character${local.length > 1 ? 's' : ''} from this browser into the account "${
          res.user
        }"? Then you can play ${local.length > 1 ? 'them' : 'it'} from any device.`,
      )
    ) {
      try {
        const c = await api('POST', '/api/claim', { keys: local.map(x => x.key) });
        const done = new Set([...c.claimed, ...c.gone]);
        storeChars(loadChars().filter(x => !done.has(x.key)));
        if (c.claimed.length < local.length - c.gone.length) {
          alert(
            'Some characters did not fit: an account holds at most ' +
              c.maxChars +
              '. They stay on this browser as guests.',
          );
        }
      } catch (error) {
        alert(error.message);
      }
    }
    await refreshAccount();
  }
  async function delChar(id) {
    const c = chars().find(x => x.id === id);
    if (!c) return;
    if (guest) {
      if (!confirm(`Forget ${c.name} on this browser? You won't be able to play this character again.`)) {
        return;
      }
      storeChars(loadChars().filter(x => x.key !== c.key));
    } else {
      if (
        !confirm(`Delete ${c.name} (level ${c.level || 1}) for good? Their items and progress cannot be recovered.`)
      ) {
        return;
      }
      try {
        acctChars = (await api('DELETE', '/api/chars/' + c.id)).chars;
      } catch (error) {
        alert(error.message);
      }
    }
    if (chosenChar === id) chosenChar = null;
    sums.delete(id);
    r();
  }
  function play() {
    const c = current();
    if (!c || busyPlay) return;
    busyPlay = true;
    r();
    leave();
    onPlay(
      guest
        ? { name: c.name, cls: c.cls, look: c.look | 0, key: c.key, guest: true }
        : { name: c.name, cls: c.cls, look: c.look | 0, token: session.token, char: c.id },
    );
  }
  function createAndPlay() {
    const { name, cls, look } = draft;
    if (busyPlay) return;
    busyPlay = true;
    if (guest || !session) {
      const key = newKey();
      storeChars([...loadChars(), { key, name, cls, look, level: 1, last: Date.now() }]);
      leave();
      onPlay({ name, cls, look, key, guest: true });
    } else {
      leave();
      onPlay({ name, cls, look, token: session.token, create: { name, cls, look } });
    }
  }
  function leave() {
    stopPreview();
    root.style.display = 'none';
  }

  // no server (static hosting): guests only
  fetch('/api/ping')
    .then(async res => {
      if (!(res.headers.get('content-type') || '').includes('json')) throw 0;
      const j = await res.json().catch(() => ({}));
      if (Number.isFinite(j.online)) {
        online = j.online;
        const element = root.querySelector('#ldOnline');
        if (element) element.outerHTML = onlineLine();
      }
    })
    .catch(() => {
      hasServer = false;
      session = null;
      guest = true;
      view = 'dash';
      r();
    });
  // "remember me" off: this tab only
  if (!session) {
    try {
      const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
      if (s?.token) {
        session = s;
        view = 'dash';
      }
    } catch {}
  }
  // back from the game's Esc menu (leave below): the dashboard (as the guest you were, or your account) or the log-in
  // page
  {
    let after = null;
    try {
      after = sessionStorage.getItem('rh-after');
      sessionStorage.removeItem('rh-after');
    } catch {}
    if (after === 'guest') {
      guest = true;
      session = null;
      view = 'dash';
    } else if (after === 'dash' && session) {
      view = 'dash';
    } else if (after === 'login') view = 'login';
  }
  r();
  refreshAccount().then(() => {
    accountReady = true;
    if (ready() && !sums.get(current()?.id)?.loading) finishJourney('return');
  });
  // Leaving the game from its Esc menu: the page reloads (the server saves the character when the connection closes)
  // and opens on the dashboard, or, after logging out, on the log-in page. A guest's characters stay in this browser.
  async function leaveGame(to) {
    if (to === 'dash') startJourney('leave');
    if (to === 'logout') {
      if (session) {
        try {
          await api('POST', '/api/logout');
        } catch {}
      }
      lsSet(SESSION_KEY, null);
      try {
        sessionStorage.removeItem(SESSION_KEY);
      } catch {}
    }
    try {
      sessionStorage.setItem('rh-after', to === 'logout' ? 'login' : guest ? 'guest' : 'dash');
    } catch {}
    if (to === 'dash') {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }
    location.reload();
  }
  return {
    touchChar,
    refresh,
    leaveGame,
    get guest() {
      return guest;
    },
    noteChar(id) {
      if (id) lsSet('rh-lastchar', id);
    },
  };
}
