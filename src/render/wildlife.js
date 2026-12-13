// Wildlife in the wilds (9 Dec 2026, the user: more variety on the map; decoration only, like the farm's people: each player's game
// runs its own, the server knows nothing of it):
//   deer      three small herds grazing in clearings (the Meshy stag on the wolf's skeleton and gaits). Come within 13 m and they bolt,
//             running away from you for a few seconds, then drift back to their clearing at a walk
//   crows     flocks on the battlefield, in the graveyard, at the gibbet and in the burned hamlet, pecking about on the ground; come
//             within 9 m and they take off, circle overhead for a while, then settle again. One instanced mesh for every crow, its
//             wings beating in the vertex shader
//   fireflies at night, drifting over the waters' banks and the woods' edges: one draw of points, blinking in their shader
// Cost: the deer are skinned figures (animated only on screen); the crows one draw, the fireflies one (hidden by day).
import * as THREE from 'three';
import { buildGrid, PROPS, streamPath } from '../../shared/world.js';
import { walkable } from '../../shared/path.js';

const R = (a, b) => a + Math.random() * (b - a), PI = Math.PI;
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
const HERDS = [[44, -72, 3], [131, 63, 3], [70, -10, 2]];   // [x, z, deer]: clearings away from the roads
const FLOCKS = [[118, 10.5, 8, 7], [139, -87, 6, 5], [79, -52, 4, 3], [83, 36, 6, 5]];   // [x, z, crows, spread]

// a crow: a body, a head with a beak, a tail and two wings; aWing: how far out along a wing a vertex is (-1 .. 1; 0 on the body)
function crowGeo() {
  const parts = [], add = (g, wing = 0) => { g = g.toNonIndexed(); const P = g.attributes.position, w = [];
    for (let i = 0; i < P.count; i++) w.push(wing ? wing * Math.min(1, Math.abs(P.getX(i)) / 0.22) : 0);
    g.setAttribute('aWing', new THREE.Float32BufferAttribute(w, 1)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'aWing'].includes(k)) g.deleteAttribute(k); parts.push(g); };
  add(new THREE.SphereGeometry(0.09, 6, 4).scale(0.8, 0.75, 1.5).translate(0, 0.16, 0));
  add(new THREE.SphereGeometry(0.055, 6, 4).translate(0, 0.23, 0.12));
  add(new THREE.ConeGeometry(0.018, 0.07, 4).rotateX(PI / 2).translate(0, 0.225, 0.19));
  add(new THREE.BoxGeometry(0.08, 0.012, 0.13).translate(0, 0.15, -0.17).rotateX(-0.25));
  for (const s of [-1, 1]) { const g = new THREE.BufferGeometry(), x = s * 0.26;
    g.setAttribute('position', new THREE.Float32BufferAttribute([s * 0.03, 0.19, 0.07, s * 0.03, 0.19, -0.08, x, 0.19, -0.04, x * 0.75, 0.19, 0.04], 3));
    g.setIndex(s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]); g.computeVertexNormals(); add(g, s); }
  const n = parts.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), wing = new Float32Array(n); let o = 0;
  for (const g of parts) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); wing.set(g.attributes.aWing.array, o); o += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aWing', new THREE.BufferAttribute(wing, 1));
  return g;
}

export function createWildlife({ parent, make }) {
  const group = new THREE.Group(); group.name = 'wildlife'; parent.add(group);
  const grid = buildGrid('town'), free = (x, z) => walkable(grid, x, z);
  const uTime = { value: 0 }, uNight = { value: 0 };

  // ---- deer
  const deer = [];
  for (const [hx, hz, n] of HERDS) for (let i = 0; i < n; i++) { const c = make('deer'); if (!c) break;
    const D = { c, hx, hz, x: hx + R(-3, 3), z: hz + R(-3, 3), rot: R(0, PI * 2), state: 'graze', t: R(2, 8), tx: 0, tz: 0, spd: 0 };
    if (!free(D.x, D.z)) { D.x = hx; D.z = hz; } c.root.scale.multiplyScalar(R(0.85, 1.05)); group.add(c.root); deer.push(D); }
  const pickSpot = D => { for (let k = 0; k < 12; k++) { const x = D.hx + R(-6, 6), z = D.hz + R(-6, 6); if (free(x, z)) return [x, z]; } return [D.hx, D.hz]; };

  // ---- crows
  const crows = [];
  for (const [fx, fz, n, sp] of FLOCKS) for (let i = 0; i < n; i++) { const a = R(0, PI * 2), d = R(0, sp);
    crows.push({ fx, fz, sp, x: fx + Math.cos(a) * d, y: 0, z: fz + Math.sin(a) * d, rot: R(0, PI * 2), vy: 0, fly: 0, t: R(0.5, 3), ph: R(0, 6.28), ca: R(0, PI * 2), cr: R(3, 6), ch: R(5, 9), cw: R(0.5, 0.8) * (Math.random() < 0.5 ? 1 : -1) }); }
  const crowMat = new THREE.MeshStandardMaterial({ color: 0x16181e, roughness: 0.4, metalness: 0.15, side: THREE.DoubleSide });
  const flap = new THREE.InstancedBufferAttribute(new Float32Array(crows.length * 2), 2);
  crowMat.onBeforeCompile = sh => { sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime; attribute float aWing; attribute vec2 aFlap;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float w = abs(aWing); if (w > 0.0) { float f = sin(uTime * 17.0 + aFlap.x);
        transformed.y += (f * 0.14 * w) * aFlap.y; transformed.x *= mix(0.32, 1.0, aFlap.y); transformed.y -= 0.02 * w * (1.0 - aFlap.y); } }`); };
  crowMat.customProgramCacheKey = () => 'crows';
  const cg = crowGeo(); cg.setAttribute('aFlap', flap);
  const crowMesh = new THREE.InstancedMesh(cg, crowMat, crows.length); crowMesh.castShadow = false; crowMesh.frustumCulled = false; group.add(crowMesh);
  crows.forEach((C, i) => { flap.setXY(i, C.ph, 0); });
  const o = new THREE.Object3D();

  // ---- fireflies: along the waters' banks and scattered at the woods' edges
  const fpos = [], fph = [];
  { let s = 3301; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    for (const w of PROPS.filter(p => p.zone === 'town' && p.type === 'water')) {
      if (w.pts) { const S = streamPath(w); for (let k = 0; k < 70; k++) { const q = S[Math.floor(r() * S.length)], a = r() * PI * 2, d = q[3] + 0.3 + r() * 2.5; fpos.push(q[0] + Math.cos(a) * d, 0.4 + r() * 1.4, q[1] + Math.sin(a) * d); fph.push(r() * 100); } continue; }
      const n = Math.round((w.w + w.d) * 2.2); for (let k = 0; k < n; k++) { const a = r() * PI * 2, f = 1 + r() * 0.35; fpos.push(w.x + Math.cos(a) * w.w / 2 * f, 0.4 + r() * 1.4, w.z + Math.sin(a) * w.d / 2 * f); fph.push(r() * 100); } }
    for (const [x0, x1, z0, z1, n] of [[-30, 34, -94, -40, 60], [-30, 34, 40, 94, 50], [100, 148, -94, -60, 40], [96, 150, 50, 94, 40]])
      for (let k = 0; k < n; k++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (!free(x, z)) continue; fpos.push(x, 0.5 + r() * 1.5, z); fph.push(r() * 100); } }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3)); fg.setAttribute('aPh', new THREE.Float32BufferAttribute(fph, 1));
  const flies = new THREE.Points(fg, new THREE.ShaderMaterial({ uniforms: { uTime, uNight }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime; uniform float uNight; attribute float aPh; varying float vA;
      void main() { vec3 p = position + vec3(sin(uTime * 0.35 + aPh) * 0.9, sin(uTime * 0.6 + aPh * 1.3) * 0.35, cos(uTime * 0.3 + aPh * 0.7) * 0.9);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        float b = sin(uTime * 1.7 + aPh * 3.1); vA = uNight * smoothstep(0.2, 0.9, b);
        gl_PointSize = 7.0 * (30.0 / -mv.z); }`,
    fragmentShader: `varying float vA; void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vec3(0.85, 1.0, 0.45) * a * vA, 1.0); }` }));
  flies.frustumCulled = false; group.add(flies);

  return {
    deer, crows, noAO: [flies],   // (the fireflies: kept out of the ambient-occlusion pass)
    update(dt, hour, view, sphere, me) {
      uTime.value += dt;
      uNight.value = hour < 5 || hour > 21 ? 1 : hour < 6 ? 6 - hour : hour > 20 ? hour - 20 : 0; flies.visible = uNight.value > 0;
      const px = me?.x ?? 1e9, pz = me?.z ?? 1e9;
      for (const D of deer) {
        const dp = Math.hypot(D.x - px, D.z - pz);
        if (dp < 13 && D.state !== 'flee') { D.state = 'flee'; D.t = R(2.5, 4); D.rot = Math.atan2(D.x - px, D.z - pz) + R(-0.4, 0.4); }
        let spd = 0;
        if (D.state === 'flee') { spd = 6.5; const a = dp < 18 ? Math.atan2(D.x - px, D.z - pz) : D.rot; D.rot = turn(D.rot, a, dt * 4);
          const nx = D.x + Math.sin(D.rot) * spd * dt, nz = D.z + Math.cos(D.rot) * spd * dt;
          if (free(nx, nz)) { D.x = nx; D.z = nz; } else D.rot += R(0.8, 1.6) * (Math.random() < 0.5 ? 1 : -1);
          if ((D.t -= dt) <= 0 && dp > 16) { D.state = 'graze'; D.t = R(3, 6); } }
        else if (D.state === 'walk') { spd = 1.1; const dx = D.tx - D.x, dz = D.tz - D.z, d = Math.hypot(dx, dz);
          if (d < 0.3) { D.state = 'graze'; D.t = R(5, 12); spd = 0; } else { D.rot = turn(D.rot, Math.atan2(dx, dz), dt * 3); const nx = D.x + Math.sin(D.rot) * spd * dt, nz = D.z + Math.cos(D.rot) * spd * dt; if (free(nx, nz)) { D.x = nx; D.z = nz; } else D.state = 'graze'; } }
        else if ((D.t -= dt) <= 0) { [D.tx, D.tz] = Math.hypot(D.x - D.hx, D.z - D.hz) > 9 ? [D.hx + R(-2, 2), D.hz + R(-2, 2)] : pickSpot(D); D.state = 'walk'; }
        const root = D.c.root; root.position.set(D.x, 0, D.z); root.rotation.y = D.rot;
        sphere.center.set(D.x, 1, D.z); root.visible = view.intersectsSphere(sphere);
        if (root.visible) D.c.update(dt, spd);
      }
      let any = false;
      crows.forEach((C, i) => {
        const dp = Math.hypot(C.x - px, C.z - pz);
        if (!C.fly && dp < 9) { C.fly = 1; C.t = R(8, 14); C.vy = R(3, 4.5); C.ca = Math.atan2(C.z - C.fz, C.x - C.fx); }
        if (C.fly) {   // up, then round and round above the flock's ground; down again once you've gone
          C.ca += C.cw * dt; const tx = C.fx + Math.cos(C.ca) * C.cr, tz = C.fz + Math.sin(C.ca) * C.cr, ty = (C.t > 0 || Math.hypot(C.fx - px, C.fz - pz) < 11) ? C.ch : 0;
          C.vy += ((ty - C.y) * 1.5 - C.vy) * Math.min(1, dt * 2); C.y = Math.max(0, C.y + C.vy * dt);
          const dx = tx - C.x, dz = tz - C.z; C.rot = turn(C.rot, Math.atan2(dx, dz), dt * 5); C.x += dx * Math.min(1, dt * 1.6); C.z += dz * Math.min(1, dt * 1.6);
          C.t -= dt; if (C.t <= 0 && ty === 0 && C.y < 0.05) { C.fly = 0; C.y = 0; C.t = R(1, 3); }
          flap.setY(i, C.y > 0.05 ? 1 : 0); }
        else if ((C.t -= dt) <= 0) {   // a hop or two to peck somewhere else
          C.t = R(0.6, 3); const a = R(0, PI * 2), d = R(0.2, 0.8), nx = C.x + Math.cos(a) * d, nz = C.z + Math.sin(a) * d;
          if (Math.hypot(nx - C.fx, nz - C.fz) < C.sp) { C.x = nx; C.z = nz; C.rot = Math.atan2(Math.cos(a), Math.sin(a)); } flap.setY(i, 0); }
        sphere.center.set(C.x, C.y, C.z); const on = view.intersectsSphere(sphere); any ||= on;
        o.position.set(C.x, C.y + (C.fly ? 0 : Math.max(0, Math.sin(uTime.value * 9 + C.ph)) * 0.015), C.z); o.rotation.set(C.fly ? 0 : Math.max(0, Math.sin(uTime.value * 1.3 + C.ph * 2)) * 0.5, C.rot, C.fly ? -C.cw * 0.35 : 0); o.scale.setScalar(on ? 1.6 : 0);   // (a crow-sized bird: ~0.45 m beak to tail)
        o.updateMatrix(); crowMesh.setMatrixAt(i, o.matrix); });
      crowMesh.visible = any; if (any) { crowMesh.instanceMatrix.needsUpdate = true; flap.needsUpdate = true; }
    },
    dispose() { for (const D of deer) D.c.dispose?.(); crowMesh.geometry.dispose(); crowMat.dispose(); fg.dispose(); flies.material.dispose(); parent.remove(group); },
  };
}
