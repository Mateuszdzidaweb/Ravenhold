// A crow: a body, a head with a beak, a tail and two wings, which beat in its shader.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const WING_LENGTH = 0.22; // metres
const BOTH_SIDES = [-1, 1];

// 'aWing': how far out along a wing a point is, -1 to 1; 0 on the body.
export function createCrowShape() {
  return mergeGeometries([
    prepare(new THREE.SphereGeometry(0.09, 6, 4).scale(0.8, 0.75, 1.5).translate(0, 0.16, 0)),
    prepare(new THREE.SphereGeometry(0.055, 6, 4).translate(0, 0.23, 0.12)),
    prepare(new THREE.ConeGeometry(0.018, 0.07, 4).rotateX(Math.PI / 2).translate(0, 0.225, 0.19)),
    prepare(new THREE.BoxGeometry(0.08, 0.012, 0.13).translate(0, 0.15, -0.17).rotateX(-0.25)),
    ...BOTH_SIDES.map(side => prepare(createWing(side), side)),
  ]);
}

function createWing(side) {
  const root = side * 0.03;
  const tip = side * 0.26;
  const corners = [root, 0.19, 0.07, root, 0.19, -0.08, tip, 0.19, -0.04, tip * 0.75, 0.19, 0.04];
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
  wing.setIndex(side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
  wing.computeVertexNormals();
  return wing;
}

// `wingSide`: 0 for a part of the body.
function prepare(shape, wingSide = 0) {
  const part = shape.toNonIndexed();
  const { count } = part.attributes.position;
  const alongWing = Array.from({ length: count }, (_, index) => {
    const share = Math.min(1, Math.abs(part.attributes.position.getX(index)) / WING_LENGTH);
    return wingSide * share;
  });
  part.setAttribute('aWing', new THREE.Float32BufferAttribute(alongWing, 1));
  part.deleteAttribute('uv');
  return part;
}

// On the ground the wings are folded to the body.
const WINGS = `#include <begin_vertex>
float w = abs(aWing);
if (w > 0.0) {
  float f = sin(uTime * 17.0 + aFlap.x);
  transformed.y += (f * 0.14 * w) * aFlap.y;
  transformed.x *= mix(0.32, 1.0, aFlap.y);
  transformed.y -= 0.02 * w * (1.0 - aFlap.y);
}`;

export function createCrowMaterial(time) {
  const material = new THREE.MeshStandardMaterial({
    color: 0x16181e,
    roughness: 0.4,
    metalness: 0.15,
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uTime = time;
    const vertex = shader.vertexShader.replace('#include <begin_vertex>', WINGS);
    shader.vertexShader = `uniform float uTime;\nattribute float aWing;\nattribute vec2 aFlap;\n${vertex}`;
  };
  material.customProgramCacheKey = () => 'crows';
  return material;
}
