// The Hollow Deep's inside (moved out of src/render/cave.js 17 Nov 2026): the floor, the walls and the furnishings of any
// dungeon with the 'cave' theme. Loaded only when someone first goes into one (src/main.js ensureDungeon); the cave mouth
// on the main map stays in cave.js.
import * as THREE from 'three';
import { CAVE } from '../../../shared/dungeon.js';
import { propInstance } from '../models.js';
import { R, TAU, ROCK, rockMat, rocks, chunkedRocks, many, lightPools } from '../cave.js';

// ---------------------------------------------------------------- the cave
// the cave's open shape drawn on a canvas: rooms grown or shrunk by `grow` metres, tunnels widened by 2×grow
function shape(D, g, P, S, grow, style) {
  g.fillStyle = style; g.strokeStyle = style; g.lineCap = 'round';
  for (const r of D.rooms) { const [x, y] = P(r.x, r.z); g.beginPath(); g.arc(x, y, Math.max(0.5, r.r + grow) * S, 0, TAU); g.fill(); }
  for (const t of D.tunnels) { const [x1, y1] = P(t.x1, t.z1), [x2, y2] = P(t.x2, t.z2); g.lineWidth = Math.max(0.5, t.w + 2 * grow) * S; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
}
// the floor: darker towards the walls (as if the light can't reach there), lighter in the middle of each chamber, with
// grit, cracks, damp and moss. Drawn sharp, blurred once (PERFORMANCE.md: never filter many shapes)
function floorTexture(D) {
  const B = D.bounds, S = 5, W = Math.round((B.maxX - B.minX) * S), H = Math.round((B.maxZ - B.minZ) * S);
  const a = document.createElement('canvas'); a.width = W; a.height = H; const g = a.getContext('2d'), P = (x, z) => [(x - B.minX) * S, (z - B.minZ) * S];
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  shape(D, g, P, S, 1.0, '#2a241e'); shape(D, g, P, S, -0.6, '#4a4036'); shape(D, g, P, S, -2.4, '#655748');
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 14000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,240,220,0.07)' : 'rgba(0,0,0,0.14)'; g.fillRect(Math.random() * W, Math.random() * H, R(1, 3.5), R(1, 3.5)); }
  for (let i = 0; i < 380; i++) { const x = Math.random() * W, y = Math.random() * H, r = R(6, 34), gr = g.createRadialGradient(x, y, 0, x, y, r), k = Math.random();
    gr.addColorStop(0, k < 0.55 ? 'rgba(8,6,5,0.38)' : k < 0.8 ? 'rgba(52,70,40,0.32)' : 'rgba(30,40,52,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }   // damp, moss, puddles
  g.strokeStyle = 'rgba(10,8,6,0.55)'; g.lineWidth = 1.2;
  for (let i = 0; i < 520; i++) { let x = Math.random() * W, y = Math.random() * H, ang = Math.random() * TAU; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { ang += R(-0.7, 0.7); x += Math.cos(ang) * R(4, 10); y += Math.sin(ang) * R(4, 10); g.lineTo(x, y); } g.stroke(); }   // cracks
  const b = document.createElement('canvas'); b.width = W; b.height = H; const bx = b.getContext('2d'); bx.filter = 'blur(4px)'; bx.drawImage(a, 0, 0);
  const t = new THREE.CanvasTexture(b); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const caveRockMat = hex => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95, flatShading: true });   // (a canvas rock texture rendered these black on instanced boulders; plain colour with per-rock tints reads well from above)

export function buildCave(out, D = CAVE) {
  const g = new THREE.Group(); g.name = D.key; const B = D.bounds, uTime = out.uTime || { value: 0 }, inCave = D.inside, room = id => D.rooms.find(r => r.id === id), Z = D.key;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(B.maxX - B.minX, B.maxZ - B.minZ).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: floorTexture(D), roughness: 1 }));
  floor.position.set((B.minX + B.maxX) / 2, 0, (B.minZ + B.maxZ) / 2); floor.receiveShadow = true; g.add(floor);
  // the walls: boulders all round the open space, two rows deep, taller further out (in chunks, so off-screen ones aren't drawn)
  const walls = [];
  for (let x = B.minX; x <= B.maxX; x += 1.3) for (let z = B.minZ; z <= B.maxZ; z += 1.3) {
    const px = x + R(-0.4, 0.4), pz = z + R(-0.4, 0.4);
    if (inCave(px, pz, -0.85)) continue;   // open space, and a margin so the rocks don't bulge over where you can walk
    if (inCave(px, pz, -2.3)) walls.push({ x: px, y: R(0.4, 0.9), z: pz, sx: R(0.75, 1.15), sy: R(1.1, 1.9), sz: R(0.75, 1.15), ry: R(0, TAU) });
    else if (inCave(px, pz, -4.2) && Math.random() < 0.75) walls.push({ x: px, y: R(1.2, 2.2), z: pz, sx: R(1.3, 2.0), sy: R(2.0, 3.4), sz: R(1.3, 2.0), ry: R(0, TAU) });
  }
  chunkedRocks(walls, caveRockMat(0x6e655c), g);
  // stalagmites and fallen rocks inside the chambers, kept off the middle so they don't block fights
  const stal = [], small = [];
  for (const r of D.rooms) {
    if (r.id === 'mouth' || r.id === 'lake') continue;
    for (let i = 0; i < Math.round(r.r * 0.9); i++) { const a = R(0, TAU), d = r.r * R(0.72, 0.92), x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d; if (!inCave(x, z, 0.4)) continue;
      stal.push({ x, z, sx: R(0.25, 0.45), sy: R(0.8, 2.2), sz: R(0.25, 0.45), rx: R(-0.1, 0.1), ry: R(0, TAU), rz: R(-0.1, 0.1) }); }
    for (let i = 0; i < Math.round(r.r * 1.4); i++) { const a = R(0, TAU), d = r.r * R(0.3, 0.95), x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d; if (!inCave(x, z, 0.3)) continue;
      small.push({ x, y: 0.08, z, sx: R(0.12, 0.35), sy: R(0.08, 0.2), sz: R(0.12, 0.35), ry: R(0, TAU) }); }
  }
  g.add(many(new THREE.ConeGeometry(1, 1, 7, 2).translate(0, 0.5, 0), caveRockMat(0x7a7064), stal));
  g.add(rocks(small, caveRockMat(0x6e665c)));
  const pools = [];   // light on the floor, filled in as things are placed
  // glowing crystals: two clusters against the wall of every chamber (blue and violet); their light is the bloom and a pool
  const cry = [], cols = [];
  D.rooms.forEach((r, i) => { for (let k = 0; k < 2; k++) { const a = i * 2.3 + k * 2.9, d = r.r * 0.86, cx = r.x + Math.cos(a) * d, cz = r.z + Math.sin(a) * d; if (!inCave(cx, cz, 0.2)) continue;
    const col = (i + k) % 2 ? 0xb07aff : 0x6ad0ff; pools.push({ x: cx, z: cz, r: 3.2, col: new THREE.Color(col).multiplyScalar(0.2).toArray(), flick: 0 });
    for (let n = 0; n < 5; n++) { cry.push({ x: cx + R(-0.6, 0.6), z: cz + R(-0.6, 0.6), s: R(0.4, 1.1), rx: R(-0.5, 0.5), ry: R(0, TAU), rz: R(-0.5, 0.5) }); cols.push(col); } } });
  { const m = many(new THREE.OctahedronGeometry(0.5, 0).scale(0.35, 1.6, 0.35).translate(0, 0.6, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), cry, false), c = new THREE.Color();
    cols.forEach((col, i) => m.setColorAt(i, c.set(col).multiplyScalar(1.5))); g.add(m); }
  // torches: beside the far end of every tunnel, against its wall
  const torches = D.tunnels.map(t => { const dx = t.x2 - t.x1, dz = t.z2 - t.z1, L = Math.hypot(dx, dz), side = t.w / 2 - 0.35; return [t.x2 - dx / L * 1.2 - dz / L * side, t.z2 - dz / L * 1.2 + dx / L * side]; });
  const fire = (x, z, y, rate, scale, pool = 5.5) => { out.emitters.push({ type: 'fire', zone: Z, pos: new THREE.Vector3(x, y, z), rate, scale }); pools.push({ x, z, r: pool, col: [0.3, 0.14, 0.04], flick: 1 }); };
  for (const [x, z] of torches) fire(x, z, 1.65, 22, 0.5, 4.8);
  g.add(many(new THREE.CylinderGeometry(0.05, 0.07, 1.6, 6).translate(0, 0.8, 0), new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.9 }), torches.map(([x, z]) => ({ x, z }))));
  const props = { wood: [], stone: [], bone: [], skull: [], cloth: [] };   // collected, then drawn as one instanced mesh each
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4a3220, roughness: 0.85 }), stoneMat = caveRockMat(0x5a524a);
  // ---- the shrine: the cultists' altar with candles and a purple rune on the floor (red rings mean the boss is about to hit)
  const sh = room('shrine');
  if (sh) {
  props.stone.push({ x: sh.x + 2, y: 0.45, z: sh.z - 4, sx: 2.2, sy: 0.9, sz: 1.1 });
  for (let i = 0; i < 5; i++) out.emitters.push({ type: 'fire', zone: Z, pos: new THREE.Vector3(sh.x + 1.2 + i * 0.4, 1.0, sh.z - 4 + R(-0.3, 0.3)), rate: 6, scale: 0.18 });
  pools.push({ x: sh.x + 2, z: sh.z - 4, r: 3.5, col: [0.24, 0.12, 0.035], flick: 1 });
  const rune = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.45, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7a3aa8).multiplyScalar(1.2), transparent: true, opacity: 0.35, depthWrite: false }));
  rune.position.set(sh.x, 0.05, sh.z); g.add(rune);
  }
  // ---- the catacomb: stone coffins along the wall, skulls and bones
  const ca = room('catacomb');
  if (ca) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3, x = ca.x + Math.cos(a) * ca.r * 0.78, z = ca.z + Math.sin(a) * ca.r * 0.78; props.stone.push({ x, y: 0.35, z, sx: 0.9, sy: 0.7, sz: 2.1, ry: -a + Math.PI / 2 }); }
  if (ca) for (let i = 0; i < 26; i++) { const a = R(0, TAU), d = R(1, ca.r * 0.8); props.skull.push({ x: ca.x + Math.cos(a) * d, y: 0.1, z: ca.z + Math.sin(a) * d, s: R(0.8, 1.1), ry: R(0, TAU) }); }
  // ---- the mine: rails through it and the tunnels either side, timber props on the walls, a cart, lanterns
  const mi = room('mine'), rail = [];
  const railPath = !mi ? [] : D.tunnels.filter(t => Math.hypot(t.x1 - mi.x, t.z1 - mi.z) < mi.r + 3 || Math.hypot(t.x2 - mi.x, t.z2 - mi.z) < mi.r + 3);   // the tunnels either side of the mine
  for (const t of railPath) { const dx = t.x2 - t.x1, dz = t.z2 - t.z1, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
    for (let k = 0; k <= L; k += 0.9) { const x = t.x1 + ux * k, z = t.z1 + uz * k; props.wood.push({ x, y: 0.03, z, sx: 1.3, sy: 0.06, sz: 0.2, ry: Math.atan2(ux, uz) + Math.PI / 2 }); }   // sleepers
    for (const s of [-0.45, 0.45]) rail.push({ x: (t.x1 + t.x2) / 2 - uz * s, y: 0.08, z: (t.z1 + t.z2) / 2 + ux * s, sx: 0.06, sy: 0.05, sz: L, ry: Math.atan2(ux, uz) });
    for (let k = 1.5; k < L - 1; k += 3.2) for (const s of [-1, 1]) { const off = (t.w / 2 - 0.2) * s; props.wood.push({ x: t.x1 + ux * k - uz * off, y: 1.2, z: t.z1 + uz * k + ux * off, sx: 0.22, sy: 2.4, sz: 0.22 }); } }   // props
  g.add(many(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x6a6460, roughness: 0.4, metalness: 0.8 }), rail, false));
  if (mi) props.wood.push({ x: mi.x + 2, y: 0.55, z: mi.z - 1, sx: 1.2, sy: 0.8, sz: 1.8, ry: 0.4 });   // the cart
  if (mi) for (const a of [0.8, 2.6, 4.4]) fire(mi.x + Math.cos(a) * mi.r * 0.8, mi.z + Math.sin(a) * mi.r * 0.8, 1.4, 10, 0.3, 3.5);
  // ---- the lake: a flooded chamber you wade through
  const lk = room('lake');
  if (lk) {
  const water = new THREE.Mesh(new THREE.CircleGeometry(lk.r * 0.85, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0c2228, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.82, depthWrite: false }));   // dark, glossy still water
  water.position.set(lk.x, 0.06, lk.z); water.renderOrder = 1; g.add(water);
  for (let i = 0; i < 8; i++) { const a = R(0, TAU), d = R(2, lk.r * 0.7); props.stone.push({ x: lk.x + Math.cos(a) * d, y: 0.1, z: lk.z + Math.sin(a) * d, sx: R(0.4, 0.8), sy: R(0.3, 0.6), sz: R(0.4, 0.8), ry: R(0, TAU) }); }
  }
  // ---- the grotto: glowing mushrooms in clumps, and drifting spores
  const gr = room('grotto'), stems = [], caps = [];
  if (gr) for (let c = 0; c < 9; c++) { const a = R(0, TAU), d = R(gr.r * 0.4, gr.r * 0.9), cx = gr.x + Math.cos(a) * d, cz = gr.z + Math.sin(a) * d; if (!inCave(cx, cz, 0.4)) continue;
    pools.push({ x: cx, z: cz, r: 2.6, col: [0.04, 0.18, 0.15], flick: 0 });
    for (let n = 0; n < 6; n++) { const x = cx + R(-0.7, 0.7), z = cz + R(-0.7, 0.7), h = R(0.25, 0.9); stems.push({ x, z, sx: 0.06 + h * 0.06, sy: h, sz: 0.06 + h * 0.06 }); caps.push({ x, y: h, z, sx: 0.18 + h * 0.3, sy: 0.12 + h * 0.12, sz: 0.18 + h * 0.3 }); } }
  g.add(many(new THREE.CylinderGeometry(1, 1.2, 1, 6).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xc8c0b0, roughness: 0.8 }), stems, false));
  g.add(many(new THREE.SphereGeometry(1, 10, 6, 0, TAU, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x2aa890).multiplyScalar(0.85) }), caps, false));
  if (gr) out.emitters.push({ type: 'wisps', zone: Z, pos: new THREE.Vector3(gr.x, 0, gr.z), rate: 3 });
  // ---- the forge: the cultists' fire pit ringed with stones, anvils, banners on the walls
  const fo = room('forge');
  if (fo) {
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; props.stone.push({ x: fo.x + Math.cos(a) * 1.6, y: 0.2, z: fo.z + Math.sin(a) * 1.6, sx: 0.45, sy: 0.4, sz: 0.45, ry: a }); }
  for (let i = 0; i < 3; i++) out.emitters.push({ type: 'fire', zone: Z, pos: new THREE.Vector3(fo.x + R(-0.4, 0.4), 0.25, fo.z + R(-0.4, 0.4)), rate: 30, scale: 1.0 });
  pools.push({ x: fo.x, z: fo.z, r: 8, col: [0.42, 0.17, 0.04], flick: 1 });
  for (const a of [1.2, 3.9]) props.stone.push({ x: fo.x + Math.cos(a) * 5, y: 0.45, z: fo.z + Math.sin(a) * 5, sx: 0.6, sy: 0.9, sz: 1.2, ry: a });   // anvils
  }
  for (const [rid, n] of [['forge', 4], ['shrine', 3], ['hall', 2], ['gate', 2]]) { const r = room(rid); if (!r) continue;
    for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.6, x = r.x + Math.cos(a) * (r.r - 0.55), z = r.z + Math.sin(a) * (r.r - 0.55); if (!inCave(x, z, 0.1)) continue;
      props.cloth.push({ x, y: 1.5, z, sx: 0.9, sy: 2.2, sz: 0.04, ry: -a + Math.PI / 2 }); } }   // banners hung on the walls
  // ---- the throne: braziers round the arena, a gilded circle, the throne of rock and bones
  const th = room('throne');
  if (th) {
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.5, x = th.x + Math.cos(a) * th.r * 0.82, z = th.z + Math.sin(a) * th.r * 0.82;
    props.stone.push({ x, y: 0.5, z, sx: 0.5, sy: 1.0, sz: 0.5 }); fire(x, z, 1.15, 26, 0.65, 6.5); }
  for (const r of [th.r * 0.55, th.r * 0.6]) { const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.08, r, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xb08a3a).multiplyScalar(1.1), transparent: true, opacity: 0.45, depthWrite: false })); ring.position.set(th.x, 0.05, th.z); g.add(ring); }
  const thr = [];
  for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3; thr.push({ x: th.x + 9.5 + Math.cos(a) * 1.6, y: R(0.8, 1.6), z: th.z + Math.sin(a) * 2.4, sx: R(0.9, 1.3), sy: R(1.6, 2.6), sz: R(0.8, 1.1), ry: R(0, TAU) }); }
  g.add(rocks(thr, caveRockMat(0x4a4038)));
  }
  for (const rid of ['throne', 'ossuary', 'catacomb', 'den']) { const r = room(rid); if (!r) continue; const n = rid === 'throne' ? 50 : 18;
    for (let i = 0; i < n; i++) { const a = R(0, TAU), d = R(1.5, r.r * 0.88); props.bone.push({ x: r.x + Math.cos(a) * d, y: 0.04, z: r.z + Math.sin(a) * d, s: R(0.7, 1.4), ry: R(0, TAU) }); } }
  // draw the collected props, one instanced mesh each
  g.add(many(new THREE.BoxGeometry(1, 1, 1), woodMat, props.wood));
  g.add(many(new THREE.BoxGeometry(1, 1, 1), stoneMat, props.stone));
  g.add(many(new THREE.CylinderGeometry(0.035, 0.03, 0.55, 5).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc8bea8, roughness: 0.8 }), props.bone, false));
  g.add(many(new THREE.SphereGeometry(0.13, 8, 6).scale(1, 0.85, 1.15), new THREE.MeshStandardMaterial({ color: 0xd8ceb8, roughness: 0.7 }), props.skull, false));
  g.add(many(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x5a1418, roughness: 0.9, side: THREE.DoubleSide }), props.cloth, false));
  // the way out: daylight falling in at the mouth
  const E = D.exit;
  pools.push({ x: E.x + 1, z: E.z, r: 5, col: [0.3, 0.29, 0.24], flick: 0 });
  g.add(lightPools(pools, uTime));
  const glow = new THREE.Mesh(new THREE.CircleGeometry(1.4, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0x000000, transparent: true, opacity: 0.4 })); glow.position.set(E.x, 0.06, E.z); g.add(glow);
  const pick = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3), new THREE.MeshBasicMaterial({ visible: false })); pick.position.set(E.x, 1.5, E.z); g.add(pick);
  out.pickables.push({ mesh: pick, kind: 'portal', id: `${D.key}-out`, label: `Leave ${D.key === 'cave' ? 'the cave' : D.name}`, glow });
  // see-through overlays (light pools, water, rune rings, the exit's glow) must stay out of the ambient-occlusion pass,
  // or it treats them as solid floor and darkens everything round them
  g.traverse(o => { if (o.isMesh && o.material?.transparent) (out.noAO ||= []).push(o); });
  g.visible = false;
  return g;
}
