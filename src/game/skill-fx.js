// Skills as seen (split out of src/main.js 17 Nov 2026): each skill's animation, projectiles and effects when the server
// says it was used (the 'skill' event, src/game/events.js).
import { ACTIVE } from '../../shared/skills.js';
import { frostAccent, lightTrapBranches, weaveWard } from '../render/frost-mastery.js';
import { RAIN, SHOWER, SALVO, CLUSTER } from '../../shared/gems.js';
import * as THREE from 'three';

let game;   // src/main.js's shared state (see its `game`), set before anything here runs
const O_TETHER = { w: 0.022, life: 0.045, br: 0, rough: 0.3, every: 1 };   // Forked Volley's tether between its arrows
const SA = new THREE.Vector3(), SM = new THREE.Vector3(), SB = new THREE.Vector3();   // the bowstring's points (stringPts), reused
export function initSkillFx(g) { game = g; }
// the Dark warrior's particle kit (quake-vfx.js: strike, arc, spin, rally, track, impact), null in the other themes
const VFX = () => game.DARK && game.fx.earth.vfx;
const toward = (w, q) => new THREE.Vector3(q.x - w.x, 0, q.z - w.z).normalize();
const kickIf = (mine, k) => { if (mine) game.kick = Math.max(game.kick || 0, k); };
// the enemies an arrow passes within w m of its line from a to b: [creature, how far along it (0-1)], nearest first (a Pierce gem's punch-throughs)
function lineFoes(a, b, w) { const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1, out = [];
  for (const o of game.ents.values()) { if (!o.d || o.d.k === 'player' || o.d.hp <= 0 || o.zone !== game.myZone) continue; const k = ((o.x - a.x) * dx + (o.z - a.z) * dz) / L2; if (k < 0.05 || k > 1) continue; const px = a.x + dx * k - o.x, pz = a.z + dz * k - o.z; if (px * px + pz * pz < w * w) out.push([o, k]); }
  return out.sort((p, q) => p[1] - q[1]); }

// play a skill's animation and effects from the server's 'skill' event
export function playSkill(e, v) {
  if (!v) return; const A = ACTIVE[e.s], t = e.tid && game.ents.get(e.tid), at = e.x != null ? new THREE.Vector3(e.x, 0, e.z) : null, here = game.headPos(v, 0), mine = e.id === game.myId;
  const bowAnim = () => v.c.play(v.c.weapon === 'crossbow' ? 'xbow' : 'bow', 0.45);
  switch (e.s) {
    // the warrior's blows (looks redone 28 Nov 2026, the user: better skill effects; effects.js sweep / cracks / knock / rally / whirl / chargeRun)
    // a blow at one enemy: the arc swept from the warrior through it (reach: its distance), then the knock where it lands
    // the warrior's blows (looks redone 28 Nov 2026, the user: better skill effects; effects.js sweep / cracks / knock / rally / whirl / chargeRun).
    // Dark fantasy (8 Dec 2026, the user: the Earthbreaker improvements for every skill): the steel arcs stay, the knocks, cracks and
    // rallies become the particle kit's (quake-vfx.js), each on its clip's contact frame (meshy-warrior.js MOVES), with the camera's kick
    // a blow at one enemy: the arc swept from the warrior through it (reach: its distance), then the knock where it lands
    case 'heavy': if (!v.c.skill?.('heavy')) v.c.swing(); if (t) setTimeout(() => { const q = game.headPos(t, 0), w = game.headPos(v, 0), reach = Math.max(1.4, Math.hypot(q.x - w.x, q.z - w.z) + 0.4), V = VFX();
      if (V) { if (v.zone === game.myZone) V.strike(game.headPos(t, 1.0), toward(w, q), 'heavy'); }   // (Dark: the weapon's trail draws the swing; the flat arc is the other themes')
      else { game.fx.sweep(w, Math.atan2(q.x - w.x, q.z - w.z), reach, 0xffb060, { arc: 1.2, y: 1.0, tilt: 0.35, dur: 0.24 }); game.fx.knock(game.headPos(t, 1.0), 0xffd8a0, 1, 14); game.fx.dust(q); }
      if (mine) game.shake = 0.16; kickIf(mine, 0.35); }, 400); break;
    case 'cleave': { if (!v.c.skill?.('cleave')) v.c.swing(); const V = VFX(), near = () => v.zone === game.myZone;   // (two sweeps in the clip: the hit on the first, 0.22 s; the second at 0.58)
      setTimeout(() => { if (V) { if (near()) V.arc(v.c.root.position, v.rot, A.radius + 0.3, 1.5, 0.3); } else game.fx.sweep(here, v.rot, A.radius + 0.3, 0xe8703a, { arc: 1.5, y: 1.0, dur: 0.32, sparks: 16 }); kickIf(mine, 0.2); }, 200);
      if (V) setTimeout(() => { if (near()) V.arc(v.c.root.position, v.rot + Math.PI, A.radius, 1.3, 0.3, [1.2, 0.4, 0.15], 60); }, 560); break; }
    case 'slam': if (!v.c.skill?.('slam')) v.c.play('slam', 0.6); setTimeout(() => { const V = VFX();
      if (V) { if (v.zone === game.myZone) { V.impact(here, A.radius, 'slam'); game.fx.earth.erupt(here, A.radius * 0.6, false, 7, false, false); } } else game.fx.cracks(here, A.radius, 0xffa040);
      if (mine) game.shake = 0.4; kickIf(mine, 0.5); }, 450); break;
    case 'leap': v.c.skill?.('leap'); if (VFX()) { if (v.zone === game.myZone) VFX().impact(here, 1.6, 'hop'); } else game.fx.dustBurst(here, 0.8); break; // the landing: 'land' in events.js (cracks)
    case 'warcry': { if (!v.c.skill?.('warcry')) v.c.play('cry', 0.7); const V = VFX();   // (Dark: on the shout, 0.3 s in)
      if (V) setTimeout(() => { if (v.zone !== game.myZone) return; V.rally(game.headPos(v, 0), 'warcry'); if (mine) game.shake = 0.12; kickIf(mine, 0.2); }, 300);
      else { game.fx.rally(here, 0xff5a2a, { r: 3.2, h: 3.4 }); if (mine) game.shake = 0.12; } break; }
    case 'whirl': { const n = 3 + (e.n || 0), dur = 0.15 + n * 0.25; if (!v.c.skill?.('whirl', n)) v.c.play('spin', 0.85); if (VFX()) { if (v.zone === game.myZone) VFX().spin(v.c.root.position, A.radius, dur); } else game.fx.whirl(v.c.root.position, A.radius, dur, 0xe8703a); break; }
    // the warrior's tree skills (26 Nov 2026; docs/warrior-paths.md): the Meshy warrior plays its own clips (skill), the code-built figure its nearest move
    case 'bash': if (!v.c.skill?.('bash')) v.c.swing(); if (t) setTimeout(() => { const V = VFX(), q = game.headPos(t, 0);
      if (V && v.zone === game.myZone) { V.strike(game.headPos(t, 1.1), toward(game.headPos(v, 0), q), 'bash'); } else { game.fx.knock(game.headPos(t, 1.1), 0xd8e4f0, 1.1, 18); game.fx.shock(q, 1.6, 0x8ab0d0); }
      if (mine) game.shake = 0.2; kickIf(mine, 0.3); }, 300); break;
    case 'wall': { if (!v.c.skill?.('wall') && !v.c.skill?.('block')) v.c.play('cry', 0.5); const V = VFX();   // (Dark: as the shield comes up, 0.25 s)
      if (V) setTimeout(() => { if (v.zone === game.myZone) V.rally(game.headPos(v, 0), 'wall'); }, 250); else game.fx.rally(here, 0x8ab0d0, { r: 2.6, h: 2.8, motes: 28 }); break; }
    case 'riposte': { if (!v.c.skill?.('riposte') && !v.c.skill?.('taunt')) v.c.play('cry', 0.5); const V = VFX();
      if (V) setTimeout(() => { if (v.zone === game.myZone) V.rally(game.headPos(v, 0), 'riposte'); }, 250); else game.fx.rally(here, 0xb8c8d8, { r: 2.2, h: 2.4, motes: 20, shell: false }); break; }
    case 'charge': { v.c.skill?.('charge'); const to = t ? game.headPos(t, 0) : at; if (to) game.fx.chargeRun(here, to, 0x8ab0d0); else game.fx.dustBurst(here, 1.6); if (VFX() && v.zone === game.myZone) VFX().track(v.c.root.position, 0.45); break; }   // the arrival: 'land' with ch (events.js)
    case 'unbreakable': { const stamp = !!v.c.skill?.('unbreakable'); if (!stamp && !v.c.skill?.('block')) v.c.play('cry', 0.7);
      setTimeout(() => { if (v.zone !== game.myZone) return; const V = VFX(); if (V) V.rally(game.headPos(v, 0), 'unbreakable'); else game.fx.rally(here, 0xf0d890, { r: 3.4, h: 4.5, motes: 44 });
        if (mine) game.shake = stamp ? 0.2 : 0.1; kickIf(mine && stamp, 0.3); }, stamp ? 300 : 0); break; }   // (with the Dark warrior's stamp: on his foot coming down, 0.3 s)
    case 'execute': if (!v.c.skill?.('execute') && !v.c.skill?.('upslash')) v.c.swing(); if (t) setTimeout(() => { const q = game.headPos(t, 0), w = game.headPos(v, 0), reach = Math.max(1.4, Math.hypot(q.x - w.x, q.z - w.z) + 0.4), V = VFX();
      if (V) { if (v.zone === game.myZone) V.strike(game.headPos(t, 1.0), toward(w, q), 'execute'); }
      else { game.fx.sweep(w, Math.atan2(q.x - w.x, q.z - w.z), reach, 0xd03030, { arc: 1.0, y: 1.1, tilt: -0.7, dur: 0.28, sparks: 14 }); game.fx.knock(game.headPos(t, 1.0), 0xff6060, 1.2, 10); game.fx.blood(game.headPos(t, 1.0), 16); }
      if (mine) game.shake = 0.22; kickIf(mine, 0.45); }, 400); break;
    case 'berserk': { if (!v.c.skill?.('berserk') && !v.c.skill?.('taunt')) v.c.play('cry', 0.8); const V = VFX();   // (Dark: on the roar after the taunt, 1.05 s in)
      if (V) setTimeout(() => { if (v.zone !== game.myZone) return; const p = game.headPos(v, 0); V.rally(p, 'berserk'); if (mine) game.shake = 0.25; kickIf(mine, 0.35); }, 1050);
      else { game.fx.rally(here, 0xff3a2a, { r: 3.6, h: 5, motes: 50 }); if (mine) game.shake = 0.2; } break; }
    // Earthbreaker (6 Dec 2026, docs/warrior-paths.md; earth.js): the slams land on the windup; the eruptions, aftershocks, Molten Rift's
    // blast and the maul's crash come with the server's 'quake' events (events.js), where and when they hit
    case 'fault': case 'tremor': case 'roar': case 'rift': case 'spires': case 'titan': quakeSkill(e, v, A, t, at, here, mine); break;
    default: if (A?.cls === 'archer') archerSkill(e, v, A, t, at, here, mine, bowAnim);
  }
}
// archer skills, drawn by their kind of shot in their element's colour (docs/archer-paths.md)
function archerSkill(e, v, A, t, at, here, mine, bowAnim) {
  const el = A.el, col = game.EL_ARROW[el] || 0xffd060, anim = name => { if (!v.c.skill?.(name)) bowAnim(); };
  // a Shape gem (e.shape: Pierce, Rain, Salvo; shared/gems.js) on a single shot or Ice Shot: the arrows it looses instead, and
  // `after` when the first lands on the target (a cone's shards burst there as ever)
  const shaped = e.shape && t && (A.kind === 'single' || A.kind === 'fork' || A.kind === 'cone') ? e.shape : null;
  const shapedShot = after => { const to = game.headPos(t, 1.2).clone(), flight = () => game.handPos(v).distanceTo(to) / 32 * 1000, near2 = () => v.zone === game.myZone;   // (clone: the shared vector is reused by every call)
    if (shaped === 'pierce') { anim('power'); if (LIGHT && near) game.fx.light.charge(game.handPos(v), 0.22); if (FIRE && near) game.fx.fire.charge(game.handPos(v), 0.22, 20);
      // a Pierce gem (24 Nov 2026, the user: the gems' effects looked plain): a lance of light. The arrow flies on past the target to the end
      // of its line (e.len m) with a long glow tail, punching a ring of its colour out through each enemy on the line as it passes (with that
      // element's hit), the air torn behind it; a Multiply gem's twin follows it down the line as a phantom
      const loose = ghost => { if (!near2()) return; const from = game.handPos(v).clone(), dir = to.clone().sub(from).setY(0).normalize(), end = to.clone().addScaledVector(dir, e.len || 6), L = from.distanceTo(end);
        game.fx.arrow(from, end, true, col, el, { lance: true, ghost, tail: LIGHT }); if (FIRE && !ghost) game.fx.fire.line(from, end, false); else if (!ghost) game.fx.streak(from, end, col, false);
        for (const [o, k] of lineFoes(from, end, 0.9)) setTimeout(() => { if (v.zone !== game.myZone) return; const p = game.headPos(o, 1.1).clone(); game.fx.pierceRing(p, dir, col, 1.0); game.fx.impact(p, el || null, false); if (!ghost) game.snd.play('hit', o, { gain: 0.3, rate: 1.4 }); }, k * L / 32 * 1000);
        if (!ghost) back(end, L / 32 * 1000 + 60); };   // (back: a Return gem's arrow from the end of the line)
      setTimeout(() => { loose(false); if (after) setTimeout(after, flight()); if (e.twin) setTimeout(() => { game.fx.castFlash(game.handPos(v), el); loose(true); }, 70); }, 220); if (mine) game.shake = 0.12; }
    else if (shaped === 'rain') { anim('rain'); const at = game.headPos(t, 0).clone();   // the arrow shot at the sky, then arrows falling on the spot in waves
      if (near) { const h = game.handPos(v); setTimeout(() => game.fx.arrow(h, h.clone().add(new THREE.Vector3(0.5, 9, 0.3)), true, col, el), 150); }
      setTimeout(() => { if (!near2()) return; game.fx.rain(at, RAIN.r, RAIN.waves, col, el); game.snd.play(el === 'frost' ? 'icecrack' : el === 'fire' ? 'fire' : el === 'poison' ? 'poison' : 'arrow', at, { gain: 0.6 }); if (after) after(); }, 220 + RAIN.delay * 1000); }
    else if (shaped === 'salvo') { if (!v.c.skill?.('barrage')) bowAnim();   // three quick arrows off one held draw
      for (let i = 0; i < SALVO.n; i++) setTimeout(() => { if (!near2()) return; game.fx.arrow(game.handPos(v), game.headPos(t, 1.2), i === 0, col, el, LIGHT ? { tail: true } : null); if (i) game.snd.play('bow', v, { gain: 0.5, rate: 1.1 }); if (!i && after) setTimeout(after, flight()); }, 220 + i * SALVO.gap * 1000); } };
  const FIRE = game.DARK && el === 'fire', LIGHT = game.DARK && el === 'lightning', near = v.zone === game.myZone;   // (the Lightning path's skills draw with lightning.js)
  if (e.ballista) { if (!v.c.skill?.('trap')) bowAnim(); if (near) game.snd.play('anvil', v, { gain: 0.4, rate: 1.3 }); return; }   // a Ballista gem (shared/gems.js): he crouches and sets the turret (the zone draws it; its shots are 'bshot' events)
  // a Return gem (24 Nov 2026, the user: the gems' effects looked plain): the arrow comes back the way a thrown blade does, swinging out
  // wide on a curve, turning end over end with a glowing wake, a ring where it turned, and a flare in his hand as he catches it
  // (end cloned now: headPos hands out one shared vector)
  const back = (end, delay) => { if (!e.ret || !near) return; const e0 = end.clone(); setTimeout(() => { if (v.zone !== game.myZone) return; const h = game.handPos(v).clone(), d = h.clone().sub(e0), L = d.length() || 1, side = new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar((Math.random() < 0.5 ? -1 : 1) * (0.9 + L * 0.12));
    game.fx.pierceRing(e0, d.clone().normalize(), col, 0.7); game.fx.arrow(e0, h, false, col, el, { via: e0.clone().lerp(h, 0.5).add(side).setY(Math.max(e0.y, h.y) + 0.8), spin: 1, speed: 24, wake: true, tail: LIGHT, catchFx: true }); game.snd.play('arrow', e0, { gain: 0.5, rate: 0.85 }); }, delay); };
  // a Multiply gem (24 Nov 2026): the second arrow is a phantom of the first, all glow in the skill's colour, loosed a hair after it a third of a
  // metre to the side and flying beside it with a spectral wake; a flare off the bow as it leaves (toFn: where to, read when it leaves)
  const twin = (toFn, heavy = false, delay = 290) => { if (!e.twin) return; setTimeout(() => { if (v.zone !== game.myZone) return; const from = game.handPos(v).clone(), to = toFn().clone(), d = to.clone().sub(from).setY(0).normalize(), side = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(0.32);
    game.fx.castFlash(from, el); game.fx.arrow(from.add(side), to.addScaledVector(side, 0.5), heavy, col, el, { ghost: true, tail: LIGHT }); }, delay); };
  const rhand = () => { const p = new THREE.Vector3(); return v.c.handR?.(p) && p.y > 0.3 ? p : game.handPos(v); };   // his right hand, where the Lightning casts leave from   // the Fire path's skills draw with fire.js
  const fly = (to, heavy, then) => setTimeout(() => { game.fx.arrow(game.handPos(v), to, heavy, col, el); if (then) setTimeout(then, game.handPos(v).distanceTo(to) / 32 * 1000); }, 220);
  if (el && near && !FIRE && !LIGHT) setTimeout(() => game.fx.castFlash(game.handPos(v), el), 160);
  switch (A.kind) {
    case 'single': case 'fork': if (shaped) { shapedShot(); break; } anim('power'); if (LIGHT && near) game.fx.light.charge(game.handPos(v), 0.22);   // Lightning Arrow, Conductive Mark: lightning drawn into the arrow; it crackles in flight and bursts in arcs on the target
      if (t && LIGHT && A.bolt) {   // Lightning Arrow (Dark fantasy): no arrow, a bolt of lightning; its leaps are drawn by the 'arc' events (events.js)
        // while he draws, the bowstring turns to lightning (redrawn every other frame); on the release, sparks thrown off the bow,
        // the bolt, the air along it left glowing, and the ground under the enemy scorched
        if (near) { const L = game.fx.light; let f = 0; L._run(0.22, k => { if (f++ % 2 || !v.c.stringPts?.(SA, SM, SB)) return; L.charString(SA, SM, SB, k); }); }
        setTimeout(() => { if (v.zone !== game.myZone) return; const from = game.handPos(v), to = game.headPos(t, 1.2), d = new THREE.Vector3(to.x - from.x, 0, to.z - from.z).normalize();
          game.fx.light.muzzle(from, d, true); game.fx.light.beam(from, to, true); game.fx.fire.scorch({ x: t.x, z: t.z }, 0.55, 4, 0.22);
          if (e.twin) setTimeout(() => { if (v.zone !== game.myZone) return; const s = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(0.3); game.fx.light.beam(game.handPos(v).clone().add(s), game.headPos(t, 1.2).clone().addScaledVector(s, 0.6), false); }, 90);   // a Multiply gem: a second bolt, a hair after, a lane beside the first
          if (e.ret) setTimeout(() => { if (v.zone === game.myZone) game.fx.light.beam(game.headPos(t, 1.2), game.handPos(v), false); }, 160);   // a Return gem: a bolt back
          game.snd.play('thunder', t, { gain: 0.35, rate: 1.6 }); if (mine) game.shake = 0.18; }, 220);
        break; }
      if (FIRE && near) game.fx.fire.charge(game.handPos(v), 0.22, 20);   // Incendiary Shot (a single burning arrow since 24 Nov 2026): embers pulled into the arrowhead; flames lick up where it strikes
      if (t) { const then = FIRE && near ? () => { if (v.zone === game.myZone) { game.fx.fire.hit(game.headPos(t, 1.0), true); game.snd.play('fire', t, { gain: 0.45, rate: 1.3 }); } }
          : el === 'poison' && near && VFX() ? () => { if (v.zone !== game.myZone) return; const p = game.headPos(t, 1.0).clone(), V = VFX(); V.venom(p, toward(game.headPos(v, 0), p), A.imbue?.infect ? 'contagion' : 'venom');   // (Dark, 8 Dec 2026: the kit's splash of acid; Contagion Shot's spores burst at its feet too)
              if (A.imbue?.infect) { V.miasma(game.headPos(t, 0), 1.8, 'small'); game.snd.play('poison', t, { gain: 0.6, rate: 0.9 }); } }
          : el === 'poison' && A.imbue?.infect && near ? () => { if (v.zone !== game.myZone) return; const p = game.headPos(t, 1.0).clone(); game.fx.rotBurst(p, 3); game.fx.shock(game.headPos(t, 0), 1.8, 0x9ab040); game.snd.play('poison', t, { gain: 0.6, rate: 0.9 }); } : null;   // Contagion Shot (24 Nov 2026): spores burst off the hit, a ring of poison at its feet (the infection's own burst comes with the 'fx' event)
        fly(game.headPos(t, 1.2), true, then); twin(() => game.headPos(t, 1.2)); back(game.headPos(t, 1.2), 220 + game.handPos(v).distanceTo(game.headPos(t, 1.2)) / 32 * 1000 + 60); } break;   // (twin: a Multiply gem's phantom; back: a Return gem's)
    case 'cone': if (t) { const to = game.headPos(t, 1.2);
      const aim = e.aim ?? Math.atan2(to.x - v.x, to.z - v.z);
      const shardsAt = () => {
        if (v.zone !== game.myZone) return;
        if (game.DARK && el === 'frost') {
          game.fx.frost.iceShotImpact(to, aim, A, e.area ?? 1);
          game.snd.play('shatter', t, { gain: 0.75 });
          return;
        }
        if (FIRE && near) game.fx.fire.burst(to, A.burst || 2);
        game.fx.shards(game.handPos(v), to, A.reach, A.cone);
      };
      if (shaped) { shapedShot(shardsAt); break; }
      anim('power');
      if (game.DARK && el === 'frost') { if (near) game.fx.frost.charge(game.handPos(v), 0.22);   // Ice Shot: frost drawn into the arrow; it bursts into crystals on the target, splinters of real ice flying on behind
        // while he draws, the bowstring frosts over, the cold gathering at the arrow's head; a puff of cold off the bow as it goes
        if (near) { const F = game.fx.frost, d = new THREE.Vector3(t.x - v.x, 0, t.z - v.z).normalize(); let f = 0;
          F._run(null, 0.22, k => { if (f++ % 2 || !v.c.stringPts?.(SA, SM, SB)) return; F.frostString(SA, SM, SB, k, d); });
          setTimeout(() => {
            if (v.zone !== game.myZone) return;
            F.shot(game.handPos(v), to, shardsAt, { accent: frostAccent(e) });
          }, 220);
        } }
      else fly(to, true, shardsAt); { const to2 = to.clone(); twin(() => to2); } back(to, 220 + game.handPos(v).distanceTo(to) / 32 * 1000 + 60); } else anim('power'); break;   // (twin: a Multiply gem's phantom, no second burst; back: a Return gem's)
    case 'pierce': anim('power'); if (t) { const from = game.handPos(v), dir = game.headPos(t, 1.2).sub(from).setY(0).normalize(), to = from.clone().addScaledVector(dir, A.len);
      if (FIRE) { if (near) { game.fx.fire.charge(from, 0.22, A.big ? 34 : 20);   // Phoenix Arrow: a bird of flame; Incendiary Shot: a burning arrow and fire bursting up along its path
          setTimeout(() => { if (A.big) { game.fx.fire.phoenix(from, to); setTimeout(() => { if (v.zone === game.myZone) VFX()?.blast(to, 2.6, 'phoenix', 1.0); kickIf(mine, 0.45); }, from.distanceTo(to) / 30 * 1000); } else { game.fx.arrow(from, to, true, col, el); game.fx.fire.line(from, to, false); } }, 220);
          if (e.twin) setTimeout(() => { if (v.zone === game.myZone) { game.fx.castFlash(from, el); game.fx.arrow(from, to, false, col, el, { ghost: true }); } }, 290); }   // (a Multiply gem: a phantom down the line)
        back(to, 220 + from.distanceTo(to) / 32 * 1000 + 60); if (mine) game.shake = A.big ? 0.35 : 0.15; break; }
      back(to, 220 + from.distanceTo(to) / 32 * 1000 + 60); setTimeout(() => { game.fx.arrow(from, to, true, col, el); game.fx.streak(from, to, col, A.big);
        if (A.big) { const side = new THREE.Vector3(-dir.z, 0, dir.x); for (const w of [-1, 1]) { const o = side.clone().multiplyScalar(w * 0.7).setY(0.25); game.fx.streak(from.clone().add(o.clone().multiplyScalar(0.3)), to.clone().add(o), col, false); } } // Phoenix Arrow's wings
      }, 220); if (e.twin) setTimeout(() => { if (v.zone === game.myZone) { game.fx.castFlash(from, el); game.fx.arrow(from, to, false, col, el, { ghost: true, tail: LIGHT }); } }, 290); if (mine) game.shake = A.big ? 0.3 : 0.15; } break;   // (a Multiply gem: a phantom down the line)
    case 'multishot': bowAnim(); if (t) { if (LIGHT && near) game.fx.light.charge(game.handPos(v), 0.2);
      // Forked Volley (Dark fantasy): while he draws, two arrows of lightning nocked one above the other on the string
      if (LIGHT && near) { const L = game.fx.light, d = new THREE.Vector3(t.x - v.x, 0, t.z - v.z).normalize(); let f = 0; L._run(0.22, k => { if (f++ % 2 || !v.c.stringPts?.(SA, SM, SB)) return; L.twinNock(SM, d, k); }); }
      // Forked Volley: one arrow at the target, the others at the enemies the server picked (e.to): one standing close beside
      // it, else the target again (shared/sim/combat.js)
      setTimeout(() => { const from = game.handPos(v), ends = [game.headPos(t, 1.2)], same = [false];
        (e.to || []).forEach(id => { const o = id && id !== e.tid && game.ents.get(id); ends.push(o ? game.headPos(o, 1.2) : game.headPos(t, 1.0)); same.push(!o); });   // (into the same one: lower)
        if (e.shape === 'pierce') for (const to of ends) to.addScaledVector(to.clone().sub(from).setY(0).normalize(), e.len || 6);   // a Pierce gem: each arrow on past its enemy
        if (!LIGHT || !near) { for (const to of ends) game.fx.arrow(from, to, false, col, el); return; }
        // Dark fantasy (20 Nov 2026, the user: close up it looked like one arrow; a mid-air split and curving halves didn't look
        // natural; it still looked like one, two arrows should come out of the bow; then: at the same time, not one after the other):
        // two arrows leave the bow together, half a metre apart, one above the other and each on the side of its own enemy, and fly
        // straight, each trailing a streak of lightning (an arrow's dark shaft alone is lost in the dark: you saw only its glowing
        // tip), joined by a crackling tether (Lightning Arrow, a bolt, looks nothing like it); into one enemy they strike two places
        // on it (a shoulder each), so their lanes stay apart all the way
        const dir = new THREE.Vector3(ends[0].x - from.x, 0, ends[0].z - from.z).normalize(), side = new THREE.Vector3(-dir.z, 0, dir.x);
        const sideOf = to => Math.sign((to.x - from.x) * side.x + (to.z - from.z) * side.z) || 1, s1 = ends[1] && !same[1] ? sideOf(ends[1]) : 1;
        const w = ends.map((to, i) => i === 0 ? -s1 : i === 1 ? s1 : (i % 2 ? 1 : -1) * s1);
        const starts = ends.map((to, i) => from.clone().addScaledVector(side, w[i] * 0.22).setY(from.y + (i ? -0.1 : 0.1)));
        ends.forEach((to, i) => { if (same[i] || (i === 0 && same.includes(true))) to.addScaledVector(side, w[i] * 0.25); });
        game.fx.light.muzzle(from, dir);   // sparks off the bow as they leave
        const TL = { tail: true }, ms = ends.map((to, i) => game.fx.arrow(starts[i], to, false, col, el, TL)), L = game.fx.light; let f = 0;
        // a crackling tether holding the arrows together all the way (redrawn every other frame while both fly)
        L._run(Math.max(0.08, from.distanceTo(ends[0]) / 32), () => { if (f++ % 2) return; for (let i = 0; i < ms.length - 1; i++) if (ms[i].parent && ms[i + 1].parent) L.bolt(ms[i].position, ms[i + 1].position, O_TETHER); });
      }, 220); } break;
    case 'barrage': if (t && game.DARK && el === 'frost' && near) game.fx.frost.charge(game.handPos(v), 0.15);   // Hail Barrage: a breath of frost first; each hailstone cracks on the target, the last freezes it in a burst of crystals
      // (each arrow at the enemy the server gave it: e.to, the target and up to three round it). One draw held while the six
      // stream off the bow (meshy-hero.js 'barrage'), the string frosting over, a small puff of cold with each
      if (t && !v.c.skill?.('barrage')) bowAnim();
      if (t && game.DARK && el === 'frost' && near) { const F = game.fx.frost, d = new THREE.Vector3(t.x - v.x, 0, t.z - v.z).normalize(); let f = 0;
        F._run(null, 0.7, k => { if (f++ % 2 || !v.c.stringPts?.(SA, SM, SB)) return; F.frostString(SA, SM, SB, Math.min(1, k * 3), d); }); }
      const nA = Math.max(A.arrows, e.to?.length || 0);   // (a Multiply gem: one more hailstone, in e.to)
      if (t) for (let i = 0; i < nA; i++) setTimeout(() => { const tt = (e.to?.[i] && game.ents.get(e.to[i])) || t, to = game.headPos(tt, 1.2), from = game.handPos(v).add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.12));
        if (e.shape === 'pierce') to.addScaledVector(to.clone().sub(from).setY(0).normalize(), e.len || 6);   // a Pierce gem: on past its enemy
        if (v.zone !== game.myZone) return;
        if (!game.DARK || el !== 'frost') return game.fx.arrow(from, to, false, col, el);
        const last = i === nA - 1, frost = game.fx.frost;
        frost.shot(from, to, () => {
          if (v.zone !== game.myZone) return;
          if (last) {
            frost.burst(to, 8, 0.9);
            frost.wave(to, A.splash.r, 0.27);
            frost.decal(to, A.splash.r, 2.5);
            game.snd.play('freeze', tt, { gain: 0.6, rate: 1.2 });
          } else game.snd.play('shatter', tt, { gain: 0.3, rate: 1.3 + i * 0.055 });
        }, { hailIndex: i, finisher: last, accent: frostAccent(e) });
      }, 140 + i * 90); break;
    case 'groundAoe': if (!at) break;
      if (A.hits > 1) { anim('rain');   // Toxic Rain (24 Nov 2026, the user: a nicer effect): the arrow shot at the sky, a sickly cloud gathering over the spot, and each wave of arrows drawn as the server announces it ('wave' events, events.js: fx.rainWave), so a Downpour gem's waves follow the enemy
        if (near) { const h = game.handPos(v).clone(); setTimeout(() => { if (v.zone === game.myZone) game.fx.arrow(h, h.clone().add(new THREE.Vector3(0.5, 9, 0.3)), true, col, el); }, 150); setTimeout(() => { if (v.zone === game.myZone) game.fx.toxicCloud(at); }, 380); }
        break; }
      if (FIRE && A.big && A.delay) { anim('rain');   // Meteor Arrow: an arrow loosed at the sky, a circle burning on the spot, a meteor crashing into it
        const pts = e.pts?.length ? e.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)) : [at], rM = e.pts?.length ? A.radius * SHOWER.r : A.radius;   // a Shower gem (shared/gems.js): several smaller meteors, one after another (pts from the server)
        if (near) { const h = game.handPos(v); setTimeout(() => game.fx.arrow(h, h.clone().add(new THREE.Vector3(0.6, 9, 0.4)), true, col, el), 150); pts.forEach((q, i) => setTimeout(() => { if (v.zone === game.myZone) game.fx.fire.meteor(q, A.delay, rM); }, i * SHOWER.gap * 1000)); }
        pts.forEach((q, i) => setTimeout(() => { if (near) { game.fx.fire.burst(q, rM, i === 0); if (i === 0) game.fx.fire.debris(q); VFX()?.blast(q, rM, 'meteor'); } if (mine) game.shake = i ? Math.max(game.shake, 0.3) : 0.5; kickIf(mine, i ? 0.35 : 0.7); }, (A.delay + i * SHOWER.gap) * 1000)); break; }
      if (FIRE) { anim('power'); if (near) game.fx.fire.charge(game.handPos(v), 0.22);   // Explosive Arrow: the arrow bursts into a fireball where it lands (a Cluster gem, shared/gems.js: into bomblets that streak out to burst round it, e.pts from the server)
        const pts = e.pts?.length ? e.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)) : null, rB = A.radius * CLUSTER.r;
        setTimeout(() => { game.fx.arrow(game.handPos(v), at.clone().setY(0.3), true, col, el); setTimeout(() => { if (!pts) { if (near) game.fx.fire.burst(at, A.radius); if (mine) game.shake = 0.25; return; }
          pts.forEach((q, i) => { if (i && near) game.fx.lob(at.clone().setY(0.6), q.clone().setY(0.15), col, 0.22 + i * CLUSTER.gap, 1.0); setTimeout(() => { if (near && v.zone === game.myZone) game.fx.fire.burst(q, rB); if (mine) game.shake = Math.max(game.shake, 0.2); }, i * CLUSTER.gap * 1000 + (i ? 220 : 0)); }); }, here.distanceTo(at) / 32 * 1000); }, 220); break; }   // (the bomblets: glowing embers lobbed out of the first burst, 24 Nov 2026)
      if (A.big && A.delay) { anim('rain'); game.fx.meteor(at.clone().setY(0.4), A.delay); setTimeout(() => { game.fx.boom(at, col); game.fx.shock(at, A.radius, col); game.fx.impact(at.clone().setY(0.5), el, true); if (mine) game.shake = 0.45; }, A.delay * 1000); break; } // Meteor Arrow
      bowAnim(); setTimeout(() => { const top = A.delay ? at.clone().add(new THREE.Vector3(-2, 10, 1)) : game.handPos(v); game.fx.arrow(top, at.clone().setY(0.3), true, col, el);
        setTimeout(() => { if (el === 'frost') { game.fx.shock(at, A.radius, 0xc8dce6); game.fx.statusBurst(at.clone().setY(0.6), 'frz'); } else game.fx.boom(at, col); if (A.big) { game.fx.shock(at, A.radius, col); if (mine) game.shake = 0.4; } }, (A.delay || here.distanceTo(at) / 32) * 1000); }, 220); break;
    case 'zone': if (!at) break;
      if (A.zone?.k === 'trap' && game.DARK && el === 'frost') {   // Frost Trap: crouch and throw the iron ring along the ground; it lands with a clank and a crack of frost
        if (!v.c.skill?.('trap')) bowAnim();
        if (near) {
          game.snd.play('icecast', v, { gain: 0.5, rate: 1.2 });
          setTimeout(() => {
            if (v.zone !== game.myZone) return;
            game.fx.frost.throwTrap(game.handPos(v), at.clone().setY(0.05), 0.42);
            setTimeout(() => {
              if (v.zone !== game.myZone) return;
              lightTrapBranches(game.fx.frost, frostAccent(e), at);
              game.snd.play('thunk', at, { gain: 0.7 });
              game.snd.play('icecrack', at, { gain: 0.5, rate: 1.4 });
              VFX()?.blast(at, 1.6, 'trap', 0.2);
              VFX()?.elem(at.clone().setY(0.2), null, 'frost', false);
              kickIf(mine, 0.15);
            }, 420);
          }, 300);
        }
      } else if (A.zone?.k === 'blizzard' && game.DARK && el === 'frost') {   // Blizzard: both arms hurl an orb of ice at the sky; it bursts into the storm cloud
        // (made more of 24 Nov 2026, the user: a nicer animation and effect) the cold gathers between his hands as he winds up, snow spirals up
        // round him, a puff of cold is thrown up with the orb, and the orb bursts into a crown of crystals in the sky as the cloud forms; the
        // storm itself (effects.js tickZones): a gust rolling out and a ring of ice crystals at its edge as it opens, snow spiralling in and up,
        // gusts tearing round it, heavy ice bolts bursting into crystals where they strike, the cloud lit from inside, and a last gust as it dies
        if (!v.c.skill?.('blizzard')) anim('rain');
        if (near) { const F = game.fx.frost; game.snd.play('icecast', v, { gain: 0.8, rate: 0.8 }); F.charge(game.headPos(v, 1.3), 0.5); setTimeout(() => { if (v.zone === game.myZone) F.charge(game.headPos(v, 1.5), 0.25); }, 250);
          for (let i = 0; i < 16; i++) { const a = i * 0.4, rr = 0.6 + i * 0.03; game.fx.norm.spawn(v.x + Math.cos(a) * rr, 0.1 + i * 0.1, v.z + Math.sin(a) * rr, -Math.sin(a) * 2.2, 1.6, Math.cos(a) * 2.2, 0.5 + Math.random() * 0.2, 0.08, 0.03, [0.9, 0.94, 0.97, 0.85], [0.85, 0.9, 0.95, 0]); }
          setTimeout(() => { if (v.zone !== game.myZone) return; F.coldRelease(game.headPos(v, 1.5), new THREE.Vector3(0, 1, 0), 10);
          F.orb(game.headPos(v, 1.3), at.clone().setY(6.8), 0.7, () => { if (v.zone !== game.myZone) return; F.burst(at.clone().setY(6.8), 10, 1.4, 1.1); game.snd.play('icecrack', at, { gain: 0.9, far: 45 }); game.snd.play('gale', at, { gain: 0.9, far: 45 }); if (mine) game.shake = 0.25; }); }, 500); }
      } else if (A.zone?.k === 'rod' && LIGHT) {   // Storm Rod: lightning gathers in his hand, he hurls a crackling iron rod like a javelin, and the sky finds it where it lands
        if (!v.c.skill?.('rod')) bowAnim();
        if (near) { game.fx.light.charge(rhand(), 0.3, 0.8);
          setTimeout(() => { if (v.zone !== game.myZone) return; game.fx.light.throwRod(rhand(), at.clone().setY(0.8), 0.42, () => { if (v.zone !== game.myZone) return;
            game.snd.play('thunder', at, { gain: 0.65, rate: 1.3, far: 45 }); game.snd.play('zap', at, { gain: 0.6 }); VFX()?.blast(at, 2.4, 'rod', 0.5); if (mine) game.shake = Math.max(game.shake, 0.3); kickIf(mine, 0.3); }); }, 320); }
      } else { if (A.zone?.k === 'trap') bowAnim(); else anim('rain'); fly(at.clone().setY(0.2), true); }   // a trap is shot into the ground; the rest called down from the sky
      break;
    case 'buff': if (game.DARK && el === 'frost') {
        if (!v.c.skill?.('ward')) anim('focus');
        if (near) {
          game.snd.play('icecast', v, { gain: 0.7 });
          game.fx.frost.charge(game.headPos(v, 1.1), 0.35);
          setTimeout(() => {
            if (v.zone !== game.myZone) return;
            game.fx.frost.wardRise(v.c.root.position);
            weaveWard(game.fx.frost, frostAccent(e), v.c.root.position);
            VFX()?.rally(game.headPos(v, 0), 'ward');
            game.snd.play('freeze', v, { gain: 0.55, rate: 1.1 });
            kickIf(mine, 0.2);
          }, 330);
        }
        break; }
      if (LIGHT) {   // Stormcaller: power gathering in his raised hand, then a bolt from the sky into it, down through him into the ground
        if (!v.c.skill?.('storm')) anim('focus');
        if (near) { setTimeout(() => { if (v.zone === game.myZone) game.fx.light.charge(rhand(), 0.28, 1.3); }, 180);
          setTimeout(() => { if (v.zone !== game.myZone) return; const h = rhand(); if (h.y < 1.7) h.set(v.x, 2.2, v.z); game.fx.light.called(h, game.headPos(v, 0)); VFX()?.rally(game.headPos(v, 0), 'storm'); kickIf(mine, 0.4);
            game.snd.play('thunder', v, { gain: 0.9, far: 50 }); game.snd.play('zap', v, { gain: 0.6, rate: 0.9 }); if (mine) game.shake = Math.max(game.shake, 0.35); }, 500); }
        break; }
      if (el === 'poison' && VFX()) { anim('focus'); if (near) setTimeout(() => { if (v.zone === game.myZone) VFX().rally(game.headPos(v, 0), 'leech'); }, 330); break; }   // Leeching Venom (Dark, 8 Dec 2026): sick mist driven out, green motes rising round him, acid thrown up
      anim('focus'); if (FIRE) { if (near) { game.fx.fire.pillar(here); const h = here.clone(); setTimeout(() => { if (v.zone === game.myZone) VFX()?.rally(h, 'kindle'); }, 120); } kickIf(mine, 0.25); break; }   // (Dark, 9 Dec 2026: the kit's embers and sparks)   // Kindle: a pillar of fire; the sigil at his feet comes with the buff
      game.fx.aura(here, col); break;
    case 'vault': v.c.skill?.('leap'); if (FIRE) { kickIf(mine, 0.25); if (near) { game.fx.fire.launch(here); VFX()?.blast(here, 1.8, 'vault', 0.3); if (e.comet) { const F = game.fx.fire; F._run(null, 0.55, () => { if (v.zone === game.myZone) F.trail(game.headPos(v, 0.9)); }); F.embers({ x: here.x, y: 0.5, z: here.z }, 20, 3, 4); } } break; }   // a Comet gem (24 Nov 2026): he trails flame through the leap, embers off the launch
      game.fx.boom(here, col); break; // the fire left behind comes as a zone
    case 'swarm': anim('power'); if (t) { const to = game.headPos(t, 1.0).clone(); fly(to, true, () => { if (v.zone !== game.myZone) return; game.fx.swarmBurst(to); game.snd.play('poison', t, { gain: 0.7, rate: 0.6 }); }); } break;   // Plague Swarm (24 Nov 2026): the arrow carries the swarm to its prey and bursts into flies on it (the swarm itself is a zone, effects.js)
    case 'orb': if (LIGHT) { if (!v.c.skill?.('orb')) anim('power');   // Ball Lightning: it gathers between his hands and he pushes it off (the orb: a zone, lightning.js, gathering for 0.45 s)
        if (near) setTimeout(() => { if (v.zone !== game.myZone) return; game.snd.play('zap', v, { gain: 0.7, rate: 0.75 }); game.snd.play('magic', v, { rate: 1.4, gain: 0.35 }); }, 450); break; }
      anim('power'); break; // the orb itself comes as a zone
    case 'selfAoe': if (game.DARK && el === 'frost') { if (!v.c.skill?.('nova')) anim('focus');   // Frost Nova: his fist hits the ground; a dome of ice swells out and shatters, a shockwave, two rings of crystals, rime left behind
        if (near) game.snd.play('icecast', v, { gain: 0.6, rate: 0.9 });
        setTimeout(() => { if (v.zone !== game.myZone) return; const c = game.headPos(v, 0); game.fx.frost.dome(c, A.radius, 0.6, true); game.fx.frost.wave(c, A.radius); game.fx.frost.spikes(c, A.radius * 0.9, 13, 2); game.fx.frost.decal(c, A.radius, 3.5); game.fx.statusBurst(game.headPos(v, 0.8), 'frz');
          game.snd.play('freeze', v, { gain: 1 }); game.snd.play('thump', v, { gain: 0.6 }); setTimeout(() => game.snd.play('shatter', v, { gain: 0.9, rate: 0.9 }), 520); VFX()?.blast(c, A.radius, 'nova'); if (mine) game.shake = 0.4; kickIf(mine, 0.6); }, 320); break; }
      anim('focus'); if (el !== 'frost') { if (FIRE && near) game.fx.fire.burst(here, A.radius); else { game.fx.shock(here, A.radius, col); game.fx.boom(here, col); } if (mine) game.shake = 0.3; break; }   // (a nova of another element)
      game.fx.iceSpikes(here, A.radius * 0.8, 16); game.fx.shock(here, A.radius, 0xc8dce6); game.fx.statusBurst(game.headPos(v, 0.8), 'frz'); game.fx.shards(here.clone().setY(0.6), here.clone().setY(0.6).add(new THREE.Vector3(0.01, 0, 0)), A.radius, Math.PI); if (mine) game.shake = 0.3; break;
  }
}

// the Earthbreaker way's slams (earth.js in Dark fantasy; the plain cracks and rings elsewhere)
const GOLD = 0xc89a4a;
function quakeSkill(e, v, A, t, at, here, mine) {
  const D = game.DARK, E = game.fx.earth, near = () => v.zone === game.myZone, h0 = here.clone(), ms = s => (A.windup ?? 0) * 1000;
  if (!v.c.skill?.(e.s)) v.c.play(e.s === 'roar' ? 'cry' : 'slam', 0.6);
  switch (e.s) {
    case 'fault': { const to = t ? game.headPos(t, 0) : null, dir = new THREE.Vector3(Math.sin(v.rot ?? 0), 0, Math.cos(v.rot ?? 0)); if (to) { dir.set(to.x - h0.x, 0, to.z - h0.z); if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1); dir.normalize(); }
      const len = e.len || A.len, from = h0.clone().addScaledVector(dir, 0.7);
      setTimeout(() => { if (!near()) return; if (D) { E.fissure(from, dir, len, A.width); game.fx.knock(from.clone().setY(0.3), 0xffa050, 0.8, 10); } else game.fx.cracks(from, 1.6, 0xffa040); if (mine) { game.shake = Math.max(game.shake || 0, 0.2); game.kick = Math.max(game.kick || 0, 0.5); } }, ms()); break; }
    case 'tremor': setTimeout(() => { if (!near()) return; if (E.vfx) { E.erupt(h0, A.radius * 0.6, false, 6, false); E.vfx.impact(h0, e.r || A.radius, 'tremor'); } else { game.fx.cracks(h0, A.radius, 0xffa040); if (D) E.erupt(h0, A.radius * 0.6, false, 6); } if (mine) { game.shake = 0.4; game.kick = 0.6; } }, ms()); break;   // (its second blow: the 'erupt' event)
    case 'roar': setTimeout(() => { if (!near()) return; game.fx.rally(h0, GOLD, { r: 3.2, h: 3.2, motes: 36 }); if (E.vfx) E.vfx.roar(h0); else { game.fx.dustBurst(h0, 1.2); game.fx.ring(h0, 4, GOLD, 0.5); } if (mine) game.shake = 0.18; }, 300); break;   // (on the stamp: 0.3 s)
    case 'rift': if (at) game.fx.ring(at, (e.r || A.radius) * 0.5, 0xff7a2a, (A.delay ?? 0.45)); break;   // a hot ring at the spot until it bursts (the 'rift' event)
    case 'spires': setTimeout(() => { if (!near()) return; const r = e.r || A.radius; if (D) { E.spikes(h0, r, r / (A.wave || 14)); E.vfx?.wave(h0, r, r / (A.wave || 14)); } else game.fx.iceSpikes(h0, r, 18); if (!E.vfx) game.fx.cracks(h0, 2, 0xffa040); if (mine) { game.shake = 0.45; game.kick = 0.5; } }, ms()); break;
    case 'titan': if (at) { const r = e.r || A.radius; if (D) E.maul(at, A.delay, r); else game.fx.warn(at.x, at.z, r, A.delay); } if (mine) game.shake = 0.1; break;   // the crash: the 'maul' event
  }
}
