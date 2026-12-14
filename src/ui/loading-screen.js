// The loading screen for going into and out of a dungeon (13 Nov 2026: "a nice loading screen").
//   const ls = makeLoadingScreen(); ls.show('enter' | 'leave' | 'cleared' | 'death'); ... ls.hide();
// A cave arch drawn in SVG (layers of jagged rock, stalactites, torchlight or daylight, fog), embers drifting up, and a
// card with the dungeon's name, what waits inside, a progress bar and a tip.
// Cheap: the art is built once per kind and kept; every animation is transform or opacity only, so it keeps running
// while the cave is being built on the main thread; when hidden the whole thing is display: none (nothing animates).
import { CAVE } from '../../shared/dungeon.js';
import { ENEMY } from '../../shared/sim.js';
import { REGIONS } from '../../shared/world.js';
import { THEME } from '../theme.js';

// Painted scenes (15 Nov 2026, the user's art; Dark fantasy only): the place you're going to, behind the card. The SVG
// art below stays underneath, for the moment before a painting has loaded (and for the other themes).
// public/img/loading/*.webp, 1672x941, 240-310 KB each; fetched in the background a few seconds after the game starts.
const PAINT = THEME.id === 'dark' ? { glacier: '/img/loading/glacier.webp', cave: '/img/loading/cave.webp', town: '/img/loading/town.webp', wilds: '/img/loading/wilds.webp', frostfang: '/img/loading/frostfang.webp' } : null;
// the colour of the motes drifting up over each painting
const PAINT_MOTE = { glacier: '#eaf6ff', frostfang: '#eaf6ff', cave: '#ffb25a', town: '#ffc870', wilds: '#fff0b0' };
// which painting: where you'll be when the screen lifts
function paintFor(kind, opt) {
  const ice = opt.dg?.theme === 'ice';   // a dungeon's painting goes by its theme (shared/maps/dungeons.json)
  if (kind === 'enter') return ice ? 'glacier' : 'cave';                        // into the dungeon
  if (kind === 'tptown') return 'town';                                         // a town portal home
  if (kind === 'channel') return opt.town ? 'town' : 'wilds';                   // another channel, at the same spot
  if (kind === 'tpback') return opt.cave ? (ice ? 'glacier' : 'cave') : 'wilds'; // back through the portal
  if (kind === 'death') return opt.cp ? 'glacier' : ice ? 'frostfang' : 'wilds'; // woken at the Ice Gate, or outside the door
  return ice ? 'frostfang' : 'wilds';                                           // leaving (or clearing) it: outside its door
}

const BOSS = 'The Hollow King';
const TIPS = {
  cave: [
    'Each chamber’s creatures fight as one pack. Pull them back into a tunnel and fight them one way at a time.',
    'When the ground turns red under you, step out of the circle: the Hollow King is about to slam it.',
    'A red line on the ground is a charge. Step to the side.',
    'Hollow Brutes hit hard but slowly. Roll away when they wind up.',
    'Nothing in the cave comes back once it’s dead. Take your time.',
    'Rolling costs stamina. Keep some for the King’s slam.',
    'Every creature in the cave is your level; the bears are one above.',
  ],
  glacier: [
    'Golems shrug off cold. Fire and plain arrows do full damage.',
    'Shard Golems are quick but brittle; Ice Golems are slow, so kite them and keep shooting.',
    'Open water on the Frozen Lake can’t be crossed: go round it, and use it to split a pack.',
    'Two ice bridges cross the Crevasse. Fight on the ledge, not on the bridge.',
    'When the ground turns red under you, step out of the circle: the Glacial Colossus is about to slam it.',
    'The Colossus calls Shard Golems to him. Kill them quickly or step back and thin them out.',
  ],
  world: [
    'Oswin the Smith can forge your gear up to +9, for gold. Higher levels fail more often.',
    'Creatures everywhere grow with you, so every fight is worth its XP.',
    'Stamina and stamina regeneration on your gear let you roll more often.',
    'Potions drop from any creature. Keep a few for the King.',
    'Walking back into the Hollow Deep through its mouth starts it afresh; your town portal takes you back to where you were.',
  ],
};
// per kind: words on the card and the art's colours (glow at the far end, rock lit by it, the rim light, embers)
const KINDS = {
  enter:   { label: 'Dungeon', sub: 'Descending into the dark…', tips: 'cave', min: 1500,
             glow: '#c9772e', mid: '#3a1f12', dark: '#050303', rock: ['#3b2a20', '#22180f', '#120c08', '#060403'], rim: '#e09a50', ember: '#ffb25a', torches: true },
  leave:   { label: 'Leaving the dungeon', sub: 'Climbing back to the light…', tips: 'world', min: 1300,
             glow: '#c8d4dc', mid: '#3b4650', dark: '#06080a', rock: ['#4a5258', '#2a3036', '#14181c', '#06080a'], rim: '#e8f0f4', ember: '#e8eef2', rays: true },
  cleared: { label: 'Dungeon cleared', sub: 'Climbing back to the light, victorious…', tips: 'world', min: 1600,
             glow: '#f0c870', mid: '#4a3a1a', dark: '#070604', rock: ['#5a4a30', '#30261a', '#16110a', '#070503'], rim: '#ffe2a0', ember: '#ffd27a', rays: true },
  // the town portal (shared/sim.js): a vortex of blue light instead of the cave
  tptown:  { label: 'Town portal', sub: 'Stepping through the portal\u2026', tips: 'world', min: 1100, vortex: true,
             glow: '#5ab0ff', mid: '#0c1e3a', dark: '#020409', rock: [], rim: '#bfe0ff', ember: '#9ad0ff' },
  // changing channel (14 Dec 2026, server/channels.js): the same place in another copy of the world
  channel: { label: 'Changing channel', sub: 'Crossing into another Ravenhold\u2026', tips: 'world', min: 1100, vortex: true,
             glow: '#c9a24a', mid: '#2a2010', dark: '#050403', rock: [], rim: '#f0d890', ember: '#ffd27a' },
  tpback:  { label: 'Through the portal', sub: 'Back the way you came\u2026', tips: 'world', min: 1100, vortex: true,
             glow: '#7a9cff', mid: '#141a3e', dark: '#030309', rock: [], rim: '#d0d8ff', ember: '#b8c8ff' },
  death:   { label: 'You have fallen', sub: 'The dark lets you go… you wake outside the cave mouth.', tips: 'cave', min: 2200,
             glow: '#a8231c', mid: '#2a0806', dark: '#030101', rock: ['#3a1512', '#200b09', '#100504', '#050202'], rim: '#e0503a', ember: '#ff5a3a' },
};

// Frostfang Glacier's own look for going in and for dying there: blue-white ice light, no torches
const ICE = {
  enter: { sub: 'Into the glacier, where the snow never stops…', tips: 'glacier', torches: false, rays: true,
           glow: '#bfe6ff', mid: '#1c3a52', dark: '#03070c', rock: ['#5a7e96', '#34536a', '#182b3a', '#060c12'], rim: '#e8f6ff', ember: '#ffffff' },
  death: { tips: 'glacier', glow: '#6ab4e0', mid: '#0e2234', dark: '#020508', rock: ['#2c4a60', '#1a3042', '#0c1822', '#04080c'], rim: '#bfe6ff', ember: '#dff2ff' },
};
// '#rrggbb' colours mixed: a + (b - a) * t
function mix(a, b, t) { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
// seeded random numbers, so each kind's rocks are the same every time
function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

function art(K, seed) {
  const R = rng(seed), W = 1600, H = 900, cx = 800, cy = 400;   // the opening sits above the card
  let s = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs>
    <radialGradient id="lsg" cx="50%" cy="58%" r="60%"><stop offset="0" stop-color="${K.glow}"/><stop offset=".28" stop-color="${K.mid}"/><stop offset="1" stop-color="${K.dark}"/></radialGradient>
    <radialGradient id="lst" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${K.ember}" stop-opacity=".85"/><stop offset=".35" stop-color="${K.glow}" stop-opacity=".35"/><stop offset="1" stop-color="${K.glow}" stop-opacity="0"/></radialGradient>
    <linearGradient id="lsf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${K.dark}" stop-opacity="0"/><stop offset="1" stop-color="${K.dark}" stop-opacity=".95"/></linearGradient>
    <linearGradient id="lsr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${K.rim}" stop-opacity=".35"/><stop offset="1" stop-color="${K.rim}" stop-opacity="0"/></linearGradient>
  </defs><rect width="${W}" height="${H}" fill="url(#lsg)"/>`;
  // shafts of daylight from above (leaving)
  if (K.rays) for (let i = 0; i < 5; i++) { const x = cx - 260 + i * 130 + (R() - 0.5) * 60, w = 30 + R() * 50;
    s += `<polygon class="ls-ray" style="animation-delay:${(-R() * 6).toFixed(2)}s" points="${x - w},0 ${x + w},0 ${x + w * 3 + 80},${cy + 120} ${x - w * 3 + 80},${cy + 120}" fill="url(#lsr)"/>`; }
  // the portal: rings of light turning about the middle, each a little ragged, the inner ones faster
  if (K.vortex) {
    for (let i = 0; i < 9; i++) {
      const r = 60 + i * 62, N = 36, pts = []; for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, q = r * (1 + (R() - 0.5) * 0.12); pts.push((cx + Math.cos(a) * q * 1.35).toFixed(0) + ',' + (cy + Math.sin(a) * q * 0.75).toFixed(0)); }
      s += `<g class="ls-spin" style="transform-origin:${cx}px ${cy}px;animation-duration:${(8 + i * 5).toFixed(0)}s;animation-direction:${i % 2 ? 'reverse' : 'normal'}"><polygon points="${pts.join(' ')}" fill="none" stroke="${i < 3 ? K.rim : K.glow}" stroke-opacity="${(0.55 - i * 0.05).toFixed(2)}" stroke-width="${(5 - i * 0.35).toFixed(1)}" stroke-dasharray="${(40 + R() * 120).toFixed(0)} ${(20 + R() * 60).toFixed(0)}"/></g>`;
    }
    s += `<circle cx="${cx}" cy="${cy}" r="70" fill="url(#lst)"/>`;
  }
  // four layers of rock round a hole, far (small, lit) to near (big, black); the top of each hole has stalactites
  for (let L = 0; L < (K.vortex ? 0 : 4); L++) {
    const rx = 150 + L * 190, ry = 105 + L * 125, y0 = cy - L * 10, floor = y0 + ry * (0.62 - L * 0.05), N = 40 + L * 8, pts = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, n = 1 + (R() - 0.5) * (0.18 + L * 0.05);
      let x = cx + Math.cos(a) * rx * n, y = y0 + Math.sin(a) * ry * n;
      if (y > floor) y = floor + (R() - 0.5) * 10;   // the floor of the passage is flatter
      pts.push([x, y]);
      if (L > 0 && Math.sin(a) < -0.35 && R() < 0.3) {   // a stalactite hanging into the opening, from between this point and the next
        const len = (0.1 + R() * 0.16) * ry, a2 = a + 0.5 / N * Math.PI * 2, bx = cx + Math.cos(a2) * rx * n, by = y0 + Math.sin(a2) * ry * n;
        pts.push([bx + (R() - 0.5) * 6, by + len]);
      }
    }
    const d = 'M0 0H' + W + 'V' + H + 'H0Z M' + pts.map(p => p[0].toFixed(0) + ' ' + p[1].toFixed(0)).join('L') + 'Z';
    // rock lit from the opening: brighter at the edge of the hole, its own dark colour further out
    const lit = mix(K.rock[L], K.rim, 0.32 - L * 0.07), k = (rx * 1.05 / (rx * 1.9)).toFixed(3);
    s += `<radialGradient id="lsk${L}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${y0}" r="${(rx * 1.9).toFixed(0)}" gradientTransform="translate(${cx} ${y0}) scale(1 ${(ry / rx).toFixed(3)}) translate(${-cx} ${-y0})"><stop offset="${k}" stop-color="${lit}"/><stop offset="1" stop-color="${mix(K.rock[L], '#000000', 0.45)}"/></radialGradient>`;
    s += `<path d="${d}" fill="url(#lsk${L})" fill-rule="evenodd" stroke="${K.rim}" stroke-opacity="${(0.22 - L * 0.05).toFixed(2)}" stroke-width="2" stroke-linejoin="round"/>`;
    // torches on the second layer's walls, either side of the passage
    if (K.torches && L === 1) for (const side of [-1, 1]) {
      const tx = cx + side * rx * 0.78, ty = y0 - ry * 0.12;
      s += `<circle class="ls-flick" style="animation-delay:${(side * 0.37).toFixed(2)}s" cx="${tx}" cy="${ty}" r="150" fill="url(#lst)"/>`
        + `<rect x="${tx - 4}" y="${ty}" width="8" height="46" fill="#1a110a"/><ellipse class="ls-flick" cx="${tx}" cy="${ty - 8}" rx="9" ry="18" fill="${K.ember}"/>`;
    }
  }
  // fog along the floor of the passage and a dark band under the card
  s += `<radialGradient id="lsfog"><stop offset="0" stop-color="${K.glow}" stop-opacity=".22"/><stop offset="1" stop-color="${K.glow}" stop-opacity="0"/></radialGradient><ellipse class="ls-fog" cx="${cx}" cy="${cy + 150}" rx="760" ry="90" fill="url(#lsfog)"/><rect y="${H * 0.5}" width="${W}" height="${H * 0.5}" fill="url(#lsf)"/></svg>`;
  return s;
}

export function makeLoadingScreen() {
  const el = document.getElementById('dgload'); el.innerHTML = '';
  const bg = document.createElement('div'); bg.className = 'ls-art'; el.appendChild(bg);
  const paint = document.createElement('div'); paint.className = 'ls-paint'; el.appendChild(paint);
  const img = document.createElement('img'); img.alt = ''; img.decoding = 'async'; paint.appendChild(img);
  img.onload = () => el.classList.add('painted');
  if (PAINT) setTimeout(() => { for (const u of Object.values(PAINT)) { const i = new Image(); i.decoding = 'async'; i.src = u; } }, 4000);   // into the browser's cache, so the first screen shows its painting at once
  const embers = document.createElement('div'); embers.className = 'ls-embers'; el.appendChild(embers);
  for (let i = 0; i < 26; i++) { const e = document.createElement('i'); const R = Math.random;
    e.style.cssText = `left:${(8 + R() * 84).toFixed(1)}%;animation-duration:${(4 + R() * 5).toFixed(2)}s;animation-delay:${(-R() * 8).toFixed(2)}s;--dx:${((R() - 0.5) * 140).toFixed(0)}px;--s:${(0.5 + R()).toFixed(2)}`; embers.appendChild(e); }
  const card = document.createElement('div'); card.className = 'ls-card'; el.appendChild(card);
  card.innerHTML = '<div class="ls-label"></div><h1></h1><div class="ls-orn"><span></span><b>◆</b><span></span></div><p class="ls-sub"></p><p class="ls-facts"></p><div class="ls-load">Loading<i>.</i><i>.</i><i>.</i></div><div class="ls-bar"><i></i></div><p class="ls-tip"></p>';
  const q = c => card.querySelector(c), arts = {};
  let shownAt = 0, hideT = 0, goneT = 0, minMs = 1500;
  // the place outside the cave mouth, by the world map's regions
  // the place outside a dungeon's door, by the world map's regions (opt.dg: which dungeon; the Hollow Deep if none)
  const outsideOf = DG => { const m = DG.mouth; let best = null, bd = 1.6; for (const r of REGIONS) { const d = Math.hypot(m.x - r.x, m.z - r.z) / r.r; if (d < bd) { bd = d; best = r; } } return best ? best.name : DG === CAVE ? 'The Northern Wilds' : 'The Lake Shore'; };

  return {
    get on() { return el.classList.contains('show'); },
    show(kind = 'enter', opt = {}) {
      const iceArt = opt.dg?.theme === 'ice' && ICE[kind], K = iceArt ? { ...(KINDS[kind] || KINDS.enter), ...ICE[kind] } : KINDS[kind] || KINDS.enter; clearTimeout(hideT); clearTimeout(goneT);
      bg.innerHTML = arts[kind + (iceArt ? '-ice' : '')] ||= art(K, 1000 + Object.keys(KINDS).indexOf(kind) * 77);
      el.style.setProperty('--ember', K.ember); el.style.setProperty('--glow', K.glow); el.dataset.kind = kind;
      if (PAINT) { const p = paintFor(kind, opt), src = PAINT[p]; el.dataset.paint = p; el.style.setProperty('--ember', PAINT_MOTE[p] || K.ember);
        if (!img.src.endsWith(src)) { el.classList.remove('painted'); img.src = src; } else if (img.complete) el.classList.add('painted'); }
      q('.ls-label').textContent = K.label;
      const DG = opt.dg || CAVE, ice = DG.key === 'glacier', iceT = DG.theme === 'ice', BOSS = ENEMY[DG.boss?.kind]?.name || 'Its master';   // ice: Frostfang Glacier's own words; iceT: any ice dungeon
      q('h1').textContent = opt.title || (kind === 'enter' || kind === 'death' ? DG.name : kind === 'tptown' ? 'Ravenhold' : outsideOf(DG));
      q('.ls-sub').textContent = ice && kind === 'enter' ? 'Into the glacier, where the snow never stops…' : ice && kind === 'death' && opt.cp ? 'The cold lets you go… you wake at the Ice Gate.' : ice && kind === 'death' ? 'The cold lets you go… you wake at the foot of the ridge.' : iceT && kind === 'enter' ? 'Into the ice…' : iceT && kind === 'death' ? 'The cold lets you go…' : K.sub;
      q('.ls-facts').innerHTML = kind === 'enter' ? (ice ? `golems, Rime Casters and the Pale King's cultists · <b>three guardians</b> · <b>the Glacial Colossus</b> · <b>level ${DG.minLevel}+</b>` : `<b>${DG.total}</b> creatures · <b>${BOSS}</b> waits at the end · all at <b>your level</b>${DG.minLevel > 1 ? ` · <b>level ${DG.minLevel}+</b>` : ''}`)
        : kind === 'cleared' ? `<b>${DG.name}</b> is cleared. ${ice ? 'The Glacial Colossus' : BOSS} has fallen.`
        : kind === 'death' ? (opt.cp ? 'What you have done here stays done: the braziers burn, the runes are yours.' : `${ice ? 'The glacier' : DG.key === 'cave' ? 'The cave' : DG.name} forgets you. Going back in starts it afresh.`)
        : kind === 'tptown' ? (opt.cave ? `Your portal stays open, and so does your copy of ${DG.name}. Walk back through it to return.` : 'Your portal stays open on the town square. Walk back through it to return.')
        : kind === 'tpback' ? 'The portal closes behind you.'
        : kind === 'channel' ? 'The same place in another copy of the world: its own creatures, chests and players. Your character, bag and stash come with you.'
        : `You leave ${DG.name}. Going back in starts it afresh.`;
      const T = TIPS[K.tips]; q('.ls-tip').innerHTML = '<b>Tip</b> ' + T[Math.floor(Math.random() * T.length)];
      minMs = K.min; shownAt = performance.now();
      el.classList.remove('on', 'done'); el.classList.add('show'); void el.offsetWidth; el.classList.add('on');   // restart the fade and the bar
    },
    hide() {
      if (!el.classList.contains('show')) return; clearTimeout(hideT);
      hideT = setTimeout(() => { el.classList.add('done');   // the bar fills, then the screen fades
        hideT = setTimeout(() => { el.classList.remove('on'); goneT = setTimeout(() => el.classList.remove('show', 'done'), 600); }, 280); },
      Math.max(0, minMs - (performance.now() - shownAt)));
    },
  };
}
