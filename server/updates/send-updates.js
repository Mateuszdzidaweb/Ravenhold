// What each player in a channel is sent after a tick of its world. The measurements behind the rules are in
// PERFORMANCE.md.
import { CHANNEL } from '../channels.js';
import { chooseEntities, createKnown, forgetLeavers, NEAR } from './choose-entities.js';
import { encodeCreatures, encodePlayers } from './encode-entities.js';
import { hidePrivateZones } from './private-zones.js';

const CHANNELS_EVERY = 20; // updates: the list of channels goes out once a second
const OPEN = 1; // a WebSocket's readyState

export function sendUpdates(channel, channels, updateNumber) {
  const { sim, clients } = channel;
  const snapshot = sim.snapshot();
  const world = {
    entities: snapshot.ents,
    creatures: encodeCreatures(snapshot.ents),
    players: encodePlayers(snapshot.ents),
  };
  const lootTexts = snapshot.loot.map(drop => JSON.stringify(drop));
  const head = encodeHead(snapshot, channel, channels, updateNumber);
  let chests = null; // written only if someone needs them this time

  for (const ws of clients) {
    if (ws.readyState !== OPEN) continue;
    const self = sim.ents.get(ws.playerId);
    ws.known ||= createKnown();
    const texts = chooseEntities(world, self, ws.known, updateNumber);
    forgetLeavers(ws.known, texts.length, sim);
    let message = head;
    // the whole list, only to a player who hasn't seen this version of it
    if (ws.known.chestVersion !== snapshot.chestVer) {
      ws.known.chestVersion = snapshot.chestVer;
      chests ||= `,"chests":${JSON.stringify(sim.chestList())}`;
      message += chests;
    }
    message += `,"loot":[${chooseLoot(snapshot.loot, lootTexts, self).join(',')}]`;
    message += `,"ents":[${texts.join(',')}]`;
    message += `,"me":${JSON.stringify(sim.privateFor(ws.playerId) || null)}}`;
    ws.send(hidePrivateZones(message, self?.zone));
  }
}

// What everyone gets, left open for the rest. `online` counts this channel's players, `ch` is its number, `chs` every
// open channel with how many are in it.
function encodeHead({ t, time, dp, tps, ev }, { n: ch, clients }, channels, updateNumber) {
  const head = { t, time, dp, tps, ev, online: clients.size, ch };
  if (updateNumber % CHANNELS_EVERY === 0) {
    head.chs = channels.summary();
    head.cap = CHANNEL.cap;
  }
  return JSON.stringify(head).slice(0, -1);
}

// The drops near them that are theirs or anyone's.
function chooseLoot(loot, texts, self) {
  if (!self) return [];
  return texts.filter((text, index) => {
    const { ow: owner, zn, x, z } = loot[index];
    if (owner && owner !== self.id) return false;
    return zn === self.zone && Math.hypot(x - self.x, z - self.z) < NEAR.leave;
  });
}
