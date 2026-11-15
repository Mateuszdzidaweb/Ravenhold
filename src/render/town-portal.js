// Town portals in the world (13 Nov 2026; the server side is "Town portal" in shared/sim.js).
// Each open portal has two ends: one on the town square and one where its owner cast it. Each end is a standing oval
// of swirling blue light with a bright rim and a glow on the ground, turned to face the camera.
// Cheap: one shared geometry and material per part for every portal (the swirl is a shader on a single quad, its time
// a shared uniform), no lights, no textures, nothing allocated per frame. Transparent parts are kept out of the AO pass.
import * as THREE from 'three';

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// a spiral of light inside an oval: polar bands that turn with time, brighter towards the rim, a white heart
const SWIRL = `uniform float uTime; uniform vec3 uCol; varying vec2 vUv;
void main(){ vec2 p = (vUv - 0.5) * 2.0; float r = length(p); if (r > 1.0) discard;
  float a = atan(p.y, p.x), t = uTime;
  float s = 0.5 + 0.5 * sin(a * 3.0 + r * 9.0 - t * 4.0), s2 = 0.5 + 0.5 * sin(a * 5.0 - r * 14.0 + t * 2.6);
  float edge = smoothstep(1.0, 0.82, r), core = smoothstep(0.55, 0.0, r);
  vec3 c = uCol * (0.12 + 0.75 * s * s2 + 0.9 * smoothstep(0.62, 0.96, r)) + vec3(0.55, 0.75, 1.0) * core * 0.35;
  gl_FragColor = vec4(c * edge * 0.8, 1.0); }`;
const GLOW = `uniform vec3 uCol; uniform float uTime; varying vec2 vUv;
void main(){ float r = length(vUv - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - r), 2.2) * (0.85 + 0.15 * sin(uTime * 3.0)); if (a < 0.004) discard; gl_FragColor = vec4(uCol * a, 1.0); }`;

export function makeTownPortals(scene, uTime) {
  const mine = new THREE.Color(0x2a7cff), other = new THREE.Color(0x7a5aff), gold = new THREE.Color(0x9a5a12);   // (dim: it's drawn additively and bloomed, so a bright gold went white)   // gold: a dungeon's way out after its boss
  const disc = new THREE.PlaneGeometry(1, 1), ring = new THREE.TorusGeometry(0.5, 0.035, 6, 48), ground = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const mats = {};
  const matsFor = own => mats[own] ||= {
    swirl: new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: SWIRL, uniforms: { uTime, uCol: { value: (own === 'dg' ? gold : own ? mine : other).clone() } }, side: THREE.DoubleSide, ...add }),
    glow: new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: GLOW, uniforms: { uTime, uCol: { value: (own === 'dg' ? gold : own ? mine : other).clone().multiplyScalar(0.4) } }, ...add }),
    rim: new THREE.MeshBasicMaterial({ color: own === 'dg' ? new THREE.Color(0xffe2a0) : own ? new THREE.Color(0xbfe0ff) : new THREE.Color(0xd8c8ff) }),
  };
  const pickMat = new THREE.MeshBasicMaterial({ visible: false }), pickGeo = new THREE.BoxGeometry(1.8, 2.8, 1.2);
  const views = new Map(), noAO = (scene.userData.noAO ||= []);

  function build(own) {
    const M = matsFor(own), g = new THREE.Group(), stand = new THREE.Group(); g.add(stand);
    const d = new THREE.Mesh(disc, M.swirl); d.scale.set(1.5, 2.8, 1); d.position.y = 1.55; d.renderOrder = 3; stand.add(d);
    const r = new THREE.Mesh(ring, M.rim); r.scale.set(1.5, 2.8, 1.5); r.position.y = 1.55; stand.add(r);
    const gl = new THREE.Mesh(ground, M.glow); gl.scale.setScalar(4.2); gl.position.y = 0.05; gl.renderOrder = 2; g.add(gl);
    const pick = new THREE.Mesh(pickGeo, pickMat); pick.position.y = 1.4; g.add(pick);
    noAO.push(d, gl);
    return { g, stand, pick, d, gl };
  }
  function drop(k) { const v = views.get(k); if (!v) return; scene.remove(v.g); for (const m of [v.d, v.gl]) { const i = noAO.indexOf(m); if (i >= 0) noAO.splice(i, 1); } views.delete(k); }

  return {
    // from each snapshot: [owner id, owner name, zone, x, z, 1 if the town end]; only the ends in your zone are drawn
    sync(list, myZone, myId) {
      const seen = new Set();
      for (const [owner, name, zone, x, z, home, dg] of list || []) {   // dg: a dungeon's way out (gold), not a town portal
        if (zone !== myZone) continue;
        const k = owner + (dg ? ':dg' : home ? ':home' : ':far'); seen.add(k);
        let v = views.get(k);
        if (!v) { v = build(dg ? 'dg' : owner === myId); v.owner = owner; v.name = name; v.home = !!home; v.dg = !!dg; v.pick.userData.tp = v; views.set(k, v); scene.add(v.g); v.born = performance.now(); }
        v.g.position.set(x, 0, z); v.x = x; v.z = z;
      }
      for (const k of [...views.keys()]) if (!seen.has(k)) drop(k);
    },
    // every frame: face the camera and grow open over the first half second
    update(camera) {
      if (!views.size) return;
      const now = performance.now();
      for (const v of views.values()) {
        v.stand.rotation.y = Math.atan2(camera.position.x - v.x, camera.position.z - v.z);
        const k = Math.min(1, (now - v.born) / 500); v.stand.scale.setScalar(k * (2 - k)); v.gl.scale.setScalar(4.2 * k);
      }
    },
    pickMeshes() { const out = []; for (const v of views.values()) out.push(v.pick); return out; },
    mine(myId) { for (const v of views.values()) if (v.owner === myId && v.home) return v; return null; },
    get size() { return views.size; },
  };
}
