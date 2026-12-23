// The way out of a dungeon: a faint disc on the ground, and what the mouse finds.
import * as THREE from 'three';

// `look`: the disc's colour and opacity. `pickSize`: of the box the mouse finds, [x, y, z] in metres.
export function addWayOut({ dungeon, group, pickables }, { placeName, look, pickSize }) {
  const { exit, key } = dungeon;
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1.4, 24).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ emissive: 0x000000, transparent: true, ...look }),
  );
  disc.position.set(exit.x, 0.06, exit.z);
  const pick = new THREE.Mesh(new THREE.BoxGeometry(...pickSize), new THREE.MeshBasicMaterial({ visible: false }));
  pick.position.set(exit.x, 1.5, exit.z);
  group.add(disc, pick);
  pickables.push({ mesh: pick, kind: 'portal', id: `${key}-out`, label: `Leave ${placeName}`, glow: disc });
}
