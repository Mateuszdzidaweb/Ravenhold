// Bestiary pictures for /guide (9 Dec 2026): each enemy kind drawn by the game itself (its model, stand-in tint and idle pose), 256 px webp.
// Run against a test server with test commands on (RAVENHOLD_DEV=1 PORT=5280 DATA_DIR=<scratch> node server.js), never the user's:
//   KINDS=zombie,skeleton_archer PORT=5280 node tools/bestiary-pictures.mjs public/img/bestiary
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, ''), OUT = process.argv[2], PORT = Number(process.env.PORT || 5280);
const req = createRequire(ROOT + '/package.json'); let pw; try { pw = await import(req.resolve('playwright')); } catch { pw = await import(createRequire(ROOT + '/../playground/package.json').resolve('playwright')); }
const { chromium } = pw.chromium ? pw : pw.default;
fs.mkdirSync(OUT, { recursive: true });
const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(os.tmpdir() + '/bestiary-'), { headless: true, channel: 'chromium', viewport: { width: 1280, height: 800 }, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = ctx.pages()[0] || await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message.slice(0, 200))); page.on('console', m => { if (m.type() === 'error' || /failed/.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
const CARRY = !!process.env.CARRY; const W = ms => new Promise(r => setTimeout(r, ms)), ev = (f, a) => page.evaluate(f, a), notes = [], note = (k, v) => notes.push(k + ': ' + v);
const dev = (c, o = {}) => ev(a => __rh.net.send({ t: 'dev', ...a }), { c, ...o }), send = m => ev(m => __rh.net.send(m), m);
const shot = name => page.screenshot({ path: `${OUT}/${name}.png` });
try {
  await page.goto(`http://localhost:${PORT}/?theme=${process.env.THEME || "dark"}`); await page.waitForFunction(() => [...document.querySelectorAll('a')].some(a => /guest/i.test(a.textContent)), null, { timeout: 90000 });
  await ev(async () => { const W = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s); [...document.querySelectorAll('a')].find(a => /guest/i.test(a.textContent))?.click(); await W(1200); q('[data-go=new]')?.click(); await W(500); q('#ncName').value = 'Haldane'; q('[data-cls=archer]')?.click(); await W(400); for (let i = 0; i < 300 && q('#ldNew button[type=submit]')?.disabled; i++) await W(200); setTimeout(() => q('#ldNew button[type=submit]').click(), 50); });
  await page.waitForFunction(() => window.__rh?.me && window.__rh.ui?.state?.me?.inv, null, { timeout: 90000 }); await W(2000);
  const kinds = (process.env.KINDS || '').split(',').filter(Boolean);
  const res = await ev(async kinds => {
    const R = __rh, T = R.THREE, r = R.renderer, size = 256, out = {}, miss = [];
    const sc = new T.Scene(); sc.background = new T.Color(0x1a140d); sc.environment = R.scene.environment || null;
    sc.add(new T.HemisphereLight(0xfff2dd, 0x2a2018, 1.6)); const key = new T.DirectionalLight(0xffffff, 2.6); key.position.set(2, 4, 3); sc.add(key);
    const rim = new T.DirectionalLight(0x9fb4ff, 1.2); rim.position.set(-3, 2, -3); sc.add(rim);
    const cam = new T.PerspectiveCamera(30, 1, 0.05, 100), old = r.getSize(new T.Vector2()), pr = r.getPixelRatio();
    for (const k of kinds) {
      let c = null; try { c = R.modelCharacter(k); } catch (e) { miss.push(k + ':' + e.message.slice(0, 60)); continue; }
      if (!c) { miss.push(k); continue; }
      c.root.rotation.y = 0.45; sc.add(c.root); for (let i = 0; i < 20; i++) c.update(0.05, 0, false);
      c.root.updateMatrixWorld(true); const B = new T.Box3().setFromObject(c.root, true), s = B.getSize(new T.Vector3()), m = B.getCenter(new T.Vector3());
      const h = Math.max(s.y, s.x * 0.9, s.z * 0.6) * 1.12, d = h / 2 / Math.tan(15 * Math.PI / 180);
      cam.position.set(m.x + d * 0.08, m.y + h * 0.12, m.z + d); cam.lookAt(m.x, m.y, m.z); cam.updateProjectionMatrix();
      r.setPixelRatio(1); r.setSize(size, size, false); r.render(sc, cam);
      out[k] = r.domElement.toDataURL('image/webp', 0.86); sc.remove(c.root);
    }
    r.setPixelRatio(pr); r.setSize(old.x, old.y, false); return { out, miss };
  }, kinds);
  for (const [k, u] of Object.entries(res.out)) fs.writeFileSync(`${OUT}/${k}.webp`, Buffer.from(u.split(',')[1], 'base64'));
  note('made', Object.keys(res.out).length); note('missing', res.miss.join(' '));
} catch (err) { notes.push('ERROR ' + err.message.split('\n')[0]); } finally { await ctx.close(); }
console.log(notes.join('\n')); console.log(errors.length ? 'errors: ' + errors.join(' | ') : 'no script errors');
