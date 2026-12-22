// The red marks on the ground before an enemy's blow lands: a circle, a cone or a line. Creatures use them all the
// time, so every warning shares the same few shapes, stretched to its size.
import * as THREE from 'three';

const RED = 0xff2a1a;
const DARK_RED = 0xc81a10;
const HEIGHT = 0.06; // metres above the ground
const DRAW_ORDER = 3; // over the other marks on the ground
const SMALLEST = 0.01; // a scale of 0 can't be drawn
const FILL_OPACITY = 0.22;
const LINE_AFTERGLOW = 0.6; // seconds a line stays once the charge has begun

const RING = new THREE.RingGeometry(0.93, 1, 56).rotateX(-Math.PI / 2);
const DISC = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2);
const LINE = new THREE.PlaneGeometry(1.6, 1).rotateX(-Math.PI / 2);
const fansByArc = new Map();

// All three take their `duration` in seconds: how long until the blow lands.
export function warnCircle(fx, { x, z, radius, duration }) {
  const ring = createMark(RING, RED, 0.85);
  const fill = createMark(DISC, DARK_RED, FILL_OPACITY);
  ring.scale.setScalar(radius);
  const warning = groupMarks(x, z, [ring, fill]);
  showWarning(fx, warning, duration, progress => {
    fill.scale.setScalar(Math.max(SMALLEST, progress) * radius);
    fill.material.opacity = FILL_OPACITY + 0.25 * progress;
    ring.material.opacity = 0.6 + 0.3 * Math.sin(progress * 30);
  });
}

// `angle`: where it points; `arc`: how far it reaches to each side of that, both in radians.
export function warnCone(fx, { x, z, angle, radius, arc, duration }) {
  const shape = fanOf(arc);
  const fill = createMark(shape, DARK_RED, FILL_OPACITY);
  const edge = createMark(shape, DARK_RED, 0.3);
  edge.scale.setScalar(radius);
  fill.scale.setScalar(SMALLEST);
  const warning = groupMarks(x, z, [edge, fill]);
  warning.rotation.y = angle - Math.PI / 2;
  showWarning(fx, warning, duration, progress => {
    fill.scale.setScalar(Math.max(SMALLEST, progress * radius));
    fill.material.opacity = FILL_OPACITY + 0.25 * progress;
    edge.material.opacity = 0.22 + 0.12 * Math.sin(progress * 30);
  });
}

// `from` and `to`: { x, z }
export function warnLine(fx, from, to, duration) {
  const line = createMark(LINE, RED, 0.3);
  line.scale.z = Math.max(SMALLEST, Math.hypot(to.x - from.x, to.z - from.z));
  line.position.set((from.x + to.x) / 2, HEIGHT, (from.z + to.z) / 2);
  line.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
  showWarning(fx, line, duration + LINE_AFTERGLOW, progress => {
    line.material.opacity = 0.18 + 0.2 * Math.abs(Math.sin(progress * 14));
  });
}

function createMark(shape, color, opacity) {
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
  const mark = new THREE.Mesh(shape, material);
  mark.userData.sharedGeo = true;
  return mark;
}

function groupMarks(x, z, marks) {
  const group = new THREE.Group();
  group.add(...marks);
  group.position.set(x, HEIGHT, z);
  group.renderOrder = DRAW_ORDER;
  return group;
}

function fanOf(arc) {
  if (!fansByArc.has(arc)) {
    const fan = new THREE.CircleGeometry(1, 28, Math.PI / 2 - arc, arc * 2).rotateX(-Math.PI / 2);
    fansByArc.set(arc, fan);
  }
  return fansByArc.get(arc);
}

function showWarning(fx, warning, duration, onUpdate) {
  fx.scene.add(warning);
  fx.transients.push({ obj: warning, t: 0, dur: duration, onUpdate });
}
