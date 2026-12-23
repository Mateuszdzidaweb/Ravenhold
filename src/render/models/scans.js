// Dark fantasy's scanned rocks, stumps, trunks and small things (Poly Haven, CC0; cut down by
// tools/polyhaven_props.py).
import * as THREE from 'three';
import { loadModelFile } from './gltf-loader.js';

export const SCANS = [
  'rock_moss_set_01',
  'rock_moss_set_02',
  'boulder_01',
  'tree_stump_01',
  'tree_stump_02',
  'dead_tree_trunk',
  'wicker_basket_01',
  'wicker_basket_02',
  'jug_01',
  'ceramic_pot',
  'vintage_oil_lamp',
  'kite_shield',
  'coast_rocks_03',
  'coast_rocks_05',
  'dutch_ship_large_01',
  'dutch_ship_medium',
  'modular_wooden_pier',
  'wooden_crate_01',
  'wooden_crate_02',
  'wine_barrel_01',
  'wooden_bucket_01',
  'wooden_lantern_01',
  'hatchet',
  'large_castle_door',
  'gothic_statue',
  'round_wooden_table_01',
  'WoodenTable_01',
  'wooden_candlestick',
  'wooden_bowl_01',
  'marble_bust_01',
  'ornate_medieval_mace',
  'ornate_war_hammer',
  'ornate_medieval_dagger',
  // outside the town and in the farmhouse: big rocks, a standing-stone circle, the camp's fire pit and axe, the farm
  // kitchen
  'namaqualand_boulder_02',
  'namaqualand_boulders_01',
  'rock_face_01',
  'stone_fire_pit',
  'wooden_axe_03',
  'painted_wooden_table',
  'painted_wooden_chair_01',
  'wooden_bookshelf_worn',
  // round the lake, the pond and the bog
  'moss_01',
  'nettle_plant',
  'dead_tree_trunk_02',
  'dead_quiver_trunk',
  'root_cluster_01',
  'fern_02',
  'namaqualand_boulder_05',
  'dry_branches_medium_01',
];

const SETS_OF_ROCKS = 'rock_moss_set'; // several rocks in one file

// Returns its parts, { name, geo, mat, size } each, for the world to merge copies of. The model stands on the ground
// in the middle; in a set of rocks, each rock does.
export async function loadScan(id) {
  const { scene } = await loadModelFile(`/models/ph/${id}.glb`);
  const { parts, box } = bakeParts(scene);
  const areSeparate = id.startsWith(SETS_OF_ROCKS);
  const boxOf = part => (areSeparate ? part.geo.boundingBox : box);
  for (const part of parts) {
    part.size = boxOf(part).getSize(new THREE.Vector3());
    const { min, max } = boxOf(part);
    part.geo.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2);
  }
  return parts;
}

// A model's shapes where they stand in it, each { name, geo, mat }, and the box round them all.
export function bakeParts(scene) {
  scene.updateMatrixWorld(true);
  const parts = [];
  const box = new THREE.Box3();
  scene.traverse(part => {
    if (!part.isMesh) return;
    const geo = part.geometry.clone().applyMatrix4(part.matrixWorld);
    geo.computeBoundingBox();
    box.union(geo.boundingBox);
    parts.push({ name: part.name, geo, mat: part.material });
  });
  return { parts, box };
}
