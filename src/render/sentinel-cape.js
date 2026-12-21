import * as THREE from 'three';

const BELT_HEIGHT = 0.92;
const HEM_HEIGHT = 0.23;
const RUN_LIFT = 0.47;

function buildFolds(geometry) {
  const points = geometry.attributes.position;
  const folds = Array.from({ length: 4 }, () => new THREE.BufferAttribute(new Float32Array(points.count * 3), 3));
  const [lift, sweep, wave, curl] = folds;
  for (let index = 0; index < points.count; index++) {
    const across = points.getX(index);
    const drop = Math.max(0, BELT_HEIGHT - points.getY(index));
    const length = drop / (BELT_HEIGHT - HEM_HEIGHT);
    const free = length * length;
    const bend = RUN_LIFT * length;
    const back = points.getZ(index) + 0.14;
    const rise = drop * (1 - Math.cos(bend)) - back * Math.sin(bend);
    lift.setXYZ(index, 0, rise, back * (Math.cos(bend) - 1) - drop * Math.sin(bend));
    sweep.setXYZ(index, 0.18 * free, across * free * 0.12, across * free * 0.16);
    const phase = across * 6 - length * 5;
    const ripple = 0.052 * free;
    wave.setXYZ(index, 0, ripple * Math.sin(phase), ripple * Math.cos(phase));
    curl.setXYZ(index, 0, ripple * Math.cos(phase), -ripple * Math.sin(phase));
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = folds;
}

export function createCapeMotion(mesh, root) {
  if (!mesh.geometry.morphAttributes.position) buildFolds(mesh.geometry);
  mesh.updateMorphTargets();
  const weights = mesh.morphTargetInfluences;
  let heading = root.rotation.y;
  let lift = 0;
  let velocity = 0;
  let turn = 0;
  let phase = 0;
  return (dt, pace, dead) => {
    const delta = root.rotation.y - heading;
    heading = root.rotation.y;
    const target = dead ? 0 : Math.min(1, pace);
    velocity += ((target - lift) * 68 - velocity * 12) * dt;
    lift += velocity * dt;
    turn = THREE.MathUtils.clamp(turn * Math.exp(-6 * dt) + Math.sin(delta), -1, 1);
    phase += dt * (2 + 8 * lift);
    const flutter = dead ? 0 : 0.1 + 0.9 * lift;
    weights[0] = lift;
    weights[1] = lift * (turn + 0.23 * Math.sin(phase * 0.55));
    weights[2] = flutter * Math.cos(phase);
    weights[3] = flutter * Math.sin(phase);
  };
}
