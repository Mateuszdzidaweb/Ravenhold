// Shapes that several of the wild places share.
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { boxGeo } from '../../builder.js';

// upright, 1.15 m
export const POST = boxGeo(0.12, 1.15, 0.12, THEME.id === 'dark' ? 1.6 : 1);
// 1 m long, upright, for spears, chains of bones, ropes and boughs
export const SHAFT = new THREE.CylinderGeometry(0.025, 0.025, 1, 5);
export const LOG = new THREE.CylinderGeometry(0.17, 0.17, 1, 9);
export const LOG_END = new THREE.CircleGeometry(0.16, 9);
// one round block of a pillar, 1 m high
export const DRUM = new THREE.CylinderGeometry(0.36, 0.38, 1, 10);
// the rounded top of a headstone or milestone: half a disc
export const ROUND_TOP = new THREE.CylinderGeometry(1, 1, 0.18, 10, 1, false, -Math.PI / 2, Math.PI);
export const ROUGH_STONE = new THREE.DodecahedronGeometry(1, 0);
