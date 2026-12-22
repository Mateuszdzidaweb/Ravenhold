// A buff taken up (War Cry, Shield Wall, Riposte, Unbreakable, Berserker Rage): a ring racing out over the ground, a
// shell of light swelling off the body, a pillar of light, and motes spiralling up round him.
import * as THREE from 'three';
import { randomBetween } from '../../random.js';
import { flashAt } from '../flash.js';
import { raisePillar } from '../light-pillar.js';
import { toParticleColor } from '../particles.js';
import { addLightRing } from '../shock-rings.js';
import { createLightMesh, LIGHT_SHAPES } from './light-mesh.js';

const FULL_TURN = 6.28; // radians
const SHELL_TIME = 0.5; // seconds

// `look`: any of these
//   r       how far the ring goes, in metres
//   h       how high the pillar is, in metres
//   motes   how many
//   shell   whether the shell shows
export function rallyRound(fx, place, color, look) {
  const { r = 3, h = 3.5, motes = 36, shell = true } = look;
  addLightRing(fx, place, { radius: r, color, duration: 0.5 });
  raisePillar(fx, place, { color, height: h, width: 1.2, duration: 0.9 });
  flashAt(fx, { x: place.x, y: 1.2, z: place.z }, color, 18);
  if (shell) swellShell(fx, place, color);
  const tint = new THREE.Color(color);
  for (let index = 0; index < motes; index++) {
    addMote(fx, place, { angle: (index / motes) * FULL_TURN, tint });
  }
}

function swellShell(fx, { x, z }, color) {
  const look = { color, brightness: 1.2, opacity: 0.18, side: THREE.BackSide };
  const shell = createLightMesh(LIGHT_SHAPES.shell, look);
  shell.position.set(x, 1, z);
  fx.scene.add(shell);
  fx.transients.push({
    obj: shell,
    t: 0,
    dur: SHELL_TIME,
    onUpdate: progress => {
      const swell = 1 - (1 - progress) ** 3;
      const width = 0.45 + swell * 0.75;
      shell.scale.set(width, 0.7 + swell * 0.9, width);
      shell.material.opacity = 0.14 * (1 - progress);
    },
  });
}

function addMote(fx, { x, z }, { angle, tint }) {
  const distance = randomBetween(0.4, 0.7);
  fx.add.spawn(
    x + Math.cos(angle) * distance,
    randomBetween(0.1, 0.5),
    z + Math.sin(angle) * distance,
    -Math.sin(angle) * 1.6,
    randomBetween(1.5, 3.2),
    Math.cos(angle) * 1.6,
    randomBetween(0.6, 1.1),
    randomBetween(0.08, 0.14),
    0.02,
    toParticleColor(tint, 1),
    toParticleColor(tint, 0),
    -1.5,
    1.2,
  );
}
