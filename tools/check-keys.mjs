// npm run check:keys — the skill and potion keys (src/ui/key-bindings.js): the defaults, changing them, every clash
// refused, what is loaded from an older or damaged save, and that no key handled in src/main.js is missing from the
// taken keys.
import { readFile } from 'node:fs/promises';

const STORAGE_NAME = 'rh-skillkeys';
const DEFAULTS = '1 2 3 4 5 Q E';
let failedCount = 0;
let copyNumber = 0;

function check(passed, what, details = '') {
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${what}${details && !passed ? `  (${details})` : ''}`);
  if (!passed) failedCount++;
}

function fakeStorage(savedText) {
  const items = new Map(savedText === undefined ? [] : [[STORAGE_NAME, savedText]]);
  return {
    getItem: name => items.get(name) ?? null,
    setItem: (name, value) => items.set(name, value),
  };
}

// A fresh copy of the module, as after loading the page with this text saved.
async function loadWith(savedText, storage = fakeStorage(savedText)) {
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  const keys = await import(`../src/ui/key-bindings.js?copy=${copyNumber++}`);
  const slots = keys.KEY_SLOTS.map(slot => slot.id);
  return { ...keys, storage, slots, labels: () => slots.map(keys.slotKeyLabel).join(' ') };
}

async function checkDefaults() {
  const keys = await loadWith();
  check(keys.labels() === DEFAULTS, 'the defaults are 1 to 5, Q and E', keys.labels());
  check(keys.skillKeysSummary() === '1–5', 'the help line shows 1–5');
  check(keys.slotForKey({ key: '3' }) === 'k3', '3 casts slot 3');
  check(keys.slotForKey({ key: 'q' }) === 'q' && keys.slotForKey({ key: 'E' }) === 'e', 'Q and E drink the potions');
  check(
    keys.KEY_SLOTS.every(slot => !keys.GAME_KEYS.has(slot.defaultKey)),
    'no default is a key with a fixed use',
  );
}

async function checkBinding() {
  const keys = await loadWith();
  let changes = 0;
  keys.onKeysChange(() => {
    changes++;
  });

  check(keys.bindKey('k2', 'R') === '' && changes === 1, 'a free key is accepted and announced once');
  check(keys.slotForKey({ key: 'r' }) === 'k2' && keys.slotForKey({ key: 'R' }) === 'k2', 'R works in both cases');
  check(keys.slotForKey({ key: '2' }) === undefined, 'the old key no longer casts');
  check(
    keys.slotForKey({ key: 'r', ctrlKey: true }) === undefined &&
      keys.slotForKey({ key: 'r', metaKey: true }) === undefined,
    'Ctrl+R and Cmd+R stay with the browser',
  );
  check(keys.bindKey('k2', 'r') === '', 'a slot may be given the key it already has');
  check(keys.bindKey('k5', '2') === '', 'a key that was given up can be used by another slot');
  check(keys.skillKeysSummary() === '1 R 3 4 2', 'the help line lists changed keys', keys.skillKeysSummary());

  check(keys.bindKey('q', 'x') === '' && keys.slotForKey({ key: 'x' }) === 'q', 'the healing potion takes another key');
  check(keys.slotForKey({ key: 'q' }) === undefined, 'Q no longer drinks it');
  check(keys.bindKey('k1', 'q') === '' && keys.slotForKey({ key: 'q' }) === 'k1', 'a skill can have Q once it is free');
  check(
    /Q is already used for skill slot 1/.test(keys.bindKey('q', 'q')),
    'the potion cannot take Q back from the skill',
  );

  const afterReload = await loadWith(undefined, keys.storage);
  check(afterReload.labels() === 'Q R 3 4 2 X E', 'changed keys are there after a reload', afterReload.labels());
  afterReload.resetKeys();
  check(afterReload.labels() === DEFAULTS, 'reset brings back the defaults');
}

async function checkRefusals() {
  const keys = await loadWith();
  const { slots } = keys;
  const takenKeys = [...keys.GAME_KEYS.keys()].flatMap(key => (key.length === 1 ? [key, key.toUpperCase()] : [key]));
  const accepted = takenKeys.filter(key => slots.some(slot => !keys.bindKey(slot, key)));
  check(accepted.length === 0, 'no slot accepts a key the game uses', accepted.join(' '));

  const shared = slots.flatMap(slot =>
    slots.filter(other => other !== slot).filter(other => !keys.bindKey(slot, keys.slotKeyLabel(other))),
  );
  check(shared.length === 0, "no slot accepts another slot's key", shared.join(' '));

  const named = ['Tab', 'F5', 'Dead', 'ArrowUp', 'Backspace'].filter(key => !keys.bindKey('k1', key));
  check(named.length === 0, 'keys that type nothing are refused', named.join(' '));
  check(keys.labels() === DEFAULTS, 'a refused key changes nothing', keys.labels());
  check(/Q is already used for the healing potion/.test(keys.bindKey('k1', 'q')), 'the refusal says what uses the key');
}

async function checkSaves() {
  const good = { k1: 'r', k2: '2', k3: 'x', k4: '<', k5: '5' };
  check(
    (await loadWith(JSON.stringify(good))).labels() === 'R 2 X < 5 Q E',
    'a save from before the potion keys keeps its skill keys',
  );
  const withPotions = { ...good, q: 'v', e: 'q' };
  check(
    (await loadWith(JSON.stringify(withPotions))).labels() === 'R 2 X < 5 V Q',
    'a save with potion keys is loaded',
  );

  const badSaves = {
    'text that is not JSON': '{oops',
    'nothing in it': 'null',
    'the same key twice': JSON.stringify({ ...good, k2: 'r' }),
    'a key with a fixed use': JSON.stringify({ ...good, k2: 'm' }),
    "a skill on the mana potion's key": JSON.stringify({ ...good, k2: 'e' }),
    'a number for a key': JSON.stringify({ ...good, k2: 2 }),
    'an empty key': JSON.stringify({ ...good, k2: '' }),
  };
  for (const [what, text] of Object.entries(badSaves)) {
    const keys = await loadWith(text);
    check(keys.labels() === DEFAULTS, `a save with ${what} falls back to the defaults`, keys.labels());
  }

  const blocked = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  const keys = await loadWith(undefined, blocked);
  check(keys.bindKey('k1', 'r') === '' && keys.slotForKey({ key: 'r' }) === 'k1', 'keys work when storage is blocked');
}

async function checkGameKeysAreListed() {
  const source = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  const start = source.indexOf("addEventListener('keydown', event => {");
  const handler = source.slice(start, source.indexOf('\n});', start));
  const handled = new Set(
    [...handler.matchAll(/event\.key === '([^']+)'/g)].map(([, key]) => (key.length === 1 ? key.toLowerCase() : key)),
  );
  handled.delete('n'); // day and dusk, only in themes without the day and night cycle or these settings

  const { GAME_KEYS } = await loadWith();
  const missing = [...handled].filter(key => !GAME_KEYS.has(key));
  check(handled.size >= 10, 'the key handler in src/main.js was found', `${handled.size} keys`);
  check(missing.length === 0, 'every key in src/main.js is listed as taken', missing.join(' '));
}

await checkDefaults();
await checkBinding();
await checkRefusals();
await checkSaves();
await checkGameKeysAreListed();
console.log(failedCount ? `\n${failedCount} failed` : '\nall key checks pass');
if (failedCount) process.exitCode = 1;
