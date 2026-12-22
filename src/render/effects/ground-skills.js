// Skills that stay on the ground, drawn from when the server says one starts until it ends or its time runs out. Each
// kind has its own file in ground-skills/; ground-skill.js has what they share.
import { BallLightning } from './ground-skills/ball-lightning.js';
import { Blizzard } from './ground-skills/blizzard.js';
import { BurningGround } from './ground-skills/burning-ground.js';
import { FrostTrap } from './ground-skills/frost-trap.js';
import { FrozenGround } from './ground-skills/frozen-ground.js';
import { GasCloud } from './ground-skills/gas-cloud.js';
import { StormRod } from './ground-skills/storm-rod.js';
import { Turret } from './ground-skills/turret.js';

const GRACE = 0.5; // seconds to wait for the server's word that one has ended

// by the server's name for it (`k`)
const KINDS = {
  ballista: Turret,
  blizzard: Blizzard,
  fire: BurningGround,
  gas: GasCloud,
  glacial: FrozenGround,
  orb: BallLightning,
  rod: StormRod,
  trap: FrostTrap,
};

export class GroundSkills {
  constructor(fx) {
    this.fx = fx;
    this.byId = new Map();
  }

  // `event`: the server's 'zone' event (startZone, shared/sim/combat/ground-skills.js)
  start(event) {
    const Kind = KINDS[event.k];
    if (Kind) this.byId.set(event.zid, new Kind(this.fx, event));
  }

  get(id) {
    return this.byId.get(id);
  }

  end(id) {
    const skill = this.byId.get(id);
    if (!skill) return;
    this.byId.delete(id);
    skill.end();
  }

  update(dt) {
    for (const [id, skill] of this.byId) {
      skill.age += dt;
      if (skill.age > skill.duration + GRACE) this.end(id);
      else skill.update(dt);
    }
  }

  // How high above a point its lightning leaps from: a rod's crystal or a ball's heart. Null when neither is there.
  leapHeightAt(x, z) {
    for (const skill of this.byId.values()) {
      const height = skill.leapHeightAt?.(x, z);
      if (height != null) return height;
    }
    return null;
  }

  // A thrown Storm Rod has landed: the standing one takes its place at once.
  showRodAt(x, z) {
    for (const skill of this.byId.values()) {
      if (skill instanceof StormRod) skill.showIfAt(x, z);
    }
  }
}
