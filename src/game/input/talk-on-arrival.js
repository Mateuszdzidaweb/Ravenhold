// Clicking a shopkeeper or a quest giver walks you to them; once you are there, the shop or the conversation opens.
import { openDialog } from '../../ui/npc-dialog.js';
import { questGivers } from '../townspeople/quest-givers.js';

const CLICK_COLOR = 0xffd27a;
// Metres: where you are sent to stand, and how near counts as having arrived.
const VENDOR = { standAt: 1.6, arrivedWithin: 3.2 };
const QUEST_GIVER = { standAt: 1.4, arrivedWithin: 2.2 };

let game; // src/main.js's shared state
let vendorAhead = null;
let questGiverAhead = null;

export function initTalkOnArrival(sharedState) {
  game = sharedState;
}

export function walkToVendor(vendor) {
  vendorAhead = vendor;
  walkUpTo(vendor, VENDOR.standAt);
}

export function walkToQuestGiver(npc) {
  questGiverAhead = npc;
  walkUpTo(npc, QUEST_GIVER.standAt);
}

export function forgetTalk() {
  vendorAhead = null;
  questGiverAhead = null;
}

// Every frame.
export function talkOnArrival() {
  if (questGiverAhead && hasReached(questGiverAhead, QUEST_GIVER)) {
    const npc = questGiverAhead;
    questGiverAhead = null;
    turnToPlayer(npc);
    openDialog(npc);
    playTalkMove();
  }
  if (vendorAhead && hasReached(vendorAhead, VENDOR)) {
    game.ui.openVendor(vendorAhead);
    vendorAhead = null;
    playTalkMove();
  }
}

// Stops on the side you come from.
function walkUpTo(person, distance) {
  const { me } = game;
  const angle = Math.atan2(me.x - person.x, me.z - person.z);
  const x = person.x + Math.sin(angle) * distance;
  const z = person.z + Math.cos(angle) * distance;
  game.net.send({ t: 'move', x, z });
  game.fx.clickAt(person.x, person.z, CLICK_COLOR);
}

function hasReached(person, { arrivedWithin }) {
  const { me } = game;
  return Boolean(me) && Math.hypot(me.x - person.x, me.z - person.z) < arrivedWithin;
}

function turnToPlayer(npc) {
  const { figure } = questGivers.find(giver => giver.npc === npc);
  figure.root.rotation.y = Math.atan2(game.me.x - npc.x, game.me.z - npc.z);
}

// Your own character talks with their hands.
function playTalkMove() {
  game.ents.get(game.myId)?.c.play?.('talk');
}
