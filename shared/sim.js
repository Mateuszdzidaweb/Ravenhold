// Authoritative game simulation. Runs on the Node server (multiplayer) or in the
// browser as an offline fallback — the client never decides outcomes itself.
import { ZONES, PORTALS, ENEMY_SPAWNS, VENDORS, STASH, DAY, DECOR, CHEST_SPOTS, buildGrid, CELL, AGENT_RADIUS } from './world.js';
import { gateCovers, GATE_HINT } from './glacier.js';
import { RIFT } from './rift.js';
import { CHEST, CHEST_RULES, chestLoot } from './chests.js';
import { QUESTS, ACT1, QUEST_NPCS, questState, stepOf, stepGoal, questRewardItem } from './quests.js';
import { findPath, walkable, toCell, nearestFree, cellCenter, lineOfSight } from './path.js';
import { CAVE, baseZone, DUNGEONS, dungeonOf } from './dungeon.js';
import { BELT, beltCap, POTION_TIERS, POTION_TIME, potionAmount, potionTier, MATS, canSalvage, salvageYield, forgeMats } from './items.js';
import { STASH_SIZE, STASH_TABS, STASH_TAB_COST, canStash, cleanStash, affixTier } from './items.js';
import { STONES, STONE_STACK, STONE_DROP, genStone, stoneDrops, canStone, randomAffixes, affixRoom, rerollAffixes, addAffix, removeAffix, raiseRarity } from './items.js';
import { LEGENDARIES, SLOTS, BASES, genItem, genPotion, canForge, forgeCost, forgeChance, upOf, itemName, rollLoot, vendorStock, canEquip, sellPrice, buyPrice, POTIONS, canReroll, rerollCost, rerollValues, itemQuality } from './items.js';
import { CLASSES, ACTIVE, STAMINA, MAX_RANK, maxRank, rankReq, skillMult, skillRadius, PASSIVES, canAllocate, computeStats, armourDR, aimOf, respecCost, hasTreePicks, PATH_LEVELS, PATHS, TALENT, MASTERY, masteries, canPickPath } from './skills.js';

// how close a player has to walk to a pile of gold to pick it up without clicking
const GOLD_REACH = 1.6;

export const TICK = 1 / 20;
const MARK_ARC = { chain: 30 }; // Conductive Mark: hits on a marked enemy arc 30% of the time
// hits made by Legendary effects (items.js LEGENDARIES): their element, and they set nothing else off (no procs, so no chains of effects)
const SRC_EL = { chain: 'lightning', fireburst: 'fire', thunder: 'lightning', shatter: 'frost' };
const NO_PROC = new Set(['chain', 'fireburst', 'thunder', 'shatter', 'holy', 'oath']);
const ARROW_KINDS = new Set(['single', 'fork', 'cone', 'pierce', 'multishot', 'barrage']);
// a skill's rank with the +skill levels from gear for its element (items.js: fireSkills, ...)
const rankOf = (p, s) => { const r = p.skills[s]; if (!r) return 0; const el = ACTIVE[s]?.el; return r + (el ? p.S?.elSkills?.[el] || 0 : 0); };
const rnd = (a, b) => a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const INV_SIZE = 40;
export const SAVE_VERSION = 1;
const ARMOUR_SLOTS = ['helmet', 'body', 'gloves', 'boots']; // shown on the character, sent as tier*4+rarity+1
export const BAR_KEYS = ['rmb', 'k1', 'k2', 'k3', 'k4'];

// kept for the older themes' HUD
export const SKILLS = { pistol: { name: 'Skill', cd: 6, range: 11, dmg: [38, 50], mana: 25 }, potion: { name: 'Healing Potion', cd: 1, heal: 45 } };

// speed: chase speed in m/s (half the original pace, so fights are slower and readable; players move at 2.64 m/s base)
// aggro: how close (m) you can get before it notices you and attacks; pack wolves within 7 m of it join in
// frost / fire: the share of its blows that is frost / fire (17 Nov 2026): armour doesn't stop that part, the resistance does;
// reach: attack distance; hit: delay from swing to damage; pack: a pack (wolves) or band (bandits) joins a fight together;
// roar: seconds a bear stands its ground roaring when it first spots you
export const ENEMY = {
  bandit: { name: 'Bandit', hp: 60, dmg: [4, 7], speed: 1.6, atkRate: 1.6, xp: 35, aggro: 4, pack: true },
  captain: { name: 'Bandit Captain', hp: 150, dmg: [7, 11], speed: 1.5, atkRate: 1.8, xp: 110, aggro: 4.5, elite: true, pack: true },
  // first map: wolves hunt in packs, bears are alone and hit hard
  wolf: { name: 'Grey Wolf', hp: 36, dmg: [2, 5], speed: 2.1, atkRate: 1.4, xp: 28, aggro: 5, reach: 1.5, hit: 0.28, pack: true },
  wolf_black: { name: 'Black Wolf', hp: 55, dmg: [3, 6], speed: 2.175, atkRate: 1.3, xp: 36, aggro: 5, reach: 1.55, hit: 0.28, pack: true },
  dire_wolf: { name: 'Dire Wolf', hp: 95, dmg: [6, 10], speed: 2, atkRate: 1.4, xp: 62, aggro: 5, reach: 1.8, hit: 0.3, pack: true },
  pack_leader: { name: 'Pack Leader', hp: 190, dmg: [8, 13], speed: 2.05, atkRate: 1.3, xp: 140, aggro: 5.5, reach: 1.9, hit: 0.3, pack: true, elite: true },
  bear: { name: 'Brown Bear', hp: 150, dmg: [9, 14], speed: 1.45, atkRate: 2.0, xp: 80, aggro: 3.5, reach: 2.1, hit: 0.45, roar: 1.3 },
  bear_black: { name: 'Black Bear', hp: 170, dmg: [10, 15], speed: 1.5, atkRate: 1.9, xp: 92, aggro: 3.5, reach: 2.1, hit: 0.45, roar: 1.3 },
  cave_bear: { name: 'Cave Bear', hp: 360, dmg: [15, 23], speed: 1.4, atkRate: 2.2, xp: 240, aggro: 4, reach: 2.5, hit: 0.5, roar: 1.8, elite: true },
  // the deep wilds (levels 7-15). resist: % less damage from that element (docs/archer-paths.md §4), never more than 25
  blight_wolf: { name: 'Blighted Wolf', hp: 70, dmg: [4, 7], speed: 2.15, atkRate: 1.3, xp: 40, aggro: 5, reach: 1.6, hit: 0.28, pack: true, resist: { poison: 25 } },
  frost_wolf: { name: 'Frostfang Wolf', frost: 0.3, hp: 75, dmg: [5, 8], speed: 2.2, atkRate: 1.3, xp: 44, aggro: 5, reach: 1.6, hit: 0.28, pack: true, resist: { frost: 25 } },
  ash_bear: { name: 'Ashen Bear', fire: 0.4, hp: 175, dmg: [10, 15], speed: 1.5, atkRate: 2.0, xp: 95, aggro: 4, reach: 2.2, hit: 0.45, roar: 1.3, resist: { fire: 25 } },
  storm_bear: { name: 'Stormhide Bear', hp: 400, dmg: [16, 24], speed: 1.5, atkRate: 2.1, xp: 280, aggro: 4.5, reach: 2.6, hit: 0.5, roar: 1.8, elite: true, resist: { lightning: 25 } },
  // the Hollow Deep (shared/dungeon.js): cave creatures, and its boss. Levels are set by the player who enters
  cave_wolf: { name: 'Cave Wolf', hp: 58, dmg: [3, 6], speed: 2.15, atkRate: 1.3, xp: 40, aggro: 6.5, reach: 1.6, hit: 0.28, pack: true },
  cultist: { name: 'Hollow Cultist', fire: 0.3, hp: 66, dmg: [4, 7], speed: 1.7, atkRate: 1.5, xp: 44, aggro: 6.5, pack: true },
  brute: { name: 'Hollow Brute', hp: 210, dmg: [9, 14], speed: 1.45, atkRate: 1.9, xp: 120, aggro: 7, reach: 2.0, hit: 0.45, pack: true, elite: true },   // big, slow, hits hard
  // slams the ground where you stand, charges, and calls cave wolves at two thirds and one third of its life (tickHollow, BOSS_AI)
  hollow_king: { name: 'The Hollow King', fire: 0.3, hp: 900, dmg: [10, 15], speed: 1.6, atkRate: 1.8, xp: 700, aggro: 16, reach: 2.9, hit: 0.5, roar: 2.0, elite: true, boss: true },
  // Frostfang Glacier (shared/glacier.js): golems of glacier ice, 25% frost resistance (every archer build works; fire is
  // best). Tuned 14 Nov 2026 with npm run balance:glacier: a level-15 archer in rare gear should get through with potions
  shard_golem: { name: 'Shard Golem', frost: 0.3, hp: 60, dmg: [3, 5], speed: 2.3, atkRate: 1.2, xp: 48, aggro: 5.5, reach: 1.7, hit: 0.3, pack: true, resist: { frost: 25 } },
  ice_golem: { name: 'Ice Golem', frost: 0.4, hp: 220, dmg: [8, 12], speed: 1.25, atkRate: 2.3, xp: 135, aggro: 6, reach: 2.3, hit: 0.5, pack: true, resist: { frost: 25 } },   // slow, heavy blows
  frost_colossus: { name: 'The Glacial Colossus', frost: 0.4, hp: 1800, dmg: [7, 11], speed: 1.5, atkRate: 2.3, xp: 950, aggro: 18, reach: 3.4, hit: 0.55, roar: 2.0, elite: true, boss: true, resist: { frost: 35 } },
  // Frostfang Glacier's three guardians (milestone 2, 14 Nov 2026), each holding a Frost Rune; their fights are in BOSS_AI
  crystal_matron: { name: 'The Crystal Matron', frost: 0.5, hp: 650, dmg: [4, 7], speed: 1.5, atkRate: 1.8, xp: 520, aggro: 9, reach: 2.3, hit: 0.5, elite: true, mini: true, resist: { frost: 25 } },
  crystal_pillar: { name: 'Crystal Pillar', hp: 70, dmg: [0, 0], speed: 0, atkRate: 99, xp: 20, aggro: 0, reach: 0, hit: 0, still: true, noLoot: true },   // shields the Matron while it stands
  bridge_warden: { name: 'The Bridge Warden', frost: 0.3, hp: 520, dmg: [9, 13], speed: 1.55, atkRate: 1.9, xp: 560, aggro: 9, reach: 2.5, hit: 0.55, roar: 1.4, elite: true, mini: true, resist: { frost: 25 } },
  pale_herald: { name: 'The Pale Herald', hp: 480, dmg: [4, 7], speed: 1.8, atkRate: 1.5, xp: 520, aggro: 9, reach: 2.0, hit: 0.4, elite: true, mini: true, resist: { fire: 25 } },
  rift_stone: { name: 'Rift Stone', hp: 520, dmg: [0, 0], speed: 0, atkRate: 99, xp: 120, aggro: 0, reach: 0, hit: 0, still: true, stone: true },   // shared/rift.js: break it and creatures pour out
  rime_caster: { name: 'Rime Caster', frost: 0.6, hp: 45, dmg: [5, 8], speed: 2.0, atkRate: 2.6, xp: 60, aggro: 9, reach: 9, hit: 0.3, pack: true, ranged: true, resist: { frost: 25 } },   // keeps its distance and throws ice shards (tickCaster)
  pale_cultist: { name: 'Pale Cultist', hp: 70, dmg: [3, 5], speed: 2.15, atkRate: 1.3, xp: 55, aggro: 7, reach: 1.7, hit: 0.3, pack: true, resist: { fire: 25 } },   // the Pale King's masked servants
  warlord: { name: 'Warlord Brannoc', hp: 600, dmg: [13, 20], speed: 1.65, atkRate: 1.5, xp: 450, aggro: 5.5, reach: 1.9, elite: true, resist: { frost: 25 } },
};
// the people you escort: walking pace, how far ahead of you they go before waiting, and their (weak) fighting
const ESCORT = { speed: 1.7, leash: 6, fightRange: 6, reach: 1.7, atkRate: 1.5, dmg: [2, 4], dmgLvl: 0.5 };
// once a creature is fighting someone it is a little quicker: chases faster and swings more often (13 Nov 2026)
const FIGHT = { speed: 1.2, swing: 0.85 };
// Town portal (13 Nov 2026): T (or the button at the right of the bottom bar) opens a portal home after a short cast;
// you step out on the town square beside your end of it, and walking back through it returns you to the spot you left
// (in the Hollow Deep, to your own copy, which is kept while the portal is open). Then it closes.
const TP = { cast: 2.5, life: 900, ring: 3.2 };   // s to cast; s a portal stays open; m from the town spawn to the portal spots
// inside the walls of Ravenhold (the main map, zone 'town', is the town and the wilds round it) or in the tavern
const inTownWalls = p => p.zone === 'tavern' || baseZone(p.zone) === 'home' || (p.zone === 'town' && p.x < 34.5 && Math.abs(p.z) < 34.5);
const TREE_VERSION = 2;   // the passive tree's shape; a save from an older one has its points refunded (restore)
const SCALE_NEAR = 22;   // m: an idle creature takes the level of the nearest player this close (see scaleTo)
// every creature has 10% less life than its table says (13 Nov 2026, with weapons 10% stronger: fights were too long)
const ENEMY_HP = 0.9;
// each boss's own fight (milestone 2): the method that runs its abilities while it fights; true = it acted this tick.
// The Hollow King: slam, charge, calling its pack. The Glacial Colossus (milestone 3): three phases (COLOSSUS)
const BOSS_AI = { rime_caster: 'tickCaster', hollow_king: 'tickHollow', frost_colossus: 'tickColossus', crystal_matron: 'tickMatron', bridge_warden: 'tickWarden', pale_herald: 'tickHerald' };
// the Glacial Colossus's fight (milestone 3, 14 Nov 2026): by his life, three phases.
// 1 (100-60%): his slam, and icicles: red circles round you, the ice falls ICICLE_T later.
// 2 (60-30%): ice armour (ARMOUR less damage) until he comes within ARMOUR_REACH of one of his hall's four burning braziers;
//   it shatters, and forms again ARMOUR_BACK s later.
// 3 (30-0%): a whiteout every WHITEOUT_EVERY s for WHITEOUT_T s (you see only round yourself), Shard Golems join him, and he
//   swings faster. After ENRAGE_T s of fighting he rages: every blow ENRAGE_DMG times as hard.
const COLOSSUS = { ICICLE_T: 1.2, ICICLE_R: 1.7, ARMOUR: 0.7, ARMOUR_REACH: 2.6, ARMOUR_BACK: 20, WHITEOUT_EVERY: 25, WHITEOUT_T: 8, ENRAGE_T: 420, ENRAGE_DMG: 2.5, FAST: 0.7 };
// the Rime Caster's ice shard (milestone 4): it aims for AIM s (a red line along the throw), then the shard flies at SPEED
// m/s up to RANGE m, hitting the first player within R of it; a roll dodges it, walls stop it. It backs off inside BACK m
const RIME = { AIM: 0.45, SPEED: 10, RANGE: 11, R: 0.6, BACK: 4.5 };
// each boss's own named Legendary (shared/items.js LEGENDARIES, `boss`): how often it drops; and the first clear's bonus
const BOSS_LEG_CHANCE = { mini: 0.1, boss: 0.15 }, FIRST_CLEAR_XP = 3000;
const MATRON_SHIELD = 0.85;   // how much less damage the Crystal Matron takes while any of her pillars stands
const PILLAR_REGROW = 30;     // seconds between the pillars she grows back
const ZONE_I = Object.fromEntries(Object.keys(ZONES).map((z, i) => [z, i]));   // zone → number, for separate()'s grid
const RESPAWN = 300; // seconds before a slain creature returns to its spot (5 minutes)
// XP to the next level. Creatures give XP growing with their level, and they scale to yours, so kills per level used to
// barely rise (26 black wolves at level 40). Since 14 Nov 2026 the climb steepens: about the same to level 5, twice the
// kills at 20, nearly five times at 40 (123 black wolves a level).
const xpNeed = lvl => Math.round(100 * Math.pow(lvl, 1.25) * (1 + Math.pow((lvl - 1) / 18, 1.7)));
const SAFE = (z, x) => z === 'tavern' || baseZone(z) === 'home' || (z === 'town' && x < 33.5); // inside the walls (and indoors): no PvP
// your house (17 Nov 2026): your own copy of the 'home' zone, so nobody else walks in (the server shows it as 'home' to you, 'away' to others)
// elemental blows (17 Nov 2026: frost, then fire): the elemental part skips armour. To keep every fight as hard as it was for
// someone with typical armour (ELEM_DR0: what an archer in rare gear stops, measured 17 Nov 2026: 0.31 at levels 8-12, 0.32 at
// 15-22) and no resistance, such a blow is scaled by this; resistance only helps
const ELEM_DR0 = 0.32, ELEM_K = f => 1 / ((1 - f) + f / (1 - ELEM_DR0));
export const CHAT = { len: 160, max: 5, per: 8 };   // chat: longest message, and at most `max` messages per `per` seconds each (17 Nov 2026)
const homeZone = p => 'home~' + (String(p.id).replace(/\D/g, '') || '0');

export class Sim {
  constructor() {
    // a private dungeon copy ('cave~3') walks on its plain zone's grid ('cave')
    this.grids = new Proxy({}, { get: (g, k) => g[k] ?? g[baseZone(k)] }); for (const z in ZONES) this.grids[z] = buildGrid(z);
    this.dungeons = new Map(); this.dgSeq = 0;
    this.ents = new Map(); this.loot = new Map(); this.events = []; this.nextId = 1; this.time = 0;
    this.stashes = new Map();   // owner -> stash ({ tabs, ver }): shared by every character of an account that's online (attachStash)
    this.shots = []; // creatures' projectiles in flight (the Rime Caster's ice shards)
    this.zones = []; // lasting ground skills: burning ground, gas clouds, storm rods, frozen ground, blizzards
    for (const s of ENEMY_SPAWNS) this.spawnEnemy(s);
    // treasure chests (shared/chests.js): spots by the camps, some of them filled at a time
    this.chests = new Map(); this.chestVer = 1; this.chestDue = [];
    this.chestSpots = CHEST_SPOTS.map(c => ({ x: c.x, z: c.z, kind: c.kind }));   // shared/maps/town.json (one beside each big pack; editable in /editor)
    for (let i = 0; i < CHEST_RULES.wild; i++) this.placeWildChest();
    this.stoneDue = []; for (let i = 0; i < RIFT.wild; i++) this.placeStone('town');   // Rift Stones in the wilds
  }

  // the dev server's map editor saved a new town map (shared/world.js applyTownMap): rebuild what was made from it. The
  // walkable grid, the wild creatures (all of them, at their new spots), the wild chests and Rift Stones; players stay
  // where they are (moved to the nearest walkable spot if something now stands on them)
  // the dungeons file was saved in the map editor (shared/dungeon.js applyDungeons): rebuild their walkable grids. Copies
  // already running keep their creatures; new runs use the new shapes and packs.
  reloadDungeons() {
    for (const k of Object.keys(DUNGEONS)) this.grids[k] = buildGrid(k);
  }
  reloadTown() {
    this.grids.town = buildGrid('town'); const g = this.grids.town;
    for (const [id, e] of this.ents) if (e.kind !== 'player' && e.kind !== 'escort' && e.zone === 'town') this.ents.delete(id);
    for (const s of ENEMY_SPAWNS) this.spawnEnemy(s);
    for (const [id, c] of this.chests) if (c.zone === 'town' && !c.dg) this.chests.delete(id);
    this.chestDue = []; this.chestSpots = CHEST_SPOTS.map(c => ({ x: c.x, z: c.z, kind: c.kind })); this.chestVer++;
    for (let i = 0; i < CHEST_RULES.wild; i++) this.placeWildChest();
    this.stoneDue = []; for (let i = 0; i < RIFT.wild; i++) this.placeStone('town');
    for (const p of this.ents.values()) if (p.kind === 'player' && p.zone === 'town' && !walkable(g, p.x, p.z)) { const [c, r] = toCell(g, p.x, p.z), f = nearestFree(g, c, r, 12); if (f) { const [x, z] = cellCenter(g, f[0], f[1]); Object.assign(p, { x, z, path: [] }); } }
  }
  // ------------------------------------------------------------ treasure chests
  addChest(c) { const id = 'c' + this.nextId++; this.chests.set(id, { id, open: false, t: 0, rot: Math.random() * Math.PI * 2, ...c }); this.chestVer++; return id; }
  placeWildChest() {
    const live = [...this.chests.values()].filter(c => c.zone === 'town');
    const free = this.chestSpots.filter(s => live.every(c => Math.hypot(c.x - s.x, c.z - s.z) >= CHEST_RULES.apart));
    if (!free.length) return; const s = free[Math.floor(Math.random() * free.length)];
    this.addChest({ zone: 'town', x: s.x, z: s.z, kind: s.kind });
  }
  // a few chambers of a new cave copy hold an iron-bound chest, different ones each run (not the mouth, not the throne).
  // A dungeon with chest spots of its own (`chests`, placed in /editor) has a chest on every one of them instead.
  caveChests(D) {
    const DG = DUNGEONS[D.key] || CAVE;
    if (DG.chests?.length) { for (const c of DG.chests) this.addChest({ zone: D.zone, x: c.x, z: c.z, kind: c.kind || 'iron', dg: D.id }); return; }
    const rooms = DG.rooms.filter(r => r !== DG.rooms[0] && !r.arena && r.id !== 'throne').sort(() => Math.random() - 0.5).slice(0, CHEST_RULES.cave);
    for (const r of rooms) for (let k = 0; k < 60; k++) {
      const a = Math.random() * Math.PI * 2, d = r.r * (0.35 + Math.random() * 0.35), x = +(r.x + Math.cos(a) * d).toFixed(1), z = +(r.z + Math.sin(a) * d).toFixed(1);
      if (DG.inside(x, z, 1.4) && walkable(this.grids[D.zone], x, z)) { this.addChest({ zone: D.zone, x, z, kind: 'iron', dg: D.id }); break; }
    }
  }
  openChest(p, c) {
    const guard = [...this.ents.values()].find(e => e.kind !== 'player' && e.kind !== 'escort' && e.hp > 0 && e.zone === c.zone && Math.hypot(e.x - c.x, e.z - c.z) < CHEST_RULES.guard);
    if (guard) { this.events.push({ e: 'deny', id: p.id, msg: 'Guarded: clear the camp first' }); return; }
    c.open = true; c.t = CHEST_RULES.linger; this.chestVer++;
    const L = c.dg ? (this.dungeons.get(c.dg)?.level ?? p.level) : p.level;
    const drops = chestLoot(c.kind, L, { mf: p.S.mf, gf: p.S.gf, cls: p.cls });
    if (c.kind === 'iron') drops.push(...this.matDrops(L, [3, 6], 0.1)); else if (Math.random() < 0.6) drops.push(...this.matDrops(L, [2, 4], 0));   // salvage materials
    for (const d of drops) this.retier(p, d.item);   // potions in your size
    // spilled in a fan in front of the lid
    drops.forEach((d, i) => { const a = c.rot + (i - (drops.length - 1) / 2) * 0.55, r = 1.1 + (i % 2) * 0.35; this.dropLoot(c.zone, c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, d); });
    this.events.push({ e: 'chestopen', id: p.id, cid: c.id, x: c.x, z: c.z, k: c.kind });
  }
  tickChests(dt) {
    for (const c of this.chests.values()) if (c.open && (c.t -= dt) <= 0) {
      this.chests.delete(c.id); this.chestVer++;
      if (!c.dg) this.chestDue.push(this.time + CHEST_RULES.respawn[0] + Math.random() * (CHEST_RULES.respawn[1] - CHEST_RULES.respawn[0]));
    }
    for (let i = this.chestDue.length - 1; i >= 0; i--) if (this.time >= this.chestDue[i]) { this.chestDue.splice(i, 1); this.placeWildChest(); }
  }

  // ------------------------------------------------------------ enemies
  spawnEnemy(s, zone = 'town', dg = null) {
    const id = 'e' + this.nextId++; const e = { id, kind: s.kind, spawn: s, zone, home: { x: s.x, z: s.z }, hitQ: [], dg };
    this.ents.set(id, e); this.resetEnemy(e); return e;
  }
  resetEnemy(e) {
    const d = ENEMY[e.kind], s = e.spawn, lvl = Math.round(rnd(s.lvl[0], s.lvl[1]));
    Object.assign(e, { name: d.name, x: s.x, z: s.z, rot: Math.random() * 6.28, maxHp: 0, path: [], state: 'idle', atkCd: 0, aggro: null,
      wanderT: rnd(1, 5), respawnT: 0, speed: d.speed, def: d, returning: false, slowT: 0, roarT: 0, fx: null, scaleT: 0 });
    this.setLevel(e, lvl);
  }
  // a creature's level and everything that follows from it; its life keeps the same share of the new maximum
  setLevel(e, lvl) {
    const d = e.def, m = (1 + 0.3 * (lvl - 1)) * ENEMY_HP, maxHp = Math.round(d.hp * m), frac = e.maxHp ? e.hp / e.maxHp : 1;
    Object.assign(e, { level: lvl, maxHp, hp: frac <= 0 ? e.hp : Math.max(1, Math.round(maxHp * frac)), armor: 3 * lvl, dmgMul: 1 + 0.18 * (lvl - 1), xp: Math.round(d.xp * (1 + 0.25 * (lvl - 1))) });
  }
  // Monsters in the open world scale to the player (13 Nov 2026: "so the player can gain xp all the time"): an idle one
  // takes the level of the nearest player within SCALE_NEAR m, checked once a second; when a fight starts it takes the
  // level of whoever it fights (its pack too) and keeps it until it dies or gives up. Elites are a level above.
  // Dungeon monsters already have the level of whoever entered the copy.
  scaleTo(e, who) {
    if (e.dg || e.def.boss || !who) return;
    const p = who.kind === 'player' ? who : who.owner ? this.ents.get(who.owner) : null; if (!p || p.kind !== 'player') return;   // an escort fights at its owner's level
    const lvl = Math.max(1, p.level + (e.spawn.up ?? (e.def.elite ? 1 : 0)));
    if (lvl !== e.level) this.setLevel(e, lvl);
  }

  // test commands (RAVENHOLD_DEV=1 only): tp x z, tough (lots of life), gold (+100,000), clear (kill every monster in your cave copy but the boss), boss (kill the boss), die, time h (set the hour), item r base [lvl] [set], xp n
  devCmd(p, m) {
    if (m.c === 'tp') Object.assign(p, { x: +m.x, z: +m.z, path: [] });
    else if (m.c === 'stone') { const st = [...this.ents.values()].filter(e => e.def?.stone && e.zone === p.zone && e.hp > 0).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (st) Object.assign(p, { x: st.x - 6, z: st.z, path: [], target: null }); }   // go to the nearest Rift Stone
    else if (m.c === 'tough') { p.maxHp = p.hp = 50000; }
    else if (m.c === 'gold') { p.gold += 100000; p.dirty = true; }
    else if (m.c === 'clear') { for (const e of [...this.ents.values()]) if (e.dg && e.dg === p.dg && e.hp > 0 && !e.def?.boss && e.kind !== 'player') this.damage(e, 1e9, p); }
    else if (m.c === 'time') { this.dayShift = (this.dayShift || 0) + ((((+m.h / 24) - this.dayPhase()) % 1 + 1) % 1) * DAY.len; }   // set the hour for everyone
    else if (m.c === 'wyrd' || m.c === 'stones') { const k = STONES[m.k] ? m.k : 'wyrd'; for (let n = Math.min(+m.n || 10, 5000); n > 0; n -= STONE_STACK) this.addToInv(p, genStone(k, Math.min(n, STONE_STACK))); p.dirty = true; }   // crafting stones for testing: k kind (wyrd, graft, hollow, crown, seal), n of them
    else if (m.c === 'item') { let it, n = 0; do { it = genItem(+m.lvl || p.level, { rarity: +m.r || 0, base: m.base, cls: p.cls }); } while (m.set && !it.set && ++n < 200); this.addToInv(p, it); p.dirty = true; }   // an item for testing (set: 1 = keep rolling until a set piece)
    else if (m.c === 'xp') this.giveXp(p, Math.max(0, +m.n || 0));   // levels, for testing
    else if (m.c === 'dungeon') { const key = DUNGEONS[m.k] ? m.k : 'glacier', lv = p.level; if (+m.lv) { p.level = Math.max(p.level, +m.lv); this.recalc(p); } this.enterDungeon(p, key); if (+m.lv && lv !== p.level) p.dirty = true; }   // straight into a fresh copy: dungeon [cave|glacier] [lvl]
    else if (m.c === 'room') { const DG = dungeonOf(p.zone), r = DG?.rooms.find(q => q.id === m.r) || DG?.polys?.find(q => q.id === m.r); if (r) Object.assign(p, { x: r.x, z: r.z + Math.min(2, r.r * 0.3), path: [] }); else this.events.push({ e: 'deny', id: p.id, msg: DG ? 'Rooms: ' + [...DG.rooms, ...(DG.polys || [])].map(q => q.id).join(' ') : 'Not in a dungeon' }); }   // room <id>: jump to a room of the dungeon you're in
    else if (m.c === 'killnear') { for (const e of [...this.ents.values()]) if (e.kind !== 'player' && e.kind !== 'escort' && e.hp > 0 && e.zone === p.zone && Math.hypot(e.x - p.x, e.z - p.z) < (+m.r || 8)) this.damage(e, 1e9, p); }   // clear a camp, for testing chests
    else if (m.c === 'runes') { const D = p.dg && this.dungeons.get(p.dg); if (D?.ob) for (let i = D.ob.runes; i < DUNGEONS[D.key].minis.length; i++) this.takeRune(p); }   // all three Frost Runes
    else if (m.c === 'mini') { const D = p.dg && this.dungeons.get(p.dg), M = D && DUNGEONS[D.key].minis?.find(q => q.id === m.m);   // beside a guardian: mini matron|warden|herald
      if (M) { const e = [...this.ents.values()].find(o => o.dg === D.id && o.mini === M.id && o.hp > 0) || M, a = Math.atan2(M.x - 800, M.z - 6); const g = this.grids[p.zone], [c, r] = toCell(g, e.x - Math.sin(a) * 5, e.z - Math.cos(a) * 5), f = nearestFree(g, c, r, 12); if (f) { const [x, z] = cellCenter(g, f[0], f[1]); Object.assign(p, { x, z, path: [] }); } } }
    else if (m.c === 'hp') { const D = p.dg && this.dungeons.get(p.dg); for (const e of this.ents.values()) if (e.kind !== 'player' && e.dg === D?.id && e.hp > 0 && (e.def?.boss || e.def?.mini) && (!m.k || e.kind === m.k || e.mini === m.k)) e.hp = Math.max(1, Math.round(e.maxHp * (+m.f || 0.5))); }   // set a boss's or guardian's life: hp {k, f}
    else if (m.c === 'phase') { const D = p.dg && this.dungeons.get(p.dg), e = D?.boss; if (e && e.hp > 0) e.hp = Math.round(e.maxHp * ({ 1: 0.95, 2: 0.55, 3: 0.25 }[m.n] || 0.95)); }   // the Colossus to a phase: phase {n: 1|2|3}
    else if (m.c === 'enrage') { const e = p.dg && this.dungeons.get(p.dg)?.boss; if (e?.bs) e.bs.fightT = COLOSSUS.ENRAGE_T - 1; }   // the Colossus about to rage
    else if (m.c === 'act1') { for (const id of ACT1) if (QUESTS[id].chapter < 5) { p.quests[id] = true; delete p.qstate[id]; } p.dirty = true; this.events.push({ e: 'deny', id: p.id, msg: 'Act 1 marked done' }); }   // test: as if Act 1 were finished
    else if (m.c === 'braziers') { const D = p.dg && this.dungeons.get(p.dg); if (D?.ob) D.ob.br.forEach((_, i) => this.lightBrazier(D, i)); }   // light every brazier in your copy
    else if (m.c === 'chests') { const near = [...this.chests.values()].filter(c => c.zone === p.zone).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); this.events.push({ e: 'deny', id: p.id, msg: near.slice(0, 3).map(c => `${c.kind} ${c.x},${c.z}`).join(' | ') }); }
    else if (m.c === 'die') { p.hp = 1; this.damage(p, 1e9, null); }
    else if (m.c === 'boss') { for (const e of [...this.ents.values()]) if (e.dg && e.dg === p.dg && e.hp > 0 && e.def?.boss) this.damage(e, 1e9, p); }
  }

  // the time of day, 0 (midnight) to 1, for everyone (DAY in shared/world.js); from the wall clock, so a restart keeps it
  dayPhase() { const t = Date.now() / 1000 + (this.dayShift || 0); return ((t % DAY.len) + DAY.len) % DAY.len / DAY.len; }

  // ------------------------------------------------------------ town portal (TP above)
  startTownPortal(p) {
    if (p.hp <= 0 || p.tpCast > 0) return;
    if (inTownWalls(p)) return this.events.push({ e: 'deny', id: p.id, msg: 'You are already in town' });
    Object.assign(p, { tpCast: TP.cast, path: [], target: null, skill: null, skillPos: null, portal: null, pickup: null });
    this.events.push({ e: 'tpcast', id: p.id, t: TP.cast });
  }
  cancelTownPortal(p, why) { p.tpCast = 0; this.events.push({ e: 'tpcancel', id: p.id, why }); }
  // the cast is done: a portal where you stand, its other end on the town square, and you step through
  openTownPortal(p) {
    p.tpCast = 0; if (p.tp) this.closeTownPortal(p);   // one portal at a time
    const used = new Set([...this.ents.values()].filter(o => o.kind === 'player' && o.tp && o !== p).map(o => o.tp.slot)), g = this.grids.town, sp = ZONES.town.spawn;
    let slot = 0; while (used.has(slot) && slot < 11) slot++;
    const a = slot / 12 * Math.PI * 2; let home = { x: sp.x + Math.sin(a) * TP.ring, z: sp.z + Math.cos(a) * TP.ring };
    if (!walkable(g, home.x, home.z)) { const [c, r] = toCell(g, home.x, home.z), f = nearestFree(g, c, r, 6); if (f) { const [x, z] = cellCenter(g, f[0], f[1]); home = { x, z }; } }
    p.tp = { slot, from: { zone: p.zone, x: p.x, z: p.z, dg: p.dg || null }, home, t: TP.life };
    const out = { x: home.x + (sp.x - home.x) * 0.35, z: home.z + (sp.z - home.z) * 0.35 };   // a step out of it, towards the square
    Object.assign(p, { zone: 'town', x: out.x, z: out.z, rot: Math.atan2(sp.x - home.x, sp.z - home.z), path: [], target: null, skill: null, portal: null, pickup: null });
    this.events.push({ e: 'portal', id: p.id, zone: 'town', via: 'tp' });
  }
  // through the town end: back where you were (a dungeon copy that has ended closes the portal instead)
  useTownPortal(p) {
    const T = p.tp, F = T.from; p.portal = null; p.tp = null;
    if (F.dg && (!this.dungeons.has(F.dg) || p.dg !== F.dg)) { this.events.push({ e: 'deny', id: p.id, msg: 'The way back has closed' }); return; }
    Object.assign(p, { zone: F.zone, x: F.x, z: F.z, path: [], target: null, skill: null, pickup: null });
    this.events.push({ e: 'portal', id: p.id, zone: F.zone, via: 'tpback' });
  }
  closeTownPortal(p) { if (!p.tp) return; const F = p.tp.from; p.tp = null; if (F.dg && p.dg === F.dg && p.zone !== F.zone) this.endDungeon(F.dg); }

  // ------------------------------------------------------------ the dungeons (shared/dungeon.js, DUNGEONS)
  // Going in makes a private copy of the dungeon for that player: zone '<key>~<n>' ('cave~3', 'glacier~7'; only the plain
  // key to the client, see server.js), its monsters at the player's level, none of which come back. In the Hollow Deep,
  // kill them all and the boss rises. A dungeon with a minimum level turns away anyone below it.
  enterDungeon(p, key = 'cave') {
    const DG = DUNGEONS[key]; if (!DG) return;
    if (p.level < (DG.minLevel || 1)) { this.events.push({ e: 'deny', id: p.id, msg: `${DG.name} is for level ${DG.minLevel} and up` }); return; }
    if (p.tp?.from.dg) this.closeTownPortal(p);   // a portal into an old copy goes with it
    if (p.dg) this.endDungeon(p.dg);
    const id = ++this.dgSeq, zone = key + '~' + id, L = p.level;
    for (const P of DG.packs) for (const [x, z] of P.pts) this.spawnEnemy({ kind: P.kind, x, z, lvl: [L + (P.up || 0), L + (P.up || 0)], pack: P.pack + '~' + id }, zone, id);
    const D = { id, key, owner: p.id, zone, level: L, total: DG.total, killed: 0, phase: DG.rule === 'gates' ? 'wall' : DG.boss ? 'clear' : 'explore', boss: null };
    this.dungeons.set(id, D);
    if (DG.gates) this.gateGrid(D);   // its own walkable grid, with the gates closed
    if (DG.braziers) D.ob = { br: DG.braziers.map(() => 0), open: {}, runes: 0, minis: Object.fromEntries((DG.minis || []).map(M => [M.id, 0])) };
    this.caveChests(D);
    if (DG.minis) this.spawnMinis(D);   // the guardians; the boss wakes when his seal opens (openGate)
    for (let i = 0; i < (RIFT.dungeon[key] || 0); i++) this.placeStone(zone, D);   // Rift Stones in this run
    Object.assign(p, { zone, x: DG.start.x, z: DG.start.z, rot: Math.PI / 2, path: [], target: null, skill: null, portal: null, pickup: null, dg: id });
    this.events.push({ e: 'portal', id: p.id, zone }, { e: 'dgstart', id: p.id, n: DG.total, dk: key });
    this.dungeonProgress(p);
  }
  // walking out through the dungeon's door: back outside it, the copy gone
  leaveDungeon(p) {
    const DG = dungeonOf(p.zone) || CAVE;
    if (p.dg) this.endDungeon(p.dg);
    Object.assign(p, { zone: 'town', x: DG.outside.x, z: DG.outside.z, rot: 0, path: [], target: null, skill: null });
    this.events.push({ e: 'portal', id: p.id, zone: 'town' });
  }
  endDungeon(id) {
    const D = this.dungeons.get(id); if (!D) return; this.dungeons.delete(id);
    for (const [k, e] of this.ents) if (e.dg === id && e.kind !== 'player') this.ents.delete(k);
    for (const [k, l] of this.loot) if (l.zone === D.zone) this.loot.delete(k);
    for (const [k, c] of this.chests) if (c.dg === id) { this.chests.delete(k); this.chestVer++; }
    this.zones = this.zones.filter(z => z.zone !== D.zone); this.shots = this.shots.filter(q => q.zone !== D.zone);
    if (this.grids[D.zone] !== this.grids[D.key]) delete this.grids[D.zone];   // the copy's own grid (gates)
    const p = this.ents.get(D.owner); if (p?.dg === id) p.dg = null;
  }
  // the way out (15 Nov 2026): when a dungeon's boss falls, a portal opens a few steps from where he fell; step into it
  // and you're back outside the dungeon's door in the world (Sim.leaveDungeon), the copy done with
  openWayOut(D, t) {
    const g = this.grids[D.zone], p = this.ents.get(D.owner), a = p ? Math.atan2(p.x - t.x, p.z - t.z) : 0;
    for (const r of [3, 2, 4, 1.5]) for (const turn of [0, 0.8, -0.8, 1.6, -1.6, Math.PI]) { const x = t.x + Math.sin(a + turn) * r, z = t.z + Math.cos(a + turn) * r;
      if (walkable(g, x, z)) { D.home = { x: +x.toFixed(2), z: +z.toFixed(2) }; this.events.push({ e: 'wayout', id: D.owner, x: D.home.x, z: D.home.z }); return; } }
    D.home = { x: t.x, z: t.z }; this.events.push({ e: 'wayout', id: D.owner, x: t.x, z: t.z });
  }
  // a monster in a copy died: count it. Each dungeon has its own rule (DUNGEONS[key].rule): in the Hollow Deep ('clear')
  // the last one wakes the boss; in Frostfang Glacier ('gates') you open the way with objectives instead, and kills only count
  dgKill(t) {
    const D = this.dungeons.get(t.dg); if (!D) return;
    if (t.def.boss) { D.phase = 'done'; this.events.push({ e: 'dgclear', id: D.owner, name: t.name }); this.firstClear(D, t); this.qEvent(this.ents.get(D.owner), 'dungeon', { ev: 'boss', dk: D.key }); this.openWayOut(D, t); return; }
    if (t.mini && D.ob) this.miniDown(D, t);
    if (t.minion) return;   // the creatures a boss calls don't count
    D.killed++;
    const DG = DUNGEONS[D.key];
    if ((DG.rule || 'clear') === 'clear' && D.killed >= D.total && D.phase === 'clear' && DG.boss) { D.phase = 'boss'; this.wakeBoss(D, true); }
  }
  gateHint(p, any = false) {   // walking up against a closed gate (or clicking past it) says what opens it, at most every 8 s
    const D = p.dg && this.dungeons.get(p.dg); if (!D?.ob || p.zone !== D.zone || p.hintAt > this.time) return;
    const g = DUNGEONS[D.key].gates.find(q => !D.ob.open[q.id] && (any || gateCovers(q, p.x, p.z, 2.2)));
    if (g) { p.hintAt = this.time + 8; this.events.push({ e: 'deny', id: p.id, msg: `${g.name} blocks the way. ${GATE_HINT[g.opens] || ''}` }); }
  }
  // the first time someone clears a dungeon with a record of clears (Frostfang Glacier): a Unique for their class at
  // the boss's feet and bonus experience; after that it's only counted
  firstClear(D, t) {
    const p = this.ents.get(D.owner); if (!p || p.kind !== 'player' || !DUNGEONS[D.key].checkpoint) return;
    p.clears ||= {}; const first = !p.clears[D.key]; p.clears[D.key] = (p.clears[D.key] || 0) + 1; p.dirty = true;
    if (!first) return;
    this.dropLoot(D.zone, t.x + 1, t.z, { item: genItem(t.level, { rarity: 2, cls: p.cls }) });
    this.giveXp(p, FIRST_CLEAR_XP); this.events.push({ e: 'firstclear', id: p.id, name: DUNGEONS[D.key].name, xp: FIRST_CLEAR_XP });
  }
  wakeBoss(D, announce) {
    const B = DUNGEONS[D.key].boss, L = D.level + B.up;
    const e = this.spawnEnemy({ kind: B.kind, x: B.x, z: B.z, lvl: [L, L], pack: 'boss~' + D.id }, D.zone, D.id); D.boss = e;
    e.home = { x: B.x, z: B.z };
    if (announce) this.events.push({ e: 'bossrise', id: D.owner, x: B.x, z: B.z, name: ENEMY[B.kind].name });
  }
  // ---- Rift Stones (shared/rift.js). A stone is a creature that never moves or fights; its waves are ordinary creatures
  // of the kinds that live nearby, marked `temp` (they never come back, and fade if left alone)
  placeStone(zone, D = null) {
    const g = this.grids[zone]; if (!g) return;
    const others = [...this.ents.values()].filter(e => e.def?.stone && e.zone === zone && e.hp > 0), chests = [...this.chests.values()].filter(c => c.zone === zone);
    const doors = PORTALS.filter(p => p.zone === baseZone(zone)), far = (x, z) => others.every(o => Math.hypot(o.x - x, o.z - z) >= RIFT.apart) && chests.every(c => Math.hypot(c.x - x, c.z - z) >= 6) && doors.every(p => Math.hypot(p.x - x, p.z - z) >= 12);
    let at = null;
    if (D) {   // a dungeon run: in a room that isn't the first or the boss's
      const DG = DUNGEONS[D.key], rooms = DG.rooms.filter((r, i) => i > 0 && !r.arena && r.id !== 'throne' && r.id !== 'gate' && r.r >= 6);
      if (!rooms.length) return;   // a small dungeon (made in /editor) may have no room for one
      for (let k = 0; k < 60 && !at; k++) { const r = rooms[Math.floor(Math.random() * rooms.length)], a = Math.random() * Math.PI * 2, d = Math.random() * r.r * 0.5, x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d;
        if (walkable(g, x, z) && DG.inside(x, z, 2) && far(x, z) && [...(DG.minis || []), ...(DG.braziers || []), DG.boss].every(o => Math.hypot(o.x - x, o.z - z) >= 12)) at = { x, z }; }   // clear of guardians and braziers
    } else {   // the wilds: anywhere outside the walls, clear of camps' props
      const b = ZONES.town.bounds;
      for (let k = 0; k < 200 && !at; k++) { const x = 50 + Math.random() * (b.maxX - 54), z = b.minZ + 4 + Math.random() * (b.maxZ - b.minZ - 8);
        if (walkable(g, x, z) && DECOR.every(o => Math.hypot(o.x - x, o.z - z) > 3) && far(x, z)) at = { x, z }; }
    }
    if (!at) return;
    // the creatures that live nearby come out of it (in a dungeon, the dungeon's own)
    const near = D ? DUNGEONS[D.key].packs.map(P => P.kind) : ENEMY_SPAWNS.filter(s => Math.hypot(s.x - at.x, s.z - at.z) < 35 && !ENEMY[s.kind]?.elite).map(s => s.kind);
    const lvl = D ? D.level : Math.max(1, Math.round(ENEMY_SPAWNS.filter(s => Math.hypot(s.x - at.x, s.z - at.z) < 35).reduce((a, s, i, l) => a + (s.lvl[0] + s.lvl[1]) / 2 / l.length, 0)) || 1);
    const e = this.spawnEnemy({ kind: 'rift_stone', x: +at.x.toFixed(1), z: +at.z.toFixed(1), lvl: [lvl, lvl], pack: 'stone' }, zone, D?.id ?? null);
    e.rot = Math.random() * Math.PI * 2; e.waves = 0; if (D) e.minion = true;   // (a dungeon's stone doesn't count towards its kills)
    const kinds = [...new Set(near)].filter(k => ENEMY[k] && !ENEMY[k].still && !ENEMY[k].boss && !ENEMY[k].mini);
    e.waveKinds = kinds.filter(k => ENEMY[k].hp <= RIFT.light); e.bigKinds = kinds.filter(k => ENEMY[k].hp > RIFT.light);
    if (!e.waveKinds.length) e.waveKinds = RIFT.kinds[baseZone(zone)] || ['wolf'];
    return e;
  }
  stoneWaves(t, by) {
    while (t.waves < RIFT.waves.length && t.hp < t.maxHp * RIFT.waves[t.waves]) {
      const i = t.waves++, n = RIFT.waveSize[i], g = this.grids[t.zone], L = t.level, last = i === RIFT.waves.length - 1, foe = by?.kind === 'player' ? by : null;
      for (let k = 0; k < n; k++) {
        let x = t.x, z = t.z; for (let tries = 0; tries < 12; tries++) { const a = Math.random() * Math.PI * 2, r = RIFT.waveR[0] + Math.random() * (RIFT.waveR[1] - RIFT.waveR[0]); if (walkable(g, t.x + Math.cos(a) * r, t.z + Math.sin(a) * r)) { x = t.x + Math.cos(a) * r; z = t.z + Math.sin(a) * r; break; } }
        const list = last && k === 0 && t.bigKinds.length ? t.bigKinds : t.waveKinds, kind = list[Math.floor(Math.random() * list.length)], c = this.spawnEnemy({ kind, x, z, lvl: [L, L], pack: 'wave~' + t.id }, t.zone, t.dg);
        c.temp = true; if (t.dg) c.minion = true; if (foe) { c.aggro = foe.id; this.events.push({ e: 'aggro', id: c.id }); }
      }
      this.events.push({ e: 'stonewave', id: t.id, x: +t.x.toFixed(2), z: +t.z.toFixed(2), i, n });
    }
  }
  // what a broken stone leaves: gold, two items (at least one Rare, and a Unique now and then), potions
  stoneLoot(p, t) {
    const L = t.level, drops = [{ gold: Math.round(rnd(14, 22) * L * (1 + p.S.gf / 100)) }];
    drops.push({ item: genItem(L, { rarity: Math.random() < 0.1 ? 2 : 1, cls: Math.random() < 0.75 ? p.cls : undefined }) });
    drops.push({ item: genItem(L, { mf: p.S.mf + 60, cls: Math.random() < 0.6 ? p.cls : undefined }) });
    drops.push({ item: genPotion('hp_potion', 2) }); if (Math.random() < 0.5) drops.push({ item: genPotion('mp_potion', 1) });
    drops.push(...this.matDrops(L, [4, 8], 0.15));   // scrap, and now and then a Golden Stone
    drops.push(...this.stoneDrop(STONE_DROP.stone));   // crafting stones
    if (!t.dg) this.stoneDue.push(this.time + rnd(RIFT.respawn[0], RIFT.respawn[1]));   // another turns up somewhere else
    return drops;
  }
  // ---- gates and braziers (Frostfang Glacier, shared/glacier.js). A copy with gates gets its own grid; a closed gate's
  // cells are blocked in it, an opened one's are given back. The client draws them from the same data (me.dg.ob)
  gateGrid(D) {
    const base = this.grids[D.key], g = { ...base, blocked: base.blocked.slice() }; this.grids[D.zone] = g;
    for (const gate of DUNGEONS[D.key].gates) this.setGate(D, gate, true);
  }
  setGate(D, gate, closed) {
    const g = this.grids[D.zone], base = this.grids[D.key], pad = gate.w / 2 + AGENT_RADIUS + CELL;
    const xs = gate.segs.flatMap(t => [t.x1, t.x2]), zs = gate.segs.flatMap(t => [t.z1, t.z2]);
    const [c0, r0] = toCell(g, Math.min(...xs) - pad, Math.min(...zs) - pad), [c1, r1] = toCell(g, Math.max(...xs) + pad, Math.max(...zs) + pad);
    for (let r = Math.max(0, r0); r <= Math.min(g.rows - 1, r1); r++) for (let c = Math.max(0, c0); c <= Math.min(g.cols - 1, c1); c++) {
      const [x, z] = cellCenter(g, c, r); if (gateCovers(gate, x, z, AGENT_RADIUS)) g.blocked[r * g.cols + c] = closed ? 1 : base.blocked[r * g.cols + c]; }
  }
  lightBrazier(D, i) {
    if (!D?.ob || D.ob.br[i]) return;
    D.ob.br[i] = 1; const B = DUNGEONS[D.key].braziers[i];
    this.events.push({ e: 'brazier', id: D.owner, i, x: B.x, z: B.z, n: D.ob.br.filter(Boolean).length, of: D.ob.br.length });
    if (D.ob.br.every(Boolean)) for (const gate of DUNGEONS[D.key].gates) if (gate.opens === 'braziers') this.openGate(D, gate);
  }
  openGate(D, gate) {
    if (D.ob.open[gate.id]) return;
    D.ob.open[gate.id] = 1; this.setGate(D, gate, false);
    this.events.push({ e: 'gate', id: D.owner, g: gate.id, name: gate.name });
    if (gate.opens === 'runes' && !D.boss) this.wakeBoss(D, true);   // the seal breaks and the Colossus wakes
    this.glacierPhase(D); this.dungeonProgress(this.ents.get(D.owner));
  }
  // quest steps of type 'dungeon' (shared/quests.js): what's done in the copy you're in, told to your quests
  dungeonProgress(p) {
    const D = p?.dg && this.dungeons.get(p.dg); if (!D || p.zone !== D.zone) return;
    const dk = D.key; this.qEvent(p, 'dungeon', { ev: 'enter', dk });
    if (D.ob?.open.icewall) this.qEvent(p, 'dungeon', { ev: 'icewall', dk });
    if (D.ob) this.qEvent(p, 'dungeon', { ev: 'rune', dk, n: D.ob.runes });
    if (D.phase === 'done') this.qEvent(p, 'dungeon', { ev: 'boss', dk });
  }
  // the dungeon's phase from its objectives: the wall, then the runes, then the boss (the tracker shows each)
  glacierPhase(D) {
    if (D.phase === 'done' || !D.ob) return;
    const gates = DUNGEONS[D.key].gates, open = id => !!D.ob.open[id];
    D.phase = gates.some(g => g.opens === 'braziers' && !open(g.id)) ? 'wall' : gates.some(g => g.opens === 'runes' && !open(g.id)) ? 'runes' : 'boss';
  }
  // ---- the guardians (milestone 2). Each holds a Frost Rune; three runes open the Colossus Seal
  spawnMinis(D) {
    for (const M of DUNGEONS[D.key].minis) {
      const L = D.level + 1, e = this.spawnEnemy({ kind: M.kind, x: M.x, z: M.z, lvl: [L, L], pack: 'mini~' + M.id + '~' + D.id }, D.zone, D.id);
      e.mini = M.id; e.home = { x: M.x, z: M.z };
      if (M.pillars) { e.pillarSpots = M.pillars; e.pillars = M.pillars.map(P => this.growPillar(e, P)); e.shield = true; }
    }
  }
  growPillar(e, P) { const pl = this.spawnEnemy({ kind: 'crystal_pillar', x: P.x, z: P.z, lvl: [e.level, e.level], pack: 'pillar~' + e.dg }, e.zone, e.dg); pl.minion = true; pl.rot = 0; return pl.id; }
  miniDown(D, t) {
    if (D.ob.minis[t.mini]) return; D.ob.minis[t.mini] = 1;
    for (const id of t.pillars || []) { const pl = this.ents.get(id); if (pl && pl.hp > 0) this.damage(pl, 1e9, null); }   // her pillars shatter with her
    t.shield = false;
    this.dropLoot(D.zone, t.x, t.z, { qi: 'Frost Rune', owner: D.owner, rune: true });
    this.events.push({ e: 'minidown', id: D.owner, name: t.name, x: +t.x.toFixed(2), z: +t.z.toFixed(2) });
  }
  takeRune(p) {
    const D = p.dg && this.dungeons.get(p.dg); if (!D?.ob) return;
    const of = DUNGEONS[D.key].minis.length; D.ob.runes = Math.min(of, D.ob.runes + 1);
    this.events.push({ e: 'rune', id: p.id, n: D.ob.runes, of }); this.dungeonProgress(p);
    if (D.ob.runes >= of) for (const gate of DUNGEONS[D.key].gates) if (gate.opens === 'runes') this.openGate(D, gate);
  }
  // pushed away from (fx, fz) by up to `far` m along the ground: stops at the last walkable step, so never over an edge
  knockBack(p, fx, fz, far) {
    if (p.S?.leg?.wardenstride) return;   // Wardenstride: nothing knocks you back
    let dx = p.x - fx, dz = p.z - fz, L = Math.hypot(dx, dz); if (L < 0.01) { dx = -Math.sin(p.rot); dz = -Math.cos(p.rot); L = 1; }
    dx /= L; dz /= L; const g = this.grids[p.zone]; let x = p.x, z = p.z;
    for (let s = 0.25; s <= far; s += 0.25) { const nx = p.x + dx * s, nz = p.z + dz * s; if (!walkable(g, nx, nz)) break; x = nx; z = nz; }
    Object.assign(p, { x, z, path: [] }); this.events.push({ e: 'knock', id: p.id, x: +x.toFixed(2), z: +z.toFixed(2) });
  }
  // a hit on every player in a circle; `done` keeps one hit per player per cast
  areaHit(e, x, z, r, mul, done, after) {
    for (const p of this.targets) if (p.zone === e.zone && p.hp > 0 && !(done && done.has(p.id)) && Math.hypot(p.x - x, p.z - z) <= r) {
      done?.add(p.id); const rolled = !!p.roll; this.damage(p, rnd(e.def.dmg[0], e.def.dmg[1]) * e.dmgMul * mul, e); if (!rolled && p.hp > 0) after?.(p); }
  }
  // the Crystal Matron: shielded while any of her pillars stands (shoot them: they have their own life); grows one back
  // every 30 s while she fights; and every few seconds a burst of crystal round herself (a red circle: step out)
  tickMatron(e, dt) {
    const B = e.bs ||= { regrowT: PILLAR_REGROW, burstCd: 5, cast: null }, t = this.ents.get(e.aggro);
    e.shield = (e.pillars || []).some(id => this.ents.get(id)?.hp > 0);
    if (!t || t.hp <= 0 || t.zone !== e.zone) { B.cast = null; return false; }
    B.burstCd -= dt;
    if ((B.regrowT -= dt) <= 0) { B.regrowT = PILLAR_REGROW;
      const i = e.pillars.findIndex(id => !(this.ents.get(id)?.hp > 0));
      if (i >= 0) { const P = e.pillarSpots[i]; e.pillars[i] = this.growPillar(e, P); e.shield = true; this.events.push({ e: 'regrow', id: e.id, x: P.x, z: P.z }); } }
    const C = B.cast;
    if (C) { C.t -= dt; e.path = []; e.state = 'fight';
      if (C.t <= 0) { this.areaHit(e, C.x, C.z, C.r, 1.4); this.events.push({ e: 'boom', x: +C.x.toFixed(2), z: +C.z.toFixed(2), el: 'nova', r: C.r }); B.cast = null; }
      return true; }
    if (this.time - (e.swungAt ?? -9) < 0.8) return false;
    if (B.burstCd <= 0 && dist(e, t) < 4) { B.burstCd = rnd(7, 9); B.cast = { t: 1.3, x: e.x, z: e.z, r: 3.6 };
      this.events.push({ e: 'tele', id: e.id, x: +e.x.toFixed(2), z: +e.z.toFixed(2), r: 3.6, t: 1.3 }); return true; }
    return false;
  }
  // the Bridge Warden: a heavy slam where you stand (a red circle), and whoever it catches is thrown back a few metres:
  // along the ground, never over the edge of the crevasse, though it can stop right at it
  tickWarden(e, dt) {
    const B = e.bs ||= { slamCd: 3, cast: null }, t = this.ents.get(e.aggro); B.slamCd -= dt;
    if (!t || t.hp <= 0 || t.zone !== e.zone) { B.cast = null; return false; }
    const C = B.cast;
    if (C) { C.t -= dt; e.path = []; e.state = 'fight';
      if (C.t <= 0) { this.areaHit(e, C.x, C.z, C.r, 1.5, null, p => this.knockBack(p, e.x, e.z, 4.5)); this.events.push({ e: 'boom', x: +C.x.toFixed(2), z: +C.z.toFixed(2), el: 'slam' }); B.cast = null; }
      return true; }
    if (this.time - (e.swungAt ?? -9) < 0.8) return false;
    if (B.slamCd <= 0 && dist(e, t) < 6) { B.slamCd = rnd(5.5, 7.5); B.cast = { t: 1.2, x: t.x, z: t.z, r: 3.0 }; e.rot = Math.atan2(t.x - e.x, t.z - e.z);
      this.events.push({ e: 'tele', id: e.id, x: +t.x.toFixed(2), z: +t.z.toFixed(2), r: 3.0, t: 1.2 }); return true; }
    return false;
  }
  // the Pale Herald: a slow frost nova round herself (2 s to walk out of the red circle; caught, you're hurt and chilled),
  // and at half her life two Pale Cultists come to her call
  tickHerald(e, dt) {
    const B = e.bs ||= { novaCd: 4, called: false, cast: null }, t = this.ents.get(e.aggro); B.novaCd -= dt;
    if (!t || t.hp <= 0 || t.zone !== e.zone) { B.cast = null; return false; }
    const C = B.cast;
    if (C) { C.t -= dt; e.path = []; e.state = 'fight';
      if (C.t <= 0) { if (C.k === 'nova') { this.areaHit(e, C.x, C.z, C.r, 1.3, null, p => this.chill(p, 0.6, 3)); this.events.push({ e: 'boom', x: +C.x.toFixed(2), z: +C.z.toFixed(2), el: 'nova', r: C.r }); } B.cast = null; }
      return true; }
    if (!B.called && e.hp < e.maxHp * 0.5) {
      B.called = true; const L = Math.max(1, e.level - 1);
      for (const s of [-1, 1]) { const a = e.rot + s * 1.4, x = e.x + Math.sin(a) * 3, z = e.z + Math.cos(a) * 3; const at = walkable(this.grids[e.zone], x, z) ? { x, z } : { x: e.x, z: e.z };
        const c = this.spawnEnemy({ kind: 'pale_cultist', x: at.x, z: at.z, lvl: [L, L], pack: 'call~' + e.dg }, e.zone, e.dg); c.minion = true; c.aggro = t.id; this.events.push({ e: 'aggro', id: c.id }); }
      B.cast = { k: 'roar', t: 1.0 }; this.events.push({ e: 'summon', id: e.id }); return true; }
    if (this.time - (e.swungAt ?? -9) < 0.8) return false;
    if (B.novaCd <= 0 && dist(e, t) < 7) { B.novaCd = rnd(9, 12); B.cast = { k: 'nova', t: 2.0, x: e.x, z: e.z, r: 6 };
      this.events.push({ e: 'tele', id: e.id, x: +e.x.toFixed(2), z: +e.z.toFixed(2), r: 6, t: 2.0 }); return true; }
    return false;
  }
  // the Rime Caster (see RIME): keeps its distance, aims along a red line, throws an ice shard you can step aside from
  tickCaster(e, dt) {
    const t = this.ents.get(e.aggro); if (!t || t.hp <= 0 || t.zone !== e.zone) { e.bs = null; return false; }
    const B = e.bs ||= { aim: null, repathT: 0 }, d = dist(e, t), g = this.grids[e.zone], speed = e.def.speed * (1 - this.slowOf(e));
    if (B.aim) { B.aim.t -= dt; e.path = []; e.state = 'fight'; e.rot = Math.atan2(B.aim.tx - e.x, B.aim.tz - e.z); if (B.aim.t <= 0) { this.throwShard(e, B.aim.tx, B.aim.tz); B.aim = null; } return true; }
    if (d < RIME.BACK) {   // too close: back off
      if (!e.path.length) { const a = Math.atan2(e.x - t.x, e.z - t.z); for (const turn of [0, 0.7, -0.7, 1.4, -1.4]) { const x = e.x + Math.sin(a + turn) * 4, z = e.z + Math.cos(a + turn) * 4; if (walkable(g, x, z)) { this.pathTo(e, x, z); break; } } }
      e.state = this.stepPath(e, speed, dt) ? 'run' : 'fight'; return true; }
    if (d > RIME.RANGE - 1.5 || !lineOfSight(g, e.x, e.z, t.x, t.z)) {   // out of reach or out of sight: close in
      if ((B.repathT -= dt) <= 0 || !e.path.length) { B.repathT = 0.6; this.pathTo(e, t.x, t.z); }
      e.state = this.stepPath(e, speed, dt) ? 'run' : 'fight'; return true; }
    e.path = []; e.state = 'fight'; e.rot = Math.atan2(t.x - e.x, t.z - e.z);
    if (e.atkCd <= 0) { e.atkCd = e.def.atkRate; e.swungAt = this.time; B.aim = { t: RIME.AIM, tx: t.x, tz: t.z };
      this.events.push({ e: 'aim', id: e.id, x: +e.x.toFixed(2), z: +e.z.toFixed(2), tx: +t.x.toFixed(2), tz: +t.z.toFixed(2), t: RIME.AIM }); }
    return true;
  }
  throwShard(e, tx, tz) {
    const dx = tx - e.x, dz = tz - e.z, L = Math.hypot(dx, dz) || 1, vx = dx / L * RIME.SPEED, vz = dz / L * RIME.SPEED, id = 's' + this.nextId++;
    const q = { id, by: e.id, zone: e.zone, x: e.x + dx / L * 0.6, z: e.z + dz / L * 0.6, vx, vz, t: RIME.RANGE / RIME.SPEED, dmg: rnd(e.def.dmg[0], e.def.dmg[1]) * e.dmgMul };
    this.shots.push(q); this.events.push({ e: 'iceshard', sid: id, id: e.id, x: +q.x.toFixed(2), z: +q.z.toFixed(2), vx: +vx.toFixed(2), vz: +vz.toFixed(2), t: q.t });
  }
  tickShots(dt) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const q = this.shots[i]; q.x += q.vx * dt; q.z += q.vz * dt; q.t -= dt; let end = q.t <= 0 || !walkable(this.grids[q.zone], q.x, q.z);
      if (!end) for (const p of this.targets || []) if (p.zone === q.zone && p.hp > 0 && Math.hypot(p.x - q.x, p.z - q.z) <= RIME.R) {
        end = true; const rolled = !!p.roll, by = this.ents.get(q.by) || null; this.damage(p, q.dmg, by); if (!rolled && p.hp > 0) this.chill(p, 0.3, 2); break; }
      if (end) { this.shots.splice(i, 1); this.events.push({ e: 'shardend', sid: q.id, x: +q.x.toFixed(2), z: +q.z.toFixed(2) }); }
    }
  }
  // the Glacial Colossus (see COLOSSUS above): true = he acted this tick
  tickColossus(e, dt) {
    const C0 = COLOSSUS, B = e.bs ||= { slamCd: 4, iceCd: 3, ice: [], armourT: 0, whiteCd: 0, phase: 1, fightT: 0, cast: null, raged: false }, t = this.ents.get(e.aggro);
    // falling icicles land whatever else he's doing
    for (let i = B.ice.length - 1; i >= 0; i--) { const I = B.ice[i]; if ((I.t -= dt) > 0) continue; B.ice.splice(i, 1); this.areaHit(e, I.x, I.z, C0.ICICLE_R, 1.1); }
    if (!t || t.hp <= 0 || t.zone !== e.zone) {   // the fight's over (you fell or left): he calms down, and his rage clock starts again
      B.cast = null; B.fightT = 0; if (B.raged) { B.raged = false; e.dmgMul /= C0.ENRAGE_DMG; } return false; }
    B.fightT += dt; B.slamCd -= dt; B.iceCd -= dt;
    if (!B.raged && B.fightT >= C0.ENRAGE_T) { B.raged = true; e.dmgMul *= C0.ENRAGE_DMG; this.events.push({ e: 'enrage', id: e.id }); }
    const ph = e.hp > e.maxHp * 0.6 ? 1 : e.hp > e.maxHp * 0.3 ? 2 : 3;
    if (ph > B.phase) { B.phase = ph; this.events.push({ e: 'phase', id: e.id, n: ph });
      if (ph === 2) { e.armour = true; this.events.push({ e: 'armour', id: e.id, on: 1 }); }
      if (ph === 3) { e.armour = false; e.atkMul = C0.FAST; B.whiteCd = 0; } }
    if (ph === 2) {   // the ice armour: it melts beside a burning brazier, and forms again
      if (e.armour) { const H = dungeonOf(e.zone)?.hallBraziers || []; if (H.some(b => Math.hypot(b.x - e.x, b.z - e.z) <= C0.ARMOUR_REACH)) { e.armour = false; B.armourT = C0.ARMOUR_BACK; this.events.push({ e: 'armour', id: e.id, on: 0, x: +e.x.toFixed(2), z: +e.z.toFixed(2) }); } }
      else if ((B.armourT -= dt) <= 0) { e.armour = true; this.events.push({ e: 'armour', id: e.id, on: 1 }); }
    }
    if (ph === 3 && (B.whiteCd -= dt) <= 0) {   // a whiteout, and Shard Golems out of it (no more than six at once)
      B.whiteCd = C0.WHITEOUT_EVERY; this.events.push({ e: 'whiteout', id: e.dg && this.dungeons.get(e.dg)?.owner, t: C0.WHITEOUT_T });
      const L = Math.max(1, e.level - 2), have = [...this.ents.values()].filter(o => o.minion && o.dg === e.dg && o.hp > 0 && o.kind === 'shard_golem').length;
      for (let i = 0; i < Math.min(3, 6 - have); i++) { const a = Math.random() * Math.PI * 2, x = e.x + Math.sin(a) * 5, z = e.z + Math.cos(a) * 5; if (!walkable(this.grids[e.zone], x, z)) continue;
        const w = this.spawnEnemy({ kind: 'shard_golem', x, z, lvl: [L, L], pack: 'call~' + e.dg }, e.zone, e.dg); w.minion = true; w.aggro = t.id; this.events.push({ e: 'aggro', id: w.id }); }
    }
    const C = B.cast;
    if (C) { C.t -= dt; e.path = []; e.state = 'fight';
      if (C.t <= 0) { if (C.k === 'slam') { this.areaHit(e, C.x, C.z, C.r, 1.7); this.events.push({ e: 'boom', x: +C.x.toFixed(2), z: +C.z.toFixed(2), el: 'slam' }); } B.cast = null; }
      return true; }
    if (B.iceCd <= 0) {   // icicles: 3-5 red circles round you (one where you stand); he doesn't stop for it
      B.iceCd = ph === 1 ? rnd(6, 8) : rnd(9, 12); const n = 3 + Math.floor(Math.random() * 3), pts = [[t.x, t.z]];
      for (let i = 1; i < n; i++) { const a = Math.random() * Math.PI * 2, r = rnd(1.8, 4.5); pts.push([t.x + Math.sin(a) * r, t.z + Math.cos(a) * r]); }
      for (const [x, z] of pts) B.ice.push({ x, z, t: C0.ICICLE_T });
      this.events.push({ e: 'icicles', id: e.id, pts: pts.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]), r: C0.ICICLE_R, t: C0.ICICLE_T });
    }
    if (this.time - (e.swungAt ?? -9) < (e.combo % 3 === 0 ? 1.3 : 0.8)) return false;
    if (B.slamCd <= 0 && dist(e, t) < 5.5) {   // the slam: a red circle where you stand, a second to get out
      B.slamCd = rnd(6.5, 8.5); B.cast = { k: 'slam', t: 1.1, x: t.x, z: t.z, r: 3.4 }; e.rot = Math.atan2(t.x - e.x, t.z - e.z);
      this.events.push({ e: 'tele', id: e.id, x: +t.x.toFixed(2), z: +t.z.toFixed(2), r: 3.4, t: 1.1 }); return true; }
    return false;
  }
  // fire landing at (x, z) within r: lights any brazier it reaches (Explosive Arrow, Incendiary Shot, Flame Vault, burning hits)
  fireAt(p, x, z, r) {
    const D = p?.dg && this.dungeons.get(p.dg); if (!D?.ob || p.zone !== D.zone) return;
    DUNGEONS[D.key].braziers.forEach((B, i) => { if (!D.ob.br[i] && Math.hypot(B.x - x, B.z - z) <= r + 0.9) this.lightBrazier(D, i); });
  }
  // the nearest unlit brazier within reach of a player, for the interact key (F)
  brazierNear(p, reach = 2.6) {
    const D = p.dg && this.dungeons.get(p.dg); if (!D?.ob || p.zone !== D.zone) return -1;
    let best = -1, bd = reach; DUNGEONS[D.key].braziers.forEach((B, i) => { const d = Math.hypot(B.x - p.x, B.z - p.z); if (!D.ob.br[i] && d <= bd) { bd = d; best = i; } });
    return best;
  }
  // the boss's fighting: a telegraphed slam where you stand, a charge across the chamber, and wolves called in at
  // two thirds and one third of its life. While it's doing one it does nothing else. true = it acted this tick
  tickHollow(e, dt) {
    const d = e.def, B = e.bs ||= { slamCd: 3.5, chargeCd: 6, called: 0, cast: null }, t = this.ents.get(e.aggro);
    B.slamCd -= dt; B.chargeCd -= dt;
    if (!t || t.hp <= 0 || t.zone !== e.zone) { B.cast = null; return false; }
    const hitAll = (x, z, r, mul, done) => { for (const p of this.targets) if (p.zone === e.zone && p.hp > 0 && !(done && done.has(p.id)) && Math.hypot(p.x - x, p.z - z) <= r) {
      done?.add(p.id); this.damage(p, rnd(d.dmg[0], d.dmg[1]) * e.dmgMul * mul, e); } };
    const C = B.cast;
    if (C) {
      C.t -= dt; e.path = [];
      if (C.k === 'slam') { e.state = 'fight'; if (C.t <= 0) { hitAll(C.x, C.z, C.r, 1.7); this.events.push({ e: 'boom', x: +C.x.toFixed(2), z: +C.z.toFixed(2), el: 'slam' }); B.cast = null; } }
      else if (C.k === 'roar') { e.state = 'fight'; if (C.t <= 0) B.cast = null; }
      else if (C.k === 'charge') {
        if (!C.go) { e.state = 'fight'; if (C.t <= 0) { C.go = true; C.t = 0.8; } }   // winding up
        else {
          e.state = 'run'; const dx = C.tx - e.x, dz = C.tz - e.z, L = Math.hypot(dx, dz), step = Math.min(L, 11 * dt);
          if (L > 0.25) { const nx = e.x + dx / L * step, nz = e.z + dz / L * step; if (walkable(this.grids[e.zone], nx, nz)) { e.x = nx; e.z = nz; } else C.t = 0; }
          hitAll(e.x, e.z, 1.9, 1.3, C.hit);
          if (C.t <= 0 || L <= 0.25) B.cast = null;
        }
      }
      return true;
    }
    // calling the pack: at two thirds and one third of its life, three cave wolves come out of the dark
    const want = e.hp < e.maxHp * 0.34 ? 2 : e.hp < e.maxHp * 0.67 ? 1 : 0;
    if (B.called < want) {
      B.called++; const D = this.dungeons.get(e.dg), L = Math.max(1, e.level - 2);
      for (let i = 0; i < 3; i++) { const a = e.rot + Math.PI + (i - 1) * 0.9, x = e.x + Math.sin(a) * 4, z = e.z + Math.cos(a) * 4;
        if (!walkable(this.grids[e.zone], x, z)) continue;
        const w = this.spawnEnemy({ kind: dungeonOf(e.zone)?.minion || 'cave_wolf', x, z, lvl: [L, L], pack: 'call~' + e.dg }, e.zone, e.dg); w.minion = true; w.aggro = t.id; this.events.push({ e: 'aggro', id: w.id }); }
      B.cast = { k: 'roar', t: 1.4 }; this.events.push({ e: 'summon', id: e.id }); return true;
    }
    const dd = dist(e, t), face = () => { e.rot = Math.atan2(t.x - e.x, t.z - e.z); };
    if (this.time - (e.swungAt ?? -9) < (e.combo % 3 === 0 ? 1.3 : 0.8)) return false;   // let a paw swipe (or the two-swipe maul) finish before a skill
    if (B.slamCd <= 0 && dd < 5.5) {   // a red circle where you stand; get out of it within a second
      B.slamCd = rnd(6.5, 8.5); B.cast = { k: 'slam', t: 1.1, x: t.x, z: t.z, r: 3.4 }; face();
      this.events.push({ e: 'tele', id: e.id, x: +t.x.toFixed(2), z: +t.z.toFixed(2), r: 3.4, t: 1.1 }); return true; }
    if (B.chargeCd <= 0 && dd > 5 && dd < 17) {   // lowers its head, then charges through where you stood
      B.chargeCd = rnd(8, 11); const k = (dd + 2.5) / dd; B.cast = { k: 'charge', t: 0.7, tx: e.x + (t.x - e.x) * k, tz: e.z + (t.z - e.z) * k, go: false, hit: new Set() }; face();
      this.events.push({ e: 'charge', id: e.id, x: +B.cast.tx.toFixed(2), z: +B.cast.tz.toFixed(2), t: 0.7 }); return true; }
    return false;
  }
  // what the boss leaves: a pile of gold, a guaranteed Unique (sometimes a Legendary) for your class, and three more
  // items with a big bonus to rarity
  // a guardian's drop: better than an elite's (a Unique for your class, 15% a Legendary, one more item with +100% rarity);
  // its Frost Rune drops separately (dgKill)
  // materials in a drop (15 Nov 2026): Iron Scrap [min, max] (more at higher levels), and a chance of Golden Stones
  stoneDrop([a, b]) { return stoneDrops(a + Math.floor(Math.random() * (b - a + 1))); }   // a to b crafting stones, of random kinds
  matDrops(L, scrap, gstone) { const out = [], k = 1 + L / 30, n = Math.round(rnd(scrap[0], scrap[1]) * k);
    if (n > 0) out.push({ mat: 'scrap', n }); const g = Math.floor(gstone) + (Math.random() < gstone % 1 ? 1 : 0); if (g > 0) out.push({ mat: 'gstone', n: g }); return out; }
  miniLoot(p, t) {
    const L = t.level, drops = [{ gold: Math.round(rnd(22, 34) * L * (1 + p.S.gf / 100)) }];
    const own = Object.keys(LEGENDARIES).find(k => LEGENDARIES[k].boss === t.kind);   // its own Legendary, now and then
    drops.push({ item: own && Math.random() < BOSS_LEG_CHANCE.mini ? genItem(L, { leg: own, cls: p.cls }) : genItem(L, { rarity: Math.random() < 0.15 ? 3 : 2, cls: p.cls }) });
    drops.push({ item: genItem(L, { mf: p.S.mf + 100, cls: Math.random() < 0.7 ? p.cls : undefined }) });
    if (Math.random() < 0.5) drops.push({ item: genPotion('hp_potion', 1) });
    drops.push(...this.matDrops(L, [8, 12], 0.3));   // a guardian: some scrap, now and then a Golden Stone
    drops.push(...this.stoneDrop(STONE_DROP.mini));
    return drops;
  }
  bossLoot(p, t) {
    const L = t.level, drops = [{ gold: Math.round(rnd(45, 70) * L * (1 + p.S.gf / 100)) }];
    const own = Object.keys(LEGENDARIES).find(k => LEGENDARIES[k].boss === t.kind);   // the Colossus's own Legendary, now and then
    drops.push({ item: own && Math.random() < BOSS_LEG_CHANCE.boss ? genItem(L, { leg: own, cls: p.cls }) : genItem(L, { rarity: Math.random() < 0.3 ? 3 : 2, cls: p.cls }) });
    for (let i = 0; i < 3; i++) drops.push({ item: genItem(Math.max(1, L + Math.floor(rnd(0, 3))), { mf: p.S.mf + 150, cls: Math.random() < 0.7 ? p.cls : undefined }) });
    drops.push({ item: genPotion('hp_potion', 2) });
    drops.push(...this.matDrops(L, [15, 25], 1.5));   // a boss: a pile of scrap, a Golden Stone and half the time another
    drops.push(...this.stoneDrop(STONE_DROP.boss));
    return drops;
  }

  // ------------------------------------------------------------ players
  addPlayer(id, name, look, cls, save = null) {
    const p = this.makePlayer(id, name, look, cls, save);
    this.ents.set(id, p);
    this.autoQuests(p); for (const q in p.qstate) this.onStep(p, q); // the tutorial starts by itself; an escort under way starts again
    return p;
  }
  // a saved character as the dashboard shows it, without putting them in the world (server: POST /api/summary)
  preview(save) {
    const p = this.makePlayer('preview', save?.name, save?.look, save?.cls, save);
    const S = { ...p.S }; delete S.leg; delete S.sets;
    return { name: p.name, cls: p.cls, look: p.look, level: p.level, xp: p.xp, xpn: xpNeed(p.level), gold: p.gold, kills: p.kills, stats: S, equip: p.equip, quests: p.quests, qstate: p.qstate, play: p.play, zone: p.zone, savedAt: save?.savedAt || null };
  }
  makePlayer(id, name, look, cls, save = null) {
    if (save && CLASSES[save.cls]) { name = save.name; look = save.look; cls = save.cls; }
    cls = CLASSES[cls] ? cls : 'warrior';
    const sp = ZONES.town.spawn;
    const p = { id, kind: 'player', cls, name: (typeof name === 'string' && name.trim() ? name.trim() : 'Stranger').slice(0, 18), look: look | 0, zone: 'town',
      x: sp.x + rnd(-1.5, 1.5), z: sp.z + rnd(-1.5, 1.5), rot: 0, level: 1, xp: 0, gold: 50,
      path: [], state: 'idle', target: null, skill: null, skillPos: null, portal: null, pickup: null, atkCd: 0, repathT: 0,
      lastHurt: -99, deadT: 0, hitQ: [], kills: 0, quests: {}, qstate: {}, emberN: 0, oathN: 0, shroudT: 0, pilgrimT: 0,
      inv: new Array(INV_SIZE).fill(null), equip: Object.fromEntries(SLOTS.map(s => [s, null])),
      skills: {}, bar: { rmb: null, k1: null, k2: null, k3: null, k4: null }, skillPts: 1, passives: new Set(['root']), passivePts: 0, paths: {}, mastery: [],
      cds: {}, buffs: [], roll: null, rollCd: 0, leap: null, pvp: false, potCd: 0, vendor: [], dirty: true,
      play: { total: 0, days: {}, session: 0, last: 0 }, playMark: Date.now() };   // playtime in seconds: all time, per day (last 14 days), this session, the previous session
    // starting kit
    if (cls === 'warrior') { p.equip.weapon = genItem(1, { base: 'sword1', rarity: 0 }); p.equip.offhand = genItem(1, { base: 'shield', rarity: 0 }); p.skills.heavy = 1; p.bar.rmb = 'heavy'; }
    else { p.equip.weapon = genItem(1, { base: 'bow', rarity: 0 }); p.skills.power = 1; p.bar.rmb = 'power'; }
    p.skillPts = 0;
    p.equip.body = genItem(1, { base: 'body', rarity: 0 });
    p.ptier = { hp_potion: 1, mp_potion: 1 };
    p.mats = { scrap: 0, gstone: 0 };   // salvage materials (Iron Scrap, Golden Stones)   // the potion size you've reached (bigger bottles are bought from Mira)
    this.addToInv(p, genPotion('hp_potion', 4)); this.addToInv(p, genPotion('mp_potion', 3));
    p.vendor = vendorStock(1, cls);
    if (save) this.restore(p, save);
    this.recalc(p); p.hp = p.S.maxHp; p.mp = p.S.maxMp;
    return p;
  }
  // time played, counted up to now (called when the character is saved)
  tally(p) {
    const now = Date.now(), add = Math.max(0, Math.min(3600, (now - (p.playMark || now)) / 1000)); p.playMark = now;
    const P = p.play ||= { total: 0, days: {}, session: 0, last: 0 }, day = new Date(now).toISOString().slice(0, 10);
    P.total += add; P.session += add; P.days[day] = (P.days[day] || 0) + add;
    for (const d of Object.keys(P.days).sort().slice(0, -14)) delete P.days[d];
  }
  // ---- saving: everything a character keeps between sessions, and where they were (fights are not kept)
  // where to put a character next time: where they stand; outside the cave mouth if they were in the dungeon (their
  // copy ends when they go); nowhere (the town square) if they quit while dead outside it
  placeOf(p) {
    const DG = dungeonOf(p.zone), inCaveNow = p.dg || !!DG, O = (DG || CAVE).outside, out = { zone: 'town', x: O.x, z: O.z, rot: 0 };
    if (p.hp <= 0) return inCaveNow ? out : null;
    if (inCaveNow) return out;
    return { zone: baseZone(p.zone) === 'home' ? 'home' : p.zone, x: +p.x.toFixed(2), z: +p.z.toFixed(2), rot: +(p.rot || 0).toFixed(2) };   // your house: its own copy again next time
  }
  serialize(p) {
    this.tally(p);
    return { v: SAVE_VERSION, pos: this.placeOf(p), name: p.name, cls: p.cls, look: p.look, level: p.level, xp: Math.floor(p.xp), gold: p.gold, kills: p.kills, play: p.play,
      quests: p.quests, qstate: p.qstate, inv: p.inv, equip: p.equip, skills: p.skills, bar: p.bar, skillPts: p.skillPts,
      passives: [...p.passives], passivePts: p.passivePts, paths: p.paths, tree: TREE_VERSION, vendor: p.vendor, clears: p.clears || {}, ptier: p.ptier, mats: p.mats, savedAt: Date.now() };
  }
  restore(p, s) {
    const num = (v, d, lo = 0, hi = 1e9) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : d;
    p.level = num(s.level, 1, 1, 100); p.xp = num(s.xp, 0); p.gold = num(s.gold, 0); p.kills = num(s.kills, 0);
    if (s.play && typeof s.play === 'object') { const P = s.play, days = {}; for (const [d, v] of Object.entries(P.days || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(v)) days[d] = Math.max(0, v);
      p.play = { total: num(P.total, 0), days, session: 0, last: num(P.session, 0) || num(P.last, 0) }; }   // the session that just ended becomes "last"; a new one starts at 0
    if (s.quests && typeof s.quests === 'object') p.quests = { ...s.quests };
    if (s.clears && typeof s.clears === 'object') p.clears = Object.fromEntries(Object.entries(s.clears).filter(([k, v]) => DUNGEONS[k] && Number.isFinite(v)).map(([k, v]) => [k, num(v, 0)]));   // dungeons cleared (first-clear rewards)
    // quests in progress: kills counted so far, for quests that exist and aren't done
    if (s.qstate && typeof s.qstate === 'object') for (const [k, st] of Object.entries(s.qstate)) if (QUESTS[k] && !p.quests[k] && st && typeof st === 'object')
      p.qstate[k] = { s: num(st.s, 0, 0, QUESTS[k].steps.length), n: num(st.n, 0), got: Array.isArray(st.got) ? st.got.filter(Number.isInteger) : [] };
    if (Array.isArray(s.inv)) { p.inv = new Array(INV_SIZE).fill(null); s.inv.slice(0, INV_SIZE).forEach((it, i) => { if (it && typeof it === 'object') p.inv[i] = it; }); }
    if (s.equip && typeof s.equip === 'object') for (const k of SLOTS) p.equip[k] = s.equip[k] && typeof s.equip[k] === 'object' ? s.equip[k] : null;   // before the belt check: a worn belt holds more
    // the potion belt (15 Nov 2026): a save from before it may carry more than fits (BELT, plus a worn belt's bonus); the rest are sold for you
    for (const base of ['hp_potion', 'mp_potion']) { let have = 0;
      for (let i = 0; i < p.inv.length; i++) { const it = p.inv[i]; if (!it || it.base !== base) continue; it.tier = potionTier(it); const keep = Math.max(0, Math.min(it.qty, beltCap(p.equip, base) - have));
        if (keep < it.qty) p.gold += sellPrice({ ...it, qty: it.qty - keep }); have += keep; if (keep) it.qty = keep; else p.inv[i] = null; } }
    if (s.mats && typeof s.mats === 'object') p.mats = { scrap: num(s.mats.scrap, 0), gstone: num(s.mats.gstone, 0) };
    if (s.ptier && typeof s.ptier === 'object') for (const b of ['hp_potion', 'mp_potion']) p.ptier[b] = num(s.ptier[b], 1, 1, POTION_TIERS.length);
    for (const it of p.inv) if (it?.slot === 'potion') p.ptier[it.base] = Math.max(p.ptier[it.base] || 1, potionTier(it));   // at least the size you carry
    if (s.skills && typeof s.skills === 'object') { p.skills = {}; for (const [k, r] of Object.entries(s.skills)) if (ACTIVE[k]?.cls === p.cls) p.skills[k] = num(r, 1, 1, MAX_RANK); }
    if (s.bar && typeof s.bar === 'object') for (const k of BAR_KEYS) p.bar[k] = p.skills[s.bar[k]] ? s.bar[k] : null;
    p.skillPts = num(s.skillPts, 0, 0, 200);
    // the passive tree was redone on 14 Nov 2026 (TREE_VERSION 2): a character from the old one gets every point back to
    // spend afresh; after that, only nodes that no longer exist are refunded
    let lost = 0;
    if (Array.isArray(s.passives)) { p.passives = new Set(['root']); for (const n of s.passives) { if (n === 'root') continue; if (s.tree === TREE_VERSION && PASSIVES[n]) p.passives.add(n); else lost++; } }
    p.passivePts = num(s.passivePts, 0, 0, 200) + lost;
    // back where they left off: a zone that exists (not a dungeon copy), on walkable ground; if the map has changed
    // under them, the nearest walkable spot; failing that, the town square
    const P = s.pos;
    if (P && typeof P === 'object' && ZONES[P.zone] && !ZONES[P.zone].cave && Number.isFinite(P.x) && Number.isFinite(P.z)) {
      const g = this.grids[P.zone], [c, r] = toCell(g, P.x, P.z), free = walkable(g, P.x, P.z) ? [c, r] : nearestFree(g, c, r, 8);
      if (free) { const [x, z] = free[0] === c && free[1] === r ? [P.x, P.z] : cellCenter(g, free[0], free[1]); Object.assign(p, { zone: P.zone === 'home' ? homeZone(p) : P.zone, x, z, rot: Number.isFinite(P.rot) ? P.rot : 0 }); }
    }
    // archer skill tree: picks are replayed in order through the same rule as picking, so a bad save can't
    // skip one. A save from before the tree (no `tree`) gets every skill but Power Shot refunded to choose again.
    p.paths = {};
    if (p.cls === 'archer') {
      if (s.tree && s.paths && typeof s.paths === 'object') {
        for (const l of PATH_LEVELS) if (canPickPath(p, l, s.paths[l])) p.paths[l] = s.paths[l];
        for (const [k, r] of Object.entries(s.skills || {})) if (!ACTIVE[k]) p.skillPts += Math.max(0, (r | 0) - 1); // a tree skill that was replaced
      }
      else for (const k in p.skills) if (k !== 'power') { p.skillPts += p.skills[k]; delete p.skills[k]; }
      const picked = new Set(PATH_LEVELS.map(l => PATHS[l][p.paths[l]]).filter(Boolean));
      for (const k in p.skills) if (ACTIVE[k].path && !picked.has(k)) { p.skillPts += p.skills[k] - 1; delete p.skills[k]; } // rank 1 came free with the pick
      for (const k of picked) p.skills[k] ||= 1;
      for (const k in p.skills) if (p.skills[k] > maxRank(k)) { p.skillPts += p.skills[k] - maxRank(k); p.skills[k] = maxRank(k); } // ranks above 5 are refunded
      for (const k of BAR_KEYS) if (!p.skills[p.bar[k]]) p.bar[k] = null;
    }
    p.mastery = masteries(p);
    p.vendor = Array.isArray(s.vendor) && s.vendor.length ? s.vendor : vendorStock(p.level, p.cls);
  }
  // ---- the stash (17 Nov 2026; rules in shared/items.js). The server attaches each player to their owner's stash after
  // addPlayer (an account's: 'a:<user>', a guest's own: 'g:<key>'); characters of one account online at once share the
  // same object. Every change bumps `ver` (privateFor sends it again) and pushes a 'stash' event (the server saves).
  attachStash(p, owner, data) {
    let st = this.stashes.get(owner); if (!st) { st = cleanStash(data); this.stashes.set(owner, st); }
    p.stashOwner = owner; p.stashSent = 0; return st;
  }
  stashOf(p) { return p?.stashOwner ? this.stashes.get(p.stashOwner) || null : null; }
  stashChanged(p) { const st = this.stashOf(p); if (!st) return; st.ver++; this.events.push({ e: 'stash', id: p.id }); }   // never the owner: events go to everyone, and a guest's owner holds their save key
  // when nobody of that owner is online any more: what to save, and the stash leaves memory
  releaseStash(owner) { for (const e of this.ents.values()) if (e.kind === 'player' && e.stashOwner === owner) return null; const st = this.stashes.get(owner); this.stashes.delete(owner); return st || null; }
  removePlayer(id) { const pl = this.ents.get(id); if (pl?.dg) this.endDungeon(pl.dg); this.ents.delete(id); for (const e of [...this.ents.values()]) { if (e.aggro === id) e.aggro = null; if (e.kind === 'escort' && e.owner === id) this.ents.delete(e.id); } }
  recalc(p) { p.S = computeStats(p); p.maxHp = p.S.maxHp; p.maxMp = p.S.maxMp; p.maxSt = p.S.maxSt; p.hp = Math.min(p.hp ?? p.maxHp, p.maxHp); p.mp = Math.min(p.mp ?? p.maxMp, p.maxMp); p.st = Math.min(p.st ?? p.maxSt, p.maxSt); p.dirty = true; }
  // potions go on the belt: at most BELT of each kind (any sizes together), more with a belt worn (beltCap). Returns true when all of it went in; 'part'
  // when only some did (the rest stays in `it`, which then holds what's left over); false when none did
  addToInv(p, it) {
    if (it.slot === 'potion') {
      const room = beltCap(p.equip, it.base) - this.potCount(p, it.base); if (room <= 0) return false;
      const n = Math.min(it.qty, room), st = p.inv.find(x => x && x.base === it.base && potionTier(x) === potionTier(it));
      if (st) st.qty += n; else { const i = p.inv.indexOf(null); if (i < 0) return false; p.inv[i] = { ...it, qty: n, uid: it.qty > n ? it.uid + 'b' : it.uid }; }
      p.dirty = true; if (n < it.qty) { it.qty -= n; return 'part'; } return true;
    }
    if (it.slot === 'stone') {   // crafting stones: onto the stacks of that kind you have (up to STONE_STACK each), then into empty cells
      const total = it.qty;
      for (const x of p.inv) if (x && x.slot === 'stone' && x.base === it.base && x.qty < STONE_STACK && it.qty > 0) { const n = Math.min(it.qty, STONE_STACK - x.qty); x.qty += n; it.qty -= n; }
      while (it.qty > 0) { const i = p.inv.indexOf(null); if (i < 0) break; const n = Math.min(it.qty, STONE_STACK); p.inv[i] = { ...it, qty: n, uid: it.uid + (it.qty > n ? 's' + i : '') }; it.qty -= n; }
      if (it.qty < total) p.dirty = true;
      return it.qty <= 0 ? true : it.qty < total ? 'part' : false;
    }
    const i = p.inv.indexOf(null); if (i < 0) return false; p.inv[i] = it; p.dirty = true; return true;
  }
  potCount(p, base) { return p.inv.reduce((a, x) => a + (x && x.base === base ? x.qty : 0), 0); }
  // a potion found or given comes in your size: the biggest bottle of that kind you've bought (p.ptier)
  retier(p, it) { if (it?.slot !== 'potion' || !p?.ptier) return it; const t = p.ptier[it.base] || 1; if (potionTier(it) !== t) Object.assign(it, genPotion(it.base, it.qty, t), { uid: it.uid }); return it; }
  canHurt(a, t) { // PvP only between flagged players outside the walls
    if (t?.kind === 'escort') return false; // the people you escort are never targets for players
    if (!t || t === a || t.hp <= 0 || t.zone !== a.zone) return false;
    if (t.kind !== 'player') return a.kind === 'player';
    return a.kind === 'player' && a.pvp && t.pvp && !SAFE(a.zone, a.x) && !SAFE(t.zone, t.x);
  }

  // ------------------------------------------------------------ input from a client
  handle(id, m) {
    const p = this.ents.get(id); if (!p || p.kind !== 'player') return;
    if (m.t === 'chat') {   // chat (17 Nov 2026): everyone reads it in the log, and it shows over your head to those near you
      const text = String(m.text || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, '').replace(/\s+/g, ' ').trim().slice(0, CHAT.len); if (!text) return;
      const P = this.ents.get(id); if (!P) return; const now = this.time, T = P.chatT ||= []; while (T.length && T[0] < now - CHAT.per) T.shift();
      if (T.length >= CHAT.max) return void this.events.push({ e: 'deny', id, msg: 'You are sending messages too fast' });
      T.push(now); this.events.push({ e: 'chat', id, text }); return; }
    // quests (shared/quests.js): the server decides; the client only asks
    // ids from a message are looked up only as the object's own keys: '__proto__' or 'constructor' must find nothing
    const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k) ? o[k] : undefined;
    const nearNpc = npc => { const N = own(QUEST_NPCS, npc); return N && p.zone === 'town' && Math.hypot(p.x - N.x, p.z - N.z) < 5; };
    if (m.t === 'questaccept') { const Q = own(QUESTS, m.id); if (Q && !Q.auto && questState(p, m.id) === 'offer' && nearNpc(Q.from)) this.startQuest(p, m.id); return; }
    if (m.t === 'quest') { const Q = own(QUESTS, m.id); if (Q && Q.to && questState(p, m.id) === 'ready' && nearNpc(Q.to)) this.completeQuest(p, m.id); return; }
    if (m.t === 'talk') { if (nearNpc(m.npc)) this.qEvent(p, 'talk', { npc: m.npc }); return; }
    if (m.t === 'gather') { // pick up a quest item lying in the world
      const st = own(p.qstate, m.q), step = st && stepOf(p, m.q), spot = step?.type === 'collect' && step.spots[m.i];
      if (!spot || st.got.includes(m.i) || p.zone !== 'town' || Math.hypot(p.x - spot[0], p.z - spot[1]) > 2.5) return;
      st.got.push(m.i); this.events.push({ e: 'gather', id, q: m.q, i: m.i, s: st.s, item: step.item }); this.qAdvance(p, m.q, 1); return;
    }
    if (m.t === 'pvp') { p.pvp = !!m.on; p.dirty = true; this.events.push({ e: 'pvp', id, on: p.pvp }); return; }
    if (m.t === 'dev' && this.dev) {   // testing only: the server must be started with RAVENHOLD_DEV=1
      try { return this.devCmd(p, m); } catch (err) { this.events.push({ e: 'deny', id: p.id, msg: `Test command failed: ${err.message}` }); return; } }   // a bad test command (a typo, a potion as an item base) mustn't take the server down
    if (m.t === 'inv') return this.invOp(p, m);
    if (m.t === 'learn') return this.learn(p, m.s);
    if (m.t === 'bind') { if (BAR_KEYS.includes(m.key) && (m.s === null || own(p.skills, m.s))) { for (const k of BAR_KEYS) if (p.bar[k] === m.s && m.s) p.bar[k] = null; p.bar[m.key] = m.s; p.dirty = true; if (m.s) this.qEvent(p, 'bind'); } return; }
    if (m.t === 'passive') { if (p.passivePts > 0 && canAllocate(p.passives, m.id)) { p.passives.add(m.id); p.passivePts--; this.recalc(p); this.qEvent(p, 'passive'); } return; }
    if (m.t === 'respec') { // reset the archer tree, in town, for gold: every rank above the free first one comes back as points
      const deny = msg => this.events.push({ e: 'deny', id, msg });
      if (p.cls !== 'archer' || !hasTreePicks(p)) return deny('Nothing to reset');
      if (!SAFE(p.zone, p.x)) return deny('The skill tree can only be reset in town');
      const cost = respecCost(p); if (p.gold < cost) return deny(`Resetting costs ${cost} gold`);
      for (const k in p.skills) if (ACTIVE[k]?.path) { p.skillPts += p.skills[k] - 1; delete p.skills[k]; }
      for (const k of BAR_KEYS) if (!p.skills[p.bar[k]]) p.bar[k] = null;
      p.paths = {}; p.mastery = []; p.buffs = p.buffs.filter(b => !ACTIVE[b.s]?.path); p.gold -= cost; this.recalc(p);
      this.events.push({ e: 'respec', id, cost }); return;
    }
    if (m.t === 'path') { // unlock a skill in the archer tree, at rank 1
      if (!canPickPath(p, m.lvl, m.el)) return;
      const s = PATHS[+m.lvl][m.el]; p.paths[+m.lvl] = m.el; p.skills[s] = 1; p.mastery = masteries(p); p.dirty = true;
      const free = BAR_KEYS.find(k => !p.bar[k]); if (free) p.bar[free] = s;
      this.qEvent(p, 'learn');
      this.events.push({ e: 'pathpick', id, lvl: +m.lvl, el: m.el, s }); return;
    }
    if (p.hp <= 0) return;
    if (m.t === 'potion') return this.drink(p, m.kind === 'mp' ? 'mp_potion' : 'hp_potion');
    if (m.t === 'roll') { if (p.tpCast > 0) this.cancelTownPortal(p); return this.startRoll(p, +m.x, +m.z); }
    if (p.roll || p.leap) return; // committed to a roll/leap
    const clear = () => { p.target = null; p.skill = null; p.skillPos = null; p.portal = null; p.pickup = null; p.chest = null; p.brz = null; if (p.tpCast > 0) this.cancelTownPortal(p); };
    if (m.t === 'move') { clear(); this.pathTo(p, +m.x, +m.z); if (!p.path.length && Math.hypot(+m.x - p.x, +m.z - p.z) > 2) this.gateHint(p, true); }   // no way there: if a gate is shut, say what opens it
    else if (m.t === 'attack') { const t = this.ents.get(m.id); if (this.canHurt(p, t)) { clear(); p.target = t.id; p.repathT = 0; } }
    else if (m.t === 'portal' && (m.id === 'tp-back' || m.id === 'tp-home')) {   // your town portal: the town end takes you back, the far end home
      const T = p.tp, at = !T ? null : m.id === 'tp-back' && p.zone === 'town' ? T.home : m.id === 'tp-home' && p.zone === T.from.zone ? T.from : null;
      if (at) { clear(); p.portal = m.id; this.pathTo(p, at.x, at.z); } }
    else if (m.t === 'portal' && m.id === 'dg-home') { const D = p.dg && this.dungeons.get(p.dg); if (D?.home && p.zone === D.zone) { clear(); p.portal = 'dg-home'; this.pathTo(p, D.home.x, D.home.z); } }   // the way out after the boss
    else if (m.t === 'portal') { const po = PORTALS.find(q => q.id === m.id && q.zone === baseZone(p.zone)); if (po) { clear(); p.portal = po.id; this.pathTo(p, po.x, po.z); } }
    else if (m.t === 'townportal') this.startTownPortal(p);
    else if (m.t === 'pickup') { const l = this.loot.get(m.id); if (l && l.zone === p.zone) { clear(); p.pickup = l.id; this.pathTo(p, l.x, l.z); } }
    else if (m.t === 'chest') { const c = this.chests.get(m.id); if (c && c.zone === p.zone && !c.open) { clear(); p.chest = c.id; if (Math.hypot(p.x - c.x, p.z - c.z) > CHEST_RULES.reach) this.pathTo(p, c.x, c.z); } }
    else if (m.t === 'cast') { if (p.tpCast > 0) this.cancelTownPortal(p); this.cast(p, m); }
    else if (m.t === 'interact') { const i = this.brazierNear(p); if (i >= 0) this.lightBrazier(this.dungeons.get(p.dg), i); }   // F
    else if (m.t === 'brazier') { const D = p.dg && this.dungeons.get(p.dg), B = D?.ob && DUNGEONS[D.key].braziers[m.i]; if (B && !D.ob.br[m.i]) { clear(); p.brz = m.i; if (Math.hypot(p.x - B.x, p.z - B.z) > 2.2) this.pathTo(p, B.x, B.z); } }   // clicked: walk up and light it
  }

  // ------------------------------------------------------------ inventory / vendors
  invOp(p, m) {
    // places: the bag ({c:'inv', i}), what you wear ({c:'eq', i: slot}) and the stash ({c:'st', t: tab, i}), only at the chest
    const ST = this.stashOf(p), deny = msg => this.events.push({ e: 'deny', id: p.id, msg });
    const get = a => a.c === 'inv' ? p.inv[a.i] : a.c === 'eq' ? p.equip[a.i] : a.c === 'st' ? ST.tabs[a.t][a.i] : null;
    const set = (a, v) => { if (a.c === 'inv') p.inv[a.i] = v; else if (a.c === 'st') ST.tabs[a.t][a.i] = v; else p.equip[a.i] = v; };
    const valid = a => a && ((a.c === 'inv' && a.i >= 0 && a.i < INV_SIZE) || (a.c === 'eq' && SLOTS.includes(a.i)) || (a.c === 'st' && ST && Number.isInteger(a.t) && a.t >= 0 && a.t < ST.tabs.length && Number.isInteger(a.i) && a.i >= 0 && a.i < STASH_SIZE));
    const fits = (it, a) => !it || a.c === 'inv' || (a.c === 'st' && canStash(it)) || (it.slot === a.i && canEquip(it, p.cls, p.level));
    const nearVendor = v => { const V = VENDORS.find(x => x.id === v); return V && p.zone === 'town' && Math.hypot(p.x - V.x, p.z - V.z) < 4.5 ? V : null; };
    const nearStash = () => baseZone(p.zone) === STASH.zone;   // anywhere in your house: it's yours alone
    const touched = (...a) => { if (a.some(x => x?.c === 'st')) this.stashChanged(p); };
    if ([m.a, m.b].some(a => a?.c === 'st') || m.op === 'deposit' || m.op === 'withdraw' || m.op === 'stashTab') {   // anything in the stash: only at the chest
      if (!ST) return deny('You have no stash here');
      if (!nearStash()) return deny('Your stash is in your house, by the market square');
    }
    if (m.op === 'move') {
      if (!valid(m.a) || !valid(m.b)) return;
      const A = get(m.a), B = get(m.b); if (!A) return;
      if (A.slot === 'stone' && B) {   // a stone dropped on a stack of its kind (they merge), another kind (they swap) or an item (it works on it)
        if (B.slot === 'stone' && B.base === A.base) { const n = Math.min(A.qty, STONE_STACK - B.qty); if (n <= 0) return; B.qty += n; A.qty -= n; if (A.qty <= 0) set(m.a, null); p.dirty = true; touched(m.a, m.b); return; }
        if (B.slot !== 'stone') { this.useStone(p, m.a, A, m.b, B, m.key, () => set(m.a, null)); touched(m.a, m.b); return; }
      }
      if ((m.a.c === 'st' || m.b.c === 'st') && (!fits(A, m.b) || !fits(B, m.a))) return deny([A, B].some(x => x?.slot === 'potion') ? 'Potions stay on your belt' : 'That cannot go in the stash');
      if (A.slot === 'stone' && m.b.c === 'eq') { this.events.push({ e: 'deny', id: p.id, msg: `Drop the ${A.name} on an item` }); return; }
      if (!fits(A, m.b) || !fits(B, m.a)) { this.events.push({ e: 'deny', id: p.id, msg: !canEquip(A, p.cls, p.level) ? (A.lvl > p.level ? `Requires level ${A.lvl}` : 'Your class cannot use this') : 'Cannot place there' }); return; }
      // two-handed weapons and shields exclude each other
      if (m.b.c === 'eq' && m.b.i === 'weapon' && (A.base === 'sword2' || A.base === 'hammer' || A.base === 'bow' || A.base === 'crossbow') && p.equip.offhand) {
        if (!this.addToInv(p, p.equip.offhand)) return; p.equip.offhand = null;
      }
      if (m.b.c === 'eq' && m.b.i === 'offhand' && p.equip.weapon && ['sword2', 'hammer', 'bow', 'crossbow'].includes(p.equip.weapon.base)) { this.events.push({ e: 'deny', id: p.id, msg: 'Needs a one-handed weapon' }); return; }
      set(m.a, B); set(m.b, A); this.recalc(p); touched(m.a, m.b);
      if (m.b.c === 'eq' || m.a.c === 'eq') this.qEvent(p, 'equip');
    } else if (m.op === 'stone') {   // a Sealstone, after choosing the affix to keep in the picker
      if (!valid(m.a) || !valid(m.b)) return; const A = get(m.a), B = get(m.b); if (A?.slot !== 'stone' || !B) return;
      this.useStone(p, m.a, A, m.b, B, m.key, () => set(m.a, null)); touched(m.a, m.b);
    } else if (m.op === 'deposit') {   // right-click in the bag at the stash: into the open tab (stones onto their stacks first), else any tab with room
      const A = p.inv[m.i]; if (!A || !Number.isInteger(m.i)) return; if (!canStash(A)) return deny(A.slot === 'potion' ? 'Potions stay on your belt' : 'That cannot go in the stash');
      const t0 = Number.isInteger(m.tab) && m.tab >= 0 && m.tab < ST.tabs.length ? m.tab : 0, order = [t0, ...ST.tabs.keys()].filter((t, k, a) => a.indexOf(t) === k);
      if (A.slot === 'stone') for (const t of order) for (const B of ST.tabs[t]) if (A.qty > 0 && B?.slot === 'stone' && B.base === A.base && B.qty < STONE_STACK) { const n = Math.min(A.qty, STONE_STACK - B.qty); B.qty += n; A.qty -= n; }
      if (A.qty === 0) { p.inv[m.i] = null; p.dirty = true; this.stashChanged(p); return; }
      for (const t of order) { const j = ST.tabs[t].indexOf(null); if (j >= 0) { ST.tabs[t][j] = A; p.inv[m.i] = null; p.dirty = true; this.stashChanged(p); return; } }
      p.dirty = true; this.stashChanged(p); deny('Your stash is full');
    } else if (m.op === 'withdraw') {   // right-click in the stash: into the bag (stones onto their stacks first)
      const a = { c: 'st', t: m.tab, i: m.i }; if (!valid(a)) return; const A = get(a); if (!A) return;   // (`tab`, not `t`: that's the message's type)
      if (A.slot === 'stone') { const r = this.addToInv(p, A); if (r === true) set(a, null); else if (r === false) return deny('Inventory full'); }
      else { const j = p.inv.indexOf(null); if (j < 0) return deny('Inventory full'); p.inv[j] = A; set(a, null); }
      p.dirty = true; this.stashChanged(p);
    } else if (m.op === 'stashTab') {   // buy the next tab
      const n = ST.tabs.length; if (n >= STASH_TABS) return deny('Your stash has every tab');
      const cost = STASH_TAB_COST[n]; if (p.gold < cost) return deny(`A new stash tab costs ${cost} gold`);
      p.gold -= cost; ST.tabs.push(new Array(STASH_SIZE).fill(null)); p.dirty = true; this.stashChanged(p);
      this.events.push({ e: 'stashtab', id: p.id, n: ST.tabs.length, cost });
    } else if (m.op === 'equip') { // right-click: send to its slot
      const A = p.inv[m.i]; if (!A) return;
      if (A.slot === 'potion') return this.drink(p, A.base);
      if (A.slot === 'stone') { this.events.push({ e: 'deny', id: p.id, msg: `Drag the ${A.name} onto an item` }); return; }
      this.invOp(p, { op: 'move', a: { c: 'inv', i: m.i }, b: { c: 'eq', i: A.slot } });
    } else if (m.op === 'unequip') {
      const A = p.equip[m.slot]; if (!A) return; const i = p.inv.indexOf(null); if (i < 0) return;
      p.inv[i] = A; p.equip[m.slot] = null; this.recalc(p);
    } else if (m.op === 'drop') {
      if (!valid(m.a)) return; const A = get(m.a); if (!A) return; set(m.a, null); this.recalc(p);
      this.dropLoot(p.zone, p.x + rnd(-0.6, 0.6), p.z + rnd(-0.6, 0.6), { item: A });
    } else if (m.op === 'sell') {
      if (!nearVendor(m.v)) return; const A = p.inv[m.i]; if (!A) return;
      if (A.slot === 'stone') { this.events.push({ e: 'deny', id: p.id, msg: 'Stones cannot be sold' }); return; }
      p.inv[m.i] = null; p.gold += sellPrice(A); p.dirty = true; this.events.push({ e: 'gold', id: p.id, amt: sellPrice(A), why: 'sold' });
    } else if (m.op === 'forge') {   // Oswin's anvil: pay, roll; success +1, failure -1 (shared/items.js FORGE)
      const deny = msg => this.events.push({ e: 'deny', id: p.id, msg });
      if (!nearVendor('smith')) return deny('Stand at Oswin the Smith to use the forge');
      if (!valid(m.a)) return; const A = get(m.a); if (!canForge(A)) return deny(A && upOf(A) >= 9 ? 'That item is fully forged' : 'That cannot be forged');
      const cost = forgeCost(A), need = forgeMats(A), have = p.mats; if (p.gold < cost) return deny(`Forging costs ${cost} gold`);
      if (have.scrap < need.scrap) return deny(`Forging needs ${need.scrap} Iron Scrap (you have ${have.scrap})`);
      if (have.gstone < need.gstone) return deny(`Forging needs ${need.gstone} Golden Stone${need.gstone > 1 ? 's' : ''} (you have ${have.gstone})`);
      const before = upOf(A), ok = Math.random() * 100 < forgeChance(A); p.gold -= cost; have.scrap -= need.scrap; have.gstone -= need.gstone;
      A.up = ok ? before + 1 : Math.max(0, before - 1); if (!A.up) delete A.up;
      if (m.a.c === 'eq') this.recalc(p); p.dirty = true;
      this.events.push({ e: 'forge', id: p.id, ok, from: before, up: upOf(A), name: itemName(A), cost, uid: A.uid });
    } else if (m.op === 'salvage' || m.op === 'salvageAll') {   // Oswin breaks gear down into materials (shared/items.js salvageYield)
      const deny = msg => this.events.push({ e: 'deny', id: p.id, msg });
      if (!nearVendor('smith')) return deny('Stand at Oswin the Smith to salvage');
      const idx = m.op === 'salvage' ? (Number.isInteger(m.i) && m.i >= 0 && m.i < p.inv.length ? [m.i] : []) : p.inv.map((it, i) => i).filter(i => canSalvage(p.inv[i]) && p.inv[i].rarity <= 1);   // "all": every Normal and Rare in the bag
      const got = { scrap: 0, gstone: 0, n: 0 };
      for (const i of idx) { const it = p.inv[i]; if (!canSalvage(it)) continue; const y = salvageYield(it);
        got.scrap += y.scrap; got.gstone += y.gstone + (Math.random() < y.chance ? 1 : 0); got.n++; p.inv[i] = null; }
      if (!got.n) return deny(m.op === 'salvage' ? 'That cannot be salvaged' : 'No Normal or Rare items in your bag');
      p.mats.scrap += got.scrap; p.mats.gstone += got.gstone; p.dirty = true;
      this.events.push({ e: 'salvage', id: p.id, ...got });
    } else if (m.op === 'reroll') {   // Oswin rolls every affix of an item again, within its range (shared/items.js rerollValues)
      const deny = msg => this.events.push({ e: 'deny', id: p.id, msg });
      if (!nearVendor('smith')) return deny('Stand at Oswin the Smith to use the forge');
      if (!valid(m.a)) return; const A = get(m.a); if (!A || !canReroll(A)) return deny('That item has nothing to reroll');
      const cost = rerollCost(A); if (p.gold < cost) return deny(`Rerolling costs ${cost} gold`);
      const from = itemQuality(A); p.gold -= cost; rerollValues(A);
      if (m.a.c === 'eq') this.recalc(p); p.dirty = true;
      this.events.push({ e: 'reroll', id: p.id, from, to: itemQuality(A), name: itemName(A), cost, uid: A.uid });
    } else if (m.op === 'buy') {
      const V = nearVendor(m.v); if (!V) return;
      // Mira's potions: [Small healing, Small mana, Medium healing, Medium mana, Large healing, Large mana]
      const tier = V.kind === 'potions' ? (m.i >> 1) + 1 : 0, it = V.kind === 'potions' ? POTION_TIERS[tier - 1] && genPotion(m.i % 2 ? 'mp_potion' : 'hp_potion', 1, tier) : p.vendor[m.i]; if (!it) return;
      if (tier && p.level < POTION_TIERS[tier - 1].lvl) { this.events.push({ e: 'deny', id: p.id, msg: `${POTION_TIERS[tier - 1].size} bottles from level ${POTION_TIERS[tier - 1].lvl}` }); return; }
      const price = buyPrice(it); if (p.gold < price) { this.events.push({ e: 'deny', id: p.id, msg: 'Not enough gold' }); return; }
      if (this.addToInv(p, it) !== true) { this.events.push({ e: 'deny', id: p.id, msg: it.slot === 'potion' ? `Your belt holds ${beltCap(p.equip, it.base)} ${it.base === 'hp_potion' ? 'healing' : 'mana'} potions` : 'Inventory full' }); return; }
      if (tier) p.ptier[it.base] = Math.max(p.ptier[it.base] || 1, tier);   // that's your size now
      p.gold -= price; if (V.kind !== 'potions') p.vendor.splice(m.i, 1); p.dirty = true;
    }
  }
  // a crafting stone used on an item (shared/items.js STONES): one stone from the stack when it does something (a Crownstone
  // that crumbles is used up too); nothing is used when it can't work on that item. `key`: the affix a Sealstone keeps
  useStone(p, from, A, to, B, key, clear = () => { if (from.c === 'inv') p.inv[from.i] = null; }) {   // clear: empties the stone's cell once the stack is used up
    const deny = msg => this.events.push({ e: 'deny', id: p.id, msg }), kind = A.base, S = STONES[kind];
    if (!S) return; if (!canStone(B)) return deny(`A ${S.name} works only on gear`);
    const ev = { e: 'stone', id: p.id, kind, uid: B.uid };
    if (kind === 'wyrd') { rerollAffixes(B, p.cls); ev.res = 'reroll'; }
    else if (kind === 'seal') { if (!randomAffixes(B).includes(key)) return deny('Choose the affix to keep'); rerollAffixes(B, p.cls, key); ev.res = 'seal'; ev.k = key; ev.v = B.mods[key]; }
    else if (kind === 'graft') { if (affixRoom(B) <= 0) return deny(B.rarity === 0 ? 'A Normal item holds 1 affix: a Crownstone makes it Rare' : 'That item has no room for another affix'); const k = addAffix(B, p.cls); if (!k) return deny('No affix left that it could take'); ev.res = 'add'; ev.k = k; ev.v = B.mods[k]; }
    else if (kind === 'hollow') { const v0 = { ...B.mods }, k = removeAffix(B); if (!k) return deny('That item has no affix a Hollowstone can take'); ev.res = 'remove'; ev.k = k; ev.v = v0[k]; }
    else if (kind === 'crown') { if (B.rarity >= 2 || B.leg || B.set) return deny('A Crownstone works on Normal and Rare items'); const r = raiseRarity(B, p.cls); ev.res = r === 0 ? 'crumble' : r === 1 ? 'rare' : 'unique'; }
    A.qty--; if (A.qty <= 0) clear();
    if (to.c === 'eq') this.recalc(p); p.dirty = true;
    if (ev.k && ev.res === 'add') ev.t = affixTier(B, ev.k);
    if (ev.res === 'reroll' || ev.res === 'seal' || ev.res === 'rare' || ev.res === 'unique') ev.ts = randomAffixes(B).filter(k => k !== ev.k).map(k => affixTier(B, k)).filter(Boolean).sort();   // the new rolls' tiers, best first
    this.events.push({ ...ev, name: itemName(B), r: B.rarity, n: Object.keys(B.mods).length, left: Math.max(0, A.qty) });
  }
  drink(p, base) {
    if (p.potCd > 0 || p.hp <= 0) return;
    let i = -1; p.inv.forEach((x, j) => { if (x && x.base === base && (i < 0 || potionTier(x) > potionTier(p.inv[i]))) i = j; });   // the biggest bottle first
    if (i < 0) { this.events.push({ e: 'deny', id: p.id, msg: base === 'hp_potion' ? 'No healing potions' : 'No mana potions' }); return; }
    const it = p.inv[i]; it.qty--; if (it.qty <= 0) p.inv[i] = null; p.potCd = 0.8; p.dirty = true;
    this.qEvent(p, 'potion');
    // it restores over POTION_TIME seconds (the light part of the bar on screen); another drunk meanwhile adds to it
    const H = base === 'hp_potion' ? (p.hotHp ||= { left: 0, rate: 0 }) : (p.hotMp ||= { left: 0, rate: 0 }), amt = potionAmount(it, base === 'hp_potion' ? p.maxHp : p.maxMp);
    const R = p.S.leg?.remedy;   // The Bitter Remedy: 40% faster, and Chill shaken off and kept off for 4 s
    H.left += amt; H.rate = Math.max(H.rate, H.left / (POTION_TIME / (R ? 1.4 : 1)));
    if (R) { if (p.fx?.chill) { p.fx.chill = null; this.events.push({ e: 'fx', id: p.id, k: 'unchill' }); } p.chillProof = this.time + 4; }
    this.events.push({ e: base === 'hp_potion' ? 'heal' : 'mana', id: p.id, amt });
  }
  dropLoot(zone, x, z, d) {
    const g = this.grids[zone]; if (!walkable(g, x, z)) { x += rnd(-0.5, 0.5); z += rnd(-0.5, 0.5); }
    const id = 'l' + this.nextId++, l = { id, zone, x, z, ...d, t: d.rune ? 1e9 : 180 }; this.loot.set(id, l);
    this.events.push({ e: 'drop', id, x, z, r: d.item ? d.item.rarity : d.rune ? 3 : -1, ...(d.item && d.item.slot !== 'potion' && d.item.slot !== 'stone' ? { g: 1 } : {}) });   // g: gear (the client's loot filter)
    return l;
  }

  // ------------------------------------------------------------ skills
  learn(p, s) {
    const S = ACTIVE[s]; if (!S || S.cls !== p.cls || p.skillPts <= 0 || (S.path && !p.skills[s])) return;
    const next = (p.skills[s] || 0) + 1; if (next > maxRank(s) || p.level < rankReq(s, next)) return;
    p.skills[s] = next; p.skillPts--; p.dirty = true;
    if (next === 1) { const free = BAR_KEYS.find(k => !p.bar[k]); if (free) p.bar[free] = s; }
    this.qEvent(p, 'learn');
  }
  cast(p, m) {
    const s = m.s, S = ACTIVE[s], rank = p.skills[s]; if (!S || !rank) return;
    if ((p.cds[s] || 0) > 0) return;
    if (p.mp < S.mana) { this.events.push({ e: 'nomana', id: p.id }); return; }
    p.target = null; p.skill = null; p.skillPos = null; p.portal = null; p.pickup = null;
    const aim = aimOf(s);
    if (aim === 'self') return this.fire(p, s, null, null);
    if (aim === 'ground') {
      // a spot on the ground; sent an enemy instead (or nothing), aim where that enemy (or your target) stands
      let x = +m.x, z = +m.z;
      if (!Number.isFinite(x) || !Number.isFinite(z)) { let t = this.ents.get(m.id || p.lastTarget); if (!this.canHurt(p, t)) t = this.nearestFoe(p, S.range + 2); if (!t) return this.events.push({ e: 'deny', id: p.id, msg: 'No target in range' }); x = t.x; z = t.z; }
      if (S.kind === 'vault') { const dx = x - p.x, dz = z - p.z, k = Math.min(1, S.range / (Math.hypot(dx, dz) || 1)); return this.fire(p, s, null, { x: p.x + dx * k, z: p.z + dz * k }); }
      p.skill = s; p.skillPos = { x, z }; return;
    }
    // no target given, or it's gone: the nearest enemy in reach
    let t = this.ents.get(m.id || p.lastTarget); if (!this.canHurt(p, t)) t = this.nearestFoe(p, this.skillRange(p, s) + 2);
    if (!t) return this.events.push({ e: 'deny', id: p.id, msg: 'No target in range' });
    p.skill = s; p.target = t.id; p.repathT = 0;
  }
  nearestFoe(p, r) { let best = null, bd = r; for (const t of this.ents.values()) { if (!this.canHurt(p, t)) continue; const d = dist(p, t); if (d < bd) { bd = d; best = t; } } return best; }
  skillRange(p, s) { const S = ACTIVE[s]; if (aimOf(s) === 'ground') return S.range; return p.S.ranged || S.kind === 'multishot' || S.kind === 'barrage' ? p.S.range : p.S.range; }
  rollHit(p, mult) { const crit = Math.random() * 100 < p.S.crit; return { dmg: rnd(p.S.dmgMin, p.S.dmgMax) * mult * (crit ? p.S.critMulti / 100 : 1), crit }; }
  hitTargets(p, cx, cz, radius, arcDir = null) {
    const out = [];
    for (const t of this.ents.values()) {
      if (!this.canHurt(p, t)) continue; const d = Math.hypot(t.x - cx, t.z - cz); if (d > radius) continue;
      if (arcDir != null) { const a = Math.atan2(t.x - p.x, t.z - p.z); let da = Math.abs(((a - arcDir + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (da > 1.2 && d > 1.0) continue; }
      out.push(t);
    }
    return out;
  }
  fire(p, s, t, pos) {
    const S = ACTIVE[s], rank = rankOf(p, s), mult = skillMult(s, rank);
    p.mp -= S.mana; p.cds[s] = S.cd || 0.25; p.atkCd = 1 / p.S.aps; p.dirty = true;
    if (p.kind === 'player') this.qEvent(p, 'cast');
    const ev = { e: 'skill', id: p.id, s }; if (t) ev.tid = t.id; if (pos) { ev.x = +pos.x.toFixed(2); ev.z = +pos.z.toFixed(2); }
    this.events.push(ev);
    const travel = t => p.S.ranged ? dist(p, t) / 32 : 0.25;
    if (S.kind === 'single') { const h = this.rollHit(p, mult); p.hitQ.push({ t: travel(t), tid: t.id, ...h, any: p.S.ranged || true, src: s, bloom: S.bloom }); }
    else if (S.kind === 'buff') { p.buffs = p.buffs.filter(b => b.s !== s); const k = 1 + S.per * (rank - 1); p.buffs.push({ s, t: S.dur, stats: Object.fromEntries(Object.entries(S.buff).map(([a, v]) => [a, Math.round(v * k)])), imb: S.imbue, ward: S.ward, leech: S.leech }); this.recalc(p); }
    else if (S.kind === 'fork') {
      // the arrow hits its target, then forks to the nearest others (Lightning Arrow) or jumps on from enemy to enemy (Chain Lightning)
      const t0 = travel(t), hit = new Set([t.id]); let from = t, k = S.share;
      p.hitQ.push({ t: t0, tid: t.id, ...this.rollHit(p, mult), any: true, src: s });
      for (let i = 0; i < S.forks + (p.S.chains || 0); i++) {
        let best = null, bd = S.reach;
        for (const o of this.ents.values()) if (!hit.has(o.id) && o.zone === t.zone && this.canHurt(p, o)) { const d = dist(o, from); if (d < bd) { bd = d; best = o; } }
        if (!best) break; hit.add(best.id);
        p.hitQ.push({ t: t0 + 0.08 * (S.chain ? i + 1 : 1), tid: best.id, ...this.rollHit(p, mult * k), any: true, src: 'chain', arc: from.id });
        if (S.chain) { from = best; k *= S.share; }
      }
    } else if (S.kind === 'cone') {
      // hits the target, then shards fly on in a 60° cone behind it
      const t0 = travel(t), a = Math.atan2(t.x - p.x, t.z - p.z);
      p.hitQ.push({ t: t0, tid: t.id, ...this.rollHit(p, mult), any: true, src: s });
      for (const o of this.ents.values()) {
        if (o === t || !this.canHurt(p, o)) continue; const dx = o.x - t.x, dz = o.z - t.z, d = Math.hypot(dx, dz); if (d > S.reach || d < 0.01) continue;
        const da = Math.abs(((Math.atan2(dx, dz) - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (da < 0.52) p.hitQ.push({ t: t0 + d / 40, tid: o.id, ...this.rollHit(p, mult * S.share), any: true, src: s });
      }
    } else if (S.kind === 'pierce') {
      // passes through every enemy in a line towards the target
      const a = Math.atan2(t.x - p.x, t.z - p.z), sa = Math.sin(a), ca = Math.cos(a);
      for (const o of this.ents.values()) { if (!this.canHurt(p, o)) continue; const dx = o.x - p.x, dz = o.z - p.z, along = dx * sa + dz * ca, off = Math.abs(dx * ca - dz * sa);
        if (along > 0 && along < S.len && off < S.width) p.hitQ.push({ t: 0.15 + along / 36, tid: o.id, ...this.rollHit(p, mult), any: true, src: s }); }
      if (S.el === 'fire') { const D = p.dg && this.dungeons.get(p.dg); if (D?.ob) for (const B of DUNGEONS[D.key].braziers) { const dx = B.x - p.x, dz = B.z - p.z, along = dx * sa + dz * ca; if (along > 0 && along < S.len && Math.abs(dx * ca - dz * sa) < S.width + 0.6) this.fireAt(p, B.x, B.z, 0); } }   // a burning arrow through a brazier lights it
    } else if (S.kind === 'zone') this.spawnZone(p, s, pos.x, pos.z, mult, Math.hypot(pos.x - p.x, pos.z - p.z) / 30 + 0.2);
    else if (S.kind === 'orb') { // Ball Lightning drifts from the archer towards the target
      const a = Math.atan2(t.x - p.x, t.z - p.z), v = S.zone.speed;
      this.spawnZone(p, s, p.x + Math.sin(a), p.z + Math.cos(a), mult, 0.15, S.zone, { vx: Math.sin(a) * v, vz: Math.cos(a) * v });
    }
    else if (S.kind === 'selfAoe') {
      const hits = S.hits || 1;
      for (let i = 0; i < hits; i++) for (const e of this.hitTargets(p, p.x, p.z, S.radius, S.arc ? p.rot : null)) p.hitQ.push({ t: 0.22 + i * 0.25, tid: e.id, ...this.rollHit(p, mult), any: true, src: s });
    } else if (S.kind === 'groundAoe') {
      const hits = S.hits || 1, d0 = Math.hypot(pos.x - p.x, pos.z - p.z) / 30;
      for (let i = 0; i < hits; i++) p.delayed = (p.delayed || []).concat([{ t: d0 + (S.delay ?? 0.2) + i * 0.35, x: pos.x, z: pos.z, r: S.radius, mult, src: s, after: i === hits - 1 ? S.after : undefined }]);
    } else if (S.kind === 'leap' || S.kind === 'vault') {
      const g = this.grids[p.zone]; let tx = pos.x, tz = pos.z; if (!walkable(g, tx, tz)) { tx = p.x; tz = p.z; }
      if (S.kind === 'vault') this.spawnZone(p, s, p.x, p.z, mult); // fire where you stood
      p.leap = { fx: p.x, fz: p.z, tx, tz, t: 0, dur: 0.55, mult, r: S.radius || 0 }; p.path = []; p.target = null; p.rot = Math.atan2(tx - p.x, tz - p.z);
    } else if (S.kind === 'multishot') {
      const base = Math.atan2(t.x - p.x, t.z - p.z), n = S.arrows + (p.S.extraArrows || 0);   // the Huntsman's set adds an arrow
      for (let i = 0; i < n; i++) {
        const a = base + (i / (n - 1) - 0.5) * S.spread;
        // first enemy along each arrow's line within range
        let best = null, bd = 1e9;
        for (const e of this.ents.values()) { if (!this.canHurt(p, e)) continue; const dx = e.x - p.x, dz = e.z - p.z, along = dx * Math.sin(a) + dz * Math.cos(a), off = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)); if (along > 0 && along < p.S.range && off < 0.8 && along < bd) { bd = along; best = e; } }
        if (best) p.hitQ.push({ t: bd / 32, tid: best.id, ...this.rollHit(p, mult), any: true, src: s });
      }
    } else if (S.kind === 'barrage') { for (let i = 0; i < S.arrows; i++) p.hitQ.push({ t: dist(p, t) / 32 + i * 0.09, tid: t.id, ...this.rollHit(p, mult), any: true, src: s }); }
  }
  startRoll(p, x, z) {
    if (p.rollCd > 0 || p.roll || p.leap) return;
    if (p.st < STAMINA.roll) { this.events.push({ e: 'nostam', id: p.id }); return; }   // winded
    p.st -= STAMINA.roll; p.stWait = STAMINA.delay;
    let dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < 0.1) { dx = Math.sin(p.rot); dz = Math.cos(p.rot); d = 1; }
    p.roll = { dx: dx / d, dz: dz / d, t: 0.42 }; p.rollCd = 1.1; p.path = []; p.target = null; p.skill = null; p.rot = Math.atan2(dx, dz);
    this.events.push({ e: 'roll', id: p.id });
    if (p.S.leg?.pilgrim) p.pilgrimT = 2.9;   // the Grey Pilgrim: the next hit within 2.5 s of the roll's end
  }

  // ------------------------------------------------------------ core
  pathTo(e, x, z) { e.path = findPath(this.grids[e.zone], e.x, e.z, x, z) || []; }
  stepPath(e, speed, dt) {
    if (!e.path.length) return false;
    let budget = speed * dt;
    while (budget > 0 && e.path.length) {
      const w = e.path[0], dx = w.x - e.x, dz = w.z - e.z, d = Math.hypot(dx, dz);
      if (d < 1e-4) { e.path.shift(); continue; }
      e.rot = Math.atan2(dx, dz);
      if (d <= budget) { e.x = w.x; e.z = w.z; budget -= d; e.path.shift(); } else { e.x += dx / d * budget; e.z += dz / d * budget; budget = 0; }
    }
    return true;
  }

  // `src` is what dealt the hit: a skill id, 'atk' for a basic attack, 'chain' for a lightning
  // chain, or 'dot:<element>' for burning and poison (which can't be dodged and ignore armour)
  damage(t, amount, by, crit, src) {
    if (t.hp <= 0) return;
    const dot = src?.startsWith('dot:') ? src.slice(4) : null, raw = amount; let frostPart = 0, firePart = 0;
    if (dot) amount = Math.max(1, amount);
    else {
      if (t.kind === 'player') {
        if (t.roll) { this.events.push({ e: 'dodge', id: t.id }); return; }
        if (t.tpCast > 0 && by) this.cancelTownPortal(t, 'hit');   // a blow breaks the portal spell
        if (t.S.block && by && by.kind !== 'player' && Math.random() * 100 < t.S.block) {
          this.events.push({ e: 'block', id: t.id });
          if (t.S.leg?.saintsruin && !(t.saintAt > this.time)) {   // Saint's Ruin: a holy shock around you, at most once a second
            t.saintAt = this.time + 1; this.events.push({ e: 'boom', x: +t.x.toFixed(2), z: +t.z.toFixed(2), el: 'holy' });
            for (const o of this.hitTargets(t, t.x, t.z, 3)) if (o.zone === t.zone) { const h = this.rollHit(t, 1); this.damage(o, h.dmg, t, h.crit, 'holy'); }
          }
          return;
        }
        // a creature's blow can be part frost or fire (its `frost` / `fire` share): armour takes the rest, each resistance its part
        // (scaled by ELEM_K, so that with typical armour and no resistance a blow lands as hard as before)
        const mob = by && by.kind !== 'player', fr = mob ? by.def?.frost || 0 : 0, fi = mob ? by.def?.fire || 0 : 0, f = fr + fi, k = f ? ELEM_K(f) : 1;
        const phys = amount * k * (1 - f) * (1 - armourDR(t.S.armor, by?.level || 1)), cold = amount * k * fr * (1 - (t.S.res?.frost || 0) / 100), heat = amount * k * fi * (1 - (t.S.res?.fire || 0) / 100);
        amount = phys + cold + heat; frostPart = cold; firePart = heat;
      } else amount *= 1 - armourDR(t.armor, by?.level || 1);
      amount = Math.max(1, amount);
    }
    if (t.fx?.mark > 0) amount *= t.kind === 'player' ? 1.12 : 1.25; // Conductive Mark
    if (t.fx?.frz > 0 && !dot) amount *= 1 + TALENT.chill.frozenDmg / 100; // frozen solid: every hit lands harder
    const el = dot || ACTIVE[src]?.el || SRC_EL[src] || null; let res = t.def?.resist?.[el] || 0; // creatures that resist an element
    if (by?.kind === 'player' && by.S) {
      if (el) { res = Math.max(0, res - (by.S.elPen?.[el] || 0)); amount *= 1 + (by.S.elDmg?.[el] || 0) / 100; }   // gear: +% element damage, resistance ignored
      const L = by.S.leg;
      if (L?.wolfsbane && /wolf|bear|hollow_king/.test(t.kind)) amount *= 1.4;
      if (L?.pilgrim && by.pilgrimT > 0 && !dot && !NO_PROC.has(src)) { amount *= 1.5; by.pilgrimT = 0; }   // the first hit after a roll
    }
    if (res) amount *= 1 - res / 100;
    if (t.shield) amount *= 1 - MATRON_SHIELD;   // the Crystal Matron behind her pillars' shield
    if (t.armour) amount *= 1 - COLOSSUS.ARMOUR;   // the Colossus in his ice armour
    if (el === 'fire' && by?.kind === 'player' && t.dg) this.fireAt(by, t.x, t.z, 1.2);   // something burning beside a brazier lights it
    if (t.fx?.widow > 0) amount *= 1.15;                       // poisoned by someone wearing Widow's Kiss
    if (t.kind === 'player' && t.shroudT > 0) amount *= 0.5;   // Nightfall
    if (t.def?.stone && !t.waves && t.hp === t.maxHp) this.scaleTo(t, by);   // a wild stone takes the level of whoever starts on it
    t.hp = Math.max(0, t.hp - amount); t.lastHurt = this.time;
    if (t.def?.stone && t.hp > 0) this.stoneWaves(t, by);
    if (t.kind === 'player' && t.S.leg?.nightfall && t.hp > 0 && t.hp < t.maxHp * 0.3 && !(t.nightAt > this.time)) {   // Nightfall: half damage for 3 s
      t.shroudT = 3; t.nightAt = this.time + 20; this.events.push({ e: 'fx', id: t.id, k: 'shroud' }); }
    if (by?.S?.leg?.hangman && t.kind !== 'player' && t.kind !== 'escort' && !t.def?.elite && t.hp > 0 && t.hp < t.maxHp * 0.15) t.hp = 0;   // Hangman's Mercy
    if (dot === 'poison' && by?.kind === 'player') { const b = by.buffs.find(b2 => b2.leech); if (b && by.hp > 0) by.hp = Math.min(by.maxHp, by.hp + amount * b.leech); }
    if (!dot && by?.kind === 'player' && by.S.lifeOnHit) by.hp = Math.min(by.maxHp, by.hp + by.S.lifeOnHit);
    this.events.push(dot ? { e: 'hit', id: t.id, by: by?.id, dmg: Math.round(amount), dot } : { e: 'hit', id: t.id, by: by?.id, dmg: Math.round(amount), crit: !!crit, ...(frostPart >= 0.5 && { fp: Math.round(frostPart) }), ...(firePart >= 0.5 && { bp: Math.round(firePart) }) });   // fp / bp: how much of it was frost / fire
    if (!dot && !NO_PROC.has(src) && by?.kind === 'player') this.procs(by, t, raw, amount, src, crit);
    if (!dot && t.kind === 'player' && by && by.kind !== 'player' && t.buffs.some(b => b.ward)) this.chill(by, 0.3, 2); // Frost Ward
    if (!dot && t.kind === 'player' && by && by.kind !== 'player' && by.hp > 0 && t.S.leg?.heraldveil) this.chill(by, 0.3, 2); // The Herald's Veil
    if (t.kind !== 'player' && t.kind !== 'escort' && by && !t.aggro) this.engage(t, by.id);
    if (t.hp <= 0) {
      const wasChilled = !!t.fx?.chill;
      this.events.push({ e: 'die', id: t.id, by: by?.id }); t.path = []; t.state = 'dead';
      if (t.fx) this.onDeathFx(t); t.fx = null;
      if (t.kind === 'escort') return this.escortDied(t);
      if (t.kind === 'player') { t.deadT = 4; t.hotHp = t.hotMp = null; t.target = null; t.skill = null; t.roll = null; t.leap = null; for (const e of this.ents.values()) if (e.aggro === t.id) e.aggro = null; }
      else {
        t.respawnT = RESPAWN; t.aggro = null; if (t.dg) this.dgKill(t);
        if (by?.kind === 'escort') by = this.ents.get(by.owner); // whoever you escort fights for you
        if (by?.kind === 'player') {
          if (wasChilled && by.S.leg?.blacktide) this.shatter(by, t);   // The Black Tide
          by.kills++; this.giveXp(by, t.xp);
          this.qEvent(by, 'kill', { kind: t.kind }); this.qEvent(by, 'loot', { kind: t.kind, zone: t.zone, x: t.x, z: t.z });
          if (t.def.stone) this.events.push({ e: 'stonebreak', id: t.id, x: +t.x.toFixed(2), z: +t.z.toFixed(2) });
          const drops = t.def.noLoot ? [] : t.def.stone ? this.stoneLoot(by, t) : t.def.boss ? this.bossLoot(by, t) : t.def.mini ? this.miniLoot(by, t) : rollLoot(t.level, { elite: !!t.def.elite, mf: by.S.mf, gf: by.S.gf, cls: by.cls });
          if (by.kind === 'player') for (const d of drops) this.retier(by, d.item);   // potions in the killer's size
          drops.forEach((d, i) => { const a = i * 2.1 + Math.random(); this.dropLoot(t.zone, t.x + Math.cos(a) * 0.9, t.z + Math.sin(a) * 0.9, d); });
        }
      }
    }
  }

  // ------------------------------------------------------------ archer skill tree: element effects and statuses
  // Every hit an archer lands can carry element effects ("imbues"): from the skill that fired it,
  // from buffs (Kindle, Storm Focus, Envenom, Stormcaller), and from mastered elements. `raw` is the
  // hit before armour (a chain meets the next enemy's armour afresh); `dealt` is after it (burns and
  // poison work from that).
  procs(p, t, raw, dealt, src, crit) {
    const S = ACTIVE[src], L = p.S.leg;
    if (L?.emberheart && p.S.ranged && (src === 'atk' || ARROW_KINDS.has(S?.kind)) && ++p.emberN % 4 === 0) this.fireburst(p, t, raw);   // every 4th arrow
    if (L?.sorrowmaker && crit) {   // a critical hit calls lightning down
      this.events.push({ e: 'strike', x: +t.x.toFixed(2), z: +t.z.toFixed(2) });
      for (const o of this.hitTargets(p, t.x, t.z, 2.5)) if (o.zone === t.zone) this.damage(o, raw * 0.6, p, false, 'thunder');
    }
    if (L?.prism && crit && p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.02);   // The Matron's Prism
    if (L?.glacierbreaker && t.hp > 0 && t.fx?.chill && !(t.fx.frz > 0) && Math.random() < 0.2) this.freeze(t, 1, p);   // Glacierbreaker
    if (S?.imbue) this.imbue(p, t, raw, dealt, S.imbue);
    for (const b of p.buffs) if (b.imb) this.imbue(p, t, raw, dealt, b.imb);
    for (const el of p.mastery) this.imbue(p, t, raw, dealt, MASTERY[el].imbue);
    if (t.fx?.mark > 0 && src !== 'mark') this.imbue(p, t, raw, dealt, MARK_ARC); // anyone's hits on a marked enemy may arc
  }
  imbue(p, t, raw, dealt, im) {
    const roll = c => Math.random() * 100 < c, alive = t.hp > 0;
    if (im.ign && alive && roll(im.ign)) { this.ignite(t, p, dealt * TALENT.ignite.share, TALENT.ignite.dur); this.gasBurst(p, t); }
    if (im.psn && alive && roll(im.psnChance ?? 100)) for (let i = 0; i < im.psn; i++) this.poison(t, p, dealt * TALENT.poison.share, TALENT.poison.dur);
    if (im.chill && alive) { if (t.fx?.chill && roll(im.frz || 0)) this.freeze(t, TALENT.chill.freeze, p); if (roll(im.chill)) this.chill(t, im.slow || TALENT.chill.slow, TALENT.chill.dur, p); }
    if (im.freeze && alive) this.freeze(t, im.freeze, p);
    if (im.infect && alive) (t.fx ||= {}).infect = { t: im.infect, by: p.id };
    if (im.pyre && alive) (t.fx ||= {}).pyre = { t: im.pyre, by: p.id };
    if (im.mark && alive) { if (!(t.fx?.mark > 0)) this.events.push({ e: 'fx', id: t.id, k: 'mark' }); (t.fx ||= {}).mark = im.mark; }
    if (im.chain && roll(im.chain)) {
      let best = null, bd = TALENT.chain.range;
      for (const o of this.ents.values()) if (o !== t && o.zone === t.zone && this.canHurt(p, o)) { const d = dist(o, t); if (d < bd) { bd = d; best = o; } }
      if (best) {
        this.events.push({ e: 'arc', id: t.id, to: best.id }); this.damage(best, raw * TALENT.chain.share, p, false, 'chain');
        const hit = new Set([t.id, best.id]); let from = best;
        for (let i = 0; i < (p.S.chains || 0); i++) {   // gear: the arc jumps on to more enemies
          let next = null, nd = TALENT.chain.range;
          for (const o of this.ents.values()) if (!hit.has(o.id) && o.zone === t.zone && this.canHurt(p, o)) { const d = dist(o, from); if (d < nd) { nd = d; next = o; } }
          if (!next) break; hit.add(next.id); this.events.push({ e: 'arc', id: from.id, to: next.id }); this.damage(next, raw * TALENT.chain.share, p, false, 'chain'); from = next;
        }
      }
    }
    if (im.strike) { // Stormcaller: lightning from the sky on the target
      this.events.push({ e: 'strike', x: +t.x.toFixed(2), z: +t.z.toFixed(2) });
      for (const o of this.hitTargets(p, t.x, t.z, 2.5)) if (o.zone === t.zone) this.damage(o, raw * im.strike, p, false, 'chain');
    }
  }
  // ---- Legendary effects (items.js LEGENDARIES)
  fireburst(p, t, raw) {   // Emberheart
    this.events.push({ e: 'boom', x: +t.x.toFixed(2), z: +t.z.toFixed(2), el: 'fire' });
    for (const o of this.hitTargets(p, t.x, t.z, 2.5)) if (o.zone === t.zone) { this.damage(o, raw * 0.6, p, false, 'fireburst'); if (o.hp > 0) this.ignite(o, p, raw * 0.6 * TALENT.ignite.share, TALENT.ignite.dur); }
  }
  shatter(p, t) {          // The Black Tide: a chilled enemy dies and freezes those around it
    this.events.push({ e: 'boom', x: +t.x.toFixed(2), z: +t.z.toFixed(2), el: 'frost' });
    const avg = (p.S.dmgMin + p.S.dmgMax) / 2;
    for (const o of this.hitTargets(p, t.x, t.z, 3.5)) if (o !== t && o.zone === t.zone) { this.damage(o, avg * 0.5, p, false, 'shatter'); if (o.hp > 0) this.freeze(o, 1.2, p); }
  }
  // fire touching a Gas Arrow cloud makes it explode
  gasBurst(p, t) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i]; if (z.k !== 'gas' || !z.on || z.zone !== t.zone || Math.hypot(t.x - z.x, t.z - z.z) > z.r) continue;
      const owner = this.ents.get(z.owner) || p; this.zones.splice(i, 1);
      this.events.push({ e: 'zoneend', zid: z.id }, { e: 'boom', x: +z.x.toFixed(2), z: +z.z.toFixed(2), el: 'gas' });
      for (const o of this.hitTargets(owner, z.x, z.z, z.r)) if (o.zone === z.zone) { const h = this.rollHit(owner, 1.5); this.damage(o, h.dmg, owner, h.crit, 'chain'); }
    }
  }
  // Phoenix Arrow's marked enemies explode; a Contagion Shot target spreads its poison
  onDeathFx(t) {
    const f = t.fx, near = (p, r) => this.hitTargets(p, t.x, t.z, r).filter(o => o !== t && o.zone === t.zone);
    if (f.pyre) { const p = this.ents.get(f.pyre.by); if (p) { this.events.push({ e: 'boom', x: +t.x.toFixed(2), z: +t.z.toFixed(2), el: 'fire' }); for (const o of near(p, 3)) { const h = this.rollHit(p, 1); this.damage(o, h.dmg, p, h.crit, 'chain'); } } }
    if (f.infect && f.psn) { const p = this.ents.get(f.infect.by); if (p) { this.events.push({ e: 'spread', id: t.id }); for (const o of near(p, 5)) for (const st of f.psn) this.poison(o, p, st.dps * st.t, st.t); } }
  }
  // Toxic Bloom: the arrow, then all the target's poison at once (×1.5), half of it to those within 4 m
  bloom(p, t, h) {
    const f = t.fx, left = f?.psn ? f.psn.reduce((a, st) => a + st.dps * st.t, 0) : 0;
    if (f) f.psn = null;
    this.damage(t, h.dmg, p, h.crit, 'bloom');
    const hit = [t, ...this.hitTargets(p, t.x, t.z, 4).filter(o => o !== t && o.zone === t.zone)];
    this.events.push({ e: 'bloom', id: t.id });
    if (left > 0) hit.forEach((o, i) => { if (o.hp > 0) this.damage(o, left * 1.5 * (i ? 0.5 : 1), p, false, 'dot:poison'); });
    for (const o of hit) if (o.hp > 0) (o.fx ||= {}).weak = 5;
  }
  // ---- lasting ground skills
  spawnZone(p, s, x, z, mult, delay = 0, Z = ACTIVE[s].zone, move = null) {
    const keep = { rod: 1, trap: 2 }[Z.k], mine = this.zones.filter(q => q.owner === p.id && q.k === Z.k); // one storm rod and two traps each
    if (keep) for (const q of mine.slice(0, Math.max(0, mine.length - keep + 1))) { this.events.push({ e: 'zoneend', zid: q.id }); this.zones.splice(this.zones.indexOf(q), 1); }
    const r = Z === ACTIVE[s]?.zone ? skillRadius(s, rankOf(p, s) || 1) : Z.r; // a skill's own ground area grows with its rank (rPer)
    this.zones.push({ id: 'z' + this.nextId++, owner: p.id, s, Z, k: Z.k, zone: p.zone, x, z, r, t: Z.dur, tick: Z.tick, acc: 0, age: 0, mult, delay, on: false, inside: {}, ...move });
  }
  tickZones(dt) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i], p = this.ents.get(z.owner), Z = z.Z;
      if (!p) { this.zones.splice(i, 1); this.events.push({ e: 'zoneend', zid: z.id }); continue; }
      if (z.delay > 0) { z.delay -= dt; continue; }
      if (!z.on) { z.on = true; z.acc = z.tick; this.events.push({ e: 'zone', zid: z.id, k: z.k, zn: z.zone, x: +z.x.toFixed(2), z: +z.z.toFixed(2), r: z.r, dur: z.t, vx: z.vx, vz: z.vz }); }
      z.t -= dt; z.acc += dt; z.age += dt;
      if (z.vx) { z.x += z.vx * dt; z.z += z.vz * dt; }
      while (z.acc >= z.tick && this.zones[i] === z && z.t > 0) { z.acc -= z.tick; this.zonePulse(p, z, Z); if (z.k === 'fire') this.fireAt(p, z.x, z.z, z.r); }
      if (this.zones[i] !== z) continue; // a gas cloud can explode during its own pulse
      if (z.t <= 0) {
        if (Z.endFreeze) for (const o of this.hitTargets(p, z.x, z.z, z.r)) if (o.zone === z.zone) this.freeze(o, Z.endFreeze);
        this.zones.splice(i, 1); this.events.push({ e: 'zoneend', zid: z.id });
      }
    }
  }
  zonePulse(p, z, Z) {
    const inside = this.hitTargets(p, z.x, z.z, z.r).filter(o => o.zone === z.zone);
    if (z.k === 'rod') { // strikes the nearest enemy
      let best = null, bd = 1e9; for (const o of inside) { const d = Math.hypot(o.x - z.x, o.z - z.z); if (d < bd) { bd = d; best = o; } }
      if (best) { this.events.push({ e: 'arc', x: +z.x.toFixed(2), z: +z.z.toFixed(2), to: best.id }); const h = this.rollHit(p, z.mult); this.damage(best, h.dmg, p, h.crit, z.s); }
      return;
    }
    if (z.k === 'gas') { const avg = (p.S.dmgMin + p.S.dmgMax) / 2; for (const o of inside) this.poison(o, p, avg * z.mult, TALENT.poison.dur); return; }
    if (z.k === 'orb') { // zaps the nearest few
      for (const o of inside.sort((a, b) => Math.hypot(a.x - z.x, a.z - z.z) - Math.hypot(b.x - z.x, b.z - z.z)).slice(0, Z.zaps)) {
        this.events.push({ e: 'arc', x: +z.x.toFixed(2), z: +z.z.toFixed(2), to: o.id }); const h = this.rollHit(p, z.mult); this.damage(o, h.dmg, p, h.crit, z.s);
      }
      return;
    }
    if (z.k === 'trap') { // armed after a moment; the first enemy near it springs it
      if (z.age < Z.arm || !inside.some(o => Math.hypot(o.x - z.x, o.z - z.z) < Z.trigger)) return;
      this.events.push({ e: 'boom', x: +z.x.toFixed(2), z: +z.z.toFixed(2), el: 'frost' });
      for (const o of inside) { const h = this.rollHit(p, z.mult); this.damage(o, h.dmg, p, h.crit, z.s); if (o.hp > 0) this.freeze(o, Z.freeze); }
      z.t = 0; return;
    }
    for (const o of inside) {
      const h = this.rollHit(p, z.mult); this.damage(o, h.dmg, p, h.crit, z.s);
      if (Z.freezeAfter && o.hp > 0 && (z.inside[o.id] = (z.inside[o.id] || 0) + z.tick) >= Z.freezeAfter) { this.freeze(o, Z.freeze || 1); z.inside[o.id] = 0; }
    }
  }
  // Statuses live on the target, capped per target (not per archer), so several players can't stack
  // them past the caps. Players hit in PvP take half damage from burns and poison, half the slow,
  // and are never frozen; elite enemies take half the slow and freeze for at most 0.6 s.
  ignite(t, by, total, dur) {
    const f = t.fx ||= {}; if (t.kind === 'player') total /= 2;
    const k = 1 + ((by?.S?.ignDur || 0) + (by?.S?.statusDur || 0)) / 100; total *= k; dur *= k;   // gear: longer burns, as hot
    if (!f.ign) this.events.push({ e: 'fx', id: t.id, k: 'ign' });
    // one burn per target: a new one restarts it, keeping whichever burns hotter
    f.ign = { dps: Math.max(total / dur, f.ign?.dps || 0), t: dur, by: by.id };
  }
  poison(t, by, total, dur) {
    const f = t.fx ||= {}, st = f.psn ||= []; if (t.kind === 'player') total /= 2;
    const k = 1 + (by?.S?.statusDur || 0) / 100; total *= k; dur *= k;
    if (by?.S?.leg?.widow) f.widow = Math.max(f.widow || 0, dur);   // Widow's Kiss: it takes more damage while poisoned
    const s = { dps: total / dur, t: dur, by: by.id };
    if (st.length < TALENT.poison.cap + (by?.S?.psnCap || 0)) st.push(s);
    else { let i = 0; for (let j = 1; j < st.length; j++) if (st[j].t < st[i].t) i = j; st[i] = s; } // full: the stack nearest its end makes way
  }
  chill(t, k, dur, by) {
    if (t.chillProof > this.time) return;   // The Bitter Remedy, just drunk
    const f = t.fx ||= {}; if (t.kind === 'player' || t.def?.elite) k /= 2;
    if (t.S?.leg?.wardenstride) k /= 2;   // Wardenstride: Chill slows you half as much
    if (t.kind === 'player' && t.S?.res?.frost) dur *= 1 - t.S.res.frost / 100;   // Frost Resistance: Chill wears off sooner
    if (by?.S) { k = Math.min(0.6, k * (1 + (by.S.chillEff || 0) / 100)); dur *= 1 + (by.S.statusDur || 0) / 100; }   // gear: stronger, longer chill
    if (!f.chill) this.events.push({ e: 'fx', id: t.id, k: 'chill' });
    if (!f.chill || k >= f.chill.k) f.chill = { k, t: dur }; else f.chill.t = Math.max(f.chill.t, dur);
  }
  freeze(t, dur, by) {
    const f = t.fx ||= {}; if (by?.S?.statusDur) dur *= 1 + by.S.statusDur / 100;
    if (t.kind === 'player') return this.chill(t, 0.5, 1.5);
    if (f.frzImm > 0) return;
    if (t.def?.elite) dur = Math.min(dur, 0.6);
    f.frz = dur; f.frzImm = dur + TALENT.chill.immune; t.path = [];
    this.events.push({ e: 'fx', id: t.id, k: 'frz' });
  }
  // runs every tick for anyone with a status: timers, and burn and poison damage dealt twice a second
  tickStatus(e, dt) {
    const f = e.fx;
    if (f.frz > 0) f.frz -= dt;
    if (f.frzImm > 0) f.frzImm -= dt;
    if (f.chill && (f.chill.t -= dt) <= 0) f.chill = null;
    if (f.weak > 0) f.weak -= dt;
    if (f.widow > 0) f.widow -= dt;
    if (f.mark > 0) f.mark -= dt;
    if (f.infect && (f.infect.t -= dt) <= 0) f.infect = null;
    if (f.pyre && (f.pyre.t -= dt) <= 0) f.pyre = null;
    if (f.ign) { f.fireAcc = (f.fireAcc || 0) + f.ign.dps * Math.min(dt, f.ign.t); f.fireBy = f.ign.by; if ((f.ign.t -= dt) <= 0) f.ign = null; }
    if (f.psn) { for (const s of f.psn) { f.psnAcc = (f.psnAcc || 0) + s.dps * Math.min(dt, s.t); f.psnBy = s.by; s.t -= dt; } f.psn = f.psn.filter(s => s.t > 0); if (!f.psn.length) f.psn = null; }
    if ((f.acc = (f.acc || 0) + dt) < 0.5) return;
    f.acc = 0;
    // small amounts carry over to the next half second rather than showing as a string of 1s
    const deal = (key, by, el, on) => { const v = f[key]; if (!v || (v < 1 && on)) return; f[key] = 0; if (v >= 0.5 && e.hp > 0) this.damage(e, v, this.ents.get(by), false, 'dot:' + el); };
    deal('fireAcc', f.fireBy, 'fire', !!f.ign);
    deal('psnAcc', f.psnBy, 'poison', !!f.psn);
  }
  slowOf(e) { return e.fx?.chill ? e.fx.chill.k : 0; }

  // ------------------------------------------------------------ quests (Act 1, shared/quests.js)
  startQuest(p, id) { p.qstate[id] = { s: 0, n: 0, got: [] }; p.dirty = true; this.events.push({ e: 'questaccept', id: p.id, q: id }); this.onStep(p, id); }
  // quests marked auto (the tutorial) start as soon as they can
  autoQuests(p) { for (const id of ACT1) if (QUESTS[id].auto && questState(p, id) === 'offer') this.startQuest(p, id); }
  // something happened that a quest step may be waiting for
  qEvent(p, type, d = {}) {
    for (const id of Object.keys(p.qstate)) {
      const step = QUESTS[id].steps[p.qstate[id].s]; if (!step || step.type !== type) continue;
      if ((type === 'kill' || type === 'loot') && !step.kinds.includes(d.kind)) continue;
      if (type === 'talk' && step.npc !== d.npc) continue;
      if (type === 'dungeon') { if (step.ev !== d.ev || (step.dk || 'glacier') !== d.dk) continue;   // a dungeon's objectives (Frostfang Glacier): counts can only go up
        const want = d.n ?? p.qstate[id].n + 1, k = want - p.qstate[id].n; if (k > 0) this.qAdvance(p, id, k); continue; }
      if (type === 'loot') { this.dropQuestItem(p, id, step, d); continue; }
      this.qAdvance(p, id, 1);
    }
  }
  // a "collect from enemies" step: the item drops at the body for that player only, to be picked up by hand.
  // Every miss raises the next chance by a quarter, so a pack of spawns always gives enough before it's cleared.
  dropQuestItem(p, id, step, d) {
    const st = p.qstate[id], onGround = [...this.loot.values()].filter(l => l.qi && l.owner === p.id && l.q === id).length;
    if (st.n + onGround >= step.goal) return;
    if (Math.random() >= step.chance + 0.25 * (st.miss || 0)) { st.miss = (st.miss || 0) + 1; return; }
    st.miss = 0;
    const a = Math.random() * Math.PI * 2;
    this.dropLoot(d.zone, d.x + Math.cos(a) * 0.6, d.z + Math.sin(a) * 0.6, { qi: step.item, q: id, owner: p.id });
  }
  qReach(p) {
    for (const id of Object.keys(p.qstate)) { const step = stepOf(p, id); if (step?.type === 'reach' && p.zone === 'town' && Math.hypot(p.x - step.x, p.z - step.z) < step.r) this.qAdvance(p, id, 1); }
  }
  qAdvance(p, id, k) {
    const Q = QUESTS[id], st = p.qstate[id], step = Q.steps[st.s]; if (!step) return;
    st.n += k; p.dirty = true; this.events.push({ e: 'qprog', id: p.id, q: id, s: st.s, n: st.n });
    if (st.n < stepGoal(step)) return;
    st.s++; st.n = 0; st.got = [];
    if (st.s < Q.steps.length) { this.events.push({ e: 'qstep', id: p.id, q: id, s: st.s }); this.onStep(p, id); }
    else if (!Q.to) this.completeQuest(p, id);
    else this.events.push({ e: 'qready', id: p.id, q: id });
  }
  // a step begins: an escort sets off; a tutorial step already done counts at once
  onStep(p, id) {
    const step = stepOf(p, id); if (!step) return;
    if (step.type === 'escort') this.spawnEscort(p, id);
    else if (step.type === 'equip' && SLOTS.some(sl => sl !== 'weapon' && sl !== 'body' && p.equip[sl])) this.qAdvance(p, id, 1);
    else if (step.type === 'dungeon') this.dungeonProgress(p);   // already done in the copy you're in: it counts at once
  }
  // hand in: gold, items and experience
  completeQuest(p, id) {
    const R = QUESTS[id].reward; p.quests[id] = true; delete p.qstate[id];
    p.gold += R.gold; this.events.push({ e: 'gold', id: p.id, amt: R.gold, why: 'quest' });
    for (const [i, r] of R.items.entries()) {
      const it = this.retier(p, questRewardItem(p, id, i)), got = this.addToInv(p, it);
      if (got !== true) this.dropLoot(p.zone, p.x, p.z, { item: it }); // bag (or belt) full: it, or what's left of it, lands at your feet
      this.events.push({ e: 'picked', id: p.id, n: r.potion ? `${it.name} ×${r.qty}` : it.name, r: it.rarity || 0 });
    }
    this.giveXp(p, R.xp); p.dirty = true; this.events.push({ e: 'questdone', id: p.id, q: id });
    this.autoQuests(p);
  }
  // ---- escorts: someone walks a path while you keep them alive; they wait whenever you're more than 10 m away
  spawnEscort(p, qid) {
    const step = stepOf(p, qid), N = QUEST_NPCS[step.npc], id = 'x' + this.nextId++, [x, z] = step.path[0];
    for (const e of [...this.ents.values()]) if (e.kind === 'escort' && e.owner === p.id && e.qid === qid) this.ents.delete(e.id);
    this.ents.set(id, { id, kind: 'escort', owner: p.id, qid, npc: step.npc, name: N.name, look: N.look, zone: 'town', x, z, rot: 0, level: p.level, hp: step.hp, maxHp: step.hp,
      armor: 2 * p.level, path: [], wp: 1, repathT: 0, atkCd: 0, state: 'idle', hitQ: [], lastHurt: -99, fx: null, def: {}, buffs: [] });
  }
  tickEscort(e, dt) {
    const p = this.ents.get(e.owner), step = p?.qstate?.[e.qid] && stepOf(p, e.qid);
    if (!step || step.type !== 'escort') { this.ents.delete(e.id); return; }
    if (e.hp < e.maxHp && this.time - e.lastHurt > 4) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.02 * dt);
    // fights back when something comes for him, with weak blows: you are the one who has to win the fight
    e.atkCd = Math.max(0, e.atkCd - dt);
    let foe = null, fd = ESCORT.fightRange;
    for (const o of this.ents.values()) if (o.aggro === e.id && o.hp > 0 && o.zone === e.zone) { const d = dist(o, e); if (d < fd) { fd = d; foe = o; } }
    if (foe) {
      e.rot = Math.atan2(foe.x - e.x, foe.z - e.z);
      if (fd > ESCORT.reach) { if (!e.path.length || (e.repathT -= dt) <= 0) { this.pathTo(e, foe.x, foe.z); e.repathT = 0.4; } e.state = this.stepPath(e, ESCORT.speed, dt) ? 'walk' : 'fight'; }
      else { e.path = []; e.state = 'fight'; if (e.atkCd <= 0) { e.atkCd = ESCORT.atkRate; this.events.push({ e: 'swing', id: e.id }); this.damage(foe, ESCORT.dmg[0] + Math.random() * (ESCORT.dmg[1] - ESCORT.dmg[0]) + e.level * ESCORT.dmgLvl, e, false, 'escort'); } }
      return;
    }
    if (p.zone !== e.zone || p.hp <= 0 || dist(p, e) > ESCORT.leash) { e.path = []; e.state = 'idle'; return; } // waits for you
    let [gx, gz] = step.path[e.wp];
    if (Math.hypot(gx - e.x, gz - e.z) < 1) {
      if (++e.wp >= step.path.length) { this.ents.delete(e.id); this.events.push({ e: 'escorted', id: p.id, q: e.qid }); this.qAdvance(p, e.qid, 1); return; }
      [gx, gz] = step.path[e.wp]; e.path = [];
    }
    if (!e.path.length || (e.repathT -= dt) <= 0) { this.pathTo(e, gx, gz); e.repathT = 1; }
    e.state = this.stepPath(e, ESCORT.speed * (1 - this.slowOf(e)), dt) ? 'walk' : 'idle'; // well under the player's 2.85, so you can keep up
  }
  escortDied(e) {
    const p = this.ents.get(e.owner); this.ents.delete(e.id);
    for (const o of this.ents.values()) if (o.aggro === e.id) o.aggro = null;
    if (p?.qstate?.[e.qid]) { delete p.qstate[e.qid]; p.dirty = true; this.events.push({ e: 'questfail', id: p.id, q: e.qid, npc: e.npc }); }
  }

  giveXp(p, xp) {
    p.xp += xp; this.events.push({ e: 'xp', id: p.id, amt: xp });
    while (p.xp >= xpNeed(p.level)) {
      p.xp -= xpNeed(p.level); p.level++; p.skillPts++; p.passivePts++;
      p.vendor = vendorStock(p.level, p.cls); // the smith restocks every time you level
      this.recalc(p); p.hp = p.maxHp; p.mp = p.maxMp;
      this.events.push({ e: 'lvl', id: p.id, lvl: p.level });
      this.autoQuests(p); // some tutorial quests wait for a level
    }
    p.dirty = true;
  }

  tick(dt = TICK) {
    this.time += dt;
    // who creatures can go for (players and escorts), gathered once a tick instead of every creature searching everything
    const tg = this.targets ||= []; tg.length = 0; for (const e of this.ents.values()) if ((e.kind === 'player' || e.kind === 'escort') && e.hp > 0) tg.push(e);
    for (const e of this.ents.values()) {
      for (let i = e.hitQ.length - 1; i >= 0; i--) {
        const h = e.hitQ[i]; h.t -= dt;
        if (h.t <= 0) {
          e.hitQ.splice(i, 1); const t = this.ents.get(h.tid);
          const reach = e.kind === 'player' ? (h.any ? 99 : e.S.range + 1.2) : 2.4;
          if (t && e.hp > 0 && t.zone === e.zone && dist(e, t) < reach && (e.kind !== 'player' || this.canHurt(e, t))) {
            if (h.arc) this.events.push({ e: 'arc', id: h.arc, to: t.id });
            if (h.bloom) this.bloom(e, t, h); else this.damage(t, h.dmg, e, h.crit, h.src);
          }
        }
      }
      if (e.fx && e.hp > 0) this.tickStatus(e, dt);
      if (e.kind === 'player') this.tickPlayer(e, dt); else if (e.kind === 'escort') this.tickEscort(e, dt); else this.tickEnemy(e, dt);
    }
    if (this.zones.length) this.tickZones(dt);
    if (this.shots.length) this.tickShots(dt);
    this.tickChests(dt);
    for (let i = this.stoneDue.length - 1; i >= 0; i--) if (this.time >= this.stoneDue[i]) { this.stoneDue.splice(i, 1); this.placeStone('town'); }
    for (const l of this.loot.values()) { l.t -= dt; if (l.t <= 0) this.loot.delete(l.id); }
    this.separate();
  }

  tickPlayer(p, dt) {
    for (const k in p.cds) p.cds[k] = Math.max(0, p.cds[k] - dt);
    p.atkCd = Math.max(0, p.atkCd - dt * (1 - this.slowOf(p))); p.rollCd = Math.max(0, p.rollCd - dt); p.potCd = Math.max(0, p.potCd - dt);
    if ((p.qReachT = (p.qReachT || 0) + dt) > 0.25) { p.qReachT = 0; this.qReach(p); this.gateHint(p); } // "go to a place" steps, four times a second
    if (p.buffs.length) { let ch = false; for (const b of p.buffs) b.t -= dt; const before = p.buffs.length; p.buffs = p.buffs.filter(b => b.t > 0); if (p.buffs.length !== before) ch = true; if (ch) this.recalc(p); }
    if (p.hp <= 0) {
      p.deadT -= dt;
      if (p.deadT <= 0) {
        const DG = p.dg && dungeonOf(p.zone), inCave = !!DG, sp = inCave ? DG.outside : ZONES.town.spawn;   // died in a dungeon: you wake outside its door, and it starts afresh
        if (DG?.checkpoint && this.dungeons.get(p.dg)) {   // ...except where it keeps a checkpoint (Frostfang Glacier): back at its gate, all you've done still done
          Object.assign(p, { x: DG.start.x, z: DG.start.z, rot: Math.PI / 2, hp: p.maxHp, mp: p.maxMp, path: [], state: 'idle', target: null, skill: null });
          this.events.push({ e: 'respawn', id: p.id, cp: 1 }); return; }
        if (inCave) { if (p.tp) this.closeTownPortal(p); this.endDungeon(p.dg); }
        Object.assign(p, { zone: 'town', x: sp.x, z: sp.z, hp: p.maxHp, mp: p.maxMp, path: [], state: 'idle' }); this.events.push({ e: 'respawn', id: p.id }); }
      return;
    }
    p.hp = Math.min(p.maxHp, p.hp + (this.time - p.lastHurt > 5 ? p.S.regen + 2 : p.S.regen) * dt);
    p.mp = Math.min(p.maxMp, p.mp + p.S.manaRegen * dt);
    for (const [H, k, m] of [[p.hotHp, 'hp', 'maxHp'], [p.hotMp, 'mp', 'maxMp']]) if (H?.left > 0) { const d = Math.min(H.left, H.rate * dt); H.left -= d; p[k] = Math.min(p[m], p[k] + d); if (H.left <= 0) H.rate = 0; }   // potions restoring
    if (p.tpCast > 0) { p.path = []; if ((p.tpCast -= dt) <= 0) this.openTownPortal(p); }   // casting the town portal
    if (p.shroudT > 0) p.shroudT -= dt; if (p.pilgrimT > 0) p.pilgrimT -= dt;                 // Legendary timers (Nightfall, the Grey Pilgrim)
    if (p.tp && (p.tp.t -= dt) <= 0) this.closeTownPortal(p);                            // left open too long
    if ((p.stWait = Math.max(0, (p.stWait || 0) - dt)) <= 0) p.st = Math.min(p.maxSt, p.st + p.S.stRegen * dt);   // stamina refills a moment after the last roll
    // delayed ground effects (explosive arrow, rain)
    if (p.delayed?.length) for (let i = p.delayed.length - 1; i >= 0; i--) { const d = p.delayed[i]; d.t -= dt; if (d.t <= 0) { p.delayed.splice(i, 1); if (ACTIVE[d.src]?.el === 'fire') this.fireAt(p, d.x, d.z, d.r); for (const t of this.hitTargets(p, d.x, d.z, d.r)) { const h = this.rollHit(p, d.mult); this.damage(t, h.dmg, p, h.crit, d.src); } if (d.after) this.spawnZone(p, d.src, d.x, d.z, d.after.mult * skillMult(d.src, p.skills[d.src] || 1) / ACTIVE[d.src].mult, 0, d.after); } }
    // dodge roll
    if (p.roll) {
      const g = this.grids[p.zone], step = 9 * dt, nx = p.x + p.roll.dx * step, nz = p.z + p.roll.dz * step;
      if (walkable(g, nx, nz)) { p.x = nx; p.z = nz; }
      p.roll.t -= dt; if (p.roll.t <= 0) p.roll = null; p.state = 'roll'; return;
    }
    // leap
    if (p.leap) {
      const L = p.leap; L.t += dt; const k = Math.min(1, L.t / L.dur);
      p.x = L.fx + (L.tx - L.fx) * k; p.z = L.fz + (L.tz - L.fz) * k; p.state = 'leap';
      if (k >= 1) { p.leap = null; for (const t of this.hitTargets(p, p.x, p.z, L.r)) { const h = this.rollHit(p, L.mult); this.damage(t, h.dmg, p, h.crit); } this.events.push({ e: 'land', id: p.id }); }
      return;
    }

    let acting = false;
    // ground-targeted skill: walk into range then fire
    if (p.skill && p.skillPos) {
      const S = ACTIVE[p.skill], d = Math.hypot(p.skillPos.x - p.x, p.skillPos.z - p.z);
      if (d <= S.range) { p.path = []; p.rot = Math.atan2(p.skillPos.x - p.x, p.skillPos.z - p.z); acting = true; if (p.atkCd <= 0.15) { this.fire(p, p.skill, null, p.skillPos); p.skill = null; p.skillPos = null; } }   // at attack speed, like a targeted skill
      else { p.repathT -= dt; if (p.repathT <= 0 || !p.path.length) { this.pathTo(p, p.skillPos.x, p.skillPos.z); p.repathT = 0.3; } }
    } else if (p.target) {
      const t = this.ents.get(p.target);
      if (!this.canHurt(p, t)) { p.target = null; p.skill = null; }
      else {
        p.lastTarget = t.id;
        const range = p.skill ? this.skillRange(p, p.skill) : p.S.range, d = dist(p, t);
        if (d <= range) {
          p.path = []; p.rot = Math.atan2(t.x - p.x, t.z - p.z); acting = true;
          if (p.skill) { if (p.atkCd <= 0.15) { this.fire(p, p.skill, t, null); p.skill = null; } }
          else if (p.atkCd <= 0) {
            const h = this.rollHit(p, 1); p.atkCd = 1 / p.S.aps;
            if (p.S.ranged) { this.events.push({ e: 'shoot', id: p.id, tid: t.id, w: p.S.weapon, el: p.mastery?.[0] }); p.hitQ.push({ t: 0.18 + d / 32, tid: t.id, ...h, any: true, src: 'atk' }); }
            else { this.events.push({ e: 'swing', id: p.id }); p.hitQ.push({ t: 0.26, tid: t.id, ...h, src: 'atk' });
              if (p.S.leg?.oathbreaker && ++p.oathN % 3 === 0) {   // Oathbreaker: every 3rd blow cleaves all around
                this.events.push({ e: 'skill', id: p.id, s: 'cleave' });
                for (const o of this.hitTargets(p, p.x, p.z, 2.8)) if (o !== t) p.hitQ.push({ t: 0.3, tid: o.id, dmg: h.dmg * 0.5, crit: h.crit, any: true, src: 'oath' });
              } }
          }
        } else { p.repathT -= dt; if (p.repathT <= 0 || !p.path.length) { this.pathTo(p, t.x, t.z); p.repathT = 0.3; } }
      }
    }
    const moving = this.stepPath(p, p.S.ms * (1 - this.slowOf(p)), dt);
    p.state = moving ? 'run' : acting ? 'fight' : 'idle';
    // gold is picked up just by walking over it; items still need a click
    if (p.hp > 0) for (const l of this.loot.values()) {
      if (l.gold && l.zone === p.zone && Math.abs(p.x - l.x) < GOLD_REACH && Math.abs(p.z - l.z) < GOLD_REACH && Math.hypot(p.x - l.x, p.z - l.z) < GOLD_REACH) {
        p.gold += l.gold; this.loot.delete(l.id); this.events.push({ e: 'gold', id: p.id, amt: l.gold }); p.dirty = true;
        if (p.pickup === l.id) p.pickup = null;
      }
    }
    if (p.brz != null) {   // walking to a brazier: light it on arrival
      const D = p.dg && this.dungeons.get(p.dg), B = D?.ob && DUNGEONS[D.key].braziers[p.brz];
      if (!B || D.ob.br[p.brz] || p.zone !== D.zone) p.brz = null;
      else if (Math.hypot(p.x - B.x, p.z - B.z) <= 2.2) { this.lightBrazier(D, p.brz); p.brz = null; p.path = []; }
      else if (!moving) this.pathTo(p, B.x, B.z);
    }
    if (p.chest) {   // walking to a chest: open it on arrival
      const c = this.chests.get(p.chest);
      if (!c || c.open || c.zone !== p.zone) p.chest = null;
      else if (Math.hypot(p.x - c.x, p.z - c.z) <= CHEST_RULES.reach) { p.chest = null; p.path = []; this.openChest(p, c); }
      else if (!moving) this.pathTo(p, c.x, c.z);
    }
    if (p.pickup) {
      const l = this.loot.get(p.pickup);
      if (!l || l.zone !== p.zone) p.pickup = null;
      else if (Math.hypot(p.x - l.x, p.z - l.z) < 1.3) {
        p.pickup = null;
        if (l.gold) { p.gold += l.gold; this.loot.delete(l.id); this.events.push({ e: 'gold', id: p.id, amt: l.gold }); p.dirty = true; }
        else if (l.mat) { p.mats[l.mat] = (p.mats[l.mat] || 0) + l.n; this.loot.delete(l.id); this.events.push({ e: 'picked', id: p.id, n: `${MATS[l.mat].name} ×${l.n}`, r: l.mat === 'gstone' ? 2 : 0 }); p.dirty = true; }
        else if (l.qi) { // a quest item: only the player it dropped for, and only while the quest still wants it
          if (l.owner !== p.id) this.events.push({ e: 'deny', id: p.id, msg: 'That is not yours' });
          else if (l.rune) { this.loot.delete(l.id); this.takeRune(p); }
          else { this.loot.delete(l.id); const step = p.qstate[l.q] && stepOf(p, l.q); if (step?.type === 'loot' && step.item === l.qi) { this.events.push({ e: 'qitem', id: p.id, q: l.q, item: l.qi }); this.qAdvance(p, l.q, 1); } }
        }
        else { const q0 = l.item.qty, stone = l.item.slot === 'stone', got = this.addToInv(p, l.item);
          if (got === true) { this.loot.delete(l.id); this.events.push({ e: 'picked', id: p.id, n: stone ? `${l.item.name} ×${q0}` : itemName(l.item), r: l.item.rarity, ...(stone ? { c: STONES[l.item.base]?.col } : {}) }); }
          else if (got === 'part') this.events.push({ e: 'picked', id: p.id, n: stone ? `${l.item.name} ×${q0 - l.item.qty} (your bag is full)` : itemName(l.item) + ' (your belt is full)', r: 0, ...(stone ? { c: STONES[l.item.base]?.col } : {}) });
          else this.events.push({ e: 'deny', id: p.id, msg: l.item.slot === 'potion' ? `Your belt holds ${beltCap(p.equip, l.item.base)} ${l.item.base === 'hp_potion' ? 'healing' : 'mana'} potions` : 'Inventory full' }); }
      } else if (!moving) this.pathTo(p, l.x, l.z);
    }
    if (p.portal === 'tp-back' || p.portal === 'tp-home') {
      const T = p.tp, at = !T ? null : p.portal === 'tp-back' ? T.home : T.from;
      if (!at || (p.portal === 'tp-back' ? p.zone !== 'town' : p.zone !== T.from.zone)) p.portal = null;
      else if (Math.hypot(p.x - at.x, p.z - at.z) < 0.9) {
        if (p.portal === 'tp-back') this.useTownPortal(p);
        else { p.portal = null; Object.assign(p, { zone: 'town', x: T.home.x + 0.8, z: T.home.z + 0.8, path: [] }); this.events.push({ e: 'portal', id: p.id, zone: 'town', via: 'tp' }); }
      } else if (!moving) p.portal = null;
    }
    else if (p.portal === 'dg-home') { const D = p.dg && this.dungeons.get(p.dg);
      if (!D?.home) p.portal = null; else if (Math.hypot(p.x - D.home.x, p.z - D.home.z) < 0.9) { p.portal = null; this.leaveDungeon(p); } else if (!moving) p.portal = null; }
    else if (p.portal) {
      const po = PORTALS.find(q => q.id === p.portal);
      if (po && Math.hypot(p.x - po.x, p.z - po.z) < 0.6 && po.dungeon) { p.portal = null; this.enterDungeon(p, po.dungeon); }
      else if (po && Math.hypot(p.x - po.x, p.z - po.z) < 0.6 && po.leave) { p.portal = null; this.leaveDungeon(p); }
      else if (po && Math.hypot(p.x - po.x, p.z - po.z) < 0.6) { const to = po.to === 'home' ? homeZone(p) : po.to;
        Object.assign(p, { zone: to, x: po.tx, z: po.tz, path: [], portal: null, rot: po.to === 'tavern' || po.to === 'home' ? Math.PI : 0 }); this.events.push({ e: 'portal', id: p.id, zone: to }); }
      else if (!moving) p.portal = null;
    }
  }

  tickEnemy(e, dt) {
    if (e.hp <= 0) { if (e.temp || e.def.stone) { if ((e.goneT = (e.goneT ?? 3) - dt) <= 0) this.ents.delete(e.id); return; }   // a broken Rift Stone, a wave creature: gone, not back
      if (e.dg) return; e.respawnT -= dt; if (e.respawnT <= 0) this.resetEnemy(e); return; }   // dungeon monsters never come back
    if (e.def.still) {   // a thing, not a creature (the Matron's crystal pillars, Rift Stones)
      e.state = 'idle'; e.aggro = null;
      if (e.def.stone && !e.dg && e.hp >= e.maxHp && (e.scaleT -= dt) <= 0) {   // a wild Rift Stone, untouched, keeps to the level of the nearest player (as the wild creatures do)
        e.scaleT = 1; let near = null, nd = SCALE_NEAR;
        for (const p of this.targets) if (p.zone === e.zone) { const dd = dist(p, e); if (dd < nd) { nd = dd; near = p; } }
        if (near) this.scaleTo(e, near);
      }
      return;
    }
    if (e.temp && !e.aggro && (e.idleT = (e.idleT || 0) + dt) > RIFT.fade) { this.ents.delete(e.id); return; } else if (e.aggro) e.idleT = 0;   // a wave creature left alone goes back into the rift
    const slow = this.slowOf(e); e.atkCd = Math.max(0, e.atkCd - dt * (1 - slow));
    if (e.fx?.frz > 0) { e.state = 'frozen'; return; } // frozen solid: no moving, no swinging
    const d = e.def;
    if (!e.aggro && !e.returning) {
      let best = null, bd = d.aggro;
      for (const p of this.targets) if (p.hp > 0 && p.zone === e.zone) { const dd = dist(p, e); if (dd < bd) { bd = dd; best = p; } }
      if (best) this.engage(e, best.id);
      else if (!e.dg && (e.scaleT -= dt) <= 0 && e.hp >= e.maxHp) {   // to the level of the nearest player (see scaleTo)
        e.scaleT = 1; let near = null, nd = SCALE_NEAR;
        for (const p of this.targets) if (p.zone === e.zone) { const dd = dist(p, e); if (dd < nd) { nd = dd; near = p; } }
        if (near) this.scaleTo(e, near);
      }
    }
    if (e.roarT > 0) { e.roarT -= dt; e.state = 'fight'; if (e.aggro) { const t = this.ents.get(e.aggro); if (t) e.rot = Math.atan2(t.x - e.x, t.z - e.z); } return; }
    let moving = false, acting = false;
    if (e.aggro) {
      const t = this.ents.get(e.aggro);
      const ai = BOSS_AI[e.kind]; if (ai && this[ai](e, dt)) return;   // a boss's or a guardian's own abilities
      if (!t || t.hp <= 0 || t.zone !== e.zone || dist(e, e.home) > (e.dg ? 60 : 24)) { e.aggro = null; e.returning = true; this.pathTo(e, e.home.x, e.home.z); }
      else if (dist(e, t) <= (d.reach || 1.6)) {
        e.path = []; e.rot = Math.atan2(t.x - e.x, t.z - e.z); acting = true;
        if (e.atkCd <= 0) { e.atkCd = d.atkRate * FIGHT.swing * (e.atkMul || (d.boss && e.hp < e.maxHp * 0.25 ? 0.7 : 1)); /* a boss below a quarter of its life: enraged */
          const hit = rnd(d.dmg[0], d.dmg[1]) * e.dmgMul * (e.fx?.weak > 0 ? 0.8 : 1); e.swungAt = this.time;
          if (d.boss && (e.combo = (e.combo || 0) + 1) % 3 === 0) {   // the boss: every third blow is a two-swipe maul (a second, lighter swipe 0.5 s later)
            this.events.push({ e: 'swing', id: e.id, big: 1, c: 0.5 }); e.hitQ.push({ t: d.hit || 0.32, tid: t.id, dmg: hit }, { t: (d.hit || 0.32) + 0.5, tid: t.id, dmg: hit * 0.7 }); e.atkCd += 0.5;
          } else { this.events.push(d.boss ? { e: 'swing', id: e.id, big: 1 } : { e: 'swing', id: e.id }); e.hitQ.push({ t: d.hit || 0.32, tid: t.id, dmg: hit }); } }
      } else {
        e.repathT = (e.repathT || 0) - dt;
        if (e.repathT <= 0 || !e.path.length) { this.pathTo(e, t.x, t.z); e.repathT = 0.4; }
        moving = this.stepPath(e, d.speed * FIGHT.speed * (1 - slow), dt);
      }
    } else if (e.returning) {
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25 * dt);
      moving = this.stepPath(e, d.speed * 1.1, dt); if (!moving) e.returning = false;
    } else {
      e.wanderT -= dt;
      if (e.wanderT <= 0) { e.wanderT = rnd(3, 7); const a = Math.random() * 6.28, r = rnd(1, 4), x = e.home.x + Math.cos(a) * r, z = e.home.z + Math.sin(a) * r; if (walkable(this.grids[e.zone], x, z)) this.pathTo(e, x, z); }
      moving = this.stepPath(e, 0.55, dt); if (moving) { e.state = 'walk'; return; } // an idle stroll
    }
    e.state = moving ? 'run' : acting ? 'fight' : 'idle';
  }

  // an enemy notices a player: bears roar first, wolves call the rest of their pack
  engage(e, pid) {
    if (e.aggro === pid) return;
    const fresh = !e.aggro, who = this.ents.get(pid); if (fresh) this.scaleTo(e, who);
    e.aggro = pid; e.returning = false; this.events.push({ e: 'aggro', id: e.id });
    if (fresh && e.def.roar) e.roarT = e.def.roar;
    if (e.def.pack && e.spawn.pack) for (const o of this.ents.values())
      if (o !== e && o.kind !== 'player' && o.hp > 0 && !o.aggro && o.spawn?.pack === e.spawn.pack && dist(o, e) < 7) { this.scaleTo(o, who); o.aggro = pid; o.returning = false; this.events.push({ e: 'aggro', id: o.id }); }
  }

  // keep creatures and players from standing inside each other. A grid of 0.75 m cells, so each one is only checked
  // against its neighbours (comparing every pair grew with the square of the number of creatures)
  separate() {
    const arr = this._sepArr ||= [], grid = this._sepGrid ||= new Map(), C = 0.75; arr.length = 0; grid.clear();
    for (const e of this.ents.values()) if (e.hp > 0 && !e.roll && !e.leap) arr.push(e);
    const key = (e, dx, dz) => (ZONE_I[e.zone] ?? 9) * 4e6 + (Math.floor(e.x / C) + dx + 1000) * 2000 + (Math.floor(e.z / C) + dz + 1000);
    for (let i = 0; i < arr.length; i++) { const e = arr[i], k = key(e, 0, 0); e._si = i; let b = grid.get(k); if (!b) grid.set(k, b = []); b.push(e); }
    for (let i = 0; i < arr.length; i++) {
      const a = arr[i];
      for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
        const cell = grid.get(key(a, ox, oz)); if (!cell) continue;
        for (const b of cell) {
          if (b._si <= i) continue;   // each pair once
          const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = 0.75;
          if (d > 0.001 && d < min) {
            const push = (min - d) / 2, nx = dx / d * push, nz = dz / d * push, g = this.grids[a.zone];
            if (!a.def?.still && walkable(g, a.x - nx, a.z - nz)) { a.x -= nx; a.z -= nz; }
            if (!b.def?.still && walkable(g, b.x + nx, b.z + nz)) { b.x += nx; b.z += nz; }
          }
        }
      }
    }
  }

  // shared state (everyone sees this)
  // every chest (a few dozen at most); sent only when something changed (server.js)
  chestList() { return [...this.chests.values()].map(c => ({ id: c.id, zn: c.zone, x: c.x, z: c.z, r: +c.rot.toFixed(2), k: c.kind, o: c.open ? 1 : 0 })); }
  snapshot() {
    const ents = [];
    for (const e of this.ents.values()) {
      const o = { id: e.id, k: e.kind, n: e.name, zn: e.zone, x: +e.x.toFixed(2), z: +e.z.toFixed(2), r: +e.rot.toFixed(2), hp: Math.ceil(e.hp), mhp: e.maxHp, st: e.state, lv: e.level };
      if (e.shield) o.ms = 1;   // the Crystal Matron's shield is up ('sh' is a player's shield item)
      if (e.armour) o.ia = 1;   // the Colossus's ice armour ('ar' is a player's armour pieces)
      if (e.fx) { const f = e.fx, b = (f.ign ? 1 : 0) | (f.psn ? 2 : 0) | (f.chill ? 4 : 0) | (f.frz > 0 ? 8 : 0) | (f.mark > 0 ? 16 : 0); if (b) { o.fx = b; if (f.psn) o.ps = f.psn.length; } } // 1 burning, 2 poisoned (o.ps stacks), 4 chilled, 8 frozen, 16 marked
      if (e.kind === 'escort') o.lk = e.look;
      if (e.kind === 'player') {
        Object.assign(o, { lk: e.look, cls: e.cls, xp: e.xp, xpn: xpNeed(e.level), mp: Math.floor(e.mp), mmp: e.maxMp, tg: e.target, dt: +e.deadT.toFixed(1), pvp: e.pvp,
          wp: e.S.weapon, sh: e.S.shield, wq: e.equip.weapon ? Math.min(4, Math.floor((e.equip.weapon.lvl - 1) / 4)) * 4 + e.equip.weapon.rarity + 1 : 0, sq: e.equip.offhand ? Math.min(4, Math.floor((e.equip.offhand.lvl - 1) / 4)) * 4 + e.equip.offhand.rarity + 1 : 0, ar: ARMOUR_SLOTS.map(k => { const it = e.equip[k]; return it ? Math.min(4, Math.floor((it.lvl - 1) / 4)) * 4 + it.rarity + 1 : 0; }), bf: e.buffs.map(b => b.s), lp: e.leap ? +(e.leap.t / e.leap.dur).toFixed(2) : undefined,
          cd: { p: 0, h: +e.potCd.toFixed(2) } });
      }
      ents.push(o);
    }
    const loot = [];
    for (const l of this.loot.values()) loot.push(l.gold ? { id: l.id, zn: l.zone, x: +l.x.toFixed(2), z: +l.z.toFixed(2), g: l.gold } : l.mat ? { id: l.id, zn: l.zone, x: +l.x.toFixed(2), z: +l.z.toFixed(2), m: l.mat, mn: l.n } : l.qi ? { id: l.id, zn: l.zone, x: +l.x.toFixed(2), z: +l.z.toFixed(2), qi: l.qi, o: l.owner } : { id: l.id, zn: l.zone, x: +l.x.toFixed(2), z: +l.z.toFixed(2), n: itemName(l.item), r: l.item.rarity, b: l.item.base, q: l.item.qty, lv: l.item.lvl });
    const tps = [];   // open town portals, both ends: [owner id, owner name, zone, x, z, 1 if the town end]
    for (const e of this.ents.values()) if (e.kind === 'player' && e.tp) { const T = e.tp;
      tps.push([e.id, e.name, 'town', +T.home.x.toFixed(2), +T.home.z.toFixed(2), 1], [e.id, e.name, T.from.zone, +T.from.x.toFixed(2), +T.from.z.toFixed(2), 0]); }
    const ev = this.events; this.events = [];
    return { t: 'snap', time: +this.time.toFixed(2), dp: +this.dayPhase().toFixed(5), ents, loot, tps, ev, chestVer: this.chestVer };
  }

  // private state for one player (sent only to them). Full inventory only when it changed.
  privateFor(id) {
    const p = this.ents.get(id); if (!p || p.kind !== 'player') return null;
    const me = { cds: Object.fromEntries(Object.entries(p.cds).map(([k, v]) => [k, +v.toFixed(2)])), roll: +p.rollCd.toFixed(2), pot: +p.potCd.toFixed(2),
      buffs: p.buffs.map(b => ({ s: b.s, t: +b.t.toFixed(1) })), hp: Math.ceil(p.hp), mp: Math.floor(p.mp), st: Math.floor(p.st), mst: p.maxSt,
      ...(p.hotHp?.left > 0 && { hpp: Math.round(p.hotHp.left) }), ...(p.hotMp?.left > 0 && { mpp: Math.round(p.hotMp.left) }), ptier: p.ptier };   // hpp/mpp: what potions are still restoring
    const D = p.dg && this.dungeons.get(p.dg); me.dg = D ? { k: D.killed, n: D.total, ph: D.phase, dk: D.key, ...(D.home && { ho: [D.home.x, D.home.z] }), ...(D.ob && { br: D.ob.br, open: Object.keys(D.ob.open), ru: D.ob.runes, mini: D.ob.minis }), ...(D.boss?.bs?.phase && D.boss.hp > 0 && { bp: D.boss.bs.phase, ba: D.boss.armour ? 1 : 0 }) } : null;   // the cave's objective, for the tracker
    const st = this.stashOf(p); if (st && p.stashSent !== st.ver) { p.stashSent = st.ver; me.stash = st.tabs; }   // the whole stash, when it has changed
    if (p.dirty) {
      p.dirty = false;
      Object.assign(me, { full: true, name: p.name, cls: p.cls, level: p.level, gold: p.gold, mats: p.mats, inv: p.inv, equip: p.equip, skills: p.skills, bar: p.bar, skillPts: p.skillPts,
        passives: [...p.passives], passivePts: p.passivePts, paths: p.paths, stats: p.S, vendor: p.vendor, pvp: p.pvp, quests: p.quests, qstate: p.qstate });
    }
    return me;
  }
}
