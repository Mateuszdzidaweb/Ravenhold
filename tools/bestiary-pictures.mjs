// Bestiary pictures for /guide: each enemy kind drawn by the game itself (its model, stand-in tint and idle pose), 256
// px webp. Run against a test server with test commands on (RAVENHOLD_DEV=1 PORT=5280 DATA_DIR=<scratch> node
// server.js), never the user's:
//   KINDS=zombie,skeleton_archer PORT=5280 node tools/bestiary-pictures.mjs public/img/bestiary
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';

const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const OUT = process.argv[2];
const PORT = Number(process.env.PORT || 5280);
const req = createRequire(ROOT + '/package.json');
let pw;

try {
  pw = await import(req.resolve('playwright'));
} catch {
  pw = await import(createRequire(ROOT + '/../playground/package.json').resolve('playwright'));
}

const { chromium } = pw.chromium ? pw : pw.default;
fs.mkdirSync(OUT, { recursive: true });

const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(os.tmpdir() + '/bestiary-'), {
  headless: true,
  channel: 'chromium',
  viewport: { width: 1280, height: 800 },
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});

const page = ctx.pages()[0] || (await ctx.newPage());
const errors = [];
page.on('pageerror', e => errors.push(e.message.slice(0, 200)));

page.on('console', m => {
  if (m.type() === 'error' || /failed/.test(m.text())) {
    errors.push('console: ' + m.text().slice(0, 200));
  }
});

const CARRY = !!process.env.CARRY;
const W = ms => new Promise(r => setTimeout(r, ms));
const ev = (f, a) => page.evaluate(f, a);
const notes = [];
const note = (k, v) => notes.push(k + ': ' + v);
const dev = (c, o = {}) => ev(a => __rh.net.send({ t: 'dev', ...a }), { c, ...o });
const send = m => ev(m => __rh.net.send(m), m);
const shot = name => page.screenshot({ path: `${OUT}/${name}.png` });

try {
  await page.goto(`http://localhost:${PORT}/?theme=${process.env.THEME || 'dark'}`);
  await page.waitForFunction(
    () => [...document.querySelectorAll('a')].some(element => /guest/i.test(element.textContent)),
    null,
    {
      timeout: 90000,
    },
  );
  await ev(async () => {
    const W = ms => new Promise(r => setTimeout(r, ms));
    const q = s => document.querySelector(s);
    [...document.querySelectorAll('a')].find(element => /guest/i.test(element.textContent))?.click();
    await W(1200);
    q('[data-go=new]')?.click();
    await W(500);
    q('#ncName').value = 'Haldane';
    q('[data-cls=archer]')?.click();
    await W(400);
    for (let index = 0; index < 300 && q('#ldNew button[type=submit]')?.disabled; index++) {
      await W(200);
    }
    setTimeout(() => q('#ldNew button[type=submit]').click(), 50);
  });
  await page.waitForFunction(() => window.__rh?.me && window.__rh.ui?.state?.me?.inv, null, { timeout: 90000 });
  await W(2000);
  const kinds = (process.env.KINDS || '').split(',').filter(Boolean);
  const res = await ev(async kinds => {
    const R = __rh;
    const T = R.THREE;
    const renderer = R.renderer;
    const size = 256;
    const out = {};
    const miss = [];
    const scene = new T.Scene();
    scene.background = new T.Color(0x1a140d);
    scene.environment = R.scene.environment || null;
    scene.add(new T.HemisphereLight(0xfff2dd, 0x2a2018, 1.6));
    const key = new T.DirectionalLight(0xffffff, 2.6);
    key.position.set(2, 4, 3);
    scene.add(key);
    const rim = new T.DirectionalLight(0x9fb4ff, 1.2);
    rim.position.set(-3, 2, -3);
    scene.add(rim);
    const cam = new T.PerspectiveCamera(30, 1, 0.05, 100);
    const old = renderer.getSize(new T.Vector2());
    const pixelRatio = renderer.getPixelRatio();
    for (const kind of kinds) {
      let c = null;
      try {
        c = R.createModelFigure(kind);
      } catch (error) {
        miss.push(kind + ':' + error.message.slice(0, 60));
        continue;
      }
      if (!c) {
        miss.push(kind);
        continue;
      }
      c.root.rotation.y = 0.45;
      scene.add(c.root);
      for (let index = 0; index < 20; index++) {
        c.update(0.05, 0, false);
      }
      c.root.updateMatrixWorld(true);
      const B = new T.Box3().setFromObject(c.root, true);
      const s = B.getSize(new T.Vector3());
      const center = B.getCenter(new T.Vector3());
      const h = Math.max(s.y, s.x * 0.9, s.z * 0.6) * 1.12;
      const d = h / 2 / Math.tan((15 * Math.PI) / 180);
      cam.position.set(center.x + d * 0.08, center.y + h * 0.12, center.z + d);
      cam.lookAt(center.x, center.y, center.z);
      cam.updateProjectionMatrix();
      renderer.setPixelRatio(1);
      renderer.setSize(size, size, false);
      renderer.render(scene, cam);
      out[kind] = renderer.domElement.toDataURL('image/webp', 0.86);
      scene.remove(c.root);
    }
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(old.x, old.y, false);
    return { out, miss };
  }, kinds);
  for (const [key, value] of Object.entries(res.out)) {
    fs.writeFileSync(`${OUT}/${key}.webp`, Buffer.from(value.split(',')[1], 'base64'));
  }
  note('made', Object.keys(res.out).length);
  note('missing', res.miss.join(' '));
} catch (err) {
  notes.push('ERROR ' + err.message.split('\n')[0]);
} finally {
  await ctx.close();
}

console.log(notes.join('\n'));
console.log(errors.length ? 'errors: ' + errors.join(' | ') : 'no script errors');
