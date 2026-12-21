// The farm's people: Haldane Farm and the woodcutter's camp outside the town (shared/maps/town.json). Decoration only,
// like the townsfolk (src/render/townsfolk.js): each player's game runs its own, the server knows nothing of them. Five
// of them, each with a round of jobs:
//   the farmhand    picks cabbages, then carries a crate to the barn
//   the woodcutter  splits logs at the sawhorse, then carries an armful to the log pile
// the farmer's wife draws water at the well and carries the bucket to the trough (in her hand, walking as usual), then
// picks cabbages
//   the girl        gleans the wheat field and walks to the haystack
//   Haldane         walks round his fields, looks over the fences, calls at the barn and the windmill
// At night they go indoors (the farmhouse, the barn, the hut) and stay in. Models: the Meshy labourer, townswoman and
// townsman with their work clips (Meshy's library): pickup, carry, chop (labourer), pick (townswoman; her bucket clip
// isn't used). What they hold (the axe, the bucket, a crate, logs) is the scanned props' own shared shapes, or one
// shared box and log, shown while needed. Cost: five figures; off screen they only move along their path, on screen
// they animate like the townsfolk.
import * as THREE from 'three';
import { buildGrid, BUILDINGS, PROPS } from '../../shared/world.js';
import { findPath, walkable } from '../../shared/path.js';
import { MODELS } from './models.js';

const R = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const B = id => BUILDINGS.find(building => building.id === id);
// (the farm's doors all face south)
const doorOf = b => b && { x: b.cx + (b.door?.at || 0), z: b.cz + b.d / 2 + 0.9, face: Math.PI };
const P1 = t => PROPS.filter(p => p.zone === 'town' && p.type === t);

// what they hold: the scanned props' parts (shared shapes and materials: never freed with the figure)
function scanned(id, h, long = false) {
  // long: stood on its longest side and sized by it (the axe lies flat in its scan)
  // (a scan's parts are its variants, as the world draws them: the first)
  const P = MODELS.ph[id]?.slice(0, 1);
  if (!P?.length) return null;
  const group = new THREE.Group();
  const box = new THREE.Box3();
  for (const q of P) {
    q.geo.computeBoundingBox();
    box.union(q.geo.boundingBox);
  }
  const sz = box.getSize(new THREE.Vector3());
  let ax;
  if (!long) {
    ax = 'y';
  } else if (sz.x >= sz.y && sz.x >= sz.z) {
    ax = 'x';
  } else if (sz.z >= sz.y) {
    ax = 'z';
  } else {
    ax = 'y';
  }
  const k = h / sz[ax];
  const inner = new THREE.Group();
  group.add(inner);
  for (const q of P) {
    const mesh = new THREE.Mesh(q.geo, q.mat);
    mesh.castShadow = true;
    mesh.userData.sharedMat = true;
    inner.add(mesh);
  }
  // centred, its foot (or one end) at 0
  inner.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  if (ax === 'x') {
    inner.position.set(-box.min.x, -(box.min.y + box.max.y) / 2, -(box.min.z + box.max.z) / 2);
    group.rotation.z = Math.PI / 2;
  }
  if (ax === 'z') {
    inner.position.set(-(box.min.x + box.max.x) / 2, -(box.min.y + box.max.y) / 2, -box.min.z);
    group.rotation.x = -Math.PI / 2;
  }
  const o = new THREE.Group();
  group.scale.setScalar(k);
  o.add(group);
  return o;
}

const barkM = new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 0.95 });
const crateM = new THREE.MeshStandardMaterial({ color: 0x6a5238, roughness: 0.9 });
const LOGG = new THREE.CylinderGeometry(0.07, 0.07, 0.62, 7).rotateZ(Math.PI / 2);
const CRATEG = new THREE.BoxGeometry(0.5, 0.32, 0.36);

function shared(geo, mat) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.userData.sharedMat = true;
  return mesh;
}

export function createFarmfolk({ parent, make }) {
  const fh = B('farmhouse');
  const barn = B('barn');
  const mill = B('windmill');
  const hut = B('woodhut');
  if (!fh || !barn) return null;
  const grid = buildGrid('town');
  const group = new THREE.Group();
  group.name = 'farmfolk';
  parent.add(group);
  const free = (x, z) => walkable(grid, x, z);
  const fields = P1('field');
  const wheat = fields.find(field => field.crop === 'wheat');
  const rows = fields.find(field => field.crop !== 'wheat');
  const well = P1('well').find(w => w.x > 40);
  const trough = P1('trough')[0];
  const hay = P1('hay');
  const saw = P1('sawhorse')[0];
  const pile = P1('logpile')
    .filter(l => l.z < 0)
    .sort((a, b) => Math.hypot(a.x - saw.x, a.z - saw.z) - Math.hypot(b.x - saw.x, b.z - saw.z))[0];
  const near = (p, d, face) => {
    for (let k = 0; k < 20; k++) {
      const a = R(0, Math.PI * 2);
      const x = p.x + Math.sin(a) * d;
      const z = p.z + Math.cos(a) * d;
      if (free(x, z)) return { x, z, face: face ?? Math.atan2(p.x - x, p.z - z) };
    }
    return null;
  };
  // between two cabbage ridges (src/render/world.js: ridges every 1.1 m from 0.7 m in), facing one of them
  const rowSpot = () => {
    if (!rows) return null;
    const n = Math.floor((rows.w - 1.1) / 1.1);
    const k = Math.floor(R(0, n));
    const s = Math.random() < 0.5 ? 1 : -1;
    return {
      x: rows.x - rows.w / 2 + 0.7 + k * 1.1 + 0.55,
      z: rows.z + R(-rows.d / 2 + 1.5, rows.d / 2 - 1.5),
      face: (s * Math.PI) / 2,
    };
  };
  const wheatSpot = () =>
    wheat && {
      x: wheat.x + R(-wheat.w / 2 + 1, wheat.w / 2 - 1),
      z: wheat.z + R(-wheat.d / 2 + 1, wheat.d / 2 - 1),
      face: R(0, 6.28),
    };
  // outside the north fence, looking over the field
  const fenceSpot = () => {
    const f = pick(fields);
    return { x: f.x + R(-f.w / 2 + 1, f.w / 2 - 1), z: f.z - f.d / 2 - 1.6, face: 0 };
  };

  // each worker: the model, its jobs (a list of steps, gone round in order) and its home door
  const W = [
    {
      model: 'labourer',
      home: doorOf(barn),
      jobs: [
        { to: rowSpot, clip: 'pickup', t: [9, 16] },
        { to: () => doorOf(barn), carry: 'crate', t: [2, 4] },
      ],
    },
    hut &&
      saw && {
        model: 'labourer',
        home: doorOf(hut),
        jobs: [
          { to: () => ({ x: saw.x, z: saw.z + 1.25, face: Math.PI }), clip: 'chop', hold: 'axe', t: [12, 22] },
          { to: () => pile && near(pile, 1.3), carry: 'logs', t: [2, 4] },
        ],
      },
    {
      model: 'townswoman',
      home: doorOf(fh),
      jobs: [
        { to: () => well && near(well, 1.1), t: [3, 5] },
        { to: () => trough && near(trough, 1.0), carry: 'bucket', t: [2, 4] },
        { to: rowSpot, clip: 'pick', t: [10, 18] },
      ],
    },
    {
      model: 'townswoman',
      home: doorOf(fh),
      jobs: [
        { to: wheatSpot, clip: 'pick', t: [8, 14] },
        { to: wheatSpot, clip: 'pick', t: [8, 14] },
        { to: () => hay.length && near(pick(hay), 1.6), t: [4, 8] },
      ],
    },
    {
      model: 'townsman',
      home: doorOf(fh),
      jobs: [
        { to: fenceSpot, t: [6, 12] },
        { to: () => doorOf(barn), t: [3, 6] },
        { to: fenceSpot, t: [6, 12] },
        { to: () => mill && doorOf(mill), t: [4, 8] },
        { to: () => doorOf(fh), t: [3, 6] },
      ],
    },
  ].filter(Boolean);

  const people = [];
  for (const w of W) {
    const c = make(w.model);
    if (!c || !w.home) continue;
    group.add(c.root);
    // the hand bone, and what can be held: shown only during the job that needs it
    let hand = null;
    c.body.traverse(part => {
      if (!hand && part.isBone && /hand/i.test(part.name) && /right|_r$|\.r$/i.test(part.name)) {
        hand = part;
      }
    });
    const items = {};
    if (hand) {
      c.root.updateMatrixWorld(true);
      const s = new THREE.Vector3();
      hand.getWorldScale(s);
      const inv = 1 / s.x;
      const axe = scanned('wooden_axe_03', 0.8, true);
      const bucket = scanned('wooden_bucket_01', 0.32);
      // (the handle through the fist, the head forward of the hand, gripped near the handle's end)
      if (axe) {
        const group = new THREE.Group();
        group.add(axe);
        axe.position.set(0, -0.12, 0);
        group.scale.setScalar(inv);
        group.position.set(0, 0.08 * inv, 0.02 * inv);
        group.rotation.set(0, 0, Math.PI / 2);
        hand.add(group);
        items.axe = group;
      }
      // (the hand bone's y runs out along the fingers: the bucket hangs from them, upside down in the bone's frame)
      if (bucket) {
        const group = new THREE.Group();
        group.add(bucket);
        bucket.rotation.x = Math.PI;
        bucket.position.set(0, 0.4, 0.02);
        group.scale.setScalar(inv);
        hand.add(group);
        items.bucket = group;
      }
    }
    const crate = scanned('wooden_crate_01', 0.27) || shared(CRATEG, crateM);
    {
      const group = new THREE.Group();
      group.add(crate);
      group.position.set(0, 1.0, 0.3);
      c.root.add(group);
      items.crate = group;
    }
    {
      const group = new THREE.Group();
      for (const [y, x] of [
        [0, -0.07],
        [0, 0.07],
        [0.12, 0],
      ]) {
        const l = shared(LOGG, barkM);
        l.position.set(x, y, 0);
        group.add(l);
      }
      group.position.set(0, 1.0, 0.3);
      c.root.add(group);
      items.logs = group;
    }
    for (const item of Object.values(items)) {
      item.visible = false;
    }
    const P = {
      c,
      w,
      items,
      x: w.home.x,
      z: w.home.z,
      rot: Math.PI,
      path: [],
      speed: R(1.0, 1.25),
      state: 'idle',
      t: R(0, 4),
      face: null,
      inside: false,
      step: Math.floor(R(0, w.jobs.length)),
      job: null,
    };
    // start somewhere about their work
    const at = ((P.step = P.step % w.jobs.length), w.jobs[P.step].to());
    if (at) {
      P.x = at.x;
      P.z = at.z;
    }
    people.push(P);
  }
  const show = (P, k) => {
    for (const [key, value] of Object.entries(P.items)) {
      value.visible = key === k;
    }
  };
  function go(P, to, then) {
    const path = to && findPath(grid, P.x, P.z, to.x, to.z, 20000);
    if (!path || !path.length) {
      P.state = 'idle';
      P.t = R(2, 4);
      P.face = null;
      P.c.setIdle(null);
      P.c.setWalk(null);
      show(P, null);
      return;
    }
    P.path = path;
    P.state = 'walk';
    P.goal = { ...to, then };
    if (then === 'enter') P.spd = P.speed;
  }
  function plan(P, hour) {
    P.c.setIdle(null);
    if (hour >= 20.5 || hour < 5.5) {
      P.c.setWalk(null);
      show(P, null);
      return go(P, P.w.home, 'enter');
    }
    const job = P.w.jobs[P.step];
    P.step = (P.step + 1) % P.w.jobs.length;
    P.job = job;
    // carrying on the way there: the crate and the logs with the labourer's heavy carry walk, slowly; the bucket in the
    // hand with the ordinary walk (Meshy's bucket clip lifts the bucket, walks a few steps and sets it down: it doesn't
    // loop as a walk)
    const heavy = job.carry && job.carry !== 'bucket';
    P.c.setWalk(heavy ? 'carry' : null);
    P.spd = heavy ? R(0.55, 0.65) : P.speed;
    show(P, job.carry || null);
    go(P, job.to(), 'work');
  }
  function arrive(P, hour) {
    const goal = P.goal;
    const J = P.job;
    P.path = [];
    P.face = goal.face ?? null;
    if (goal.then === 'enter') {
      P.inside = true;
      P.state = 'idle';
      P.t = R(40, 120);
      return;
    }
    P.c.setWalk(null);
    P.state = 'work';
    P.t = R(...(J?.t || [3, 6]));
    // (what was carried is put down)
    P.c.setIdle(J?.clip || null);
    show(P, J?.hold || null);
  }
  const turn = (a, b, k) => {
    const d = ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
    return a + d * Math.min(1, k);
  };
  return {
    group,
    people,
    update(dt, hour, view, sphere) {
      for (const P of people) {
        let moving = false;
        if (P.inside) {
          if ((P.t -= dt) <= 0) {
            if (hour >= 5.5 && hour < 20.5) {
              P.inside = false;
              P.x = P.w.home.x;
              P.z = P.w.home.z;
              plan(P, hour);
            } else {
              P.t = R(20, 60);
            }
          }
        } else if (P.state === 'walk') {
          const n = P.path[0];
          if (!n) {
            arrive(P, hour);
            continue;
          }
          const dx = n.x - P.x;
          const dz = n.z - P.z;
          const distance = Math.hypot(dx, dz);
          const step = (P.spd || P.speed) * dt;
          if (distance <= step) {
            P.x = n.x;
            P.z = n.z;
            P.path.shift();
            if (!P.path.length) arrive(P, hour);
          } else {
            P.x += (dx / distance) * step;
            P.z += (dz / distance) * step;
            P.rot = turn(P.rot, Math.atan2(dx, dz), dt * 8);
            moving = true;
          }
        } else {
          if (P.face != null) P.rot = turn(P.rot, P.face, dt * 4);
          if ((P.t -= dt) <= 0) plan(P, hour);
        }
        const root = P.c.root;
        root.position.set(P.x, 0, P.z);
        root.rotation.y = P.rot;
        sphere.center.set(P.x, 1, P.z);
        root.visible = !P.inside && view.intersectsSphere(sphere);
        if (root.visible) P.c.update(dt, moving ? P.spd || P.speed : 0);
      }
    },
    dispose() {
      for (const P of people) {
        P.c.dispose?.();
      }
      parent.remove(group);
    },
  };
}
