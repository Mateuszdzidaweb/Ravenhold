// The game's rules at work: the world, everyone in it, and what happens to them twenty times a second. It runs on the
// server, or in the browser when there is no server to reach; the client never decides an outcome itself.
//
// This file sets the world up and says in which order a tick goes. What happens in it is in shared/sim/, each part a
// class that only holds methods: they are copied onto the Sim below, so that `this.damage(...)` works in all of them.
import { CHEST_RULES } from './chests.js';
import { DUNGEONS, baseZone } from './dungeon.js';
import { cellCenter, nearestFree, toCell, walkable } from './path.js';
import { RIFT } from './rift.js';
import { ArmouryPart } from './sim/armoury.js';
import { BossLootPart } from './sim/boss-loot.js';
import { BountyPart } from './sim/bounty.js';
import { ChestsPart } from './sim/chests.js';
import { ClientInputPart } from './sim/client-input.js';
import { ArrowFlightPart } from './sim/combat/arrow-flight.js';
import { ArrowsPart } from './sim/combat/arrows.js';
import { AttacksPart } from './sim/combat/attacks.js';
import { BlastsPart } from './sim/combat/blasts.js';
import { BuffsPart } from './sim/combat/buffs.js';
import { CastingPart } from './sim/combat/casting.js';
import { DamagePart } from './sim/combat/damage.js';
import { DefencePart } from './sim/combat/defence.js';
import { FirePart } from './sim/combat/fire.js';
import { GroundPulsesPart } from './sim/combat/ground-pulses.js';
import { GroundSkillsPart } from './sim/combat/ground-skills.js';
import { HitPowerPart } from './sim/combat/hit-power.js';
import { KillsPart } from './sim/combat/kills.js';
import { landHits } from './sim/combat/landing.js';
import { LearningPart } from './sim/combat/learning.js';
import { MovesPart } from './sim/combat/moves.js';
import { OnDeathPart } from './sim/combat/on-death.js';
import { OnHitPart } from './sim/combat/on-hit.js';
import { PlantingPart } from './sim/combat/planting.js';
import { SlamsPart } from './sim/combat/slams.js';
import { StatusPart } from './sim/combat/statuses.js';
import { StrikesPart } from './sim/combat/strikes.js';
import { TargetsPart } from './sim/combat/targets.js';
import { UseGemsPart } from './sim/combat/use-gems.js';
import { CreatureTickPart } from './sim/creature-tick.js';
import { CreaturesPart } from './sim/creatures.js';
import { Crowd } from './sim/crowd.js';
import { DayPart } from './sim/day.js';
import { CopiesPart } from './sim/dungeons/copies.js';
import { GatesPart } from './sim/dungeons/gates.js';
import { GuardiansPart } from './sim/dungeons/guardians.js';
import { ProgressPart } from './sim/dungeons/progress.js';
import { EnemySkillsPart } from './sim/enemy-skills.js';
import { ItemsPart } from './sim/items.js';
import { BooksPart } from './sim/items/books.js';
import { GemSocketsPart } from './sim/items/gem-sockets.js';
import { GroundLootPart } from './sim/items/ground-loot.js';
import { PotionsPart } from './sim/items/potions.js';
import { KnockBackPart } from './sim/knock-back.js';
import { LooksPart } from './sim/looks.js';
import { tickMissiles } from './sim/missiles.js';
import { PartyPart } from './sim/party.js';
import { PlayerTickPart } from './sim/player-tick.js';
import { PlayersPart } from './sim/players.js';
import { BagPart } from './sim/players/bag.js';
import { PassivesPart } from './sim/players/passives.js';
import { SavingPart } from './sim/players/saving.js';
import { StashPart } from './sim/players/stash.js';
import { WaystonesPart } from './sim/players/waystones.js';
import { PortalsPart } from './sim/portals.js';
import { QuestsPart } from './sim/quests.js';
import { RiftStonesPart } from './sim/rift-stones.js';
import { SnapshotsPart } from './sim/snapshots.js';
import { TradePart } from './sim/trade.js';
import { WalkingPart } from './sim/walking.js';
import { CHEST_SPOTS, ENEMY_SPAWNS, ZONES, buildGrid } from './world.js';

// The clients and the server take these from here.
export { ENEMY } from './bestiary.js';
export { BAR_KEYS, INV_SIZE } from './sim/character.js';

export const TICK = 1 / 20; // seconds

const STEP_ASIDE = 12; // cells to look through for open ground

export class Sim {
  constructor() {
    // A private copy of a dungeon ('cave~3') walks on its own zone's grid ('cave').
    this.grids = new Proxy({}, { get: (grids, zone) => grids[zone] ?? grids[baseZone(zone)] });
    for (const zone in ZONES) {
      this.grids[zone] = buildGrid(zone);
    }
    this.time = 0; // seconds
    this.nextId = 1;
    this.events = []; // what happened since the last snapshot
    this.ents = new Map(); // players, creatures and the people being escorted, by id
    this.targets = []; // whom creatures can go for, gathered afresh each tick
    this.loot = new Map();
    this.shots = []; // creatures' missiles in flight
    this.zones = []; // skills that stay on the ground (combat/ground-skills.js)
    this.dungeons = new Map(); // the copies running now
    this.dgSeq = 0;
    this.stashes = new Map(); // by account: { tabs, ver }, shared by its characters (attachStash)
    this.chests = new Map();
    this.chestVer = 1; // goes up with every change to them
    this.crowd = new Crowd();
    this.fillWilds();
  }

  // The creatures of the town map, and the first of its chests and Rift Stones.
  fillWilds() {
    for (const spawn of ENEMY_SPAWNS) {
      this.spawnEnemy(spawn);
    }
    this.chestDue = []; // when the next ones appear
    this.chestSpots = CHEST_SPOTS.map(({ x, z, kind }) => ({ x, z, kind }));
    for (let count = 0; count < CHEST_RULES.wild; count++) {
      this.placeWildChest();
    }
    this.stoneDue = [];
    for (let count = 0; count < RIFT.wild; count++) {
      this.placeStone('town');
    }
  }

  // The map editor saved the dungeons. Copies already running keep their creatures.
  reloadDungeons() {
    for (const key of Object.keys(DUNGEONS)) {
      this.grids[key] = buildGrid(key);
    }
  }

  // The map editor saved the town: everything made from its map is made again. Players stay where they are.
  reloadTown() {
    this.grids.town = buildGrid('town');
    for (const [id, { kind, zone }] of this.ents) {
      if (kind !== 'player' && kind !== 'escort' && zone === 'town') this.ents.delete(id);
    }
    for (const [id, { zone, dg }] of this.chests) {
      if (zone === 'town' && !dg) this.chests.delete(id);
    }
    this.chestVer++;
    this.fillWilds();
    for (const entity of this.ents.values()) {
      if (entity.kind === 'player' && entity.zone === 'town') this.stepOntoOpenGround(entity);
    }
  }

  stepOntoOpenGround(player) {
    const { town } = this.grids;
    if (walkable(town, player.x, player.z)) return;
    const cell = nearestFree(town, ...toCell(town, player.x, player.z), STEP_ASIDE);
    if (!cell) return;
    const [x, z] = cellCenter(town, ...cell);
    Object.assign(player, { x, z, path: [] });
  }

  tick(dt = TICK) {
    this.time += dt;
    this.tradeTick();
    this.gatherTargets();
    for (const entity of this.ents.values()) {
      this.tickEntity(entity, dt);
    }
    if (this.zones.length) this.tickZones(dt);
    if (this.hazards?.length) this.tickHazards(dt);
    if (this.shots.length) tickMissiles(this, dt);
    this.tickChests(dt);
    this.tickStones();
    this.tickLoot(dt);
    this.crowd.keepApart(this.ents.values(), this.grids);
  }

  // Once a tick, instead of every creature searching everything.
  gatherTargets() {
    this.targets.length = 0;
    for (const entity of this.ents.values()) {
      const isTarget = entity.kind === 'player' || entity.kind === 'escort';
      if (isTarget && entity.hp > 0) this.targets.push(entity);
    }
  }

  tickEntity(entity, dt) {
    landHits(this, entity, dt);
    if (entity.fx && entity.hp > 0) this.tickStatus(entity, dt);
    if (entity.kind === 'player') this.tickPlayer(entity, dt);
    else if (entity.kind === 'escort') this.tickEscort(entity, dt);
    else this.tickEnemy(entity, dt);
  }

  // Rift Stones that are due in the wilds.
  tickStones() {
    for (let index = this.stoneDue.length - 1; index >= 0; index--) {
      if (this.time < this.stoneDue[index]) continue;
      this.stoneDue.splice(index, 1);
      this.placeStone('town');
    }
  }

  // Loot disappears after a while.
  tickLoot(dt) {
    for (const loot of this.loot.values()) {
      loot.t -= dt;
      if (loot.t <= 0) this.loot.delete(loot.id);
    }
  }
}

const PARTS = [
  ArmouryPart,
  ArrowFlightPart,
  ArrowsPart,
  AttacksPart,
  BagPart,
  BlastsPart,
  BooksPart,
  BossLootPart,
  BountyPart,
  BuffsPart,
  CastingPart,
  ChestsPart,
  ClientInputPart,
  CopiesPart,
  CreatureTickPart,
  CreaturesPart,
  DamagePart,
  DayPart,
  DefencePart,
  EnemySkillsPart,
  FirePart,
  GatesPart,
  GemSocketsPart,
  GroundLootPart,
  GroundPulsesPart,
  GroundSkillsPart,
  GuardiansPart,
  HitPowerPart,
  ItemsPart,
  KillsPart,
  KnockBackPart,
  LearningPart,
  LooksPart,
  MovesPart,
  OnDeathPart,
  OnHitPart,
  PartyPart,
  PassivesPart,
  PlantingPart,
  PlayerTickPart,
  PlayersPart,
  PortalsPart,
  PotionsPart,
  ProgressPart,
  QuestsPart,
  RiftStonesPart,
  SavingPart,
  SlamsPart,
  SnapshotsPart,
  StashPart,
  StatusPart,
  StrikesPart,
  TargetsPart,
  TradePart,
  UseGemsPart,
  WalkingPart,
  WaystonesPart,
];

for (const part of PARTS) {
  addPart(part);
}

function addPart({ prototype: part }) {
  for (const name of Object.getOwnPropertyNames(part)) {
    if (name === 'constructor') continue;
    if (Object.hasOwn(Sim.prototype, name)) throw new Error(`Sim: ${name} is defined twice`);
    Object.defineProperty(Sim.prototype, name, Object.getOwnPropertyDescriptor(part, name));
  }
}
