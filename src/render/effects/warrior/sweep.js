// A melee sweep: a bright arc of steel light with a softer, wider one behind it, and sparks thrown off its edge.
import * as THREE from 'three';
import { randomBetween } from '../../random.js';
import { toParticleColor } from '../particles.js';
import { createLightMesh, LIGHT_SHAPES } from './light-mesh.js';

const BLADE_OPACITY = 0.8;
const GLOW_OPACITY = 0.16;

// `rotation`: where the warrior faces, in radians
// `look`: any of these
//   dur      seconds
//   y        its height, in metres
//   arc      how far it swings about where he faces, in radians
//   sparks   how many
//   tilt     leans it (an overhead cut, an upward slash), in radians
export function addSweep(fx, place, { rotation, radius, color, look }) {
  const { dur = 0.28, y = 1, arc = 1.3, sparks = 10, tilt = 0 } = look;
  const blade = createLightMesh(LIGHT_SHAPES.blade, { color, brightness: 1.35, opacity: BLADE_OPACITY });
  const glow = createLightMesh(LIGHT_SHAPES.wideBlade, { color, brightness: 0.8, opacity: GLOW_OPACITY });
  const start = rotation - Math.PI / 2 - arc / 2;
  const angleAt = progress => start + (1 - (1 - progress) ** 2) * arc;
  for (const mesh of [blade, glow]) {
    mesh.position.set(place.x, y, place.z);
    mesh.scale.setScalar(radius);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.x = tilt;
    fx.scene.add(mesh);
  }
  fx.transients.push({
    obj: blade,
    t: 0,
    dur,
    onUpdate: progress => {
      blade.rotation.y = angleAt(progress);
      blade.material.opacity = BLADE_OPACITY * (1 - progress);
    },
  });
  fx.transients.push({
    obj: glow,
    t: 0,
    dur,
    onUpdate: progress => {
      glow.rotation.y = angleAt(progress);
      glow.material.opacity = GLOW_OPACITY * (1 - progress);
      glow.scale.setScalar(radius * (1 + 0.2 * progress));
    },
  });
  const tint = new THREE.Color(color);
  for (let count = 0; count < sparks; count++) {
    const angle = rotation + (Math.random() - 0.5) * (arc + 1.2);
    addSpark(fx, { x: place.x, y, z: place.z }, { angle, radius, tint });
  }
}

function addSpark(fx, { x, y, z }, { angle, radius, tint }) {
  const distance = radius * randomBetween(0.6, 1);
  fx.add.spawn(
    x + Math.sin(angle) * distance,
    y + randomBetween(-0.2, 0.2),
    z + Math.cos(angle) * distance,
    Math.sin(angle) * randomBetween(1.5, 4),
    randomBetween(0.3, 2),
    Math.cos(angle) * randomBetween(1.5, 4),
    randomBetween(0.2, 0.4),
    0.09,
    0.02,
    [tint.r * 1.2, tint.g * 1.2, tint.b, 1],
    toParticleColor(tint, 0),
    5,
    1,
  );
}
