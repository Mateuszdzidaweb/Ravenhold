// The Hollow Deep (shared/dungeon.js), as seen: the cave mouth on the main map, and the cave itself. Since 15 Nov 2026
// (map editor phase 3) it builds any dungeon with the 'cave' theme (shared/maps/dungeons.json): the furnishings of the
// Hollow Deep's named chambers (shrine, catacomb, mine, lake, grotto, forge, throne...) appear where a room has that id.
// Light on purpose (PERFORMANCE.md): the walls are one instanced mesh of rocks, the floor one textured plane in the
// cave's shape, decorations a few more instanced meshes; torches are particle emitters, and since 19 Nov 2026 six real
// lights follow the light sources nearest the hero (cave-interior.js caveLights).
// The cave is only built the first time someone goes in, from src/render/dungeons/cave-interior.js (17 Nov 2026: loaded
// then too, not with the game); this file keeps the mouth and the helpers both dungeon themes use.
import * as THREE from 'three';
import { CAVE } from '../../shared/dungeon.js';
import { propInstance } from './models.js';

export const R = (a, b) => a + Math.random() * (b - a);
export const TAU = Math.PI * 2;

// a lumpy rock, shared by every boulder (flat-shaded, a little noise on the vertices)
export const ROCK = (() => {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + Math.sin(x * 3.1 + z * 2.3) * 0.12 + Math.cos(y * 4.2 + x * 1.7) * 0.1; p.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals(); return g;
})();
export const rockMat = (hex = 0x6a625a) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95, flatShading: true });

// the rock scan's relief (its normal map) projected from three sides, as GLSL (6 Dec 2026, the user: more textures; the rocks
// had the scan's colour but not its bumps and cracks). triRelief(t, p, n, tile, k): the world normal n (a flat face's own, so the
// facets stay) bent by the scan at world position p, k its strength; a "whiteout" blend of the three projections
export const TRI_RELIEF = `vec3 triRelief(sampler2D t, vec3 p, vec3 n, float tile, float k) { vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; vec3 q = p / tile;
  vec2 a = (texture2D(t, q.zy).xy * 2.0 - 1.0) * k, b = (texture2D(t, q.xz).xy * 2.0 - 1.0) * k, c = (texture2D(t, q.xy).xy * 2.0 - 1.0) * k;
  return normalize(vec3(n.x, n.y + a.y, n.z + a.x) * w.x + vec3(n.x + b.x, n.y, n.z + b.y) * w.y + vec3(n.x + c.x, n.y + c.y, n.z) * w.z); }`;
// in a material's normal_fragment_maps: the view-space normal bent by triRelief (vWp: world position; uN: the scan's normal map)
export const reliefNormal = (tile, k, weight = '1.0') => `{ vec3 nW = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  normal = normalize(mix(normal, (viewMatrix * vec4(triRelief(uRockN, vWp, nW, ${tile.toFixed(2)}, ${k.toFixed(2)}), 0.0)).xyz, ${weight})); }`;

// many boulders as one instanced mesh: list of { x, y, z, sx, sy, sz, ry }
export function rocks(list, mat) {
  const m = new THREE.InstancedMesh(ROCK, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((r, i) => { o.position.set(r.x, r.y, r.z); o.rotation.set(R(-0.2, 0.2), r.ry, R(-0.2, 0.2)); o.scale.set(r.sx, r.sy, r.sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, c.setHSL(0.08, R(0.05, 0.14), R(0.55, 1))); });
  if (list.some(r => r.wet !== undefined)) { m.geometry = ROCK.clone(); m.geometry.setAttribute('aWet', new THREE.InstancedBufferAttribute(Float32Array.from(list, r => r.wet || 0), 1)); }   // how wet each rock is (the cave's wet rock, Dark fantasy)
  m.castShadow = true; m.receiveShadow = true; return m;
}

// ---------------------------------------------------------------- the cave mouth on the main map
export function buildCaveMouth(out, D = CAVE) {
  const g = new THREE.Group(), M = D.mouth; g.position.set(M.x, 0, M.z); g.name = 'cave-mouth';
  const list = [];
  // Dark fantasy: the Meshy wolf den, made huge, is the cave mouth (it's a rock mound with an opening, facing south)
  const den = propInstance('wolf_den', 0, -1.2, 0, 2.3);
  if (den) { den.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.add(den); }
  // otherwise an arch of big rocks round the north side, opening to the south (towards the player)
  if (!den) {
  for (let i = 0; i <= 12; i++) { const a = Math.PI + (i / 12) * Math.PI, r = 3.2 + R(-0.3, 0.4);
    list.push({ x: Math.cos(a) * r, y: R(0.6, 1.3), z: Math.sin(a) * r * 0.8 - 0.6, sx: R(1.3, 1.9), sy: R(1.6, 2.6), sz: R(1.2, 1.7), ry: R(0, TAU) }); }
  for (let i = 0; i < 6; i++) { const a = Math.PI * 1.1 + (i / 5) * Math.PI * 0.8; list.push({ x: Math.cos(a) * 2.2, y: R(3, 3.6), z: Math.sin(a) * 1.8 - 1.2, sx: R(1.2, 1.6), sy: R(0.9, 1.3), sz: R(1.1, 1.5), ry: R(0, TAU) }); }   // the lintel
  }
  for (let i = 0; i < 10; i++) { const a = R(0, TAU), r = R(4.5, 7); list.push({ x: Math.cos(a) * r, y: 0.2, z: Math.sin(a) * r - 1, sx: R(0.3, 0.7), sy: R(0.25, 0.5), sz: R(0.3, 0.7), ry: R(0, TAU) }); }   // scree
  const mat = rockMat(0x55504a); g.add(rocks(list, mat));
  // the dark inside of the mouth
  const hole = new THREE.Mesh(new THREE.CircleGeometry(2.1, 32).scale(1, 0.8, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x020202 }));
  hole.position.set(0, 0.04, -1.4); g.add(hole);
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.4), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.92 })); shade.position.set(0, 1.6, -2.3); g.add(shade);
  // two torches on posts; their fire is a particle emitter (out.emitters)
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.8, 6), new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.9 })); post.position.set(s * 3.6, 0.9, 1.9); post.castShadow = true; g.add(post);
    out.emitters.push({ type: 'fire', zone: 'town', pos: new THREE.Vector3(M.x + s * 3.6, 1.85, M.z + 1.9), rate: 26, scale: 0.55 });
  }
  // what you click to go in (glow: lit on hover)
  const glow = new THREE.Mesh(new THREE.CircleGeometry(1.9, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x000000, transparent: true, opacity: 0.5 }));
  glow.position.set(0, 0.05, -0.6); g.add(glow);
  const pick = new THREE.Mesh(new THREE.BoxGeometry(4, 3.2, 3), new THREE.MeshBasicMaterial({ visible: false })); pick.position.set(0, 1.5, -0.8); g.add(pick);
  out.pickables.push({ mesh: pick, kind: 'portal', id: `${D.key}-in`, label: `Enter ${D.name} (dungeon${D.minLevel > 1 ? `, level ${D.minLevel}+` : ''})`, glow });
  return g;
}

// split boulders into chunks 40 m wide, so the ones off screen aren't drawn (each chunk is one draw call)
export function chunkedRocks(list, mat, g) {
  const by = new Map(); for (const r of list) { const k = Math.floor(r.x / 40) + ':' + Math.floor(r.z / 40); (by.get(k) || by.set(k, []).get(k)).push(r); }
  for (const part of by.values()) { const m = rocks(part, mat); m.computeBoundingSphere(); g.add(m); }
}
// instanced copies of one shape: list of { x, y, z, rx, ry, rz, sx, sy, sz }
export function many(geo, mat, list, shadow = true) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach((s, i) => { o.position.set(s.x, s.y || 0, s.z); o.rotation.set(s.rx || 0, s.ry || 0, s.rz || 0); o.scale.set(s.sx ?? s.s ?? 1, s.sy ?? s.s ?? 1, s.sz ?? s.s ?? 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); return m;
}

// pools of light on the floor (torches, braziers, crystals, the fire pit): all in one mesh, flickering in a shader
const POOL_VERT = `attribute vec3 aCol; attribute vec2 aFl; varying vec2 vUv; varying vec3 vCol; varying vec2 vFl; void main(){ vUv = uv; vCol = aCol; vFl = aFl; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const POOL_FRAG = `uniform float uTime; varying vec2 vUv; varying vec3 vCol; varying vec2 vFl;
void main(){ float d = length(vUv - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.0);
  float f = 1.0 - vFl.x * (0.18 * sin(uTime * 9.0 + vFl.y * 17.0) * sin(uTime * 5.3 + vFl.y * 3.0) + 0.08 * sin(uTime * 23.0 + vFl.y * 7.0));
  if (a < 0.003) discard; gl_FragColor = vec4(vCol * a * f, 1.0); }`;
export function lightPools(list, uTime) {   // list of { x, z, r, col: [r, g, b] (linear, can be above 1), flick: 0 | 1 }
  const pos = [], uv = [], col = [], fl = [], idx = [];
  list.forEach((p, i) => { const b = i * 4;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(p.x + (u - 0.5) * 2 * p.r, 0.045, p.z + (v - 0.5) * 2 * p.r); uv.push(u, v); col.push(...p.col); fl.push(p.flick, i * 0.37); }
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2); });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('aFl', new THREE.Float32BufferAttribute(fl, 2)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: POOL_VERT, fragmentShader: POOL_FRAG, uniforms: { uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.renderOrder = 2; return m;
}
