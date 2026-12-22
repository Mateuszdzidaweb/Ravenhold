// The streak a swung weapon leaves: a ribbon through where the blade was over the last few frames.
import * as THREE from 'three';

const LENGTH = 14; // frames
const COLOUR = new THREE.Color(1.6, 1.35, 1);
const BASE_STRENGTH = 0.12;
const TIP_STRENGTH = 0.95;
const FADE = 3; // per second, while the weapon swings
const FADE_AFTER = 7; // and once it has stopped

const VERTEX_SHADER = `
  attribute float a;
  varying float vA;
  void main() {
    vA = a;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }`;
const FRAGMENT_SHADER = `
  uniform vec3 uC;
  varying float vA;
  void main() {
    gl_FragColor = vec4(uC * vA, vA);
  }`;

export function createWeaponStreak() {
  const geometry = createRibbon();
  const positions = geometry.attributes.position;
  const strengths = geometry.attributes.a;
  const ribbon = new THREE.Mesh(geometry, createMaterial());
  ribbon.frustumCulled = false;
  ribbon.visible = false;
  ribbon.renderOrder = 5;
  const samples = []; // newest first: { base, tip, strength }

  function addSample({ base, tip }) {
    samples.unshift({
      base: base.getWorldPosition(new THREE.Vector3()),
      tip: tip.getWorldPosition(new THREE.Vector3()),
      strength: 1,
    });
  }

  function fadeSamples(amount) {
    for (const sample of samples) {
      sample.strength -= amount;
    }
    while (samples.length > LENGTH || (samples.length && samples[samples.length - 1].strength <= 0)) {
      samples.pop();
    }
  }

  // The unused end of the ribbon folds up, unseen, at the oldest sample.
  function placeRibbon() {
    for (let index = 0; index < LENGTH; index++) {
      const { base, tip, strength } = samples[Math.min(index, samples.length - 1)];
      const shown = index < samples.length ? Math.max(0, strength) * (1 - index / LENGTH) : 0;
      positions.setXYZ(index * 2, base.x, base.y, base.z);
      positions.setXYZ(index * 2 + 1, tip.x, tip.y, tip.z);
      strengths.setX(index * 2, shown * BASE_STRENGTH);
      strengths.setX(index * 2 + 1, shown * TIP_STRENGTH);
    }
    positions.needsUpdate = true;
    strengths.needsUpdate = true;
  }

  return {
    ribbon,
    // `points`: the weapon's two ends, or null for one that leaves no streak.
    update(dt, points, isSwinging) {
      ribbon.visible = false;
      if (!points || (!isSwinging && !samples.length)) return;
      if (isSwinging) addSample(points);
      fadeSamples(dt * (isSwinging ? FADE : FADE_AFTER));
      if (samples.length) placeRibbon();
      ribbon.visible = samples.length > 1;
    },
  };
}

function createRibbon() {
  const triangles = [];
  for (let index = 0; index < LENGTH - 1; index++) {
    const corner = index * 2;
    triangles.push(corner, corner + 1, corner + 2, corner + 1, corner + 3, corner + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LENGTH * 2 * 3), 3));
  geometry.setAttribute('a', new THREE.BufferAttribute(new Float32Array(LENGTH * 2), 1));
  geometry.setIndex(triangles);
  return geometry;
}

function createMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uC: { value: COLOUR } },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });
}
