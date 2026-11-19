// Combat feel (19 Nov 2026, the user: make fights better and killing more satisfying). Client only; the server's fight
// is unchanged. What's here:
//  - arrows that stick: a hit from a bow or crossbow leaves the arrow in the creature, on the bone nearest where it hit,
//    so it rides along as it moves and falls with the body; ARROWS at most (the oldest go first), one draw call for all;
//  - blood on the ground where creatures die: BLOOD splatters at most, fading after BLOOD_LIFE s, one draw call for all.
// Hit-stop, the killing blow, numbers and the loot's arc live in src/game/events.js, src/main.js and src/game/loot.js.
import * as THREE from 'three';

let game;
const ARROWS = 64, BLOOD = 48, BLOOD_LIFE = 30, ARROW_LIFE = 40;

// ---- the arrow: a dark shaft, a steel head and three pale fletchings, pointing along +z (the way it flew); its origin is
// where it went in, so the head (at z +0.18) is buried and the rest trails back towards the shooter
function arrowGeometry() {
  const parts = [], tint = (g, c) => { const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => c[i % 3]), 3)); return g.toNonIndexed(); };
  parts.push(tint(new THREE.CylinderGeometry(0.006, 0.006, 0.46, 5).rotateX(Math.PI / 2).translate(0, 0, -0.09), [0.26, 0.17, 0.1]));   // (a little under true length, and sunk deeper: a creature full of them shouldn't look like a pincushion)
  parts.push(tint(new THREE.ConeGeometry(0.014, 0.05, 4).rotateX(Math.PI / 2).translate(0, 0, 0.16), [0.45, 0.45, 0.48]));
  for (let k = 0; k < 3; k++) parts.push(tint(new THREE.PlaneGeometry(0.028, 0.08).translate(0.016, 0, 0).rotateX(Math.PI / 2).rotateZ(k * Math.PI * 2 / 3).translate(0, 0, -0.27), [0.6, 0.55, 0.47]));
  const g = new THREE.BufferGeometry(); const all = parts.map(p => [p.attributes.position.array, p.attributes.color.array]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(all.flatMap(a => [...a[0]]), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(all.flatMap(a => [...a[1]]), 3));
  g.computeVertexNormals(); return g;
}
let arrowMesh = null; const stuck = [];
const tmpM = new THREE.Matrix4(), tmpM2 = new THREE.Matrix4(), tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), FWD = new THREE.Vector3(0, 0, 1);
// the bones of a creature's model (found once per creature)
function bonesOf(v) { if (v._bones) return v._bones; const b = []; v.c.root.traverse(o => { if (o.isBone) b.push(o); }); return v._bones = b; }

// an arrow from (fx, fz) has hit creature view v at height y (metres): stick it in
export function stickArrow(v, fx, fz, y) {
  if (!arrowMesh || !v?.c?.root) return;
  const bones = bonesOf(v), root = v.c.root;
  let dx = v.x - fx, dz = v.z - fz; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
  const r = (game.BODY[v.d.k] || game.BODY.default)[1] * 0.85;   // about the body's radius (BODY in src/main.js: label height, radius, height)
  const hit = tmpV.set(v.x - dx * r + (Math.random() - 0.5) * r * 0.8, y * (0.75 + Math.random() * 0.4), v.z - dz * r + (Math.random() - 0.5) * r * 0.8);
  // the arrow's world matrix: at the hit point, pointing the way it flew (a little off true)
  tmpQ.setFromUnitVectors(FWD, tmpV2.set(dx + (Math.random() - 0.5) * 0.35, -0.15 + (Math.random() - 0.5) * 0.3, dz + (Math.random() - 0.5) * 0.35).normalize());
  tmpM.compose(hit, tmpQ, tmpV2.set(1, 1, 1));
  // on the bone nearest the hit (it falls with the body), else on the creature itself
  root.updateWorldMatrix(true, true);
  let bone = root, bd = Infinity; for (const b of bones) { b.getWorldPosition(tmpV2); const dd = tmpV2.distanceToSquared(hit); if (dd < bd) { bd = dd; bone = b; } }
  const local = new THREE.Matrix4().copy(bone.matrixWorld).invert().multiply(tmpM);
  if (stuck.length >= ARROWS) stuck.shift();
  stuck.push({ v, bone, local, t: 0, alive: v.d.hp > 0 });
}
// ---- blood: splatters drawn into a small atlas once (four kinds), laid flat where a creature dies
let bloodMesh = null, bloodN = 0, bloodZone = null; const bloodU = { uNow: { value: 0 } };
const bloodBorn = new Float32Array(BLOOD), bloodVar = new Float32Array(BLOOD), bloodTint = new Float32Array(BLOOD * 3);
function bloodAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  for (let k = 0; k < 4; k++) { const ox = (k % 2) * 128 + 64, oy = (k >> 1) * 128 + 64;
    for (let i = 0; i < 9; i++) { const a = Math.random() * 6.28, d = Math.random() * 18, x = ox + Math.cos(a) * d, y = oy + Math.sin(a) * d, r = 12 + Math.random() * 18;
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.28); g.fill(); }
    for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, d = 26 + Math.random() * 30, x = ox + Math.cos(a) * d, y = oy + Math.sin(a) * d; g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(x, y, 1 + Math.random() * 3.5, 0, 6.28); g.fill(); }   // droplets
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
// a lit material (it darkens at night and takes torchlight like the ground under it), with the splatter picked from the
// atlas, its tint, a quick spread and the fade done in the shader
function bloodMaterial(atlas, U) {
  const m = new THREE.MeshLambertMaterial({ map: atlas, transparent: true, depthWrite: false, alphaTest: 0.01, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = sh => { sh.uniforms.uNow = U.uNow;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aBorn; attribute float aVar; attribute vec3 aTint; uniform float uNow; varying float vA; varying vec3 vTint;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n  vMapUv = uv * 0.5 + vec2(mod(aVar, 2.0), floor(aVar / 2.0)) * 0.5; vTint = aTint;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  float age = uNow - aBorn; vA = (1.0 - smoothstep(${(BLOOD_LIFE - 8).toFixed(1)}, ${BLOOD_LIFE.toFixed(1)}, age)) * step(0.0, age); transformed *= 0.55 + 0.45 * smoothstep(0.0, 0.5, age);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA; varying vec3 vTint;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb *= vTint; diffuseColor.a *= vA * 0.9;'); };
  m.customProgramCacheKey = () => 'blood';
  return m;
}
const BLOOD_COL = { blood: [0.07, 0.005, 0.004], ichor: [0.045, 0.055, 0.014] };   // albedo: lit, so dark (old blood on stone)
export function bloodAt(x, z, size, zone, kind = 'blood') {
  if (!bloodMesh) return;
  if (zone !== bloodZone) { bloodZone = zone; bloodN = 0; bloodBorn.fill(-1e4); }   // another place: the old splatters are gone
  const i = bloodN++ % BLOOD, s = size * (0.8 + Math.random() * 0.5);
  tmpM.compose(tmpV.set(x, 0.025 + (i % 7) * 0.0015, z), tmpQ.setFromAxisAngle(tmpV2.set(0, 1, 0), Math.random() * 6.28), tmpV2.set(s, 1, s)); bloodMesh.setMatrixAt(i, tmpM);
  bloodBorn[i] = performance.now() / 1000; bloodVar[i] = Math.floor(Math.random() * 4); bloodTint.set(BLOOD_COL[kind] || BLOOD_COL.blood, i * 3);
  bloodMesh.instanceMatrix.needsUpdate = true; for (const n of ['aBorn', 'aVar', 'aTint']) bloodMesh.geometry.attributes[n].needsUpdate = true;
  bloodMesh.count = Math.min(BLOOD, bloodN);
}

export function initCombatFeel(g) {
  game = g;
  arrowMesh = new THREE.InstancedMesh(arrowGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), ARROWS);
  arrowMesh.count = 0; arrowMesh.frustumCulled = false; arrowMesh.castShadow = false; arrowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.scene.add(arrowMesh);
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  geo.setAttribute('aBorn', new THREE.InstancedBufferAttribute(bloodBorn, 1)); geo.setAttribute('aVar', new THREE.InstancedBufferAttribute(bloodVar, 1)); geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(bloodTint, 3));
  bloodBorn.fill(-1e4);
  bloodMesh = new THREE.InstancedMesh(geo, bloodMaterial(bloodAtlas(), bloodU), BLOOD); bloodMesh.receiveShadow = true;
  bloodMesh.count = 0; bloodMesh.frustumCulled = false; bloodMesh.renderOrder = 1; g.scene.add(bloodMesh);
  (g.scene.userData.noAO ||= []).push(bloodMesh);   // a see-through overlay: kept out of the ambient-occlusion pass (PERFORMANCE.md)
}

// every frame: the stuck arrows follow their bones (gone when the creature is, or comes back to life), blood's clock
export function tickCombatFeel(dt) {
  if (!arrowMesh) return;
  bloodU.uNow.value = performance.now() / 1000;
  let n = 0;
  for (let i = stuck.length - 1; i >= 0; i--) { const s = stuck[i]; s.t += dt;
    const v = s.v, back = v.d.hp > 0 && !s.alive;   // it died and came back: a fresh creature
    if (s.t > ARROW_LIFE || !game.ents.has(v.d.id) || back) { stuck.splice(i, 1); continue; }
    if (v.d.hp <= 0) s.alive = false;
    if (!v.c.root.visible) continue;
    arrowMesh.setMatrixAt(n++, tmpM2.multiplyMatrices(s.bone.matrixWorld, s.local));
  }
  arrowMesh.count = n; if (n) arrowMesh.instanceMatrix.needsUpdate = true;
}
