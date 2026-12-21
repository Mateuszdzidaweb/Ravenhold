// Tripo pipeline: text → 3D shape → texture → auto-rig → animations → raw GLBs in assets/raw/<id>/. A second supplier
// next to Meshy (tools/meshy.mjs), tried first on the archer's things. Same rules: shape first, show it, texture only
// what's approved; every task id is kept in assets/raw/<id>/tripo.json, so re-running never pays twice. Usage: node
// tools/tripo.mjs --balance (credits left; free)
// node tools/tripo.mjs --shape tbow_t3 ... (untextured shape: 10 credits each; saves shape.glb and preview.png)
//         node tools/tripo.mjs --retry tbow_t3           (forget a rejected shape so the next --shape makes a new one)
//         node tools/tripo.mjs --texture tbow_t3 ...     (approved: PBR texture, 10 credits standard; saves model.glb)
//         node tools/tripo.mjs --rig player_archer_t     (humanoid auto-rig, 25 credits; saves rigged.glb)
// node tools/tripo.mjs --anim player_archer_t (the manifest's animations, 10 credits each; saves anim_<name>.glb)
//         node tools/tripo.mjs --status <task id>
// Assets come from assets/manifest.tripo.json (MANIFEST=... for another list). Docs: developers.tripo3d.ai/en/docs.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const RAW = path.join(ROOT, 'assets/raw');
const API = 'https://openapi.tripo3d.ai/v3';
const LOG = path.join(ROOT, 'assets/tripo.md');
const MODELS = { shape: 'v3.1-20260211', texture: 'v3.5-20260815', rig: 'v3.0-20260909' };

function loadKey() {
  if (process.env.TRIPO_API_KEY) return process.env.TRIPO_API_KEY.trim();
  const env = path.join(ROOT, '.env');
  if (fs.existsSync(env)) {
    const m = fs.readFileSync(env, 'utf8').match(/^TRIPO_API_KEY\s*=\s*"?([^"\n]+)"?/m);
    if (m) return m[1].trim();
  }
  console.error('No TRIPO_API_KEY found (set it in the environment or in ravenhold/.env).');
  process.exit(1);
}

const KEY = loadKey();
const H = { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function req(method, url, body) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(API + url, { method, headers: H, body: body ? JSON.stringify(body) : undefined });
    const txt = await response.text();
    let j;
    try {
      j = JSON.parse(txt);
    } catch {
      j = txt;
    }
    if (response.status === 429 && attempt < 120) {
      if (attempt % 6 === 0) console.log('  (Tripo busy: waiting)');
      await sleep(10000);
      continue;
    }
    if (!response.ok || (j && j.code !== undefined && j.code !== 0)) {
      throw new Error(`${method} ${url} -> ${response.status}: ${typeof j === 'string' ? j : JSON.stringify(j)}`);
    }
    return j.data ?? j;
  }
}

// the URLs a task returns last five minutes: download as soon as it's done
async function wait(id, label) {
  let last = -1;
  while (true) {
    const t = await req('GET', `/tasks/${id}`);
    if (t.progress !== last) {
      process.stdout.write(`  ${label}: ${t.status} ${t.progress ?? ''}%\n`);
      last = t.progress;
    }
    if (t.status === 'success') return t;
    if (['failed', 'cancelled', 'banned', 'expired', 'unknown'].includes(t.status)) {
      throw new Error(`${label} ${t.status}: ${JSON.stringify(t)}`);
    }
    await sleep(5000);
  }
}

async function download(url, file) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('download failed ' + response.status);
  fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  console.log('  saved', path.relative(ROOT, file));
}

function log(line) {
  fs.appendFileSync(LOG, `- ${new Date().toISOString().slice(0, 16).replace('T', ' ')} ${line}\n`);
}
const spent = t => (t.credits_consumed != null ? ` (${t.credits_consumed} credits)` : '');

// ---- the asset list
const MANIFEST = process.env.MANIFEST || 'assets/manifest.tripo.json';
const MF = JSON.parse(fs.readFileSync(path.join(ROOT, MANIFEST), 'utf8'));

const ALL = [
  ...(MF.characters || []).map(character => ({ ...character, kind: 'character' })),
  ...(MF.weapons || []).map(weapon => ({ ...weapon, kind: 'weapon' })),
  ...(MF.props || []).map(a => ({ ...a, kind: 'prop' })),
];

const find = id => {
  const a = ALL.find(x => x.id === id);
  if (!a) throw new Error(`No asset "${id}" in ${MANIFEST}`);
  return a;
};

const stateOf = asset => {
  const dir = path.join(RAW, asset.id);
  fs.mkdirSync(dir, { recursive: true });
  const sf = path.join(dir, 'tripo.json');
  const st = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : {};
  return { dir, st, save: () => fs.writeFileSync(sf, JSON.stringify(st, null, 2)) };
};

// ---- steps
async function shape(asset) {
  const { dir, st, save } = stateOf(asset);
  const tag = `[${asset.id}]`;
  if (!st.shape) {
    const body = {
      prompt: `${asset.prompt}. ${MF.style || ''}`.slice(0, 1000),
      model: MODELS.shape,
      texture: false,
      pbr: false,
      export_uv: true,
      ...(asset.negative ? { negative_prompt: asset.negative.slice(0, 255) } : {}),
      ...(asset.seed ? { model_seed: asset.seed } : {}),
      ...(asset.lowpoly === false
        ? {}
        : {
            smart_low_poly: true,
            face_limit: Math.min(20000, Math.max(500, asset.polycount || (asset.kind === 'character' ? 20000 : 6000))),
          }),
    };
    st.shape = (await req('POST', '/generation/text-to-model', body)).task_id;
    st.shapeAt = Date.now();
    save();
    console.log(`${tag} shape task ${st.shape}`);
  }
  const t = await wait(st.shape, `${tag} shape`);
  if (t.output?.model_url) await download(t.output.model_url, path.join(dir, 'shape.glb'));
  if (t.output?.rendered_image_url) {
    await download(t.output.rendered_image_url, path.join(dir, 'preview.png'));
  }
  if (!st.shapeLogged) {
    log(`${asset.id}: shape ${st.shape}${spent(t)}`);
    st.shapeLogged = true;
    save();
  }
  console.log(`${tag} shape ready for review: assets/raw/${asset.id}/shape.glb (preview.png)`);
}

async function texture(asset) {
  const { dir, st, save } = stateOf(asset);
  const tag = `[${asset.id}]`;
  if (!st.shape) throw new Error(`${tag} no shape yet (run --shape first)`);
  if (!st.texture) {
    const body = {
      input: st.shape,
      model: MODELS.texture,
      texture_quality: asset.textureQuality || 'standard',
      pbr: true,
      delight: true,
      texture_prompt: { text: `${asset.texturePrompt || asset.prompt}. ${MF.style || ''}`.slice(0, 1000) },
      ...(asset.textureSeed ? { texture_seed: asset.textureSeed } : {}),
    };
    st.texture = (await req('POST', '/models/texture', body)).task_id;
    save();
    console.log(`${tag} texture task ${st.texture}`);
  }
  const t = await wait(st.texture, `${tag} texture`);
  if (t.output?.model_url) await download(t.output.model_url, path.join(dir, 'model.glb'));
  if (t.output?.rendered_image_url) {
    await download(t.output.rendered_image_url, path.join(dir, 'thumb.png'));
  }
  if (!st.textureLogged) {
    log(`${asset.id}: texture ${st.texture}${spent(t)}`);
    st.textureLogged = true;
    save();
  }
}

async function rig(asset) {
  const { dir, st, save } = stateOf(asset);
  const tag = `[${asset.id}]`;
  const src = st.texture || st.shape;
  if (!src) throw new Error(`${tag} nothing to rig yet`);
  if (!st.rig) {
    st.rig = (
      await req('POST', '/animations/rig', {
        input: src,
        model: MODELS.rig,
        rig_type: asset.rigType || 'biped',
        spec: 'mixamo',
        out_format: 'glb',
      })
    ).task_id;
    save();
    console.log(`${tag} rig task ${st.rig}`);
  }
  const t = await wait(st.rig, `${tag} rig`);
  if (t.output?.model_url) await download(t.output.model_url, path.join(dir, 'rigged.glb'));
  if (!st.rigLogged) {
    log(`${asset.id}: rig ${st.rig}${spent(t)}`);
    st.rigLogged = true;
    save();
  }
}

// animations: manifest entries "game=preset" (e.g. "shot=shoot" → preset:shoot saved as anim_shot.glb), up to 5 per
// task
async function anim(asset) {
  const { dir, st, save } = stateOf(asset);
  const tag = `[${asset.id}]`;
  if (!st.rig) throw new Error(`${tag} not rigged yet (run --rig first)`);
  const want = (asset.animations || []).map(animation => {
    const [game, preset] = animation.split('=');
    return { game, preset: preset.includes(':') ? preset : 'preset:' + preset };
  });
  st.anims ||= {};
  const todo = want.filter(a => !fs.existsSync(path.join(dir, `anim_${a.game}.glb`)));
  for (let index = 0; index < todo.length; index += 5) {
    const batch = todo.slice(index, index + 5);
    const key = batch.map(a => a.game).join('+');
    if (!st.anims[key]) {
      st.anims[key] = (
        await req('POST', '/animations/retarget', {
          input: st.rig,
          animations: batch.map(a => a.preset),
          out_format: 'glb',
          animate_in_place: true,
        })
      ).task_id;
      save();
      console.log(`${tag} animations ${key}: task ${st.anims[key]}`);
    }
    const t = await wait(st.anims[key], `${tag} animations ${key}`);
    // one file per animation when the task returns several; otherwise one file holding them all
    const urls = t.output?.model_urls || (t.output?.model_url ? [t.output.model_url] : []);
    for (let k = 0; k < urls.length; k++) {
      await download(
        urls[k],
        path.join(dir, urls.length === batch.length ? `anim_${batch[k].game}.glb` : `anim_${key}.glb`),
      );
    }
    log(`${asset.id}: animations ${key} ${st.anims[key]}${spent(t)}`);
  }
}

// ---- command line
const args = process.argv.slice(2);
const flag = args.find(a => a.startsWith('--')) || '--shape';
const ids = args.filter(a => !a.startsWith('--'));

try {
  if (flag === '--balance') {
    const b = await req('GET', '/account/balance');
    console.log(`Tripo credits: ${b.balance} (frozen in running tasks: ${b.frozen})`);
  } else if (flag === '--status') {
    for (const id of ids) {
      console.log(JSON.stringify(await req('GET', `/tasks/${id}`), null, 1));
    }
  } else if (flag === '--retry') {
    for (const id of ids) {
      const { st, save } = stateOf(find(id));
      const old = st.shape;
      delete st.shape;
      delete st.shapeLogged;
      delete st.texture;
      delete st.textureLogged;
      save();
      console.log(`[${id}] forgot shape ${old}; the next --shape makes a new one`);
    }
  } else {
    const list = ids.length ? ids.map(find) : ALL;
    for (const a of list) {
      if (flag === '--shape') {
        await shape(a);
      } else if (flag === '--texture') {
        await texture(a);
      } else if (flag === '--rig') {
        await rig(a);
      } else if (flag === '--anim') await anim(a);
      else throw new Error('unknown flag ' + flag);
    }
  }
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
