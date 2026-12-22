// The arc of light a blade or a claw leaves in the air.
import * as THREE from 'three';

const SWING_TIME = 0.3; // seconds
const SWEEP = 1.2; // radians it turns on its way

// `rotation`: where the attacker faces, in radians
export function addSwingArc(fx, { x, z }, { rotation, radius, color }) {
  const facing = rotation - Math.PI / 2;
  const arc = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.55, radius, 32, 1, -1.1, 2.2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(1.6),
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  arc.position.set(x, 1, z);
  arc.rotation.y = facing;
  fx.scene.add(arc);
  fx.transients.push({
    obj: arc,
    t: 0,
    dur: SWING_TIME,
    onUpdate: progress => {
      arc.material.opacity = 0.8 * (1 - progress);
      arc.rotation.y = facing - SWEEP / 2 + progress * SWEEP;
    },
  });
}
