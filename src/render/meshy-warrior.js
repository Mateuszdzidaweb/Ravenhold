// Dark fantasy player warrior made with Meshy (public/models/player_warrior.glb, 26 Nov 2026): a skinned body with
// motion-captured clips from Meshy's library, driven like the archer (meshy-hero.js) through the same interface as the
// code-built hero (hero.js): swing / play / skill / hurt / setDead / setGear / setArmour / update. The sword or hammer sits
// in his closed right hand (the slash clips are right-handed), the shield on his left forearm; his worn armour is the
// shared Blender sets fitted to his skeleton (meshy-armour.js), his weapons the item models (item-models.js).
// Clip pieces: [clip, from s, to s] (the clips are long; each move plays a trimmed piece, rescaled to the game's timing)
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MODELS } from './models.js';
import { addRim } from './hero.js';
import { itemModel, variantOfCode, tierOfCode, hasModel, onItemModel } from './item-models.js';
import { makeArmour } from './armour.js';
import { fitArmourJoints } from './meshy-armour.js';
import { handVerts, handFrame, curlFingers, polish, hideZones, blobTexture, worldScale, HEAD_SCALE, UPPER, ONESHOT_W, PREMIUM_T, FIDGET_AFTER, AMBIENT, SPINE } from './meshy-hero.js';

const PI = Math.PI;
export const MESHY_WARRIOR = 'player_warrior';
// pieces of the library clips: [clip, from s, to s]; `at`: when the blow lands within the piece (0..1), for the game's timing
export const SEG = {   // (clip lengths: slash 1.5 s, slash2 3.17, heavy 2.2, upslash 3.17, hammer 1.83, slam 3.0, leap 2.73, spin 2.5, bash 2.37, block 3.47, cry 6.17, taunt 4.83, charge 0.63 loop, hit 1.63, roll 2.4)
  slash: ['slash', 0.0, 1.3],          // a right-hand sword slash
  slash2: ['slash2', 0.6, 2.0],        // a slash the other way
  heavy: ['heavy', 0.3, 2.0],          // a charged slash: the wind-up, then the blow (Heavy Strike)
  upslash: ['upslash', 0.6, 2.4],      // a charged upward slash (Execute)
  hammer: ['hammer', 0.1, 1.7],        // a heavy hammer swing
  slam: ['slam', 1.1, 2.7],            // a charged ground slam: fist raised, driven into the ground (Ground Slam)
  leapUp: ['leap', 0.2, 1.1],          // jump and slam back down: the spring (Leap Slam; the server lifts him 0.55 s)
  leapDown: ['leap', 1.1, 2.0],        // the landing
  spin: ['spin', 0.2, 2.2],            // an axe spin (Whirlwind)
  bash: ['bash', 0.3, 1.6],            // a shield push (Shield Bash)
  block: ['block', 0.2, 1.6],          // a block (Shield Wall, Unbreakable)
  cry: ['cry', 0.5, 2.6],              // a sword raised with a shout (War Cry, Berserker Rage)
  taunt: ['taunt', 0.5, 2.6],          // a chest-pound taunt (Riposte)
  charge: ['charge', 0.0, 0.63],       // a forward charge (Shield Charge)
  hit: ['hit', 0.0, 1.25],
  drink: ['drink', 2.0, 4.8],
  pickup: ['pickup', 0.5, 2.6], cheer: ['cheer', 0.0, 1.5], talk: ['talk', 0.2, 2.8], fidget: ['fidget', 0.0, 5.5], fidget2: ['fidget2', 0.0, 4.5],
  roll: ['roll', 0.45, 1.05], rise: ['roll', 1.05, 1.5],   // the dodge roll (its clip comes with the last batch)
};
export const CURL = { RightHand: 0.03, LeftHand: 0.045 };   // bend radius of the fingers, metres: a fist on the grip, half closed on the shield strap
// where the grip sits in the right fist and how the shield hangs on the left forearm (by eye; metres)
export const GRIP_TWEAK = [0, 0.01, 0.02], SHIELD_TWEAK = [-0.07, -0.06, 0.02];   // the shield: metres out of the back of the hand (-P), towards the wrist (-Y), along the fingers' row (K)

const prepared = new WeakMap();
// trimmed clips, shared by every warrior on screen; his hands closed once on the geometry
function prepare(m) {
  if (prepared.has(m)) return prepared.get(m);
  const src = Object.fromEntries(m.gltf.animations.map(c => [c.name, c]));
  for (const n of ['roll', 'death', 'charge', 'leap']) {   // moves that travel across the floor: the game moves him, so the hips stay put
    const t = src[n]?.tracks.find(t => t.name === 'Hips.position'); if (!t) continue;
    const v = t.values; for (let i = 3; i < v.length; i += 3) { v[i] = v[0]; v[i + 2] = v[2]; }
  }
  const sub = (name, [clip, a, b], upper) => {
    const c = src[clip]; if (!c) return null;
    const s = THREE.AnimationUtils.subclip(c, name, Math.round(a * 30), Math.round(Math.min(b, c.duration) * 30), 30);
    if (upper) s.tracks = s.tracks.filter(t => UPPER.test(t.name));
    return s;
  };
  const P = { full: {}, upper: {}, src, hands: {} };
  for (const [k, s] of Object.entries(SEG)) { P.full[k] = sub(k, s, false); P.upper[k] = sub(k + '_u', s, true); }
  const skinned = []; m.gltf.scene.updateMatrixWorld(true); m.gltf.scene.traverse(o => { if (o.isSkinnedMesh) skinned.push(o); });
  for (const name of Object.keys(CURL)) {
    const bone = skinned[0]?.skeleton.bones.find(b => b.name === name); if (!bone) continue;
    const unit = new THREE.Vector3().setFromMatrixScale(bone.matrixWorld).x * m.scale;
    let best = null; for (const sm of skinned) { const hv = handVerts(sm, bone); if (hv && (!best || hv.verts.length > best.verts.length)) best = hv; }
    if (!best || best.verts.length < 60) continue;
    const fr = P.hands[name] = handFrame(best.verts, unit);
    for (const sm of skinned) curlFingers(sm, bone, fr, CURL[name]);
  }
  prepared.set(m, P); return P;
}
// where the grip sits in the closed right hand: along the fingers' row (K, towards the thumb, so the blade stands out past
// it), the edges towards the palm and the back of the hand (P), in the hollow of the fist
function gripPose(fr) {
  const { K, P: Pn, F, y0, unit } = fr;
  const C = new THREE.Vector3(F.x, y0, F.z).multiplyScalar(unit).addScaledVector(Pn, CURL.RightHand);
  const e2 = K.clone(), e1 = Pn.clone(), e3 = new THREE.Vector3().crossVectors(e1, e2);
  const pos = C.clone().addScaledVector(Pn, GRIP_TWEAK[0]).addScaledVector(new THREE.Vector3(0, 1, 0), GRIP_TWEAK[1]).addScaledVector(K, GRIP_TWEAK[2]);
  return { pos, quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(e1, e2, e3)) };
}
// the shield on the left hand: its face (+Z) out of the back of the hand (-P, away from the palm that grips it), its top (+Y)
// up the forearm (-Y of the hand), held a little out from the hand and back towards the wrist
function shieldPose(fr) {
  const { K, P: Pn, F, y0, unit } = fr, Y = new THREE.Vector3(0, 1, 0);
  const e3 = Pn.clone().negate(), e2 = Y.clone().negate(), e1 = new THREE.Vector3().crossVectors(e2, e3);
  const pos = new THREE.Vector3(F.x, y0, F.z).multiplyScalar(unit).addScaledVector(Pn, SHIELD_TWEAK[0]).addScaledVector(Y, SHIELD_TWEAK[1]).addScaledVector(K, SHIELD_TWEAK[2]);
  return { pos, quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(e1, e2, e3)) };
}

export function makeMeshyWarrior(lookId) {
  if (!/^warrior/.test(lookId)) return null;
  const m = MODELS.characters[MESHY_WARRIOR]; if (!m) return null;
  const P = prepare(m);
  const root = new THREE.Group(), body = cloneSkinned(m.gltf.scene);
  body.scale.setScalar(m.scale); body.position.y = -m.minY * m.scale; root.add(body);
  const mats = [], hideU = { value: new THREE.Vector3(0, 0, 0) };   // hideU: the chest, the hair and the shins stop drawing under worn body armour, a helm and boots (meshy-armour.js zones), so his own cuirass can't poke through them
  body.traverse(o => { if (o.isMesh) { o.material = addRim(polish(hideZones(o.material.clone(), hideU))); mats.push(o.material); o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; } });
  const headBone = body.getObjectByName('Head');
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), new THREE.MeshBasicMaterial({ map: blobTexture(), color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false }));
  blob.rotation.x = -PI / 2; blob.position.y = 0.012; blob.renderOrder = 1; root.add(blob);
  const bone = n => { let b = null; body.traverse(o => { if (!b && o.isBone && o.name === n) b = o; }); return b; };
  const lHand = bone('LeftHand'), rHand = bone('RightHand'), spine = SPINE.map(bone).filter(Boolean);
  const holder = (b, name) => { const g = new THREE.Group(); g.name = name; if (b) { g.scale.setScalar(1 / (m.scale * worldScale(b, body))); b.add(g); } else root.add(g); return g; };
  const mainG = holder(rHand, 'main'), offG = holder(lHand, 'off');

  const mixer = new THREE.AnimationMixer(body);
  const act = clip => clip ? mixer.clipAction(clip) : null;
  const A = { idle: act(P.src.idle), walk: act(P.src.walk), run: act(P.src.run), death: act(P.src.death) };
  if (A.death) { A.death.setLoop(THREE.LoopOnce, 1); A.death.clampWhenFinished = true; }
  const GAIT_WALK = 1.1, GAIT_RUN = 3.5;   // ground speed of the walk and run clips at 1x (the archer's clips)
  const state = { combat: 0, dead: false, lift: 0, sit: false };
  let base = null, speedS = 0, hitT = 0, gait = 'idle', idleT = 0, fidgetAt = FIDGET_AFTER[0] + Math.random() * (FIDGET_AFTER[1] - FIDGET_AFTER[0]), swingN = 0;
  let seq = null, segI = 0, segT = 0, cur = null, seqStart = 0, clock = 0, upperOnly = false;
  const fadeBase = n => { const next = A[n]; if (!next || base === next) return; next.reset().setEffectiveWeight(1).fadeIn(0.22).play(); if (base) base.fadeOut(0.22); base = next; };
  fadeBase('idle');
  function startSeg() {
    const s = seq[segI], clip = (upperOnly ? P.upper : P.full)[s.seg]; if (!clip) { endSeq(); return; }
    const a = mixer.clipAction(clip); a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true;
    a.timeScale = clip.duration / Math.max(0.05, s.dur); a.setEffectiveWeight(ONESHOT_W).fadeIn(segI ? 0.06 : 0.1).play();
    if (cur && cur !== a) cur.fadeOut(0.08);
    cur = a; segT = 0;
  }
  function endSeq(fade = 0.22) { if (cur) cur.fadeOut(fade); cur = null; seq = null; }
  function play(list, kind) {
    if (state.dead) return true;
    if (!list.some(s => (P.full[s.seg]))) return false;   // (a clip the model doesn't have)
    const ambient = AMBIENT.has(kind);
    upperOnly = kind !== 'roll' && kind !== 'charge' && kind !== 'leap' && speedS > 0.4; seq = list; segI = 0; seqStart = clock; seq.kind = kind; startSeg(); if (!ambient) state.combat = 4; idleT = 0; return true;
  }
  const swing = (dur = 0.45) => { swingN++; const seg = api.weapon === 'hammer' ? 'hammer' : swingN & 1 ? 'slash' : 'slash2'; return play([{ seg, dur: Math.max(0.3, dur) }], 'swing'); };

  // ---- weapons and the shield
  let held = null;
  function buildWeapon(kind, shield, wq, sq, wl) {
    for (const g of [mainG, offG]) for (const c of [...g.children]) { g.remove(c); c.traverse?.(o => { if (!o.userData.shared) o.geometry?.dispose(); }); }
    held = null;
    const wm = kind && kind !== 'bow' && kind !== 'crossbow' ? itemModel(kind, variantOfCode(wq), tierOfCode(wq)) : null;
    if (wm) { wm.traverse(o => { o.userData.shared = true; }); const g = new THREE.Group(); mainG.add(g); g.add(wm);
      if (P.hands.RightHand) { const gp = gripPose(P.hands.RightHand); g.position.copy(gp.pos); g.quaternion.copy(gp.quat); } else g.rotation.set(PI / 2 - 0.2, 0, 0);
      held = { g, kind }; }
    const sm = shield ? itemModel('shield', variantOfCode(sq)) : null;
    if (sm) { sm.traverse(o => { o.userData.shared = true; }); const g = new THREE.Group(); offG.add(g); g.add(sm);
      if (P.hands.LeftHand) { const sp = shieldPose(P.hands.LeftHand); g.position.copy(sp.pos); g.quaternion.copy(sp.quat); } else { g.position.set(-0.07, 0.02, 0.02); g.rotation.set(0, -PI / 2, 0); } }
    api.weapon = kind; api.shield = !!shield; api.wq = wq; api.sq = sq; api.wl = wl || null;
    api.modelled = (!kind || !hasModel(kind) || !!wm) && (!shield || !!sm);
  }

  const api = {
    root, body, mats, state, weapon: null, shield: false, skinned: true, meshy: true, onStep: null, bowFx: null, bowPos: new THREE.Vector3(),
    swing() { return swing(0.45); },
    play(name, dur) {
      if (name === 'roll') return play([{ seg: 'roll', dur: (dur || 0.42) * 1.12 }, { seg: 'rise', dur: 0.26 }], 'roll');
      if (name === 'drink') return play([{ seg: 'drink', dur: dur || 1.4 }], 'drink');
      if (name === 'pickup') return play([{ seg: 'pickup', dur: 1.15 }], 'pickup');
      if (name === 'cheer') return play([{ seg: 'cheer', dur: 1.5 }], 'cheer');
      if (name === 'talk') return play([{ seg: 'talk', dur: 2.6 }], 'talk');
      if (name === 'slam') return play([{ seg: 'slam', dur: dur ? dur * 1.6 : 0.95 }], 'slam');
      if (name === 'cry') return play([{ seg: 'cry', dur: Math.max(0.9, (dur || 0.7) * 1.4) }], 'cry');
      if (name === 'spin') return play([{ seg: 'spin', dur: Math.max(0.8, (dur || 0.85)) }], 'spin');
      if (name === 'hit') return play([{ seg: 'hit', dur: 0.6 }], 'hit');
      return false;
    },
    skill(name) {
      if (name === 'heavy') return play([{ seg: api.weapon === 'hammer' ? 'hammer' : 'heavy', dur: 0.7 }], 'heavy');
      if (name === 'cleave') return play([{ seg: 'slash2', dur: 0.55 }], 'cleave');
      if (name === 'bash') return play([{ seg: 'bash', dur: 0.55 }], 'bash');
      if (name === 'slam') return play([{ seg: 'slam', dur: 0.95 }], 'slam');
      if (name === 'leap') return play([{ seg: 'leapUp', dur: 0.55 }], 'leap');
      if (name === 'land') return play([{ seg: 'leapDown', dur: 0.5 }], 'land');
      if (name === 'block') return play([{ seg: 'block', dur: 0.9 }], 'block');
      if (name === 'taunt') return play([{ seg: 'taunt', dur: 1.0 }], 'taunt');
      if (name === 'charge') return play([{ seg: 'charge', dur: 0.5 }], 'charge');
      if (name === 'upslash') return play([{ seg: 'upslash', dur: 0.7 }], 'upslash');
      if (name === 'spin') return play([{ seg: 'spin', dur: 0.85 }], 'spin');
      return false;
    },
    handR(out) { return rHand ? rHand.getWorldPosition(out) : null; },
    stringPts() { return false; },
    holdOut() {},
    hurt() { hitT = 0.18; state.combat = 4; if (!seq && !state.dead) { upperOnly = true; seq = [{ seg: 'hit', dur: 0.6 }]; segI = 0; seqStart = clock; seq.kind = 'hit'; startSeg(); } },
    setDead(d) {
      if (d && !state.dead) { state.dead = true; endSeq(); if (base) base.fadeOut(0.12); if (A.death) { A.death.reset().setEffectiveWeight(1).fadeIn(0.12).play(); base = A.death; } }
      else if (!d && state.dead) { state.dead = false; A.death?.stop(); base = null; fadeBase('idle'); }
    },
    setSit(v) { state.sit = v; },
    setStyle() {},
    setWard() {},
    setLift(y) { state.lift = y; },
    setGear(kind, shield, wq = 0, sq = 0, wl = null) { if (kind !== api.weapon || !!shield !== api.shield || (wq | 0) !== (api.wq | 0) || (sq | 0) !== (api.sq | 0) || (wl || null) !== api.wl) buildWeapon(kind, shield, wq | 0, sq | 0, wl || null); },
    setArmour(ar) { armour.set(ar); hideU.value.set(ar?.[1] ? 1 : 0, ar?.[0] ? 1 : 0, ar?.[3] ? 1 : 0); for (const mm of mats) addRim(mm); api.legendary = (ar || []).some(v => v && (v - 1) % 4 === 3); },   // (ar: helmet, body, gloves, boots)
    cutRoll() { if (seq?.kind === 'roll' && clock - seqStart > 0.3) endSeq(0.1); },
    update(dt, speed) {
      dt = Math.max(1e-4, Math.min(dt || 0, 0.05)); clock += dt;
      speedS += (speed - speedS) * Math.min(1, dt * 10);
      state.combat = Math.max(0, state.combat - dt);
      if (!state.dead) {
        gait = gait === 'run' ? (speedS < 1.5 ? 'walk' : 'run') : speedS > 1.9 ? 'run' : gait === 'walk' ? (speedS < 0.3 ? 'idle' : 'walk') : speedS > 0.5 ? 'walk' : 'idle';
        fadeBase(gait);
        if (gait === 'run' && A.run) A.run.timeScale = THREE.MathUtils.clamp(speedS / GAIT_RUN, 0.55, 1.6);
        if (gait === 'walk' && A.walk) A.walk.timeScale = THREE.MathUtils.clamp(speedS / GAIT_WALK, 0.6, 2.2);
        const g = gait === 'run' ? A.run : gait === 'walk' ? A.walk : null;
        if (g && api.onStep) { const ph = Math.floor(g.time / g.getClip().duration * 2); if (ph !== api._ph) { api._ph = ph; api.onStep(ph & 1); } }
      }
      if (seq) { segT += dt; if (segT >= seq[segI].dur) { segI++; if (segI < seq.length) startSeg(); else endSeq(); } }
      if (seq && AMBIENT.has(seq.kind) && !upperOnly && speedS > 0.8 && clock - seqStart > 0.1) endSeq(0.15);
      if (!seq && !state.dead && gait === 'idle' && state.combat <= 0 && !state.sit) { idleT += dt;
        if (idleT > fidgetAt) { idleT = 0; fidgetAt = FIDGET_AFTER[0] + Math.random() * (FIDGET_AFTER[1] - FIDGET_AFTER[0]); const two = Math.random() < 0.5; play([{ seg: two ? 'fidget2' : 'fidget', dur: two ? 4.5 : 5.5 }], 'fidget'); } }
      else if (!seq || seq.kind !== 'fidget') idleT = 0;
      body.position.y = -m.minY * m.scale + state.lift;
      body.rotation.y = m.yaw || 0;
      if (hitT > 0) { hitT -= dt; for (const mm of mats) mm.emissive?.setRGB(Math.max(0, hitT) * 3, 0, 0); }
      mixer.update(dt);
      if (headBone) headBone.scale.setScalar(HEAD_SCALE);
      PREMIUM_T.value = performance.now() * 0.001;
    },
  };
  const fit = fitArmourJoints(root, body);
  const armour = makeArmour({ ...fit, allMats: mats });
  onItemModel(() => { if (api.modelled === false) buildWeapon(api.weapon, api.shield, api.wq, api.sq, api.wl); });
  api.debug = { mixer, P, A, rHand, lHand, mainG, offG, held: () => held };
  return api;
}
