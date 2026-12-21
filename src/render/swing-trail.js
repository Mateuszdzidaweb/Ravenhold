// A weapon's swing trail for the Meshy figures (the code-built hero keeps its own in hero.js): a ribbon from the
// blade's base to its tip over the last TN frames, additive, bright at the tip and fading with age. tick runs every
// frame with the weapon's two marks (the `trail_base` / `trail_tip` empties of the item models) and whether a swing is
// on; the samples are a fixed ring of vectors, so nothing is allocated per frame. One material for every trail, and a
// second, molten one: white-gold at the edge, cooling to deep orange and red as it ages, a little longer-lived and
// reaching a third past the blade's tip, for the warrior's ground slams (tick's `hot`). Two more styles (the warrior's
// other skills, Dark): 'fury', crimson cooling to blood red, as long as the molten one (Fury's blows), and 'steel', the
// plain trail in a cold blue-white (Bulwark's cuts). `hot`: false, true / 'hot', 'fury' or 'steel'.
import * as THREE from 'three';

const TN = 14;
let MAT = null;
let HOT = null;
let FURY = null;
let STEEL = null;

export function makeSwingTrail() {
  const pos = new Float32Array(TN * 2 * 3);
  const alpha = new Float32Array(TN * 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('a', new THREE.BufferAttribute(alpha, 1));
  const idx = [];
  for (let index = 0; index < TN - 1; index++) {
    const a = index * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  geo.setIndex(idx);
  MAT ||= new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uC: { value: new THREE.Color(1.25, 1.05, 0.8) } },
    vertexShader:
      'attribute float a; varying float vA; void main(){ vA = a; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uC; varying float vA; void main(){ gl_FragColor = vec4(uC * vA, vA); }',
  });
  HOT ||= new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: MAT.vertexShader,
    fragmentShader:
      'varying float vA; void main(){ vec3 c = mix(vec3(0.7, 0.1, 0.01), vec3(1.15, 0.52, 0.12), smoothstep(0.2, 0.9, vA)); gl_FragColor = vec4(c * vA * 1.3, vA); }',
  });
  FURY ||= new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: MAT.vertexShader,
    fragmentShader:
      'varying float vA; void main(){ vec3 c = mix(vec3(0.55, 0.02, 0.01), vec3(1.2, 0.3, 0.12), smoothstep(0.2, 0.9, vA)); gl_FragColor = vec4(c * vA * 1.3, vA); }',
  });
  // (the same program as MAT)
  STEEL ||= Object.assign(MAT.clone(), { uniforms: { uC: { value: new THREE.Color(0.8, 0.95, 1.3) } } });
  const mesh = new THREE.Mesh(geo, MAT);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 5;
  mesh.userData.sharedMat = true;
  // newest first
  const free = Array.from({ length: TN + 1 }, () => [new THREE.Vector3(), new THREE.Vector3(), 0]);
  const live = [];
  // (a trail keeps its colour as it fades)
  let scene = null;
  let wasHot = false;
  return {
    mesh,
    // dt; on: a swing is happening now; base / tip: the weapon's marks; shown: the figure is drawn (hidden off screen)
    tick(dt, on, base, tip, shown, root, hot = false) {
      if (on) wasHot = hot;
      hot = wasHot;
      if (hot === 'fury') {
        mesh.material = FURY;
      } else if (hot === 'steel') {
        mesh.material = STEEL;
      } else if (hot) {
        mesh.material = HOT;
      } else {
        mesh.material = MAT;
      }
      const long = !!hot && hot !== 'steel';
      if (!scene && root) {
        let s = root;
        while (s.parent) {
          s = s.parent;
        }
        if (s.isScene) {
          scene = s;
          scene.add(mesh);
          (scene.userData.noAO ||= []).push(mesh);
        }
      }
      if (on && base && tip) {
        const s = free.length ? free.pop() : live.pop();
        base.getWorldPosition(s[0]);
        tip.getWorldPosition(s[1]);
        if (long) s[1].lerp(s[0], -0.35);
        s[2] = 1;
        live.unshift(s);
      }
      for (const s of live) {
        s[2] -= dt * (on ? 3 : long ? 4 : 7);
      }
      while (live.length && (live.length > TN || live[live.length - 1][2] <= 0)) {
        free.push(live.pop());
      }
      const n = live.length;
      if (n < 2 || !shown) {
        mesh.visible = false;
        return;
      }
      for (let index = 0; index < TN; index++) {
        const s = live[Math.min(index, n - 1)];
        pos.set([s[0].x, s[0].y, s[0].z], index * 6);
        pos.set([s[1].x, s[1].y, s[1].z], index * 6 + 3);
        const a = index < n ? Math.max(0, s[2]) * (1 - index / TN) : 0;
        alpha[index * 2] = a * (long ? 0.2 : 0.1);
        alpha[index * 2 + 1] = a * (long ? 0.9 : 0.75);
      }
      mesh.visible = true;
      geo.attributes.position.needsUpdate = true;
      geo.attributes.a.needsUpdate = true;
    },
    dispose() {
      scene?.remove(mesh);
      const noAO = scene?.userData.noAO;
      if (noAO) {
        const i = noAO.indexOf(mesh);
        if (i >= 0) noAO.splice(i, 1);
      }
      geo.dispose();
    },
  };
}
