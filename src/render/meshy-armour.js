// Fits the armour sets (made for the code-built figure's joints, src/render/armour.js and
// tools/blender_armour.py) onto a Meshy skeleton. For every armour joint (head, torso, sh_n, el_p, …)
// it hangs an empty on the matching Meshy bone, placed and sized so that the empty's space matches
// the joint space the pieces were modelled in: same pivot, limb running down its -Y, facing +Z, and
// scaled to this body. Sizes come from the mesh itself (the vertices each bone moves), so the armour
// follows the model's real limb lengths and girths, clothes included.
import * as THREE from 'three';
// the covered-area marks (aZone), needed while meshy-hero.js hides the body under armour (HIDE_UNDER_ARMOUR)
const ZONES = true;

// the code-built figure's measurements the armour was modelled around (metres)
const HERO = {
  upperArm: 0.30, foreArm: 0.27, shin: 0.40, torsoH: 0.515, shoulderX: 0.205,
  girth: { upperArm: 0.064, foreArm: 0.05, shin: 0.068, hand: 0.042 },
  chestHalfW: 0.176, chestFront: 0.12, headH: 0.25, headW: 0.19, neckToHead: 0.15,
};
// a little larger than the body, so armour sits over the clothes instead of inside them
const COVER = { torso: 1.08, limb: 1.1, head: 1.06 };
// '_p' joints are on the figure's +x side, which is its left
const SIDES = [['n', 'Right'], ['p', 'Left']];

const V = () => new THREE.Vector3();

export function fitArmourJoints(root, body, debug) {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const bones = {}; body.traverse(o => { if (o.isBone) bones[o.name] = o; });
  const P = n => bones[n].getWorldPosition(V()).applyMatrix4(toRoot);

  // bind-pose vertices grouped by the bone that moves them most (every 2nd vertex is plenty)
  const verts = {}, skinned = [];
  body.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const pos = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight;
    // where skinning puts a vertex at rest: bone world × inverse bind × bind matrix (Meshy meshes are stored in centimetres)
    const M = o.skeleton.bones.map((b, k) => new THREE.Matrix4().multiplyMatrices(toRoot, b.matrixWorld).multiply(o.skeleton.boneInverses[k]).multiply(o.bindMatrix));
    skinned.push({ o, M });
    for (let i = 0; i < pos.count; i += 2) {
      let best = 0, bi = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > best) { best = w; bi = si.getComponent(i, k); } }
      const b = o.skeleton.bones[bi]; if (!b) continue;
      (verts[b.name] ||= []).push(V().fromBufferAttribute(pos, i).applyMatrix4(M[bi]));
    }
  });
  const pct = (arr, q) => { if (!arr.length) return 0; const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
  // typical distance of a bone's vertices from the line through its joint (the limb's radius)
  const girth = (names, o, dir, len) => {
    const r = [];
    for (const n of names) for (const v of verts[n] || []) { const d = v.clone().sub(o), t = d.dot(dir); if (t < len * 0.1 || t > len * 0.9) continue; r.push(d.addScaledVector(dir, -t).length()); }
    return pct(r, 0.7);
  };

  // frame from a pivot, an up axis (+Y) and a forward hint (+Z)
  const frame = (o, y, s) => {
    y = y.clone().normalize(); const z = new THREE.Vector3(0, 0, 1).addScaledVector(y, -y.z).normalize(), x = V().crossVectors(y, z).normalize();
    return new THREE.Matrix4().makeBasis(x, y, z).scale(new THREE.Vector3(...s)).setPosition(o);
  };
  // an empty on `bone` whose space is the frame above
  const mount = (boneName, mat, name) => {
    const b = bones[boneName], e = new THREE.Object3D(); e.name = 'armour_' + name;
    const local = new THREE.Matrix4().multiplyMatrices(new THREE.Matrix4().multiplyMatrices(toRoot, b.matrixWorld).invert(), mat);
    local.decompose(e.position, e.quaternion, e.scale); b.add(e); return e;
  };
  const clampS = (v, lo = 0.75, hi = 1.6) => THREE.MathUtils.clamp(v || 1, lo, hi);

  const J = {}, arms = [], legs = [];
  const hips = P('Hips'), neck = P('neck'), up = neck.clone().sub(hips).normalize();

  // ---- torso (pivot at the hips like the figure's), on the middle of the spine
  const sh = { n: P('RightArm'), p: P('LeftArm') };
  const torsoH = sh.p.clone().add(sh.n).multiplyScalar(0.5).sub(hips).dot(up);
  // the chest: every vertex the spine and collar bones move, between the waist and the shoulders
  const shY = (sh.p.y + sh.n.y) / 2;
  const chest = ['Spine', 'Spine01', 'Spine02', 'LeftShoulder', 'RightShoulder'].flatMap(n => verts[n] || []).filter(v => v.y > hips.y + 0.12 && v.y < shY);
  const halfW = pct(chest.map(v => Math.abs(v.x - hips.x)), 0.9);
  // depth: whichever is deeper, chest or back (the 85th percentile keeps the quiver out of it)
  const depth = Math.max(pct(chest.map(v => v.z - hips.z), 0.9), pct(chest.map(v => hips.z - v.z), 0.85));
  const ts = [clampS(halfW / HERO.chestHalfW) * COVER.torso, clampS(torsoH / HERO.torsoH), clampS(depth / HERO.chestFront) * COVER.torso];
  J.torso = mount('Spine01', frame(hips, up, ts), 'torso');
  for (const k of ['skirt_f', 'skirt_b']) J[k] = mount('Hips', frame(hips.clone().addScaledVector(up, 0.02 * ts[1]), up, ts), k);

  // ---- head: the figure's neck joint sits 0.15 below the head centre; armour.js hangs mail on head.parent
  const hv = verts.Head || [];
  const hb = new THREE.Box3().setFromPoints(hv.length ? hv : [P('Head')]), hc = hb.getCenter(V()), hsz = hb.getSize(V());
  const hs = clampS((hsz.y / HERO.headH + hsz.x / HERO.headW) / 2) * COVER.head;
  const headUp = P('head_end').sub(P('Head')).normalize();
  const neckJ = mount('Head', frame(hc.clone().addScaledVector(headUp, -HERO.neckToHead * hs), headUp, [hs, hs, hs]), 'neck');
  J.head = new THREE.Object3D(); J.head.position.y = HERO.neckToHead; neckJ.add(J.head);

  // ---- arms and legs
  for (const [s, side] of SIDES) {
    const A = P(side + 'Arm'), E = P(side + 'ForeArm'), W = P(side + 'Hand');
    const ua = A.clone().sub(E), fa = E.clone().sub(W), ual = ua.length(), fal = fa.length();
    const uaD = ua.clone().normalize().negate(), faD = fa.clone().normalize().negate();
    const gU = clampS(girth([side + 'Arm'], A, uaD, ual) / HERO.girth.upperArm, 0.75, 1.05);   // shoulder pieces: pauldrons get bulky fast
    const gF = clampS(girth([side + 'ForeArm'], E, faD, fal) / HERO.girth.foreArm) * COVER.limb;
    J['sh_' + s] = mount(side + 'Arm', frame(A, ua, [gU, ual / HERO.upperArm, gU]), 'sh_' + s);
    J['el_' + s] = mount(side + 'ForeArm', frame(E, fa, [gF, fal / HERO.foreArm, gF]), 'el_' + s);
    const hg = clampS(gF * 0.95);
    J['hand_' + s] = mount(side + 'Hand', frame(W.clone().addScaledVector(faD, 0.02), fa, [hg, hg, hg]), 'hand_' + s);
    arms.push({ sh: J['sh_' + s], el: J['el_' + s], hand: J['hand_' + s] });

    const K = P(side + 'Leg'), F = P(side + 'Foot'), shin = K.clone().sub(F), sl = shin.length(), sD = shin.clone().normalize().negate();
    const gS = clampS(girth([side + 'Leg'], K, sD, sl) / HERO.girth.shin) * COVER.limb;
    J['knee_' + s] = mount(side + 'Leg', frame(K, shin, [gS, sl / HERO.shin, gS]), 'knee_' + s);
    J['ankle_' + s] = mount(side + 'Foot', frame(F, shin, [gS, gS, gS]), 'ankle_' + s);
    legs.push({ knee: J['knee_' + s], ankle: null }); // code-built stand-in boots hang their feet off the knee (the ankle empty lives in bone space)
  }
  if (debug) debug.fit = { verts, hc, hsz, ts };

  // ---- what the archer's own armour covers: a `aZone` value per body vertex (1 chest and back under a vest,
  // 2 hair under a cap, 3 lower legs and feet under boots), so the body can stop drawing there while the piece is worn and nothing pokes through.
  // Arms, belt pouches and the quiver are left out.
  const backD = pct(chest.map(v => hips.z - v.z), 0.85), shX = (sh.p.x - sh.n.x) / 2;
  // the chest is found by area (whatever bone moves it: the jerkin and its straps hang off several), minus the arms
  const ARMS = /(Arm|ForeArm|Hand)$/, HAIR = new Set(['Head', 'head_end', 'headfront']);
  const hairY = hb.max.y - hsz.y * 0.42, vv = V(), LEGS = /^(Left|Right)(Leg|Foot|ToeBase)$/, kneeY = (P('LeftLeg').y + P('RightLeg').y) / 2;
  if (ZONES) for (const { o, M } of skinned) {
    const g = o.geometry; if (g.attributes.aZone) continue;   // shared by every archer: work it out once
    const pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, zone = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      let best = 0, bi = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > best) { best = w; bi = si.getComponent(i, k); } }
      const name = o.skeleton.bones[bi]?.name; if (!name) continue;
      vv.fromBufferAttribute(pos, i).applyMatrix4(M[bi]);
      if (!ARMS.test(name) && vv.y > hips.y + 0.04 && vv.y < neck.y - 0.01 && Math.abs(vv.x - hips.x) < shX * 0.95 && hips.z - vv.z < backD + 0.02) zone[i] = 1;
      else if (HAIR.has(name) && vv.y > hairY) zone[i] = 2;
      else if (LEGS.test(name) && vv.y < kneeY - 0.1) zone[i] = 3;   // well inside the boot's cuff
    }
    g.setAttribute('aZone', new THREE.BufferAttribute(zone, 1));
  }

  // ---- the archer's own armour (public/models/archer, tools/blender_archer_armour.py): pieces fitted onto this
  // body in Blender and skinned to its skeleton. Each skinned mesh is rebound to the live archer's bones by name,
  // so it bends with him exactly like his own clothes.
  const wear = (slot, scene) => {
    const added = [];
    scene.traverse(src => {
      if (!src.isSkinnedMesh) return;
      const bs = src.skeleton.bones.map(b => bones[b.name]); if (bs.some(b => !b)) return;
      const m = new THREE.SkinnedMesh(src.geometry, src.material); m.name = 'archer_' + slot;
      m.bind(new THREE.Skeleton(bs, src.skeleton.boneInverses.map(x => x.clone())), src.bindMatrix.clone());
      m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
      body.add(m); added.push(m);
    });
    return added;
  };
  return { joints: J, head: J.head, torso: J.torso, arms, legs, wear };
}
