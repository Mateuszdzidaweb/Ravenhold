// Titan's Fall: a huge ghostly maul that forms high above the spot, crashes down on it and sinks into the ground it
// broke.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { randomBetween } from '../random.js';
import { markLanding } from './landing-mark.js';

const { smoothstep } = THREE.MathUtils;
const TOP = 7; // metres
const LANDED = 0.65; // metres: the middle of its head
const FALL_SHARE = 0.25; // of the delay
const SINK_TIME = 0.35; // seconds
const SPARKS_PER_SECOND = 36;

// Standing on its head, the head's middle at 0.
export const MAUL_SHAPE = createMaulShape();
export const MAUL_MATERIAL = createMaulMaterial();

// `delay`: seconds until it lands.
export function dropMaul(earth, place, radius, delay) {
  markLanding(earth, place, radius, delay);
  const maul = new THREE.Group();
  maul.add(new THREE.Mesh(MAUL_SHAPE, MAUL_MATERIAL));
  maul.visible = false;
  maul.rotation.y = randomBetween(0, Math.PI * 2);
  const duration = delay + SINK_TIME;
  const fallTime = delay * FALL_SHARE;
  const formTime = delay - fallTime;
  let sparks = 0;
  let stopTrail = null;
  const step = progress => {
    const age = progress * duration;
    maul.visible = true;
    if (age < formTime) {
      form(maul, place, smoothstep(age, 0, formTime));
    } else if (age < delay) {
      stopTrail ??= earth.vfx.trail(maul);
      fall(maul, place, (age - formTime) / fallTime);
    } else {
      stopTrail?.();
      sink(maul, place, smoothstep(age, delay, duration));
    }
    while (age < delay && sparks < Math.floor(age * SPARKS_PER_SECOND)) {
      sparks++;
      shedSpark(earth.fx, maul.position);
    }
  };
  earth._run(maul, duration, step);
}

// Head down, swinging up into place as it grows.
function form(maul, place, share) {
  maul.position.set(place.x, TOP, place.z);
  maul.scale.setScalar(0.4 + 0.6 * share);
  maul.rotation.z = 0.9 * (1 - share);
}

function fall(maul, place, share) {
  maul.position.set(place.x, LANDED + (TOP - LANDED) * (1 - share * share), place.z);
  maul.scale.setScalar(1);
  maul.rotation.z = 0;
}

function sink(maul, place, share) {
  maul.position.set(place.x, LANDED - share * 2.4, place.z);
  maul.scale.setScalar(1 - share * 0.6);
}

function shedSpark(fx, { x, y, z }) {
  fx.add.spawn(
    x + randomBetween(-1.2, 1.2),
    y + randomBetween(-0.5, 0.5),
    z + randomBetween(-0.6, 0.6),
    0,
    randomBetween(0.5, 1.5),
    0,
    randomBetween(0.3, 0.5),
    randomBetween(0.1, 0.16),
    0.02,
    [1, 0.82, 0.45, 0.9],
    [0.8, 0.5, 0.15, 0],
  );
}

// An eight-sided war maul: flared ends, a band round the middle, a long haft and a pommel.
function createMaulShape() {
  const lying = (topRadius, bottomRadius, length) =>
    new THREE.CylinderGeometry(topRadius, bottomRadius, length, 8).rotateZ(Math.PI / 2);
  const parts = [
    lying(0.62, 0.62, 2.4),
    lying(0.78, 0.7, 0.32).translate(-1.3, 0, 0),
    lying(0.78, 0.7, 0.32).translate(1.3, 0, 0),
    lying(0.7, 0.7, 0.22),
    new THREE.CylinderGeometry(0.13, 0.17, 4.4, 6).translate(0, 2.8, 0),
    new THREE.OctahedronGeometry(0.3, 0).translate(0, 5.05, 0),
  ];
  return mergeGeometries(parts.map(part => (part.index ? part.toNonIndexed() : part)));
}

// Dark, see-through stone whose edges burn gold.
function createMaulMaterial() {
  const material = new THREE.MeshStandardMaterial({
    color: 0x2a241e,
    roughness: 0.6,
    metalness: 0.3,
    emissive: 0x6a3c0c,
    emissiveIntensity: 0.4,
    transparent: true,
    opacity: 0.7,
    flatShading: true,
    depthWrite: false,
  });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      {
        float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);
        totalEmissiveRadiance += vec3(1.0, 0.62, 0.2) * rim * 1.6;
        diffuseColor.a = min(1.0, diffuseColor.a + rim * 0.4);
      }`,
    );
  };
  material.customProgramCacheKey = () => 'spectral maul';
  return material;
}
