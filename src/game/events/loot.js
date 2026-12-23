// Gold, items and materials changing hands: pickups, chests, drops and trades between players.
import * as THREE from 'three';
import { RARITY } from '../../../shared/items.js';
import { burstOpen } from '../../render/chests/sparks.js';
import { game, plural } from './shared.js';

const DROP_HEARING_RANGE = 30; // metres
const DROP_SPARKLE_DELAY = 60; // milliseconds, by when the item is on the ground

export const lootEvents = {
  gold: gainGold,
  picked: pickUp,
  chestopen: openChest,
  drop: dropItem,
  mats: gainMaterials,
  arms: handOverArms,
  deny,
  tnote: tradeNote,
  traded: finishTrade,
};

function gainGold(event, entity, isMine) {
  if (!isMine) return;
  game.snd.ui('coins');
  if (entity) game.floatText(game.headPos(entity, 2.3), `+${event.amt} gold`, 'gold');
  const verb = event.why === 'sold' ? 'Sold for' : 'Picked up';
  game.log(`${verb} <b class="gold">${event.amt} gold</b>`, 'loot');
}

function pickUp(event, entity, isMine) {
  entity?.c.play?.('pickup');
  if (!isMine) return;
  game.snd.ui('drop', { rate: 1.3, gain: 0.6 });
  game.log(`Picked up <b style="color:${event.c || RARITY[event.r].color}">${game.esc(event.n)}</b>`);
}

function openChest(event, entity, isMine) {
  const chestView = game.chestViews.get(event.cid);
  chestView?.openNow();
  if (chestView && chestView.zn === game.myZone) {
    burstOpen(game.fx, event.x, event.z);
    game.snd.play('click', event, { rate: 0.8 });
    game.snd.play('anvil', event, { gain: 0.35, rate: 1.6, at: 0.08 });
    game.snd.play('coins', event, { at: 0.3 });
  }
  if (!isMine) return;
  entity?.c.play?.('pickup', 0.6);
  const name = event.k === 'iron' ? 'Iron-bound Chest' : 'Wooden Chest';
  game.floatText(new THREE.Vector3(event.x, 1.6, event.z), name, 'gold');
}

function dropItem(event) {
  const isFilteredGear = event.g && event.r < game.lootMin;
  const isForSomeoneElse = event.o && event.o !== game.myId;
  if (isFilteredGear || isForSomeoneElse) return;
  const isMagic = event.r >= 1;
  if (game.me && Math.hypot(event.x - game.me.x, event.z - game.me.z) < DROP_HEARING_RANGE) {
    game.snd.play(isMagic ? 'rare' : 'drop', event, { gain: event.r >= 2 ? 0.8 : 0.6, far: 40 });
  }
  if (!isMagic) return;
  setTimeout(() => {
    const lootView = game.lootViews.get(event.id);
    if (lootView) game.fx.sparkle(lootView.pos, RARITY[event.r].color);
  }, DROP_SPARKLE_DELAY);
}

// a quest's materials
function gainMaterials(event, entity, isMine) {
  if (!isMine) return;
  const scrap = event.scrap && `<b>${event.scrap} Iron Scrap</b>`;
  const stones = event.gstone && `<b class="gold">${event.gstone} Golden Stone${plural(event.gstone)}</b>`;
  game.log(`Received ${[scrap, stones].filter(Boolean).join(' and ')}`, 'loot');
}

function handOverArms(event, entity, isMine) {
  if (!isMine) return;
  game.snd.ui('drop', { rate: 0.8 });
  game.log(`You hand over <b>${event.n} ${event.n > 1 ? 'pieces' : 'piece'}</b> for the armoury.`, 'quest');
}

function deny(event, entity, isMine) {
  if (!isMine) return;
  game.notice(event.msg);
  game.snd.ui('deny');
  game.ui.lookAnswered?.();
}

// trading (shared/sim/trade.js): a request sent or declined, a trade called off
function tradeNote(event, entity, isMine) {
  if (isMine) game.notice(event.msg);
}

function finishTrade(event, entity, isMine) {
  if (!isMine) return;
  const items = event.n && `${event.n} item${event.n === 1 ? '' : 's'}`;
  const gold = event.g && `${event.g} gold`;
  const received = [items, gold].filter(Boolean).join(' and ');
  game.notice(`Trade with ${event.with} complete`);
  game.log(`You traded with ${game.esc(event.with)}${received ? `: you received ${received}` : ''}.`, 'loot');
  game.snd.ui('coins');
}
