// Meshy pipeline: text → 3D (preview + PBR refine) → auto-rig → animations → raw GLBs in assets/raw/<id>/
// Resumable: every task id is stored in assets/raw/<id>/state.json, so re-running never pays twice.
// Usage:  node tools/meshy.mjs [id ...]        (default: everything in assets/manifest.json)
//         MANIFEST=assets/manifest.month1.json node tools/meshy.mjs [id ...]   (another asset list)
//         node tools/meshy.mjs --library walk  (search the animation library)
// Shape-first, to avoid paying for textures on models we throw away:
//         node tools/meshy.mjs --balance               (credits left; free)
//         node tools/meshy.mjs --preview wolf bear     (untextured shape only: 20 credits each, 5 on meshy-6-lite)
//         node tools/meshy.mjs --retry wolf            (forget a rejected shape so the next --preview makes a new one)
// node tools/meshy.mjs --refine wolf (approved: textures, +10; humanoids also skeleton +5 and animations +3 each)
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const RAW = path.join(ROOT, 'assets/raw');
const API = 'https://api.meshy.ai/openapi';

function loadKey() {
  if (process.env.MESHY_API_KEY) return process.env.MESHY_API_KEY.trim();
  const env = path.join(ROOT, '.env');
  if (fs.existsSync(env)) {
    const m = fs.readFileSync(env, 'utf8').match(/^MESHY_API_KEY\s*=\s*"?([^"\n]+)"?/m);
    if (m) return m[1].trim();
  }
  console.error('No MESHY_API_KEY found (set it in the environment or in ravenhold/.env).');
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
    // plan allows limited queued tasks / rate limit: wait and retry (up to ~20 min)
    if (response.status === 429 && attempt < 120) {
      if (attempt % 6 === 0) {
        console.log(`  (Meshy busy: ${String(j.message || j).slice(0, 60)} — waiting)`);
      }
      await sleep(10000);
      continue;
    }
    if (!response.ok) {
      throw new Error(`${method} ${url} -> ${response.status}: ${typeof j === 'string' ? j : JSON.stringify(j)}`);
    }
    return j;
  }
}

async function wait(kind, id, label) {
  let last = -1;
  while (true) {
    const t = await req('GET', `${kind}/${id}`);
    if (t.progress !== last) {
      process.stdout.write(`  ${label}: ${t.status} ${t.progress ?? ''}%\n`);
      last = t.progress;
    }
    if (t.status === 'SUCCEEDED') return t;
    if (['FAILED', 'CANCELED', 'EXPIRED'].includes(t.status)) {
      throw new Error(`${label} ${t.status}: ${JSON.stringify(t.task_error)}`);
    }
    await sleep(6000);
  }
}

async function download(url, file) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('download failed ' + response.status);
  fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  console.log('  saved', path.relative(ROOT, file));
}

// ---- animation library lookup
let LIB = null;

async function library(search) {
  const j = await req('GET', `/v1/animations/library${search ? '?search=' + encodeURIComponent(search) : ''}`);
  return Array.isArray(j) ? j : j.result || j.data || j.items || [];
}

const ANIM_SEARCH = {
  idle: ['idle'],
  walk: ['walking', 'walk'],
  run: ['running', 'run'],
  attack: ['sword', 'slash', 'attack'],
  hit: ['hit reaction', 'hit', 'damage'],
  death: ['dying', 'death', 'die'],
};

async function resolveActions(names) {
  const cache = path.join(RAW, 'actions.json');
  LIB = LIB || (fs.existsSync(cache) ? JSON.parse(fs.readFileSync(cache, 'utf8')) : {});
  const ids = [];
  for (const name of names) {
    // 'game=id' picks an exact library animation (e.g. 'shot=224')
    const eq = /^(\w+)=(\d+)$/.exec(name);
    if (eq) {
      const id = +eq[2];
      let item = Object.values(LIB).find(v => v.id === id && v.key);
      if (!item) {
        const all = await library('');
        const x = all.find(i => (i.action_id ?? i.id) === id);
        if (!x) throw new Error('No library animation #' + id);
        item = { id, name: x.name, key: x.key };
        LIB['#' + id] = item;
        fs.writeFileSync(cache, JSON.stringify(LIB, null, 2));
      }
      console.log(`  anim ${eq[1]} -> #${id} ${item.name}`);
      ids.push(id);
      continue;
    }
    if (LIB[name] == null) {
      for (const q of ANIM_SEARCH[name] || [name]) {
        const items = await library(q);
        const item = items.find(i => /sword|1h|one.?hand/i.test(JSON.stringify(i)) && name === 'attack') || items[0];
        if (item) {
          LIB[name] = { id: item.action_id ?? item.id, name: item.name || item.key };
          break;
        }
      }
      if (LIB[name] == null) throw new Error('No library animation for ' + name);
      fs.writeFileSync(cache, JSON.stringify(LIB, null, 2));
    }
    console.log(`  anim ${name} -> #${LIB[name].id} ${LIB[name].name}`);
    ids.push(LIB[name].id);
  }
  return ids;
}

// ---- one asset
async function build(asset, kind, style) {
  const dir = path.join(RAW, asset.id);
  fs.mkdirSync(dir, { recursive: true });
  const sf = path.join(dir, 'state.json');
  const st = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : {};
  const save = () => fs.writeFileSync(sf, JSON.stringify(st, null, 2));
  const tag = `[${asset.id}]`;
  const isChar = kind === 'character';

  // re-texture (asset.retexture: another asset's id): the same shape with a new texture, from asset.texturePrompt
  // and/or a style picture (asset.textureImage). Keeps the geometry and UVs, so a fitted piece stays fitted. 10
  // credits.
  if (asset.retexture) {
    const src = JSON.parse(fs.readFileSync(path.join(RAW, asset.retexture, 'state.json'), 'utf8'));
    if (!st.retex) {
      st.retex = (
        await req('POST', '/v1/retexture', {
          input_task_id: src.refine || src.image,
          ai_model: 'meshy-6',
          enable_original_uv: true,
          enable_pbr: true,
          ...(asset.texturePrompt ? { text_style_prompt: asset.texturePrompt.slice(0, 600) } : {}),
          ...(asset.textureImage
            ? {
                image_style_url:
                  'data:image/png;base64,' + fs.readFileSync(path.resolve(ROOT, asset.textureImage)).toString('base64'),
              }
            : {}),
        })
      ).result;
      save();
    }
    const t = await wait('/v1/retexture', st.retex, `${tag} retexture`);
    const meshFile = path.join(dir, 'model.glb');
    if (!fs.existsSync(meshFile)) await download(t.model_urls.glb, meshFile);
    if (t.thumbnail_url && !fs.existsSync(path.join(dir, 'thumb.png'))) {
      await download(t.thumbnail_url, path.join(dir, 'thumb.png'));
    }
    return;
  }
  // image → 3D (asset.image: a picture of the object; used for pieces drawn as item icons). One step, textured.
  if (asset.image) {
    const dataUri = 'data:image/png;base64,' + fs.readFileSync(path.resolve(ROOT, asset.image)).toString('base64');
    if (!st.image) {
      st.image = (
        await req('POST', '/v1/image-to-3d', {
          image_url: dataUri,
          ai_model: asset.model || 'meshy-6',
          should_remesh: true,
          topology: 'triangle',
          target_polycount: asset.polycount || 6000,
          should_texture: true,
          enable_pbr: true,
        })
      ).result;
      save();
    }
    const im = await wait('/v1/image-to-3d', st.image, `${tag} image→3D`);
    const meshFile = path.join(dir, 'model.glb');
    if (!fs.existsSync(meshFile)) await download(im.model_urls.glb, meshFile);
    if (im.thumbnail_url && !fs.existsSync(path.join(dir, 'thumb.png'))) {
      await download(im.thumbnail_url, path.join(dir, 'thumb.png'));
    }
    return;
  }
  if (!st.preview) {
    st.preview = (
      await req('POST', '/v2/text-to-3d', {
        mode: 'preview',
        prompt: `${asset.prompt}. ${style}`.slice(0, 800),
        ai_model: asset.model || 'meshy-6', // 'meshy-6-lite' costs 5 instead of 20 credits per preview (small clutter)
        should_remesh: true,
        topology: 'triangle',
        target_polycount: asset.polycount || (isChar ? 20000 : kind === 'creature' ? 14000 : 6000),
        ...(isChar ? { pose_mode: 'a-pose' } : {}),
        origin_at: 'bottom',
      })
    ).result;
    save();
  }
  // a step whose file is already here isn't asked about again: Meshy deletes tasks after about a week, and asking about
  // a deleted one stopped the whole run
  const pvFile = path.join(dir, 'preview.glb');
  if (!fs.existsSync(pvFile) || (PREVIEW_ONLY && !fs.existsSync(path.join(dir, 'preview_thumb.png')))) {
    const pv = await wait('/v2/text-to-3d', st.preview, `${tag} mesh`);
    if (!fs.existsSync(pvFile) && pv.model_urls?.glb) await download(pv.model_urls.glb, pvFile);
    if (pv.thumbnail_url && !fs.existsSync(path.join(dir, 'preview_thumb.png'))) {
      await download(pv.thumbnail_url, path.join(dir, 'preview_thumb.png'));
    }
  }
  if (PREVIEW_ONLY) {
    console.log(`${tag} shape ready for review: assets/raw/${asset.id}/preview.glb`);
    return;
  }
  if (APPROVAL && !st.approved) {
    console.log(`${tag} not refined: shape not approved yet (use --refine ${asset.id})`);
    return;
  }
  if (!st.refine) {
    st.refine = (
      await req('POST', '/v2/text-to-3d', {
        mode: 'refine',
        preview_task_id: st.preview,
        enable_pbr: true,
        texture_resolution: '2k',
        ...(asset.textureImage
          ? {
              texture_image_url:
                'data:image/png;base64,' + fs.readFileSync(path.resolve(ROOT, asset.textureImage)).toString('base64'),
            }
          : {}),
        ...((asset.model || 'meshy-6') === 'meshy-6' ? { remove_lighting: true } : {}),
      })
    ).result;
    save();
  }
  const meshFile = path.join(dir, 'model.glb');
  if (!fs.existsSync(meshFile)) {
    const ref = await wait('/v2/text-to-3d', st.refine, `${tag} texture`);
    await download(ref.model_urls.glb, meshFile);
    if (ref.thumbnail_url && !fs.existsSync(path.join(dir, 'thumb.png'))) {
      await download(ref.thumbnail_url, path.join(dir, 'thumb.png'));
    }
  }
  if (!isChar) return;

  if (!st.rig) {
    st.rig = (await req('POST', '/v1/rigging', { input_task_id: st.refine, height_meters: asset.height })).result;
    save();
  }
  const rigFile = path.join(dir, 'rigged.glb');
  if (!fs.existsSync(rigFile)) {
    const rig = await wait('/v1/rigging', st.rig, `${tag} rig`);
    await download(rig.result.rigged_character_glb_url, rigFile);
  }

  const ids = await resolveActions(asset.animations);
  // Meshy takes at most 10 actions per request: batch them -> animated.glb, animated_2.glb, ... Each batch's clips are
  // kept in state.batches, so batches ordered on earlier runs are reused as they are, and clips added to the manifest
  // since go into new batches after them: adding a clip costs only that clip (3 credits), never a redo of the old ones.
  // (the batches used to be worked out again from state.clips in tens, which went wrong from the second addition on:
  // the third batch, the Frost clips, would have been taken for a batch of new clips. A state with batches but no
  // state.batches must have it written in by hand first.)
  const chunk = list => {
    const out = [];
    for (let index = 0; index < list.length; index += 10) {
      out.push(list.slice(index, index + 10));
    }
    return out;
  };
  if (!st.batches && st.anim?.length) {
    const legacy = chunk(st.clips || []);
    if (legacy.length !== [].concat(st.anim).length) {
      throw new Error(
        `${tag}: ${[].concat(st.anim).length} animation batches but no state.batches: write in which clips each holds`,
      );
    }
    st.batches = legacy;
  }
  const known = st.batches || [];
  const have = new Set(known.flat());
  const fresh = asset.animations.filter(animation => !have.has(animation));
  const idOf = c => ids[asset.animations.indexOf(c)];
  if (fresh.length && known.length) console.log(`${tag} new clips: ${fresh.join(', ')}`);
  st.batches = [...known, ...chunk(fresh)];
  st.clips = st.batches.flat();
  save();
  const batches = st.batches.map(batch => batch.map(idOf));
  if (st.anim && !Array.isArray(st.anim)) st.anim = [st.anim];
  st.anim ||= [];
  for (let b = 0; b < batches.length; b++) {
    const animFile = path.join(dir, b ? `animated_${b + 1}.glb` : 'animated.glb');
    if (fs.existsSync(animFile)) continue;
    if (!st.anim[b]) {
      st.anim[b] = (
        await req('POST', '/v1/animations', {
          rig_task_id: st.rig,
          action_ids: batches[b],
          post_process: { operation_type: 'change_fps', fps: 30 },
        })
      ).result;
      save();
    }
    const an = await wait('/v1/animations', st.anim[b], `${tag} animations ${b + 1}/${batches.length}`);
    const url = an.result?.animation_glb_url || an.animation_glb_url;
    await download(url, animFile);
  }
}

// ---- main
let args = process.argv.slice(2);

if (args[0] === '--library') {
  console.log(JSON.stringify((await library(args[1])).slice(0, 25), null, 1));
  process.exit(0);
}

// --rerig <id>: rig a character again from its textured model (assets/raw/<id>/model.glb), when Meshy has deleted the
// old rig
// task and new animations are wanted (they're made on a rig task). 5 credits. The new rig's file is rigged_2.glb (the
// old rigged.glb stays, the game's skeleton came from it); new animation batches are then made on the new rig.
if (args[0] === '--rerig') {
  for (const id of args.slice(1)) {
    const man0 = JSON.parse(
      fs.readFileSync(path.resolve(ROOT, process.env.MANIFEST || 'assets/manifest.json'), 'utf8'),
    );
    const asset = man0.characters.find(character => character.id === id);
    const dir = path.join(RAW, id);
    const sf = path.join(dir, 'state.json');
    const st = JSON.parse(fs.readFileSync(sf, 'utf8'));
    const save = () => fs.writeFileSync(sf, JSON.stringify(st, null, 2));
    if (!st.rigNew) {
      st.rigOld = st.rigOld || st.rig;
      const uri =
        'data:application/octet-stream;base64,' + fs.readFileSync(path.join(dir, 'model.glb')).toString('base64');
      st.rigNew = (await req('POST', '/v1/rigging', { model_url: uri, height_meters: asset.height })).result;
      st.rig = st.rigNew;
      save();
    }
    const rig = await wait('/v1/rigging', st.rigNew, `[${id}] new rig`);
    const f = path.join(dir, 'rigged_2.glb');
    if (!fs.existsSync(f)) await download(rig.result.rigged_character_glb_url, f);
    console.log(`[${id}] rigged again: ${f}`);
  }
  process.exit(0);
}

if (args[0] === '--balance') {
  const b = await req('GET', '/v1/balance');
  console.log('Meshy credits:', b.balance ?? JSON.stringify(b));
  process.exit(0);
}

if (args[0] === '--retry') {
  // keep a record of the rejected attempt, then clear it
  for (const id of args.slice(1)) {
    const sf = path.join(RAW, id, 'state.json');
    if (!fs.existsSync(sf)) continue;
    const st = JSON.parse(fs.readFileSync(sf, 'utf8'));
    st.rejected = [...(st.rejected || []), st.preview].filter(Boolean);
    delete st.preview;
    delete st.refine;
    delete st.approved;
    for (const f of ['preview.glb', 'preview_thumb.png', 'model.glb', 'thumb.png']) {
      fs.rmSync(path.join(RAW, id, f), { force: true });
    }
    fs.writeFileSync(sf, JSON.stringify(st, null, 2));
    console.log(`${id}: previous shape set aside (${st.rejected.length} rejected so far)`);
  }
  process.exit(0);
}

const PREVIEW_ONLY = args[0] === '--preview';
const REFINE = args[0] === '--refine';
const APPROVAL = PREVIEW_ONLY || REFINE || process.env.APPROVAL === '1';
if (PREVIEW_ONLY || REFINE) args = args.slice(1);

if (REFINE) {
  for (const id of args) {
    const sf = path.join(RAW, id, 'state.json');
    if (fs.existsSync(sf)) {
      const st = JSON.parse(fs.readFileSync(sf, 'utf8'));
      st.approved = true;
      fs.writeFileSync(sf, JSON.stringify(st, null, 2));
    }
  }
}

// MANIFEST=assets/manifest.month1.json to use another list
const man = JSON.parse(fs.readFileSync(path.resolve(ROOT, process.env.MANIFEST || 'assets/manifest.json'), 'utf8'));

// creatures (wolves, bears): Meshy makes the textured model only; its auto-rig is humanoid-only, so the
// skeleton and animations are done in Blender
const all = [
  ...man.characters.map(character => [character, 'character']),
  ...(man.creatures || []).map(creature => [creature, 'creature']),
  ...man.props.map(a => [a, 'prop']),
  ...(man.weapons || []).map(weapon => [weapon, 'prop']),
  ...(man.archerArmour || []).map(a => [a, 'prop']),
  ...(man.warriorArmour || []).map(a => [a, 'prop']),
].filter(([a]) => !args.length || args.includes(a.id));

fs.mkdirSync(RAW, { recursive: true });

// one at a time: cheaper plans only allow a single queued task
for (const [a, k] of all) {
  try {
    await build(a, k, k === 'creature' && man.creatureStyle ? man.creatureStyle : man.style);
    console.log(`${a.id}: OK`);
  } catch (error) {
    console.log(`${a.id}: FAILED — ${error.message}`);
  }
}
