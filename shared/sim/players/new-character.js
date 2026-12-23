// A new character: level 1, in the town square, with the starting kit of their class.
import { genItem, SLOTS } from '../../items.js';
import { QUEST_VERSION } from '../../quests.js';
import { newRecord } from '../../records.js';
import { CLASSES } from '../../skills.js';
import { ZONES } from '../../world.js';
import { INV_SIZE } from '../character.js';
import { rnd } from '../maths.js';

const MAX_NAME = 18; // characters
const SPREAD = 1.5; // metres round the spawn point

const STARTING_KITS = {
  warrior: { weapon: 'sword1', offhand: 'shield', body: 'body', skill: 'heavy' },
  archer: { weapon: 'bow', body: 'a_body', skill: 'power' },
};

export const createStarterBody = cls => genItem(1, { base: STARTING_KITS[cls].body, rarity: 0 });

export function createCharacter(id, { name, look, cls: askedClass }) {
  const cls = CLASSES[askedClass] ? askedClass : 'warrior';
  const { spawn } = ZONES.town;
  const player = {
    id,
    kind: 'player',
    cls,
    name: tidyName(name),
    look: look | 0,
    level: 1,
    xp: 0,
    gold: 50,
    kills: 0,

    // where they are and what they are doing
    zone: 'town',
    x: spawn.x + rnd(-SPREAD, SPREAD),
    z: spawn.z + rnd(-SPREAD, SPREAD),
    rot: 0,
    path: [],
    state: 'idle',
    target: null,
    skill: null,
    skillPos: null,
    portal: null,
    pickup: null,
    repathT: 0,

    // fighting
    atkCd: 0,
    cds: {},
    buffs: [],
    hitQ: [],
    lastHurt: -99,
    deadT: 0,
    roll: null,
    rollCd: 0,
    leap: null,
    potCd: 0,
    pvp: false,
    emberN: 0, // what the unique items count
    oathN: 0,
    shroudT: 0,
    pilgrimT: 0,

    // quests and deeds
    quests: {},
    qstate: {},
    qv: QUEST_VERSION,
    flags: {},
    record: newRecord(),
    dry: 0, // kills since the last rare find

    // belongings
    inv: new Array(INV_SIZE).fill(null),
    equip: Object.fromEntries(SLOTS.map(slot => [slot, null])),
    mats: { scrap: 0, gstone: 0 }, // from salvaging: Iron Scrap and Golden Stones
    ptier: { hp_potion: 1, mp_potion: 1 }, // the biggest bottles they have bought from Mira
    vendor: [],

    // skills
    skills: {},
    bar: { rmb: null, k1: null, k2: null, k3: null, k4: null, k5: null },
    skillPts: 0,
    paths: {},
    mastery: [],
    passives: new Set(['root']),
    passivePts: 0,
    attrPick: {},

    dirty: true, // something in describeCharacter (shared/sim/snapshots.js) has changed
    play: { total: 0, days: {}, session: 0, last: 0 }, // seconds: `last` is the session before this one
    playMark: Date.now(),
  };
  giveStartingKit(player);
  return player;
}

function tidyName(name) {
  const tidy = typeof name === 'string' ? name.trim() : '';
  return (tidy || 'Stranger').slice(0, MAX_NAME);
}

function giveStartingKit(player) {
  const { weapon, offhand, skill } = STARTING_KITS[player.cls];
  player.equip.weapon = genItem(1, { base: weapon, rarity: 0 });
  if (offhand) player.equip.offhand = genItem(1, { base: offhand, rarity: 0 });
  player.equip.body = createStarterBody(player.cls);
  player.skills[skill] = 1;
  player.bar.rmb = skill;
}
