// A thin ring of light on the floor.
import * as THREE from 'three';

// `look`: `radius` (the outer one) and `width` in metres, `colour`, `opacity`; and if they matter, `segments` and
// `blending`.
export function createFloorRing({ x, z }, look) {
  const { radius, width, colour, opacity, segments = 64, blending = THREE.NormalBlending } = look;
  const geometry = new THREE.RingGeometry(radius - width, radius, segments).rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    color: colour,
    transparent: true,
    opacity,
    depthWrite: false,
    blending,
  });
  const ring = new THREE.Mesh(geometry, material);
  ring.position.set(x, 0.05, z);
  return ring;
}
