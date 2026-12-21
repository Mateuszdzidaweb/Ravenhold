// Wildlife in the wilds:
// deer three small herds grazing in clearings (the Meshy stag on the wolf's skeleton and gaits). Come within 13 m and
// they bolt,
//             running away from you for a few seconds, then drift back to their clearing at a walk
// crows flocks on the battlefield, in the graveyard, at the gibbet and in the burned hamlet, pecking about on the
// ground; come
// within 9 m and they take off, circle overhead for a while, then settle again. One instanced mesh for every crow, its
//             wings beating in the vertex shader
// fireflies at night, drifting over the waters' banks and the woods' edges: one draw of points, blinking in their
// shader
// Cost: the deer are skinned figures (animated only on screen); the crows one draw, the fireflies one (hidden by day).
import * as THREE from 'three';
import { buildGrid, PROPS, streamPath } from '../../shared/world.js';
import { walkable } from '../../shared/path.js';

const R = (a, b) => a + Math.random() * (b - a);
const PI = Math.PI;
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);

const HERDS = [
  [44, -72, 3],
  [131, 63, 3],
  [70, -10, 2],
]; // [x, z, deer]: clearings away from the roads

const FLOCKS = [
  [118, 10.5, 8, 7],
  [139, -87, 6, 5],
  [79, -52, 4, 3],
  [83, 36, 6, 5],
]; // [x, z, crows, spread]

// a crow: a body, a head with a beak, a tail and two wings; aWing: how far out along a wing a vertex is (-1 .. 1; 0 on
// the body)
function crowGeo() {
  const parts = [];
  const add = (geometry, wing = 0) => {
    geometry = geometry.toNonIndexed();
    const positions = geometry.attributes.position;
    const w = [];
    for (let index = 0; index < positions.count; index++) {
      w.push(wing ? wing * Math.min(1, Math.abs(positions.getX(index)) / 0.22) : 0);
    }
    geometry.setAttribute('aWing', new THREE.Float32BufferAttribute(w, 1));
    for (const key of Object.keys(geometry.attributes)) {
      if (!['position', 'normal', 'aWing'].includes(key)) geometry.deleteAttribute(key);
    }
    parts.push(geometry);
  };
  add(new THREE.SphereGeometry(0.09, 6, 4).scale(0.8, 0.75, 1.5).translate(0, 0.16, 0));
  add(new THREE.SphereGeometry(0.055, 6, 4).translate(0, 0.23, 0.12));
  add(new THREE.ConeGeometry(0.018, 0.07, 4).rotateX(PI / 2).translate(0, 0.225, 0.19));
  add(new THREE.BoxGeometry(0.08, 0.012, 0.13).translate(0, 0.15, -0.17).rotateX(-0.25));
  for (const s of [-1, 1]) {
    const geometry = new THREE.BufferGeometry();
    const x = s * 0.26;
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [s * 0.03, 0.19, 0.07, s * 0.03, 0.19, -0.08, x, 0.19, -0.04, x * 0.75, 0.19, 0.04],
        3,
      ),
    );
    geometry.setIndex(s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
    geometry.computeVertexNormals();
    add(geometry, s);
  }
  const n = parts.reduce((a, geometry) => a + geometry.attributes.position.count, 0);
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const wing = new Float32Array(n);
  let o = 0;
  for (const part of parts) {
    pos.set(part.attributes.position.array, o * 3);
    nor.set(part.attributes.normal.array, o * 3);
    wing.set(part.attributes.aWing.array, o);
    o += part.attributes.position.count;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geometry.setAttribute('aWing', new THREE.BufferAttribute(wing, 1));
  return geometry;
}

export function createWildlife({ parent, make }) {
  const group = new THREE.Group();
  group.name = 'wildlife';
  parent.add(group);
  const grid = buildGrid('town');
  const free = (x, z) => walkable(grid, x, z);
  const uTime = { value: 0 };
  const uNight = { value: 0 };

  // ---- deer
  const deer = [];
  for (const [hx, hz, n] of HERDS) {
    for (let index = 0; index < n; index++) {
      const c = make('deer');
      if (!c) break;
      const D = {
        c,
        hx,
        hz,
        x: hx + R(-3, 3),
        z: hz + R(-3, 3),
        rot: R(0, PI * 2),
        state: 'graze',
        t: R(2, 8),
        tx: 0,
        tz: 0,
        spd: 0,
      };
      if (!free(D.x, D.z)) {
        D.x = hx;
        D.z = hz;
      }
      c.root.scale.multiplyScalar(R(0.85, 1.05));
      group.add(c.root);
      deer.push(D);
    }
  }
  const pickSpot = D => {
    for (let k = 0; k < 12; k++) {
      const x = D.hx + R(-6, 6);
      const z = D.hz + R(-6, 6);
      if (free(x, z)) return [x, z];
    }
    return [D.hx, D.hz];
  };

  // ---- crows
  const crows = [];
  for (const [fx, fz, n, sp] of FLOCKS) {
    for (let index = 0; index < n; index++) {
      const a = R(0, PI * 2);
      const d = R(0, sp);
      crows.push({
        fx,
        fz,
        sp,
        x: fx + Math.cos(a) * d,
        y: 0,
        z: fz + Math.sin(a) * d,
        rot: R(0, PI * 2),
        vy: 0,
        fly: 0,
        t: R(0.5, 3),
        ph: R(0, 6.28),
        ca: R(0, PI * 2),
        cr: R(3, 6),
        ch: R(5, 9),
        cw: R(0.5, 0.8) * (Math.random() < 0.5 ? 1 : -1),
      });
    }
  }
  const crowMat = new THREE.MeshStandardMaterial({
    color: 0x16181e,
    roughness: 0.4,
    metalness: 0.15,
    side: THREE.DoubleSide,
  });
  const flap = new THREE.InstancedBufferAttribute(new Float32Array(crows.length * 2), 2);
  crowMat.onBeforeCompile = shader => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader =
      'uniform float uTime; attribute float aWing; attribute vec2 aFlap;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      { float w = abs(aWing); if (w > 0.0) { float f = sin(uTime * 17.0 + aFlap.x);
        transformed.y += (f * 0.14 * w) * aFlap.y; transformed.x *= mix(0.32, 1.0, aFlap.y); transformed.y -= 0.02 * w * (1.0 - aFlap.y); } }`,
      );
  };
  crowMat.customProgramCacheKey = () => 'crows';
  const geometry = crowGeo();
  geometry.setAttribute('aFlap', flap);
  const crowMesh = new THREE.InstancedMesh(geometry, crowMat, crows.length);
  crowMesh.castShadow = false;
  crowMesh.frustumCulled = false;
  group.add(crowMesh);
  crows.forEach((crow, index) => {
    flap.setXY(index, crow.ph, 0);
  });
  const o = new THREE.Object3D();

  // ---- fireflies: along the waters' banks and scattered at the woods' edges
  const fpos = [];
  const fph = [];
  {
    let s = 3301;
    const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    for (const w of PROPS.filter(p => p.zone === 'town' && p.type === 'water')) {
      if (w.pts) {
        const S = streamPath(w);
        for (let k = 0; k < 70; k++) {
          const q = S[Math.floor(r() * S.length)];
          const a = r() * PI * 2;
          const d = q[3] + 0.3 + r() * 2.5;
          fpos.push(q[0] + Math.cos(a) * d, 0.4 + r() * 1.4, q[1] + Math.sin(a) * d);
          fph.push(r() * 100);
        }
        continue;
      }
      const n = Math.round((w.w + w.d) * 2.2);
      for (let k = 0; k < n; k++) {
        const a = r() * PI * 2;
        const f = 1 + r() * 0.35;
        fpos.push(w.x + ((Math.cos(a) * w.w) / 2) * f, 0.4 + r() * 1.4, w.z + ((Math.sin(a) * w.d) / 2) * f);
        fph.push(r() * 100);
      }
    }
    for (const [x0, x1, z0, z1, n] of [
      [-30, 34, -94, -40, 60],
      [-30, 34, 40, 94, 50],
      [100, 148, -94, -60, 40],
      [96, 150, 50, 94, 40],
    ]) {
      for (let k = 0; k < n; k++) {
        const x = x0 + r() * (x1 - x0);
        const z = z0 + r() * (z1 - z0);
        if (!free(x, z)) continue;
        fpos.push(x, 0.5 + r() * 1.5, z);
        fph.push(r() * 100);
      }
    }
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3));
  fg.setAttribute('aPh', new THREE.Float32BufferAttribute(fph, 1));
  const flies = new THREE.Points(
    fg,
    new THREE.ShaderMaterial({
      uniforms: { uTime, uNight },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uTime; uniform float uNight; attribute float aPh; varying float vA;
      void main() { vec3 p = position + vec3(sin(uTime * 0.35 + aPh) * 0.9, sin(uTime * 0.6 + aPh * 1.3) * 0.35, cos(uTime * 0.3 + aPh * 0.7) * 0.9);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        float b = sin(uTime * 1.7 + aPh * 3.1); vA = uNight * smoothstep(0.2, 0.9, b);
        gl_PointSize = 7.0 * (30.0 / -mv.z); }`,
      fragmentShader: `varying float vA; void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vec3(0.85, 1.0, 0.45) * a * vA, 1.0); }`,
    }),
  );
  flies.frustumCulled = false;
  group.add(flies);

  return {
    deer,
    crows,
    noAO: [flies], // (the fireflies: kept out of the ambient-occlusion pass)
    update(dt, hour, view, sphere, me) {
      uTime.value += dt;
      if (hour < 5 || hour > 21) {
        uNight.value = 1;
      } else if (hour < 6) {
        uNight.value = 6 - hour;
      } else if (hour > 20) {
        uNight.value = hour - 20;
      } else {
        uNight.value = 0;
      }
      flies.visible = uNight.value > 0;
      const px = me?.x ?? 1e9;
      const pz = me?.z ?? 1e9;
      for (const D of deer) {
        const distance = Math.hypot(D.x - px, D.z - pz);
        if (distance < 13 && D.state !== 'flee') {
          D.state = 'flee';
          D.t = R(2.5, 4);
          D.rot = Math.atan2(D.x - px, D.z - pz) + R(-0.4, 0.4);
        }
        let spd = 0;
        if (D.state === 'flee') {
          spd = 6.5;
          const a = distance < 18 ? Math.atan2(D.x - px, D.z - pz) : D.rot;
          D.rot = turn(D.rot, a, dt * 4);
          const nx = D.x + Math.sin(D.rot) * spd * dt;
          const nz = D.z + Math.cos(D.rot) * spd * dt;
          if (free(nx, nz)) {
            D.x = nx;
            D.z = nz;
          } else {
            D.rot += R(0.8, 1.6) * (Math.random() < 0.5 ? 1 : -1);
          }
          if ((D.t -= dt) <= 0 && distance > 16) {
            D.state = 'graze';
            D.t = R(3, 6);
          }
        } else if (D.state === 'walk') {
          spd = 1.1;
          const dx = D.tx - D.x;
          const dz = D.tz - D.z;
          const distance = Math.hypot(dx, dz);
          if (distance < 0.3) {
            D.state = 'graze';
            D.t = R(5, 12);
            spd = 0;
          } else {
            D.rot = turn(D.rot, Math.atan2(dx, dz), dt * 3);
            const nx = D.x + Math.sin(D.rot) * spd * dt;
            const nz = D.z + Math.cos(D.rot) * spd * dt;
            if (free(nx, nz)) {
              D.x = nx;
              D.z = nz;
            } else {
              D.state = 'graze';
            }
          }
        } else if ((D.t -= dt) <= 0) {
          [D.tx, D.tz] = Math.hypot(D.x - D.hx, D.z - D.hz) > 9 ? [D.hx + R(-2, 2), D.hz + R(-2, 2)] : pickSpot(D);
          D.state = 'walk';
        }
        const root = D.c.root;
        root.position.set(D.x, 0, D.z);
        root.rotation.y = D.rot;
        sphere.center.set(D.x, 1, D.z);
        root.visible = view.intersectsSphere(sphere);
        if (root.visible) D.c.update(dt, spd);
      }
      let any = false;
      crows.forEach((crow, index) => {
        const distance = Math.hypot(crow.x - px, crow.z - pz);
        if (!crow.fly && distance < 9) {
          crow.fly = 1;
          crow.t = R(8, 14);
          crow.vy = R(3, 4.5);
          crow.ca = Math.atan2(crow.z - crow.fz, crow.x - crow.fx);
        }
        if (crow.fly) {
          // up, then round and round above the flock's ground; down again once you've gone
          crow.ca += crow.cw * dt;
          const tx = crow.fx + Math.cos(crow.ca) * crow.cr;
          const tz = crow.fz + Math.sin(crow.ca) * crow.cr;
          const ty = crow.t > 0 || Math.hypot(crow.fx - px, crow.fz - pz) < 11 ? crow.ch : 0;
          crow.vy += ((ty - crow.y) * 1.5 - crow.vy) * Math.min(1, dt * 2);
          crow.y = Math.max(0, crow.y + crow.vy * dt);
          const dx = tx - crow.x;
          const dz = tz - crow.z;
          crow.rot = turn(crow.rot, Math.atan2(dx, dz), dt * 5);
          crow.x += dx * Math.min(1, dt * 1.6);
          crow.z += dz * Math.min(1, dt * 1.6);
          crow.t -= dt;
          if (crow.t <= 0 && ty === 0 && crow.y < 0.05) {
            crow.fly = 0;
            crow.y = 0;
            crow.t = R(1, 3);
          }
          flap.setY(index, crow.y > 0.05 ? 1 : 0);
        } else if ((crow.t -= dt) <= 0) {
          // a hop or two to peck somewhere else
          crow.t = R(0.6, 3);
          const a = R(0, PI * 2);
          const d = R(0.2, 0.8);
          const nx = crow.x + Math.cos(a) * d;
          const nz = crow.z + Math.sin(a) * d;
          if (Math.hypot(nx - crow.fx, nz - crow.fz) < crow.sp) {
            crow.x = nx;
            crow.z = nz;
            crow.rot = Math.atan2(Math.cos(a), Math.sin(a));
          }
          flap.setY(index, 0);
        }
        sphere.center.set(crow.x, crow.y, crow.z);
        const on = view.intersectsSphere(sphere);
        any ||= on;
        // (a crow-sized bird: ~0.45 m beak to tail)
        o.position.set(
          crow.x,
          crow.y + (crow.fly ? 0 : Math.max(0, Math.sin(uTime.value * 9 + crow.ph)) * 0.015),
          crow.z,
        );
        o.rotation.set(
          crow.fly ? 0 : Math.max(0, Math.sin(uTime.value * 1.3 + crow.ph * 2)) * 0.5,
          crow.rot,
          crow.fly ? -crow.cw * 0.35 : 0,
        );
        o.scale.setScalar(on ? 1.6 : 0);
        o.updateMatrix();
        crowMesh.setMatrixAt(index, o.matrix);
      });
      crowMesh.visible = any;
      if (any) {
        crowMesh.instanceMatrix.needsUpdate = true;
        flap.needsUpdate = true;
      }
    },
    dispose() {
      for (const D of deer) {
        D.c.dispose?.();
      }
      crowMesh.geometry.dispose();
      crowMat.dispose();
      fg.dispose();
      flies.material.dispose();
      parent.remove(group);
    },
  };
}
