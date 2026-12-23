// Which entities a player is sent, and how much of each. Only those near them: the screen shows up to about 25 m from
// the hero (its corners, fully zoomed out), the minimap about 16 m. An entity once sent stays until it is a little
// farther, so it doesn't flicker at the edge. Other players far away are dots for the world map.
export const NEAR = { enter: 34, leave: 40 }; // metres

// in updates (20 a second); each entity's turn comes at another one, to spread the work
const WHOLE_EVERY = 100; // everything goes whole now and then, in case a client missed it
const DOT_EVERY = 5;
const SPARE_LOOKS = 50; // players remembered beyond those sent, before the ones who left are forgotten

// What a client already has.
export function createKnown() {
  return {
    near: new Set(), // ids of the entities near them
    looks: new Map(), // player id -> their looks and gear, as last sent
    occasional: new Map(), // player id -> what changes now and then, as last sent
    chestVersion: null,
  };
}

// The entities' texts for one player. `self` is their own entity: undefined when it isn't in the world, and then they
// get everything.
export function chooseEntities({ entities, creatures, players }, self, known, updateNumber) {
  const texts = [];
  for (let index = 0; index < entities.length; index++) {
    const entity = entities[index];
    const turn = updateNumber + index;
    const isOtherPlayer = players[index] && self && entity.id !== self.id;
    const text = isOtherPlayer
      ? choosePlayerText(entity, players[index], self, known, turn)
      : chooseCreatureText(entity, creatures[index], self, known, turn);
    if (text) texts.push(text);
  }
  return texts;
}

// Players who left the world, once there are enough of them.
export function forgetLeavers(known, sentCount, sim) {
  if (known.looks.size <= sentCount + SPARE_LOOKS) return;
  for (const id of known.looks.keys()) {
    if (sim.ents.has(id)) continue;
    known.looks.delete(id);
    known.occasional.delete(id);
  }
}

function isNear(entity, self, known) {
  if (entity.zn !== self.zone) return false;
  const distance = Math.hypot(entity.x - self.x, entity.z - self.z);
  return distance < NEAR.enter || (distance < NEAR.leave && known.near.has(entity.id));
}

function choosePlayerText(entity, texts, self, known, turn) {
  const { id } = entity;
  if (!isNear(entity, self, known)) return chooseDot(id, texts, known, turn);
  let text = texts.momentaryOnly;
  if (known.looks.get(id) !== texts.looks || turn % WHOLE_EVERY === 0) {
    text = texts.whole;
  } else if (known.occasional.get(id) !== texts.occasional) {
    text = texts.withOccasional;
  }
  known.looks.set(id, texts.looks);
  known.occasional.set(id, texts.occasional);
  known.near.add(id);
  return text;
}

function chooseDot(id, texts, known, turn) {
  known.occasional.delete(id);
  const wasNear = known.near.delete(id);
  const isNew = !known.looks.has(id);
  if (isNew) known.looks.set(id, texts.looks);
  if (!wasNear && !isNew && turn % DOT_EVERY) return null;
  return isNew ? texts.wholeFar : texts.dot;
}

// Also the player's own entity and escorts, which always go: the world map shows them.
function chooseCreatureText(entity, texts, self, known, turn) {
  if (!texts.short) return texts.whole;
  if (self && !isNear(entity, self, known)) {
    known.near.delete(entity.id);
    return null;
  }
  const hasIt = known.near.has(entity.id);
  if (self) known.near.add(entity.id);
  return hasIt && turn % WHOLE_EVERY ? texts.short : texts.whole;
}
