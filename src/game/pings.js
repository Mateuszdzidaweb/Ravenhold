// Map pings (docs/design/social.md). Alt-click the ground or the world map: a beam of light and a ring stand there for
// PING.life seconds, for you and your party (the server sends it to the members in your zone: server/parties.js). The
// minimap and the world map draw the same pings from `pings`. Cheap: at most PING.max markers, made once and reused;
// nothing runs while none is showing.
import * as THREE from 'three';

export const PING = { life: 6, max: 4 };
// { x, z, zone, name, own, t0 } (t0: performance.now in ms), newest last
export const pings = [];

let scene = null;
let pool = null;
let beamGeo = null;
let ringGeo = null;

function make() {
  beamGeo ||= new THREE.CylinderGeometry(0.1, 0.24, 7, 10, 1, true).translate(0, 3.5, 0);
  ringGeo ||= new THREE.RingGeometry(0.7, 0.95, 40).rotateX(-Math.PI / 2);
  const mat = () =>
    new THREE.MeshBasicMaterial({
      color: 0xffc040,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  const group = new THREE.Group();
  const beam = new THREE.Mesh(beamGeo, mat());
  const ring = new THREE.Mesh(ringGeo, mat());
  ring.position.y = 0.06;
  group.add(beam, ring);
  group.visible = false;
  scene.add(group);
  return { g: group, beam, ring, p: null };
}

export function initPings(sc) {
  scene = sc;
}

// a ping at (x, z) in your zone; name: who (your own when you made it)
export function addPing(x, z, zone, name, own) {
  pings.push({ x, z, zone, name, own, t0: performance.now() });
  while (pings.length > PING.max) {
    pings.shift();
  }
  if (!scene) return;
  pool ||= Array.from({ length: PING.max }, make);
  const m = pool.find(q => !q.p) || pool.reduce((a, b) => (a.p.t0 < b.p.t0 ? a : b));
  m.p = pings[pings.length - 1];
  m.g.position.set(x, 0, z);
  m.g.visible = true;
}

// every frame: fade the markers out (only those showing), drop old pings; zone: yours now (another zone's don't show)
export function tickPings(zone) {
  if (!pings.length && !pool?.some(m => m.p)) return;
  const now = performance.now();
  while (pings.length && now - pings[0].t0 > PING.life * 1000) {
    pings.shift();
  }
  for (const m of pool || []) {
    if (!m.p) continue;
    const a = (now - m.p.t0) / 1000;
    if (a > PING.life || !pings.includes(m.p)) {
      m.p = null;
      m.g.visible = false;
      continue;
    }
    m.g.visible = m.p.zone === zone;
    const f = Math.min(1, a * 4) * Math.min(1, (PING.life - a) / 1.5);
    m.beam.material.opacity = 0.38 * f;
    m.ring.material.opacity = 0.65 * f;
    const s = 1 + 0.3 * Math.sin(a * 6);
    m.ring.scale.set(s, 1, s);
  }
}
