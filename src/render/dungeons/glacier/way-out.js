// The way out, back through the Ice Gate: a faint disc on the ground, and what the mouse finds.
import * as THREE from 'three';

export function addWayOut({ dungeon, group, pickables }) {
  const { exit, key, name } = dungeon;
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1.4, 24).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2a3a48, emissive: 0x000000, transparent: true, opacity: 0.3 }),
  );
  disc.position.set(exit.x, 0.06, exit.z);
  const pick = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3.4), new THREE.MeshBasicMaterial({ visible: false }));
  pick.position.set(exit.x, 1.5, exit.z);
  group.add(disc, pick);
  const label = `Leave ${key === 'glacier' ? 'the glacier' : name}`;
  pickables.push({ mesh: pick, kind: 'portal', id: `${key}-out`, label, glow: disc });
}
