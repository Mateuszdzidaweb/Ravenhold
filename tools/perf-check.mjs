// Performance check: loads the game in a throwaway "Chrome for Testing" on the real GPU (never the player's own
// Chrome), plays it, and compares what it measures against the budgets in PERFORMANCE.md.
//   npm run perf                         (the game server must be running: npm run dev)
// npm run perf -- --class warrior (default: archer) --play 60 (seconds of play, default 60) --url
// http://localhost:5173/
// Writes assets/perf/last.json and appends a line to assets/perf/history.csv, so numbers can be compared over time.
// Safety: the test browser is killed if it ever uses more than 4 GB, and a GPU crash (lost WebGL context) is reported
// as a FAIL.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i > 0 ? process.argv[i + 1] : d;
};

const URL_ = arg('url', 'http://localhost:5173/');
const CLS = arg('class', 'archer');
const PLAY = +arg('play', 60);
const W = 1440;
const H = 900;

// ---- the budgets (keep in step with PERFORMANCE.md)
const BUDGET = {
  // GPU busy time per frame while playing at 60 fps (how hard the graphics chip works: heat, fans, battery)
  gpuAvgMs: 12,
  frameMs: 5, // cost of the heaviest frame (with the shadow redraw) drawn back to back at full speed; 5 ms leaves room
  // for a GPU three times slower than the M4 Pro to still make 60 fps (16.7 ms)
  heapMB: 450, // JavaScript memory in use (after a garbage collection)
  browserMB: 2500, // all of the test browser's processes
  geoGrowth: 40, // GPU geometries nothing in the scene uses any more, extra after a minute of play (more means a leak)
  texGrowth: 20, // textures nothing in the scene uses any more, extra after a minute of play
};

// ---- playwright: from this project, or the copy installed next to it
async function playwright() {
  for (const base of [ROOT, path.resolve(ROOT, '../playground')]) {
    try {
      const req = createRequire(path.join(base, 'package.json'));
      const m = await import(req.resolve('playwright'));
      return m.chromium ? m : m.default;
    } catch {}
  }
  console.error('Playwright is missing. Install it once with:  npm i -D playwright && npx playwright install chromium');
  process.exit(2);
}

const { chromium } = await playwright();

// ---- 4 GB guard on the test browser
const browserMB = () => {
  try {
    return (
      Math.round(
        execSync(
          "ps -axo rss,command | grep 'Chrome for Testing' | grep -v grep | awk '{s+=$1} END {print s}'",
        ).toString() / 1024,
      ) || 0
    );
  } catch {
    return 0;
  }
};

const guard = setInterval(() => {
  const mb = browserMB();
  if (mb > 4096) {
    console.error(`\nFAIL: the test browser passed 4 GB (${mb} MB); killed it.`);
    try {
      execSync("pkill -9 -f 'Chrome for Testing'");
    } catch {}
    process.exit(1);
  }
}, 500);

// kept between runs, so the same guest character is reused
const profile = path.join(os.tmpdir(), 'ravenhold-perf-profile');

const ctx = await chromium.launchPersistentContext(profile, {
  headless: true,
  channel: 'chromium',
  viewport: { width: W, height: H },
  args: [
    '--use-angle=metal',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--disable-domain-blocking-for-3d-apis',
    '--disable-gpu-process-crash-limit',
  ],
});

const page = ctx.pages()[0] || (await ctx.newPage());
const errors = [];
page.on('pageerror', e => errors.push(e.message.slice(0, 200)));

await page.addInitScript(() => {
  window.__perfLost = null;
  document.addEventListener(
    'webglcontextlost',
    () => {
      window.__perfLost ??= Math.round(performance.now());
    },
    true,
  );
});

const sleep = ms => new Promise(r => setTimeout(r, ms));
const t0 = Date.now();
await page.goto(URL_);

// play as a guest of the chosen class (reusing the one this profile made last time), through the landing pages
// (src/ui/landing.js)
await page.waitForFunction(
  () =>
    [...document.querySelectorAll('a, button')].some(element => /guest/i.test(element.textContent)) ||
    document.querySelector('#ldPlay'),
  null,
  { timeout: 30000 },
);

await page.evaluate(async cls => {
  const W = ms => new Promise(r => setTimeout(r, ms));
  const q = s => document.querySelector(s);
  [...document.querySelectorAll('a, button')].find(element => /guest/i.test(element.textContent))?.click();
  await W(1200);
  const opt = [...document.querySelectorAll('#ldPick option')].find(element =>
    element.textContent.startsWith('perf ' + cls),
  );
  if (opt) {
    q('#ldPick').value = opt.value;
    q('#ldPick').dispatchEvent(new Event('change'));
    await W(400);
    // the Play button waits for the models
    for (let index = 0; index < 300 && q('#ldPlay')?.disabled; index++) {
      await W(200);
    }
    setTimeout(() => q('#ldPlay').click(), 50);
    return;
  }
  // no such character yet: with none at all, the dashboard's Play button is the one that makes the first
  for (let index = 0; index < 300 && q('#ldPlay')?.disabled; index++) {
    await W(200);
  }
  (q('[data-go=new]') || q('#ldPlay'))?.click();
  for (let index = 0; index < 50 && !q('#ncName'); index++) {
    await W(100);
  }
  q('#ncName').value = 'perf ' + cls;
  q(`[data-cls=${cls}]`)?.click();
  await W(400);
  for (let index = 0; index < 300 && q('#ldNew button[type=submit]')?.disabled; index++) {
    await W(200);
  }
  setTimeout(() => q('#ldNew button[type=submit]').click(), 50);
}, CLS);

await page.waitForFunction(() => window.__rh?.me, null, { timeout: 60000 });
const loadSec = (Date.now() - t0) / 1000;

// the run starts in town: the guest is saved wherever the last run's minute of play left it, often in the wilds among
// ~150 creatures, which made the town numbers and the memory peak depend on the run before. On a server with test
// commands (RAVENHOLD_DEV=1) it's moved to the square; elsewhere the line below says where it started.
const startAt = await page.evaluate(() => {
  const me = window.__rh.me;
  return { x: Math.round(me.x), z: Math.round(me.z), town: me.x < 34.5 && Math.abs(me.z) < 34.5 };
});

if (!startAt.town) {
  await page.evaluate(() => window.__rh.net.send({ t: 'dev', c: 'tp', x: 2, z: 6 }));
  await sleep(3000);
}

await sleep(5000); // let the town settle (models, shaders)
// JavaScript memory is read after a forced garbage collection: the raw figure includes what loading left for the
// collector (models parsed and decoded, about 100 MB just after starting among the wilds' creatures, gone seconds
// later), so it measured when the collector last ran, not what the game holds. The raw peak is still shown.
const cdp = await ctx.newCDPSession(page);

const liveHeap = async () => {
  await cdp.send('HeapProfiler.collectGarbage');
  return page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1048576));
};

// GPU time per frame, from timer queries around the frame's render
const gpu = async (ms = 4000) =>
  page.evaluate(async ms => {
    const R = window.__rh;
    const gl = R.renderer.getContext();
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if (!ext) return null;
    if (R.gpuScale) {
      // the game times its own frames for the automatic resolution (src/render/gpu-scale.js): read those (every 4th
      // frame)
      R.gpuScale.log = [];
      await new Promise(r => setTimeout(r, ms));
      const t = R.gpuScale.log.sort((a, b) => a - b);
      R.gpuScale.log = null;
      if (!t.length) return null;
      const avg = t.reduce((a, b) => a + b, 0) / t.length;
      return {
        avg: +avg.toFixed(2),
        median: +t[t.length >> 1].toFixed(2),
        p95: +t[Math.floor(t.length * 0.95)].toFixed(2),
        fps: +((t.length * 4) / (ms / 1000)).toFixed(0),
        scale: R.gpuScale.k,
      };
    }
    const post = R.post;
    const orig = post.render.bind(post);
    const q = [];
    post.render = () => {
      const query = gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
      orig();
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      q.push(query);
    };
    await new Promise(r => setTimeout(r, ms));
    post.render = orig;
    await new Promise(r => setTimeout(r, 150));
    const t = [];
    for (const qq of q) {
      if (gl.getQueryParameter(qq, gl.QUERY_RESULT_AVAILABLE)) {
        t.push(gl.getQueryParameter(qq, gl.QUERY_RESULT) / 1e6);
      }
    }
    t.sort((a, b) => a - b);
    const avg = t.reduce((a, b) => a + b, 0) / t.length;
    return {
      avg: +avg.toFixed(2),
      median: +t[t.length >> 1].toFixed(2),
      p95: +t[Math.floor(t.length * 0.95)].toFixed(2),
      fps: +(q.length / (ms / 1000)).toFixed(0),
    };
  }, ms);

// cost of a frame at full speed: frames drawn back to back (the GPU timer above reads high at 60 fps, because the
// graphics chip slows its clock when it has spare time). Median of 5 runs of 30 frames, with and without the shadow
// redraw.
const bench = () =>
  page.evaluate(() => {
    const R = window.__rh;
    const gl = R.renderer.getContext();
    const shadowMap = R.renderer.shadowMap;
    const px = new Uint8Array(4);
    const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const run = shadow => {
      const r = [];
      for (let k = 0; k < 5; k++) {
        sync();
        const now = performance.now();
        for (let index = 0; index < 30; index++) {
          shadowMap.needsUpdate = shadow;
          R.post.render();
        }
        sync();
        r.push((performance.now() - now) / 30);
      }
      return +r.sort((a, b) => a - b)[2].toFixed(2);
    };
    return { shadow: run(true), plain: run(false) };
  });

// what the graphics card holds (renderer.info.memory) against what the scene and the model caches still refer to. A
// leak is a geometry or texture the renderer keeps that nothing uses any more: `unrefG`, `unrefT` = held minus those
// referenced *and* sent to the card (a texture is sent when first drawn: `__webglTexture` in renderer.properties; a
// geometry once WebGLGeometries listens for its dispose). What's left is the renderer's own working set (the
// post-processing targets and such, about 26 textures) plus anything leaked, so only its growth means anything. The raw
// counts are no measure of a leak: they rise with every creature in range (one bone-matrix texture and one hit box
// each, freed when it leaves) and with each kind of creature, prop or loot drawn for the first time (a warrior's slow
// melee progress kept meeting creatures for the whole minute). The caches (creature kinds, props, buildings, item and
// armour models) keep theirs on purpose.
const snap = () =>
  page.evaluate(() => {
    const R = window.__rh;
    const memory = R.renderer.info.memory;
    const properties = R.renderer.properties;
    let objs = 0;
    let skinned = 0;
    const refT = new Map();
    const refG = new Set();
    // by source, as the renderer counts; sent if any texture of it was
    const tx = t => {
      if (t?.isTexture) {
        const source = t.source || t;
        refT.set(source, refT.get(source) || !!(properties.has(t) && properties.get(t).__webglTexture));
      }
    };
    const see = o => {
      if (o.geometry) refG.add(o.geometry);
      if (o.isSkinnedMesh) tx(o.skeleton?.boneTexture);
      if (o.isLight && o.shadow?.map) tx(o.shadow.map.texture);
      for (const mt of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) {
        for (const key in mt) {
          if (mt[key]?.isTexture) tx(mt[key]);
        }
        if (mt.uniforms) {
          for (const key in mt.uniforms) {
            if (mt.uniforms[key]?.value?.isTexture) tx(mt.uniforms[key].value);
          }
        }
      }
    };
    R.scene.traverse(part => {
      objs++;
      if (part.isSkinnedMesh) skinned++;
      see(part);
    });
    for (const M of [...Object.values(R.MODELS?.characters || {}), ...Object.values(R.MODELS?.props || {})]) {
      M.gltf?.scene.traverse(see);
    }
    for (const object of [...Object.values(R.MODELS?.buildings || {}), ...(R.cachedItemModels?.() || [])]) {
      object.traverse(see);
    }
    tx(R.scene.background);
    tx(R.scene.environment);
    let sentT = 0;
    let sentG = 0;
    for (const u of refT.values()) {
      if (u) sentT++;
    }
    for (const g of refG) {
      if (g._listeners?.dispose?.length) sentG++;
    }
    return {
      heapMB: Math.round(performance.memory.usedJSHeapSize / 1048576),
      geos: memory.geometries,
      texs: memory.textures,
      unrefG: memory.geometries - sentG,
      unrefT: memory.textures - sentT,
      ents: R.ents.size,
      skinned,
      programs: R.renderer.info.programs.length,
      objects: objs,
      lost: window.__perfLost,
    };
  });

const town = { gpu: await gpu(), frame: await bench(), ...(await snap()), browserMB: browserMB() };
town.liveMB = await liveHeap();

// a minute of play: walk out of town and fight whatever is near
await page.evaluate(() => {
  const R = window.__rh;
  const pts = [
    [20, 3],
    [40, 4],
    [48, 8],
    [55, -10],
    [45, 15],
    [30, -5],
    [10, 10],
  ];
  let i = 0;
  window.__perfBot = setInterval(() => {
    const me = R.me;
    if (!me) return;
    const zone = R.ents.get(me.id)?.zone;
    const foe = [...R.ents.values()]
      .filter(entity => entity.d.k !== 'player' && entity.d.k !== 'escort' && entity.d.hp > 0 && entity.zone === zone)
      .sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
    if (foe && Math.hypot(foe.x - me.x, foe.z - me.z) < 14 && me.hp > me.mhp * 0.35) {
      R.net.send({ t: 'attack', id: foe.d.id });
    } else {
      const point = pts[i++ % pts.length];
      R.net.send({ t: 'move', x: point[0], z: point[1] });
    }
  }, 2500);
});

const series = [];

for (let s = 0; s < PLAY; s += 10) {
  await sleep(10000);
  const sn = { t: s + 10, ...(await snap()), browserMB: browserMB() };
  sn.liveMB = await liveHeap();
  series.push(sn);
}

const fight = { gpu: await gpu(), frame: await bench(), ...(await snap()), browserMB: browserMB() };
await page.evaluate(() => clearInterval(window.__perfBot));
clearInterval(guard);
await ctx.close();

// ---- verdict
// leak check from 30 s on, on what the renderer holds that the scene no longer uses (see snap): the hero's first steps
// out of town compile and send a lot; after that nothing finished should stay on the graphics card
const warm = series[Math.min(2, series.length - 1)];

const checks = [
  ['No GPU crash (WebGL context lost)', town.lost == null && fight.lost == null, town.lost ?? fight.lost ?? 'none'],
  [
    `GPU busy per frame at 60 fps, average ≤ ${BUDGET.gpuAvgMs} ms (town / fighting)`,
    Math.max(town.gpu?.avg ?? 99, fight.gpu?.avg ?? 99) <= BUDGET.gpuAvgMs,
    `${town.gpu?.avg} / ${fight.gpu?.avg} ms`,
  ],
  [
    `Heaviest frame at full speed ≤ ${BUDGET.frameMs} ms (town / fighting)`,
    Math.max(town.frame.shadow, fight.frame.shadow) <= BUDGET.frameMs,
    `${town.frame.shadow} / ${fight.frame.shadow} ms`,
  ],
  [
    `JavaScript memory ≤ ${BUDGET.heapMB} MB (in use, after garbage collection)`,
    Math.max(...series.map(sery => sery.liveMB), town.liveMB) <= BUDGET.heapMB,
    `${Math.max(...series.map(sery => sery.liveMB), town.liveMB)} MB (raw peak ${Math.max(
      ...series.map(sery => sery.heapMB),
      town.heapMB,
    )} MB)`,
  ],
  [
    `Test browser memory ≤ ${BUDGET.browserMB} MB`,
    Math.max(...series.map(sery => sery.browserMB), town.browserMB) <= BUDGET.browserMB,
    `${Math.max(...series.map(sery => sery.browserMB), town.browserMB)} MB`,
  ],
  [
    `No geometry leak (geometries nothing uses any more, growth ≤ ${BUDGET.geoGrowth} after warm-up)`,
    fight.unrefG - warm.unrefG <= BUDGET.geoGrowth,
    `${warm.unrefG} → ${fight.unrefG} (all geometries ${warm.geos} → ${fight.geos}, creatures in range ${warm.ents} → ${fight.ents})`,
  ],
  [
    `No texture leak (textures nothing uses any more, growth ≤ ${BUDGET.texGrowth} after warm-up)`,
    fight.unrefT - warm.unrefT <= BUDGET.texGrowth,
    `${warm.unrefT} → ${fight.unrefT} (all textures ${warm.texs} → ${fight.texs}, skinned figures ${warm.skinned} → ${fight.skinned})`,
  ],
  ['No script errors', !errors.length, errors.length ? errors.slice(0, 3).join(' | ') : 'none'],
];

console.log(
  `\nRavenhold performance check, ${new Date()
    .toISOString()
    .slice(0, 16)}, ${CLS}, ${W}x${H}, loaded in ${loadSec.toFixed(1)} s${
    startAt.town ? '' : `, started outside town at ${startAt.x}, ${startAt.z} (moved to the square)`
  }`,
);

console.log(
  `town:     frame at full speed ${town.frame.plain} ms (${town.frame.shadow} with shadow redraw); GPU busy at 60 fps ${town.gpu?.avg} ms avg (${town.gpu?.p95} p95), ${town.gpu?.fps} fps, ${town.programs} shaders, ${town.geos} geometries, ${town.texs} textures, ${town.objects} objects`,
);
console.log(
  `fighting: frame at full speed ${fight.frame.plain} ms (${fight.frame.shadow} with shadow redraw); GPU busy at 60 fps ${fight.gpu?.avg} ms avg (${fight.gpu?.p95} p95), ${fight.gpu?.fps} fps`,
);

console.log(
  'memory over play (s: JS heap in use / browser / geometries / textures / creatures in range):',
  series.map(sery => `${sery.t}s ${sery.liveMB}/${sery.browserMB}MB/${sery.geos}/${sery.texs}/${sery.ents}`).join('  '),
);

let ok = true;

for (const [name, pass, value] of checks) {
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}: ${value}`);
  ok &&= pass;
}

console.log(ok ? '\nAll within budget.' : '\nOVER BUDGET: see PERFORMANCE.md before adding this.');

const out = path.join(ROOT, 'assets/perf');
fs.mkdirSync(out, { recursive: true });

fs.writeFileSync(
  path.join(out, 'last.json'),
  JSON.stringify(
    { when: new Date().toISOString(), cls: CLS, size: [W, H], loadSec, town, fight, series, checks, ok },
    null,
    1,
  ),
);

const hist = path.join(out, 'history.csv');

if (!fs.existsSync(hist)) {
  fs.writeFileSync(
    hist,
    'when,class,ok,town_gpu_avg_ms,town_gpu_p95_ms,fight_gpu_avg_ms,fight_gpu_p95_ms,town_frame_ms,town_frame_shadow_ms,fight_frame_shadow_ms,heap_mb,browser_mb,geos_start,geos_end,load_s\n',
  );
}

fs.appendFileSync(
  hist,
  [
    new Date().toISOString(),
    CLS,
    ok,
    town.gpu?.avg,
    town.gpu?.p95,
    fight.gpu?.avg,
    fight.gpu?.p95,
    town.frame.plain,
    town.frame.shadow,
    fight.frame.shadow,
    Math.max(...series.map(sery => sery.liveMB)),
    Math.max(...series.map(sery => sery.browserMB)),
    warm.geos,
    fight.geos,
    loadSec.toFixed(1),
  ].join(',') + '\n',
);

process.exit(ok ? 0 : 1);
