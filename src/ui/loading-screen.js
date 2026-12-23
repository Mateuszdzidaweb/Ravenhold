// The loading screen while a player travels: into and out of a dungeon, through a town portal, to a waystone or to
// another channel. Dark fantasy shows a painting (loading-screen/painted.js), the other themes a drawing with a card of
// words on it (loading-screen/drawn.js).
//
// Both have `on` (whether it can be seen), hide() and show(kind, options). The kinds are 'enter', 'leave', 'cleared'
// and 'death' (a dungeon), 'tptown' and 'tpback' (a town portal), 'channel', and 'way' (a waystone, only painted).
// The options: { dg: the dungeon, title: the name of the place, town: is it in Ravenhold, cp: do they wake at the
// checkpoint, cave: does the portal come from a dungeon }.
import { THEME } from '../theme.js';
import { createDrawnScreen } from './loading-screen/drawn.js';
import { createPaintedScreen } from './loading-screen/painted.js';

export const makeLoadingScreen = () => (THEME.id === 'dark' ? createPaintedScreen() : createDrawnScreen());
