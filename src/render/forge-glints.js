import * as THREE from 'three';
import { SLOTS, slotGlints } from '../../shared/items.js';

const anchors = {
  helmet: ['Head'],
  body: ['Spine02', 'LeftShoulder', 'RightShoulder'],
  gloves: ['RightHand', 'LeftHand'],
  boots: ['LeftFoot', 'RightFoot'],
  legs: ['LeftLeg', 'RightLeg'],
  belt: ['Hips'],
  amulet: ['neck'],
  ring: ['RightHand'],
};

const radius = { helmet: 0.15, body: 0.19, gloves: 0.085, boots: 0.09, legs: 0.12, belt: 0.17, amulet: 0.1, ring: 0.055 };
const pulseSeconds = 0.64;
const glintStyles = [
  null,
  { count: 2, interval: 1.65, strength: 1.1 },
  { count: 3, interval: 1.45, strength: 1.35 },
  { count: 5, interval: 1.12, strength: 1.85 },
];
const maxGlints = SLOTS.length * glintStyles[3].count;

const material = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `
    attribute float pulse;
    varying float brightness;
    void main() {
      brightness = pulse;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      float size = clamp(46. * projectionMatrix[1][1] / gl_Position.w, 9., 24.);
      gl_PointSize = .38 * size * (.35 + .7 * pulse);
    }
  `,
  fragmentShader: `
    varying float brightness;
    void main() {
      vec2 point = abs(gl_PointCoord * 2. - 1.);
      float distanceToCore = length(point);
      float rays = exp(-13. * min(point.x, point.y)) * (1. - smoothstep(0., 1., distanceToCore));
      float core = exp(-7. * distanceToCore);
      vec3 gold = mix(vec3(1., .66, .21), vec3(1., .98, .84), core);
      gl_FragColor = vec4(gold * brightness, min(1., rays + 1.7 * core));
    }
  `,
});

export function createForgeGlints(root, bone) {
  let code = 0;
  let points;
  let elapsed = 0;
  const sparks = [];
  const inverseRoot = new THREE.Matrix4();
  const position = new THREE.Vector3();

  function setLevels(next = 0) {
    if (next === code) return;
    code = next;
    sparks.length = 0;
    if (points) points.visible = false;
    if (!code) return;
    if (!points) points = createPoints(root);

    for (const slot of SLOTS) {
      const style = glintStyles[slotGlints(code, slot)];
      if (!style) continue;
      const joints = anchors[slot]?.map(bone).filter(Boolean);
      const phase = Math.random();
      for (let index = 0; index < style.count; index++) {
        sparks.push({
          slot, joints, style, phase: phase + index / style.count,
          cycle: -1, offset: new THREE.Vector3(), drift: new THREE.Vector3(),
        });
      }
    }
  }

  function update(seconds, dead, weapon, shield) {
    if (!code) return;
    points.visible = !dead;
    if (dead) return;
    elapsed += seconds;
    root.updateWorldMatrix(true, false);
    inverseRoot.copy(root.matrixWorld).invert();
    const attributes = points.geometry.attributes;
    let visible = 0;
    for (const spark of sparks) {
      const time = elapsed / spark.style.interval + spark.phase;
      const cycle = Math.floor(time);
      const progress = (time - cycle) * spark.style.interval / pulseSeconds;
      if (progress >= 1) continue;
      const item = spark.slot === 'weapon' ? weapon : shield;
      if (spark.cycle !== cycle || (!spark.joints && spark.item !== item)) {
        pickGlint(spark, cycle, item);
      }
      if (!spark.target) continue;
      spark.target.updateWorldMatrix(true, false);
      if (spark.joints) {
        position.setFromMatrixPosition(spark.target.matrixWorld).applyMatrix4(inverseRoot).add(spark.offset);
      } else {
        position.copy(spark.offset).applyMatrix4(spark.target.matrixWorld).applyMatrix4(inverseRoot);
      }
      const pulse = Math.sin(Math.PI * progress);
      position.addScaledVector(spark.drift, progress - 0.5);
      position.y += pulse * spark.drift.y * 0.45;
      attributes.position.setXYZ(visible, position.x, position.y, position.z);
      attributes.pulse.setX(visible, spark.style.strength * pulse);
      visible++;
    }
    points.visible = visible > 0;
    points.geometry.setDrawRange(0, visible);
    attributes.position.needsUpdate = true;
    attributes.pulse.needsUpdate = true;
  }

  return { setLevels, update };
}

function pickGlint(spark, cycle, item) {
  spark.cycle = cycle;
  const travel = Math.min(radius[spark.slot] ?? 0.1, 0.12);
  spark.drift.randomDirection().multiplyScalar(travel);
  spark.drift.y = travel * (0.4 + Math.random() * 0.6);
  if (spark.joints) {
    spark.target = spark.joints[Math.floor(Math.random() * spark.joints.length)];
    spark.offset.randomDirection().multiplyScalar(radius[spark.slot]);
    if (spark.slot === 'helmet') spark.offset.y += 0.1;
    if (spark.slot === 'boots') spark.offset.y += 0.08;
    if (spark.slot === 'legs') spark.offset.y += 0.14;
    return;
  }

  spark.item = item;
  spark.target = item?.getObjectByProperty('isMesh', true);
  if (!spark.target) return;
  const vertices = spark.target.geometry.attributes.position;
  spark.offset.fromBufferAttribute(vertices, Math.floor(Math.random() * vertices.count));
}

function createPoints(root) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxGlints * 3), 3));
  geometry.setAttribute('pulse', new THREE.BufferAttribute(new Float32Array(maxGlints), 1));
  geometry.setDrawRange(0, 0);
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  root.add(points);
  root.addEventListener('removed', () => geometry.dispose());
  return points;
}
