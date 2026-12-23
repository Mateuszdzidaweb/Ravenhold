// The loot filter, the stash, the bag and quest items.
import { STASH_SIZE, STASH_TABS, STASH_TAB_COST } from '../../../shared/items.js';
import { box, columns } from '../html.js';

const LOOT_FILTER =
  '<p>In the Help panel (<b>H</b>), choose <b>Loot: All / Hide Normal / Unique+</b> to hide lesser gear on the ground. Gold, potions, materials, stones and quest items always show. Hold <b>Alt</b> to see everything.</p>';

const tabPrices = STASH_TAB_COST.slice(1)
  .map(cost => cost.toLocaleString('en-US'))
  .join(', ');

const HOUSE = `<p>Your house is by the market square: the door with the gold house on the map. Nobody else can come in. The iron-bound chest inside is your stash. It holds ${STASH_SIZE} items a tab and is shared by every character on your account, so you can pass gear between them (a guest character has its own). Your first tab is free; more cost ${tabPrices} gold, up to ${STASH_TABS}. Drag items across or right-click to send them. Potions stay on your belt.</p>`;

const BAG =
  '<p>Open it with <b>I</b>. Hover an item to read it, click it for its options, right-click to wear it (or, at a shop, to sell it). Drag an item out onto the ground to drop it.</p>';

const QUEST_ITEMS =
  '<p>Things a quest asks you to collect, like a Frost Rune. Only you can see and pick up yours, and only while the quest still needs them.</p>';

export const tips = {
  id: 'tips',
  name: 'Tips',
  title: 'Stash, bag and loot',
  body: columns(
    box('Loot filter', LOOT_FILTER),
    box('Your house and stash', HOUSE),
    box('Your bag', BAG),
    box('Quest items', QUEST_ITEMS),
  ),
};
