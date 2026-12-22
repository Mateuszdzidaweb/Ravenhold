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
  upperArm: 0.3,
  foreArm: 0.27,
  shin: 0.4,
  torsoH: 0.515,
  shoulderX: 0.205,
  girth: { upperArm: 0.064, foreArm: 0.05, shin: 0.068, hand: 0.042 },
  chestHalfW: 0.176,
  chestFront: 0.12,
  headH: 0.25,
  headW: 0.19,
  neckToHead: 0.15,
};

// a little larger than the body, so armour sits over the clothes instead of inside them
const COVER = { torso: 1.08, limb: 1.1, head: 1.06 };

// '_p' joints are on the figure's +x side, which is its left
const SIDES = [
  ['n', 'Right'],
  ['p', 'Left'],
];

const V = () => new THREE.Vector3();

// What full armour covers, per body vertex (`aCover`): x the sleeves, shoulders and collar (dyed black under the
// plates), y the hips and thighs with the tunic's skirt and pouches, z the hands and wrists, w his own trousers below
// the tunic's hem (these stop drawing).
// `at` holds the joints' places; the quiver belongs to none of them.
const SLEEVE_RADIUS = 0.115;
const HAND_BONES = /Hand$/;
const HIP_BONES = /(Hips|UpLeg)$/;
const ARM_BONES = /(Arm|ForeArm|Hand)$/;
const limb = new THREE.Line3();
const nearest = new THREE.Vector3();

function distanceToLimb(point, from, to) {
  limb.set(from, to).closestPointToPoint(point, true, nearest);
  return nearest.distanceTo(point);
}

function coverOf(point, boneName, at) {
  const side = point.x > at.hips.x ? 'Left' : 'Right';
  const { shoulder, elbow, wrist } = at[side];
  const alongForearm = nearestShare(point, elbow, wrist);
  const fromForearm = distanceToLimb(point, elbow, wrist);
  const onForearm = ARM_BONES.test(boneName) && fromForearm < SLEEVE_RADIUS;
  if (HAND_BONES.test(boneName) || (onForearm && alongForearm > 0.42)) return [0, 0, 1, 0];
  const onArm =
    ARM_BONES.test(boneName) && Math.min(fromForearm, distanceToLimb(point, shoulder, elbow)) < SLEEVE_RADIUS;
  if (onArm) return [1, 0, 0, 0];
  const behind = at.hips.z - point.z > at.backDepth + 0.02;
  const pouch = point.y > at.kneeY && point.y < at.hips.y + 0.2 && Math.abs(point.x - at.hips.x) > at.shoulderX * 0.8;
  const low = point.y < at.hips.y + 0.05 || HIP_BONES.test(boneName);
  if (pouch || (low && point.y > at.kneeY - 0.1 && !ARM_BONES.test(boneName))) {
    return [0, 1, 0, +(point.y < at.hips.y - 0.29)];
  }
  const collar = point.y > at.neckY - 0.05 && Math.abs(point.x - at.hips.x) < at.shoulderX * 0.6;
  if ((!behind || collar) && point.y > at.hips.y && point.y < at.neckY + 0.1) return [1, 0, 0, 0];
  return [0, 0, 0, 0];
}

function nearestShare(point, from, to) {
  return limb.set(from, to).closestPointToPointParameter(point, true);
}

export function fitArmourJoints(root, body, debug) {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const bones = {};
  body.traverse(part => {
    if (part.isBone) bones[part.name] = part;
  });
  const P = n => bones[n].getWorldPosition(V()).applyMatrix4(toRoot);

  // bind-pose vertices grouped by the bone that moves them most (every 2nd vertex is plenty)
  const verts = {};
  const skinned = [];
  body.traverse(part => {
    if (!part.isSkinnedMesh) return;
    const pos = part.geometry.attributes.position;
    const skinIndex = part.geometry.attributes.skinIndex;
    const skinWeight = part.geometry.attributes.skinWeight;
    // where skinning puts a vertex at rest: bone world × inverse bind × bind matrix (Meshy meshes are stored in
    // centimetres)
    const M = part.skeleton.bones.map((bone, index) =>
      new THREE.Matrix4()
        .multiplyMatrices(toRoot, bone.matrixWorld)
        .multiply(part.skeleton.boneInverses[index])
        .multiply(part.bindMatrix),
    );
    skinned.push({ o: part, M });
    for (let index = 0; index < pos.count; index += 2) {
      let best = 0;
      let bi = -1;
      for (let k = 0; k < 4; k++) {
        const component = skinWeight.getComponent(index, k);
        if (component > best) {
          best = component;
          bi = skinIndex.getComponent(index, k);
        }
      }
      const bone = part.skeleton.bones[bi];
      if (!bone) continue;
      (verts[bone.name] ||= []).push(V().fromBufferAttribute(pos, index).applyMatrix4(M[bi]));
    }
  });
  const pct = (arr, q) => {
    if (!arr.length) return 0;
    const s = [...arr].sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.floor(q * s.length))];
  };
  // typical distance of a bone's vertices from the line through its joint (the limb's radius)
  const girth = (names, o, dir, len) => {
    const r = [];
    for (const name of names) {
      for (const v of verts[name] || []) {
        const d = v.clone().sub(o);
        const t = d.dot(dir);
        if (t < len * 0.1 || t > len * 0.9) continue;
        r.push(d.addScaledVector(dir, -t).length());
      }
    }
    return pct(r, 0.7);
  };

  // frame from a pivot, an up axis (+Y) and a forward hint (+Z)
  const frame = (o, y, s) => {
    y = y.clone().normalize();
    const z = new THREE.Vector3(0, 0, 1).addScaledVector(y, -y.z).normalize();
    const x = V().crossVectors(y, z).normalize();
    return new THREE.Matrix4()
      .makeBasis(x, y, z)
      .scale(new THREE.Vector3(...s))
      .setPosition(o);
  };
  // an empty on `bone` whose space is the frame above
  const mount = (boneName, mat, name) => {
    const bone = bones[boneName];
    const object = new THREE.Object3D();
    object.name = 'armour_' + name;
    const local = new THREE.Matrix4().multiplyMatrices(
      new THREE.Matrix4().multiplyMatrices(toRoot, bone.matrixWorld).invert(),
      mat,
    );
    local.decompose(object.position, object.quaternion, object.scale);
    bone.add(object);
    return object;
  };
  const clampS = (v, lo = 0.75, hi = 1.6) => THREE.MathUtils.clamp(v || 1, lo, hi);

  const J = {};
  const arms = [];
  const legs = [];
  const hips = P('Hips');
  const neck = P('neck');
  const up = neck.clone().sub(hips).normalize();

  // ---- torso (pivot at the hips like the figure's), on the middle of the spine
  const sh = { n: P('RightArm'), p: P('LeftArm') };
  const torsoH = sh.p.clone().add(sh.n).multiplyScalar(0.5).sub(hips).dot(up);
  // the chest: every vertex the spine and collar bones move, between the waist and the shoulders
  const shY = (sh.p.y + sh.n.y) / 2;
  const chest = ['Spine', 'Spine01', 'Spine02', 'LeftShoulder', 'RightShoulder']
    .flatMap(n => verts[n] || [])
    .filter(v => v.y > hips.y + 0.12 && v.y < shY);
  const halfW = pct(
    chest.map(v => Math.abs(v.x - hips.x)),
    0.9,
  );
  // depth: whichever is deeper, chest or back (the 85th percentile keeps the quiver out of it)
  const depth = Math.max(
    pct(
      chest.map(v => v.z - hips.z),
      0.9,
    ),
    pct(
      chest.map(v => hips.z - v.z),
      0.85,
    ),
  );
  const ts = [
    clampS(halfW / HERO.chestHalfW) * COVER.torso,
    clampS(torsoH / HERO.torsoH),
    clampS(depth / HERO.chestFront) * COVER.torso,
  ];
  J.torso = mount('Spine01', frame(hips, up, ts), 'torso');
  for (const k of ['skirt_f', 'skirt_b']) {
    J[k] = mount('Hips', frame(hips.clone().addScaledVector(up, 0.02 * ts[1]), up, ts), k);
  }

  // ---- head: the figure's neck joint sits 0.15 below the head centre; armour.js hangs mail on head.parent
  const hv = verts.Head || [];
  const hb = new THREE.Box3().setFromPoints(hv.length ? hv : [P('Head')]);
  const center = hb.getCenter(V());
  const hsz = hb.getSize(V());
  const hs = clampS((hsz.y / HERO.headH + hsz.x / HERO.headW) / 2) * COVER.head;
  const headUp = P('head_end').sub(P('Head')).normalize();
  const neckJ = mount(
    'Head',
    frame(center.clone().addScaledVector(headUp, -HERO.neckToHead * hs), headUp, [hs, hs, hs]),
    'neck',
  );
  J.head = new THREE.Object3D();
  J.head.position.y = HERO.neckToHead;
  neckJ.add(J.head);

  // ---- arms and legs
  for (const [s, side] of SIDES) {
    const A = P(side + 'Arm');
    const E = P(side + 'ForeArm');
    const W = P(side + 'Hand');
    const ua = A.clone().sub(E);
    const fa = E.clone().sub(W);
    const ual = ua.length();
    const fal = fa.length();
    const uaD = ua.clone().normalize().negate();
    const faD = fa.clone().normalize().negate();
    // shoulder pieces: pauldrons get bulky fast
    const gU = clampS(girth([side + 'Arm'], A, uaD, ual) / HERO.girth.upperArm, 0.75, 1.05);
    const gF = clampS(girth([side + 'ForeArm'], E, faD, fal) / HERO.girth.foreArm) * COVER.limb;
    J['sh_' + s] = mount(side + 'Arm', frame(A, ua, [gU, ual / HERO.upperArm, gU]), 'sh_' + s);
    J['el_' + s] = mount(side + 'ForeArm', frame(E, fa, [gF, fal / HERO.foreArm, gF]), 'el_' + s);
    const hg = clampS(gF * 0.95);
    J['hand_' + s] = mount(side + 'Hand', frame(W.clone().addScaledVector(faD, 0.02), fa, [hg, hg, hg]), 'hand_' + s);
    arms.push({ sh: J['sh_' + s], el: J['el_' + s], hand: J['hand_' + s] });

    const K = P(side + 'Leg');
    const F = P(side + 'Foot');
    const shin = K.clone().sub(F);
    const sl = shin.length();
    const sD = shin.clone().normalize().negate();
    const gS = clampS(girth([side + 'Leg'], K, sD, sl) / HERO.girth.shin) * COVER.limb;
    J['knee_' + s] = mount(side + 'Leg', frame(K, shin, [gS, sl / HERO.shin, gS]), 'knee_' + s);
    J['ankle_' + s] = mount(side + 'Foot', frame(F, shin, [gS, gS, gS]), 'ankle_' + s);
    // code-built stand-in boots hang their feet off the knee (the ankle empty lives in bone space)
    legs.push({ knee: J['knee_' + s], ankle: null });
  }
  if (debug) debug.fit = { verts, hc: center, hsz, ts };

  // ---- what the archer's own armour covers: a `aZone` value per body vertex (1 chest and back under a vest,
  // 2 hair under a cap, 3 lower legs and feet under boots), so the body can stop drawing there while the piece is worn
  // and nothing pokes through. Arms, belt pouches and the quiver are left out.
  const backD = pct(
    chest.map(v => hips.z - v.z),
    0.85,
  );
  const shX = (sh.p.x - sh.n.x) / 2;
  // the chest is found by area (whatever bone moves it: the jerkin and its straps hang off several), minus the arms
  const ARMS = /(Arm|ForeArm|Hand)$/;
  const HAIR = new Set(['Head', 'head_end', 'headfront']);
  const hairY = hb.max.y - hsz.y * 0.42;
  const vv = V();
  const LEGS = /^(Left|Right)(Leg|Foot|ToeBase)$/;
  const kneeY = (P('LeftLeg').y + P('RightLeg').y) / 2;
  const armPlaces = side => ({ shoulder: P(side + 'Arm'), elbow: P(side + 'ForeArm'), wrist: P(side + 'Hand') });
  const places = {
    hips,
    kneeY,
    neckY: neck.y,
    backDepth: backD,
    shoulderX: shX,
    Left: armPlaces('Left'),
    Right: armPlaces('Right'),
  };
  if (ZONES) {
    for (const { o, M } of skinned) {
      // shared by every archer: work it out once
      const geometry = o.geometry;
      if (geometry.attributes.aZone) continue;
      const pos = geometry.attributes.position;
      const skinIndex = geometry.attributes.skinIndex;
      const skinWeight = geometry.attributes.skinWeight;
      const zone = new Float32Array(pos.count);
      const cover = new Uint8Array(pos.count * 4);
      const head = new Uint8Array(pos.count);
      for (let index = 0; index < pos.count; index++) {
        let best = 0;
        let bi = -1;
        for (let k = 0; k < 4; k++) {
          const component = skinWeight.getComponent(index, k);
          if (component > best) {
            best = component;
            bi = skinIndex.getComponent(index, k);
          }
        }
        const name = o.skeleton.bones[bi]?.name;
        if (!name) continue;
        vv.fromBufferAttribute(pos, index).applyMatrix4(M[bi]);
        cover.set(coverOf(vv, name, places), index * 4);
        head[index] = +HAIR.has(name);
        if (
          !ARMS.test(name) &&
          vv.y > hips.y + 0.04 &&
          vv.y < neck.y - 0.01 &&
          Math.abs(vv.x - hips.x) < shX * 0.95 &&
          hips.z - vv.z < backD + 0.02
        ) {
          zone[index] = 1;
        } else if (HAIR.has(name) && vv.y > hairY) {
          zone[index] = 2;
        } else if (LEGS.test(name) && vv.y < kneeY - 0.1) zone[index] = 3; // well inside the boot's cuff
      }
      geometry.setAttribute('aZone', new THREE.BufferAttribute(zone, 1));
      geometry.setAttribute('aCover', new THREE.BufferAttribute(cover, 4));
      geometry.setAttribute('aHead', new THREE.BufferAttribute(head, 1));
    }
  }

  // ---- the archer's own armour (public/models/archer, tools/blender_archer_armour.py): pieces fitted onto this
  // body in Blender and skinned to its skeleton. Each skinned mesh is rebound to the live archer's bones by name,
  // so it bends with him exactly like his own clothes.
  const wear = (slot, scene) => {
    const added = [];
    scene.traverse(src => {
      if (!src.isSkinnedMesh) return;
      const bs = src.skeleton.bones.map(bone => bones[bone.name]);
      if (bs.some(b => !b)) return;
      const mesh = new THREE.SkinnedMesh(src.geometry, src.material);
      mesh.name = 'archer_' + slot;
      mesh.bind(
        new THREE.Skeleton(
          bs,
          src.skeleton.boneInverses.map(x => x.clone()),
        ),
        src.bindMatrix.clone(),
      );
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      body.add(mesh);
      added.push(mesh);
    });
    return added;
  };
  return { joints: J, head: J.head, torso: J.torso, arms, legs, wear };
}
