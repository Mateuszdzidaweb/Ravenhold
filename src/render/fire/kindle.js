// Kindle: a pillar of fire round the archer as it is cast, and while it lasts a sigil turning at their feet with small
// flames round it.
import { randomBetween } from '../random.js';
import { lightUp, throwEmbers } from './embers.js';
import { burstFlameRing, rollFireWave } from './fire-ring.js';
import { createSigil } from './sigil.js';

const TALL_FLAMES = 4;
const LEFT_AFTER = 0.25; // seconds a sigil stays once nobody asks for it
const TURN_SPEED = 0.8; // radians a second
const FLAME_RATE = 14; // a second

export function raiseFirePillar(fire, { x, z }) {
  burstFlameRing(fire, { x, z }, { radius: 0.8, count: 12, size: 1.3, life: 0.9, outward: 0.4 });
  for (let count = 0; count < TALL_FLAMES; count++) {
    fire.flame(
      x + randomBetween(-0.3, 0.3),
      0.05,
      z + randomBetween(-0.3, 0.3),
      randomBetween(0.5, 0.8),
      randomBetween(2, 3),
      randomBetween(0.4, 0.7),
      0,
      randomBetween(1.5, 3),
      0,
      0.6,
    );
  }
  throwEmbers(fire.fx, { x, y: 0.6, z }, 30, { speed: 1.5, rise: 6 });
  rollFireWave(fire, { x, z }, 2.2, 0.35);
  lightUp(fire.fx, { x, y: 1.5, z }, 30);
}

export class KindleSigils {
  constructor(fire) {
    this.fire = fire;
    this.sigils = new Map(); // each archer's, by their position object
  }

  // Called each frame Kindle is on an archer. `place`: their position object, the same one every time.
  show(place, dt) {
    const { uTime } = this.fire;
    if (!this.sigils.has(place)) this.sigils.set(place, this.addSigil());
    const entry = this.sigils.get(place);
    entry.lastShown = uTime.value;
    entry.sigil.position.set(place.x, 0.05, place.z);
    entry.sigil.rotation.y = uTime.value * TURN_SPEED;
    if (Math.random() < dt * FLAME_RATE) this.addFlame(place);
  }

  addSigil() {
    const sigil = createSigil(this.fire.uTime, 0.55);
    sigil.scale.setScalar(1.9);
    this.fire.scene.add(sigil);
    return { sigil, lastShown: 0 };
  }

  addFlame({ x, z }) {
    const angle = Math.random() * Math.PI * 2;
    this.fire.flame(
      x + Math.cos(angle) * 0.62,
      0.03,
      z + Math.sin(angle) * 0.62,
      0.22,
      randomBetween(0.35, 0.6),
      randomBetween(0.35, 0.6),
      0,
      0.4,
      0,
      0.2,
    );
  }

  removeUnused() {
    for (const [place, { sigil, lastShown }] of this.sigils) {
      if (this.fire.uTime.value - lastShown <= LEFT_AFTER) continue;
      this.fire.scene.remove(sigil);
      sigil.material.dispose();
      this.sigils.delete(place);
    }
  }
}
