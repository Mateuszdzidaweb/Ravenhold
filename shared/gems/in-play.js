// Which gems are in the game. A gem of a family that isn't live doesn't drop, isn't sold, can't be set into a skill and
// is left out of the guide. One already held stays where it is but does nothing.
import { GEMS } from './all.js';

// 'stat': the gems without a family.
export const GEM_FAMS = ['stat', 'shape', 'strike', 'arrow', 'sig', 'react', 'might'];

// Add a family to bring it back. The checks and the balance bot switch them all on.
export const GEM_FAMS_LIVE = new Set(['sig', 'arrow', 'react', 'might']);

export const gemLive = id => !!GEMS[id] && GEM_FAMS_LIVE.has(GEMS[id].fam || 'stat');

export const liveGems = () => Object.keys(GEMS).filter(gemLive);
