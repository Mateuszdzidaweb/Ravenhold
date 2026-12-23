// The market's numbers, and which items each of its tabs holds.
export const MARKET = {
  reach: 4.5, // metres from the broker
  mostListed: 10, // by one character
  mostOnBoard: 5000,
  cut: 0.05, // the broker's share of a sale
  days: 3, // on the board, then an item goes back
  pageSize: 24,
  minPrice: 1,
  maxPrice: 1e9,
  requests: { most: 8, seconds: 2 }, // from one player
};

// The slots of each tab. 'all' and 'other' (what is in none of these) hold the rest.
export const TAB_SLOTS = {
  weapon: ['weapon', 'offhand'],
  armour: ['helmet', 'body', 'gloves', 'boots', 'legs', 'belt'],
  jewel: ['amulet', 'ring'],
};
