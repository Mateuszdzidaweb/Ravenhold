// What every Storm Rod is made of, whether standing or in the air: an iron shaft with a crystal at its head. Shared,
// and never freed.
import * as THREE from 'three';
import { GLOW } from './glow.js';

export const SHAFT = new THREE.CylinderGeometry(0.026, 0.034, 1.5, 6).translate(0, 0.75, 0);
export const CRYSTAL = new THREE.OctahedronGeometry(0.075, 0).scale(1, 1.9, 1);

export const IRON = new THREE.MeshStandardMaterial({ color: 0x24262c, metalness: 0.85, roughness: 0.38 });
export const CRYSTAL_GLOW = new THREE.MeshBasicMaterial({ color: GLOW.clone().multiplyScalar(3) });
