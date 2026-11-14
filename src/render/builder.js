// Geometry batching helper: collect many transformed primitives per material,
// merge them into one mesh per material (few draw calls, many details).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

// Box whose UVs are in world metres / scale on every face (textures don't stretch)
export function boxGeo(w, h, d, scale = 2) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / scale, uv.getY(k) * dims[f][1] / scale);
  }
  return g;
}

// Gable triangle in XY plane (base width w, height h), facing +z
export function gableGeo(w, h, scale = 2) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, 0, 0, w / 2, 0, 0, 0, h, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, w / scale, 0, w / 2 / scale, h / scale], 2));
  g.setIndex([0, 1, 2]); return g;
}

export class Batch {
  constructor() { this.groups = new Map(); }
  add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    _e.set(rx, ry, rz); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx, sy, sz);
    _m.compose(_p, _q, _s);
    let g = geo.index ? geo.clone() : geo.clone();
    g.applyMatrix4(_m);
    // normalise attribute sets so everything can be merged
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.index) { const idx = [...Array(g.attributes.position.count).keys()]; g.setIndex(idx); }
    g.morphAttributes = {};
    if (!this.groups.has(mat)) this.groups.set(mat, []);
    this.groups.get(mat).push(g); return g;
  }
  addMatrix(mat, geo, matrix) {
    const g = geo.clone(); g.applyMatrix4(matrix);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    if (!this.groups.has(mat)) this.groups.set(mat, []);
    this.groups.get(mat).push(g);
  }
  build({ cast = true, receive = true } = {}) {
    const grp = new THREE.Group();
    for (const [mat, list] of this.groups) {
      const merged = mergeGeometries(list, false); if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mat); mesh.castShadow = cast && !mat.userData.noShadow; mesh.receiveShadow = receive;
      grp.add(mesh);
    }
    return grp;
  }
}
