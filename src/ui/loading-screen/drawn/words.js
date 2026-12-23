// What the card on the drawn loading screen says.
import { ENEMY } from '../../../../shared/bestiary.js';
import { CAVE } from '../../../../shared/dungeon.js';
import { REGIONS } from '../../../../shared/world.js';

const REGION_REACH = 1.6; // of a region's radius: how far from its middle a dungeon's door still counts as there
const STARTS_AFRESH = 'Going back in starts it afresh.';

const TIPS = {
  cave: [
    'Each chamber’s creatures fight as one pack. Pull them back into a tunnel and fight them one way at a time.',
    'When the ground turns red under you, step out of the circle: the Hollow King is about to slam it.',
    'A red line on the ground is a charge. Step to the side.',
    'Hollow Brutes hit hard but slowly. Roll away when they wind up.',
    'Nothing in the cave comes back once it’s dead. Take your time.',
    'Rolling costs stamina. Keep some for the King’s slam.',
    'Every creature in the cave is your level; the bears are one above.',
  ],
  ice: [
    'Golems shrug off cold. Fire and plain arrows do full damage.',
    'Shard Golems are quick but brittle; Ice Golems are slow, so kite them and keep shooting.',
    'Open water on the Frozen Lake can’t be crossed: go round it, and use it to split a pack.',
    'Two ice bridges cross the Crevasse. Fight on the ledge, not on the bridge.',
    'When the ground turns red under you, step out of the circle: the Glacial Colossus is about to slam it.',
    'The Colossus calls Shard Golems to him. Kill them quickly or step back and thin them out.',
  ],
  world: [
    'Oswin the Smith can forge your gear up to +9, for gold. Higher levels fail more often.',
    'Creatures everywhere grow with you, so every fight is worth its XP.',
    'Stamina and stamina regeneration on your gear let you roll more often.',
    'Potions drop from any creature. Keep a few for the King.',
    'Walking back into the Hollow Deep through its mouth starts it afresh; your town portal takes you back to where you were.',
  ],
};

// `line` and `facts` get the dungeon and show's options. `facts` is HTML.
const WORDS = {
  enter: {
    label: 'Dungeon',
    line: describeEntering,
    facts: listDangers,
  },
  leave: {
    label: 'Leaving the dungeon',
    line: () => 'Climbing back to the light…',
    facts: ({ name }) => `You leave ${name}. ${STARTS_AFRESH}`,
  },
  cleared: {
    label: 'Dungeon cleared',
    line: () => 'Climbing back to the light, victorious…',
    facts: dungeon => `<b>${dungeon.name}</b> is cleared. ${getBossName(dungeon)} has fallen.`,
  },
  death: {
    label: 'You have fallen',
    line: describeWaking,
    facts: (dungeon, { cp: isAtCheckpoint }) =>
      isAtCheckpoint
        ? 'What you have done here stays done: the braziers burn, the runes are yours.'
        : `${getShortName(dungeon)} forgets you. ${STARTS_AFRESH}`,
  },
  tptown: {
    label: 'Town portal',
    line: () => 'Stepping through the portal…',
    facts: ({ name }, { cave: isFromDungeon }) =>
      isFromDungeon
        ? `Your portal stays open, and so does your copy of ${name}. Walk back through it to return.`
        : 'Your portal stays open on the town square. Walk back through it to return.',
  },
  tpback: {
    label: 'Through the portal',
    line: () => 'Back the way you came…',
    facts: () => 'The portal closes behind you.',
  },
  channel: {
    label: 'Changing channel',
    line: () => 'Crossing into another Ravenhold…',
    facts: () =>
      'The same place in another copy of the world: its own creatures, chests and players. Your character, bag and stash come with you.',
  },
};

export function getWords(kind, options) {
  const dungeon = options.dg || CAVE;
  const { label, line, facts } = WORDS[kind];
  const isInside = kind === 'enter' || kind === 'death';
  return {
    label,
    heading: options.title || (isInside ? dungeon.name : nameOutside(dungeon)),
    line: line(dungeon, options),
    facts: facts(dungeon, options),
    tip: pickTip(isInside ? dungeon : null),
  };
}

function describeEntering(dungeon) {
  if (isGlacier(dungeon)) return 'Into the glacier, where the snow never stops…';
  return isIce(dungeon) ? 'Into the ice…' : 'Descending into the dark…';
}

function describeWaking(dungeon, { cp: isAtCheckpoint }) {
  if (!isIce(dungeon)) return 'The dark lets you go… you wake outside the cave mouth.';
  if (!isGlacier(dungeon)) return 'The cold lets you go…';
  return `The cold lets you go… you wake at the ${isAtCheckpoint ? 'Ice Gate' : 'foot of the ridge'}.`;
}

function listDangers(dungeon) {
  const { total, minLevel } = dungeon;
  const level = `<b>level ${minLevel}+</b>`;
  if (isGlacier(dungeon)) {
    return `golems, Rime Casters and the Pale King's cultists · <b>three guardians</b> · <b>the Glacial Colossus</b> · ${level}`;
  }
  const dangers = `<b>${total}</b> creatures · <b>${getBossName(dungeon)}</b> waits at the end · all at <b>your level</b>`;
  return minLevel > 1 ? `${dangers} · ${level}` : dangers;
}

function getBossName(dungeon) {
  if (isGlacier(dungeon)) return 'The Glacial Colossus';
  return ENEMY[dungeon.boss?.kind]?.name || 'Its master';
}

function getShortName(dungeon) {
  if (isGlacier(dungeon)) return 'The glacier';
  return dungeon === CAVE ? 'The cave' : dungeon.name;
}

// The land outside a dungeon's door.
function nameOutside(dungeon) {
  let nearest = null;
  let nearestDistance = REGION_REACH;
  for (const region of REGIONS) {
    const distance = Math.hypot(dungeon.mouth.x - region.x, dungeon.mouth.z - region.z) / region.r;
    if (distance >= nearestDistance) continue;
    nearestDistance = distance;
    nearest = region;
  }
  if (nearest) return nearest.name;
  return dungeon === CAVE ? 'The Northern Wilds' : 'The Lake Shore';
}

// `dungeon`: the one they are in, if any.
function pickTip(dungeon) {
  let tips = TIPS.world;
  if (dungeon) tips = isIce(dungeon) ? TIPS.ice : TIPS.cave;
  return tips[Math.floor(Math.random() * tips.length)];
}

const isGlacier = ({ key }) => key === 'glacier';
const isIce = ({ theme }) => theme === 'ice';
