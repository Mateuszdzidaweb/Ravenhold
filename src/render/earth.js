// What the warrior's blows do to the ground in Dark fantasy: stone spikes, thrown rocks and Titan's Fall's maul. The
// rest of the game calls these; how each looks is in earth/. The particles and cracks are the kit's (`vfx`). No lights
// of its own: it borrows the one flash light all effects share.
import { THEME } from '../theme.js';
import { erupt } from './earth/eruption.js';
import { dropMaul } from './earth/maul.js';
import { keepEarthShaders } from './earth/shader-keepers.js';
import { raiseSpikes } from './earth/spikes.js';
import { showScannedStone } from './earth/stone.js';
import { RunningEffects } from './effects/running-effects.js';
import { ParticleKit } from './particle-kit.js';

const IS_DARK = THEME.id === 'dark';

export class Earth {
  constructor(fx) {
    this.fx = fx;
    this.scene = fx.scene;
    this.running = new RunningEffects(fx.scene);
    this.vfx = IS_DARK ? new ParticleKit(fx.scene) : null;
    if (IS_DARK) showScannedStone();
    keepEarthShaders(fx.scene);
  }

  // See RunningEffects.
  _run(object, duration, step, own) {
    this.running.add(object, duration, step, own);
  }

  update(dt) {
    this.vfx?.update(dt);
    this.running.update(dt);
  }

  // Spire Wave. Distances in metres, times in seconds.
  raiseSpikes(place, { radius, duration }) {
    raiseSpikes(this, place, { radius, duration });
  }

  // The ground bursting under a blow: { radius, rocks, isHot, hasSpikes, impact }.
  erupt(place, eruption) {
    erupt(this, place, eruption);
  }

  // Titan's Fall: the mark on the ground, and the maul that lands on it after `delay` seconds.
  dropMaul(place, radius, delay) {
    dropMaul(this, place, radius, delay);
  }
}
