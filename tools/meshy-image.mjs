// Meshy pictures: text-to-image and image-to-image, for 2D art such as the landing pages' backgrounds. Costs 3-12
// credits a picture (docs.meshy.ai/en/api/pricing); every task id is logged to assets/meshy-images.json so a picture is
// never paid for twice.
// Usage:  node tools/meshy-image.mjs --name hero_wide --model nano-banana-pro --aspect 16:9 [--ref a.png ...] "prompt"
// --ref (up to 5) makes it image-to-image: the pictures guide composition and style. Saves
// assets/raw/_images/<name>_<n>.png
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const API = 'https://api.meshy.ai/openapi/v1';
const OUT = path.join(ROOT, 'assets/raw/_images');
const LOG = path.join(ROOT, 'assets/meshy-images.json');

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

const H = { Authorization: `Bearer ${loadKey()}`, 'Content-Type': 'application/json' };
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
    if (response.status === 429 && attempt < 60) {
      await sleep(10000);
      continue;
    }
    if (!response.ok) {
      throw new Error(`${method} ${url} -> ${response.status}: ${typeof j === 'string' ? j : JSON.stringify(j)}`);
    }
    return j;
  }
}

const args = process.argv.slice(2);

const opt = (k, d) => {
  const i = args.indexOf('--' + k);
  return i >= 0 ? args[i + 1] : d;
};

const refs = args.flatMap((a, index) => (a === '--ref' ? [args[index + 1]] : []));
const prompt = args.filter((a, index) => !a.startsWith('--') && !args[index - 1]?.startsWith('--')).join(' ');
const name = opt('name', 'image');
const model = opt('model', 'nano-banana-2');
const aspect = opt('aspect', '16:9');

if (!prompt) {
  console.error('No prompt.');
  process.exit(1);
}

const mime = f =>
  ({ '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }[
    path.extname(f).toLowerCase()
  ]);

const kind = refs.length ? 'image-to-image' : 'text-to-image';

const body = {
  ai_model: model,
  prompt,
  aspect_ratio: aspect,
  ...(refs.length
    ? { reference_image_urls: refs.map(ref => `data:${mime(ref)};base64,${fs.readFileSync(ref).toString('base64')}`) }
    : {}),
};

try {
  const id = (await req('POST', '/' + kind, body)).result;
  const log = fs.existsSync(LOG) ? JSON.parse(fs.readFileSync(LOG, 'utf8')) : [];
  log.push({
    name,
    kind,
    model,
    aspect,
    prompt,
    refs: refs.map(ref => path.basename(ref)),
    id,
    at: new Date().toISOString(),
  });
  fs.writeFileSync(LOG, JSON.stringify(log, null, 1));
  console.log(`${kind} task ${id} (${model})`);
  let t;
  let last = -1;
  while (true) {
    t = await req('GET', `/${kind}/${id}`);
    if (t.progress !== last) {
      console.log(`  ${t.status} ${t.progress ?? ''}%`);
      last = t.progress;
    }
    if (t.status === 'SUCCEEDED') break;
    if (['FAILED', 'CANCELED'].includes(t.status)) {
      throw new Error(`${t.status}: ${JSON.stringify(t.task_error)}`);
    }
    await sleep(4000);
  }
  fs.mkdirSync(OUT, { recursive: true });
  for (const [index, image_url] of (t.image_urls || []).entries()) {
    const response = await fetch(image_url);
    const f = path.join(OUT, `${name}_${index + 1}.png`);
    fs.writeFileSync(f, Buffer.from(await response.arrayBuffer()));
    console.log('  saved', path.relative(ROOT, f));
  }
  const e = log.find(x => x.id === id);
  e.credits = t.consumed_credits;
  fs.writeFileSync(LOG, JSON.stringify(log, null, 1));
  console.log(`  credits: ${t.consumed_credits}`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
