// Which gems are in the game now, and which are set aside.
import { GEMS, gemLive } from '../../../../shared/gems.js';

export const GEMS_IN_PLAY = Object.keys(GEMS).filter(id => gemLive(id));
export const GEMS_ASIDE = Object.keys(GEMS).filter(id => !gemLive(id));

// Those in play. `family`: 'sig', 'arrow', 'react' or 'might' (shared/gems.js).
export const gemsOfFamily = family => GEMS_IN_PLAY.map(id => GEMS[id]).filter(gem => gem.fam === family);
