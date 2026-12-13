// The skill films in the skill tree's tooltips (public/vid/skills/<skill>.webm, 11 Dec 2026): plays each skill in a headless test
// browser and records the game's picture, without the interface. Needs a dev server with a throwaway DATA_DIR:
//   RAVENHOLD_DEV=1 PORT=5280 DATA_DIR=/tmp/films node server.js   then   node tools/film-skills.mjs [--port=5280] [--only=meteor,slam] [--out=dir]
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { ACTIVE, PATHS, PATH_LEVELS, ROOT_SKILL, aimOf } from '../shared/skills.js';
const need = createRequire(import.meta.url); let pw; try { pw = need('playwright'); } catch { pw = createRequire(new URL('../../playground/package.json', import.meta.url))('playwright'); }   // (playwright lives beside this project: ../playground)
const { chromium } = pw;
const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const PORT = arg('port', 5280), OUT = arg('out', 'public/vid/skills'), ONLY = arg('only', '').split(',').filter(Boolean), RANK = +arg('rank', 8), BPS = +arg('bps', 650000);
const STAGE = arg('stage', '66,4').split(',').map(Number);   // a clear spot in the wild, near the bandits
fs.mkdirSync(OUT, { recursive: true });
const W = ms => new Promise(r => setTimeout(r, ms));
// seconds filmed, where it isn't 3.4 (long storms and clouds run on)
const LEN = { blizzard: 4.5, storm: 4.2, orb: 4.5, rod: 4.2, rain: 4.2, gas: 4.2, swarm: 4.5, meteor: 4.0, titan: 4.0, kindle: 4.2, leech: 4.2, warcry: 4.0, berserk: 4.6, wall: 3.6, riposte: 4.2, unbreakable: 3.8, ward: 4.0, trap: 4.0, mark: 4.4, whirl: 3.2 };
const SELFISH = new Set(Object.keys(ACTIVE).filter(s => aimOf(s) === 'self')), FOLLOW = new Set(['kindle', 'leech', 'warcry', 'berserk', 'mark', 'riposte', 'wall', 'unbreakable', 'storm']);   // these then fight on, so what they do shows
const runs = []; for (const [cls, els] of [['archer', ['fire', 'lightning', 'poison', 'frost']], ['warrior', ['bulwark', 'fury', 'quake']]]) els.forEach((el, i) => { const list = [...(i ? [] : [ROOT_SKILL[cls]]), ...PATH_LEVELS.map(l => PATHS[l][el])].filter(s => !ONLY.length || ONLY.includes(s)); if (list.length) runs.push({ cls, el, list }); });
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let total = 0;
try { for (const { cls, el, list } of runs) {
  const ctx = await browser.newContext({ viewport: { width: 1120, height: 700 } }), page = await ctx.newPage(); page.on('pageerror', e => console.log('page error', e.message.slice(0, 160)));
  const ev = (f, a) => page.evaluate(f, a), send = m => ev(m => __rh.net.send(m), m), dev = (c, o = {}) => send({ t: 'dev', c, ...o });
  await page.goto(`http://localhost:${PORT}/?theme=dark`); await page.waitForFunction(() => [...document.querySelectorAll('a')].some(a => /guest/i.test(a.textContent)), null, { timeout: 90000 });
  await ev(async cls => { const W = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s); [...document.querySelectorAll('a')].find(a => /guest/i.test(a.textContent))?.click(); await W(1200); q('[data-go=new]')?.click(); await W(500); q('#ncName').value = 'Film'; q(`[data-cls=${cls}]`)?.click(); await W(400); for (let i = 0; i < 300 && q('#ldNew button[type=submit]')?.disabled; i++) await W(200); setTimeout(() => q('#ldNew button[type=submit]').click(), 50); }, cls);
  await page.waitForFunction(() => window.__rh?.me && window.__rh.ui?.state?.me?.inv, null, { timeout: 90000 }); await W(2500);
  await dev('time', { h: 12 }); await dev('xp', { n: 120000 }); await W(900);
  for (const lvl of PATH_LEVELS) { await send({ t: 'path', lvl, el }); await W(150); }
  await dev('rank', { r: RANK }); for (const base of cls === 'archer' ? ['bow', 'body', 'helmet', 'boots', 'gloves'] : ['sword2', 'body', 'helmet', 'boots', 'gloves']) { await dev('item', { lvl: 20, r: 1, base: base === 'sword2' ? 'sword1' : base }); await W(150); }
  if (cls === 'warrior') await dev('item', { lvl: 20, r: 1, base: 'shield' }); await W(600);
  for (let i = 0; i < 12; i++) { const ok = await ev(i => { const it = __rh.ui.state.me.inv[i]; return !!it && !['potion', 'stone', 'book', 'gem', 'socket'].includes(it.slot); }, i); if (ok) { await send({ t: 'inv', op: 'equip', i }); await W(120); } }
  await page.mouse.move(560, 350); await page.mouse.wheel(0, -420);
  for (const s of list) {
    const A = ACTIVE[s], melee = cls === 'warrior', gap = A.kind === 'charge' || A.kind === 'leap' ? 5.5 : s === 'fault' || s === 'rift' ? 3.5 : melee ? 1.7 : SELFISH.has(s) && !A.buff ? 2.4 : 4.8;
    await dev('tp', { x: STAGE[0], z: STAGE[1] }); await send({ t: 'move', x: STAGE[0], z: STAGE[1] }); await W(800); await dev('tough'); await dev('cd'); await W(300);
    // the targets stand to the right of him on the picture, so he turns side-on to the camera
    const P = await ev(gap => { const m = __rh.camera.matrixWorld.elements, L = Math.hypot(m[0], m[2]), me = [...__rh.ents.values()].find(v => v.d?.k === 'player'); return { hx: me.d.x, hz: me.d.z, x: me.d.x + m[0] / L * gap, z: me.d.z + m[2] / L * gap }; }, gap);
    await dev('pack', { x: P.x, z: P.z, n: 4, k: 'bandit', alone: 1, slow: 0.5 }); await W(120); await dev('tp', { x: P.hx, z: P.hz }); await W(700); await dev('pack', { x: P.x, z: P.z, n: 4, k: 'bandit', alone: 1, slow: 0.5 }); await dev('tough'); await W(350);
    const secs = LEN[s] || 3.4;
    const b64 = ev(async ({ secs, dx, dz, bps, wide }) => { const R = __rh.renderer, C = R.domElement, c = document.createElement('canvas'); c.width = 432; c.height = 243; const g = c.getContext('2d', { alpha: false }), v = new __rh.THREE.Vector3(), cx0 = dx, cz0 = dz;
      let cx = null, cy = 0, on = true;
      const draw = () => { if (!on) return; v.set(cx0, 1, cz0).project(__rh.camera); const x = (v.x + 1) / 2 * C.width, y = (1 - v.y) / 2 * C.height; cx = x; cy = y; const w = C.width * wide, h = w * 9 / 16; g.drawImage(C, Math.max(0, Math.min(C.width - w, cx - w / 2)), Math.max(0, Math.min(C.height - h, cy - h * 0.56)), w, h, 0, 0, c.width, c.height); requestAnimationFrame(draw); };
      requestAnimationFrame(draw); await new Promise(r => setTimeout(r, 120));
      const rec = new MediaRecorder(c.captureStream(24), { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: bps }), parts = []; rec.ondataavailable = e => parts.push(e.data); const done = new Promise(r => rec.onstop = r); rec.start(); setTimeout(() => rec.stop(), secs * 1000); await done; on = false;
      const b = new Uint8Array(await new Blob(parts).arrayBuffer()); let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(t); }, { secs, dx: P.hx + (P.x - P.hx) * 0.5, dz: P.hz + (P.z - P.hz) * 0.5, bps: BPS, wide: melee && (A.kind === 'single' || A.buff || s === 'cleave' || s === 'whirl') ? 0.4 : 0.5 });
    await W(450);
    const foe = await ev(([x, z]) => { let best = null, bd = 99; for (const [id, v] of __rh.ents) { const d = v.d; if (!d || d.k === 'player' || d.hp <= 0) continue; const k = Math.hypot(d.x - x, d.z - z); if (k < bd) { bd = k; best = { id, x: d.x, z: d.z }; } } return best; }, [P.x, P.z]);
    const aim = aimOf(s), G = A.kind === 'vault' ? { x: P.hx + (P.x - P.hx) * 0.55, z: P.hz + (P.z - P.hz) * 0.55 } : { x: foe.x, z: foe.z };
    await send(aim === 'self' ? { t: 'cast', s } : aim === 'ground' ? { t: 'cast', s, x: G.x, z: G.z } : { t: 'cast', s, id: foe.id });
    if (FOLLOW.has(s)) { await W(1400); await send({ t: 'attack', id: foe.id }); }
    const buf = Buffer.from(await b64, 'base64'); total += buf.length; fs.writeFileSync(`${OUT}/${s}.webm`, buf); console.log(s.padEnd(13), (buf.length / 1024).toFixed(0) + ' KB'); await W(A.zone || A.kind === 'leap' ? 6500 : 3000);   // (what it left on the ground fades before the next)
  }
  await ctx.close();
} } finally { await browser.close(); }
console.log(`total ${(total / 1048576).toFixed(1)} MB`);
