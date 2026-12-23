// What Earthbreaker's skills have on top of the ground breaking (earth.js, quake-vfx.js) in Dark fantasy: rings of
// light that gather or spread, and sparks. A mastered skill has more of both, and paler gold.
import * as THREE from 'three';

const TURN = Math.PI * 2;
const GOLDEN_ANGLE = 2.4; // radians: spreads sparks evenly round a circle
const FADED = [0.84, 0.12, 0.015, 0]; // the sparks' last colour
const RING_SIDES = 144;
const RING_GAPS = 12; // where its light goes out for a moment
const RING_LIGHT = [0, 0.18, 1, 0.36, 0]; // from its inner edge to its outer
const RING_HEIGHT = 0.085; // metres off the ground

// By mastery: none, mastered, perfect.
const STYLES = [
  { glow: 0xff913d, spark: [1, 0.47, 0.12, 0.9], density: 1, rings: 1 },
  { glow: 0xffc451, spark: [1, 0.76, 0.24, 1], density: 1.35, rings: 2 },
  { glow: 0xffe396, spark: [1, 0.94, 0.65, 1], density: 1.65, rings: 3 },
];

// `mastery`: the skill event's `mt`.
export const earthStyle = mastery => STYLES[mastery] ?? STYLES[0];

// The functions below take the Earth (earth.js) and a style. Distances are in metres, times in seconds.

// Fault Line: sparks from both edges of the crack as it opens.
export function splitFault(earth, style, { from, direction, length, speed, width }) {
  const count = Math.ceil(length * 3 * style.density);
  emitOverTime(earth, { duration: length / speed, count }, (progress, index) => {
    const side = index % 2 ? 1 : -1;
    const aside = side * width * (0.15 + 0.22 * Math.sin(progress * Math.PI));
    const along = progress * length;
    const x = from.x + direction.x * along - direction.z * aside;
    const z = from.z + direction.z * along + direction.x * aside;
    const velocity = [-direction.z * side, 1.5 + Math.random() * 2, direction.x * side];
    emitSpark(earth, style, { at: [x, 0.09, z], velocity, lifetime: 0.38, size: [0.19, 0.025], gravity: 8 });
  });
}

// Tremor: light drawn in from the rim until the ground erupts again.
export function gatherTremor(earth, style, center, radius, delay) {
  sweepRings(earth, style, center, { radius, duration: delay, isInward: true });
  emitOverTime(earth, { duration: delay, count: Math.round(40 * style.density) }, (progress, index) => {
    const [x, z] = pointAt(index * GOLDEN_ANGLE);
    const distance = radius * (1 - progress);
    const at = [center.x + distance * x, 0.12, center.z + distance * z];
    emitSpark(earth, style, { at, velocity: [-x, 1.1, -z], lifetime: 0.36, size: [0.14, 0.01], gravity: 4 });
  });
}

// Bedrock Roar: rings rising round the warrior, with sparks climbing in three strands.
export function liftRoar(earth, style, center) {
  sweepRings(earth, style, center, { radius: 2.4, duration: 0.64, rise: 1.45 });
  emitOverTime(earth, { duration: 0.68, count: Math.round(28 * style.density) }, (progress, index) => {
    const [x, z] = pointAt(progress * TURN + ((index % 3) * TURN) / 3);
    const at = [center.x + x * 0.78, progress * 1.6, center.z + z * 0.78];
    emitSpark(earth, style, { at, velocity: [-z, 1.8, x], lifetime: 0.42, size: [0.16, 0.015] });
  });
}

// Molten Rift: light and four strands of sparks closing in on the spot until it bursts.
export function kindleRift(earth, style, center, radius, delay) {
  sweepRings(earth, style, center, { radius, duration: delay, isInward: true });
  emitOverTime(earth, { duration: delay, count: Math.round(48 * style.density) }, (progress, index) => {
    const [x, z] = pointAt(((index % 4) * TURN) / 4 + progress * 2);
    const distance = radius * (1 - progress ** 2);
    const at = [center.x + x * distance, 0.09, center.z + z * distance];
    emitSpark(earth, style, { at, velocity: [0, 0.6 + progress * 2, 0], lifetime: 0.32, size: [0.25, 0.03] });
  });
}

// Spire Wave: light and sparks running out just ahead of the spikes.
export function leadSpires(earth, style, center, radius, duration) {
  sweepRings(earth, style, center, { radius, duration });
  emitOverTime(earth, { duration, count: Math.round(radius * 10 * style.density) }, (progress, index) => {
    const [x, z] = pointAt(index * GOLDEN_ANGLE);
    const distance = radius * progress;
    const at = [center.x + distance * x, 0.1, center.z + distance * z];
    const velocity = [x * 1.6, 2 + progress * 2, z * 1.6];
    emitSpark(earth, style, { at, velocity, lifetime: 0.4, size: [0.22, 0.02], gravity: 7 });
  });
}

// Titan's Fall: strands of sparks winding up to the maul and coming down with it, and rings where it lands.
export function heraldTitan(earth, style, center, radius, delay) {
  const strands = style.rings + 1;
  emitOverTime(earth, { duration: delay, count: 32 * strands }, (progress, index) => {
    const [x, z] = pointAt(((index % strands) * TURN) / strands + progress * TURN);
    const fall = Math.max(0, (progress - 0.75) * 4); // over the maul's own fall: the last quarter
    const height = (0.1 + Math.min(1, progress / 0.75) * 6.9) * (1 - fall * fall);
    const distance = radius * (0.6 - progress * 0.5);
    const at = [center.x + x * distance, height, center.z + z * distance];
    emitSpark(earth, style, { at, velocity: [0, 0.4, 0], lifetime: 0.38, size: [0.26, 0.025] });
  });
  earth._run(null, delay, null, [], () => sweepRings(earth, style, center, { radius, duration: 0.42 }));
}

const pointAt = angle => [Math.cos(angle), Math.sin(angle)];

// `size`: [first, last].
function emitSpark(earth, style, { at, velocity, lifetime, size, gravity = 0 }) {
  earth.fx.add.spawn(...at, ...velocity, lifetime, ...size, style.spark, FADED, gravity);
}

// Calls emit(progress, index) `count` times, spread evenly over `duration` whatever the frame rate.
function emitOverTime(earth, { duration, count }, emit) {
  let emitted = 0;
  earth._run(null, duration, progress => {
    const due = Math.floor(progress * count);
    while (emitted < due) {
      emitted++;
      emit(emitted / count, emitted);
    }
  });
}

// Rings on the ground that grow to `radius`, or shrink from it. `rise`: how far they lift as they go.
function sweepRings(earth, style, center, { radius, duration, rise = 0, isInward = false }) {
  const rings = createRings(style);
  const { material } = rings;
  const matrix = new THREE.Matrix4();
  const size = new THREE.Vector3();
  rings.position.copy(center);
  const update = progress => {
    const reach = 0.12 + 0.88 * (isInward ? 1 - progress : progress);
    material.opacity = 0.86 * Math.sin(Math.PI * progress) ** 0.6;
    for (let index = 0; index < style.rings; index++) {
      const spin = index % 2 ? -1 : 1;
      matrix.makeRotationY(spin * progress * 0.65 + index);
      matrix.scale(size.setScalar(radius * reach * (1 - index * 0.085)));
      matrix.setPosition(0, RING_HEIGHT + rise * progress, 0);
      rings.setMatrixAt(index, matrix);
    }
    rings.instanceMatrix.needsUpdate = true;
  };
  const letGo = leaveOutOfShadows(earth.scene, rings);
  earth._run(rings, duration, update, [rings, material], letGo);
}

let ringShape; // made for the first cast, then shared

// One inside the other, each fainter than the last.
function createRings(style) {
  ringShape ??= createRingShape();
  const material = new THREE.MeshBasicMaterial({
    color: style.glow,
    blending: THREE.AdditiveBlending,
    transparent: true,
    vertexColors: true,
    depthWrite: false,
    opacity: 0,
  });
  const rings = new THREE.InstancedMesh(ringShape, material, style.rings);
  rings.frustumCulled = false;
  const tint = new THREE.Color();
  for (let index = 0; index < style.rings; index++) {
    rings.setColorAt(index, tint.setScalar(0.45 ** index));
  }
  return rings;
}

// A thin ring of 1 metre, a little ragged, whose light comes and goes along it.
function createRingShape() {
  const shape = new THREE.RingGeometry(0.95, 1, RING_SIDES, RING_LIGHT.length - 1).rotateX(-Math.PI / 2);
  const { position } = shape.attributes;
  const stepsBetweenGaps = RING_SIDES / RING_GAPS;
  const colors = [];
  for (const brightness of RING_LIGHT) {
    for (let step = 0; step <= RING_SIDES; step++) {
      const angle = (TURN * step) / RING_SIDES;
      const raggedness = 1 + 0.009 * Math.sin(17 * angle) + 0.005 * Math.sin(41 * angle);
      const index = colors.length / 3;
      position.setXYZ(index, position.getX(index) * raggedness, 0, position.getZ(index) * raggedness);
      const light = brightness * Math.sin((Math.PI * (step % stepsBetweenGaps)) / stepsBetweenGaps) ** 0.55;
      colors.push(light, light, light);
    }
  }
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return shape;
}

// Light on the ground must not darken it: the ambient shadows (post.js) skip these. Returns what undoes it.
function leaveOutOfShadows(scene, object) {
  const skipped = (scene.userData.noAO ||= []);
  skipped.push(object);
  return () => {
    const index = skipped.indexOf(object);
    if (index >= 0) skipped.splice(index, 1);
  };
}
