// The world map (src/ui/world-map.js), connected to the game. It opens with M, from the minimap, or from the Map button
// (src/ui/menu-buttons.js).
import { ENEMY } from '../../shared/sim.js';
import { ZONES } from '../../shared/world.js';
import { pingSpot } from '../game/input/map-ping.js';
import { pings } from '../game/pings.js';
import { getParty } from '../game/server/social.js';
import { getOpenPortals } from '../game/town-portals.js';
import { reportControlUsed } from '../game/tutorial.js';
import { THEME } from '../theme.js';
import { createWorldMap } from './world-map.js';

const TRAVEL_COLOR = 0xffd27a; // the mark on the ground you walk to

export function createMapWindow(game) {
  const map = createWorldMap({
    getZone: () => game.myZone,
    getPlayer: () => whereYouAre(game),
    getPlayerId: () => game.myId,
    getQuestPlayer: () => game.meQ(),
    getZoneTitle: zone => THEME.zones?.[zone] || ZONES[zone].name,
    getEveryone: () => everyoneAround(game),
    getPortals: getOpenPortals,
    getPartyIds,
    getPings: () => pings,
    getGlacier: () => game.world.glacierObj,
    onTravel: (x, z) => walkTo(game, x, z),
    onPing: pingSpot,
  });
  const { open, toggle } = map;
  map.open = () => {
    open();
    reportControlUsed('map');
  };
  map.toggle = () => {
    toggle();
    if (map.isOpen()) reportControlUsed('map');
  };
  return map;
}

function whereYouAre({ me, myId, ents }) {
  return me && { x: me.x, z: me.z, rot: ents.get(myId)?.rot || 0 };
}

function* everyoneAround({ ents }) {
  for (const view of ents.values()) {
    const { id, k, hp, n } = view.d;
    yield { zone: view.zone, id, k, hp, x: view.x, z: view.z, n, elite: Boolean(ENEMY[k]?.elite) };
  }
}

function walkTo({ me, net, fx }, x, z) {
  if (!me || me.hp <= 0) return;
  net.send({ t: 'move', x, z });
  fx.clickAt(x, z, TRAVEL_COLOR);
}

function getPartyIds() {
  const members = getParty()?.members || [];
  return new Set(members.map(member => member.id).filter(Boolean));
}
