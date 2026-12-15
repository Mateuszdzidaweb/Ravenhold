// Waystones and outposts (15 Dec 2026, the user: "more useful buildings on the map", a main story that moves the player
// round the world). Haldane Farm, the watch post on the old road and the ruined shrine become outposts as the main story
// reaches them: each has a waystone, lit by walking up to it, and a trader. A lit waystone lets you travel to the town's
// stone or any other you have lit (click it), and when you die you wake at the nearest lit one instead of the town square.
// Shared by the server (shared/sim/players.js: lighting, travel, waking) and the client (the stones, the window, the maps).
export const WAYSTONES = [
  { id: 'town', name: 'Ravenhold', x: 22, z: 3, rot: 0 },                 // in the main street, inside the east gate: always lit
  { id: 'farm', name: 'Haldane Farm', x: 70, z: 63, rot: 0.3 },            // in the farmyard, between the well and the farmhouse door
  { id: 'post', name: 'The Watch Post', x: 79, z: -2, rot: -0.4 },         // on Marauders' Road, beside the watch post
  { id: 'shrine', name: 'The Ruined Shrine', x: 103, z: -77, rot: 0.8 },   // in the Northern Hills, on the track below the shrine (out of the Candlewarden's reach)
];
export const WAY = {
  light: 3.2,   // m: walk this close to an unlit stone to light it
  reach: 3.6,   // m: stand this close to a lit stone to travel from it
};
export const wayById = id => WAYSTONES.find(w => w.id === id);
// the stones a character can travel to: the town's, and every one they have lit
export const litWays = p => WAYSTONES.filter(w => w.id === 'town' || p?.flags?.ways?.includes(w.id));
