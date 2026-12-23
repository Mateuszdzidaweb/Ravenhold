// The people who stand or sit in one place: shopkeepers, quest givers, guards, the tavern's guests. How they look, and
// what they do with their bodies.
import { createDrawnFigure } from '../../render/drawn-figure.js';
import { createModelFigure } from '../../render/models/figures/figure.js';
import { THEME } from '../../theme.js';
import { dialogNpc } from '../../ui/npc-dialog.js';
import { lerpAngle } from '../easing.js';
import { isInView } from '../picture/camera.js';

export const HAS_MODELS = THEME.id === 'dark' && THEME.useModels !== false;

const NOTICE_DISTANCE = 3.5; // metres
const TURN_SPEED = 5; // share of the way left, a second

// The Meshy models (src/render/models.js), by quest giver or shop. Only in town; the others, such as the
// tavern's guests, are drawn by code.
const MODELS_BY_ID = {
  // quest givers (shared/quests.js)
  sentinel: 'sentinel',
  wend: 'harbourmaster',
  hale: 'captain_hale',
  aldous: 'aldous',
  hesk: 'tanner',
  fenn: 'fenn',
  tamsin: 'tamsin',
  corin: 'corin',
  ysolde: 'ysolde',
  bram: 'bram',
  orla: 'orla',
  jory: 'jory',
  haldane: 'labourer',
  marta: 'townswoman',
  gerrit: 'townsman',
  nan: 'townswoman',
  // shops (shared/world.js)
  smith: 'smith',
  herbalist: 'herbalist',
  lapidary: 'lapidary',
  glamourer: 'townswoman',
};

// Looks the drawn figures don't have, and what stands in for them.
const DRAWN_LOOKS = {
  lapidary: 'merchant',
  scribe: 'noble',
  glamourer: 'woman',
};

const people = []; // { figure, npc, shop, hasModel }

let game; // src/main.js's shared state

export function initFigures(sharedState) {
  game = sharedState;
}

// `npc`: one of NPCS (shared/world.js). `shop`: what they sell, one of VENDORS, if anything.
export function addFigure(npc, shop) {
  const model = createModel(npc, shop);
  const figure = model || createDrawnFigure(drawnLook(npc.look));
  figure.root.position.set(npc.x, 0, npc.z);
  figure.root.rotation.y = npc.rot;
  figure.setSit(npc.pose === 'sit');
  figure.state.phase = Math.random() * 10; // so they don't all breathe together
  const place = game.world[npc.zone] || game.world.tavern;
  place.add(figure.root);
  people.push({ figure, npc, shop, hasModel: Boolean(model) });
  return figure;
}

export function removeFigure(figure) {
  figure.root.removeFromParent();
  figure.dispose?.();
  const index = people.findIndex(person => person.figure === figure);
  if (index >= 0) people.splice(index, 1);
}

export function getModelFigures() {
  return people.filter(person => person.hasModel).map(person => person.figure);
}

export function updateFigures(dt) {
  for (const person of people) {
    if (person.hasModel) reactToPlayer(person, dt);
    animateIfSeen(person.figure, dt);
  }
}

function createModel(npc, shop) {
  if (!HAS_MODELS || npc.zone !== 'town') return null;
  const id = MODELS_BY_ID[npc.id || shop?.id];
  if (!id) return null;
  return createModelFigure(id, { holdsHammer: id === 'smith' });
}

function drawnLook(look) {
  return DRAWN_LOOKS[look] || look;
}

function reactToPlayer({ figure, npc, shop }, dt) {
  const { me, ui } = game;
  const isTalking = dialogNpc === npc || (Boolean(shop) && ui.state.vendor === shop);
  const isNear = Boolean(me) && Math.hypot(me.x - npc.x, me.z - npc.z) < NOTICE_DISTANCE;
  figure.setIdle(idleMove(shop, isTalking, isNear));
  if (!shop || !me) return;
  // shopkeepers turn to you, then back to their work
  const wanted = isNear || isTalking ? Math.atan2(me.x - npc.x, me.z - npc.z) : npc.rot;
  const { rotation } = figure.root;
  rotation.y = lerpAngle(rotation.y, wanted, Math.min(1, dt * TURN_SPEED));
}

// Oswin the smith hammers at his anvil until someone comes.
function idleMove(shop, isTalking, isNear) {
  if (isTalking) return 'talk';
  return shop?.id === 'smith' && !isNear ? 'work' : null;
}

function animateIfSeen(figure, dt) {
  const { root } = figure;
  if (!root.parent.visible) return;
  const isSeen = isInView(root.position.x, root.position.z);
  if (figure.skinned) root.visible = isSeen; // three.js can't tell by itself where a skinned figure is
  if (isSeen) figure.update(dt, 0);
}
