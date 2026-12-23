// Skills as seen (split out of src/main.js): each skill's animation, projectiles and effects when the server says it
// was used (the 'skill' event, src/game/events/attacks.js).
import { ACTIVE } from '../../shared/skills.js';
import {
  earthStyle,
  gatherTremor,
  heraldTitan,
  kindleRift,
  leadSpires,
  liftRoar,
  splitFault,
} from '../render/earthbreaker.js';
import { frostAccent, lightTrapBranches, weaveWard } from '../render/frost-mastery.js';
import { flameStyle, fireArrow, ignite, vaultWake, fireBloom } from '../render/flame-path.js';
import { poisonStyle, venomTrail, venomSplash, leechDraw } from '../render/poison-path.js';
import { boltWake, lightningStyle, stormForks, volleyWake } from '../render/lightning-path.js';
import { RAIN, SHOWER, SALVO, CLUSTER } from '../../shared/gems.js';
import * as THREE from 'three';

let game; // src/main.js's shared state (see its `game`), set before anything here runs
const O_TETHER = { w: 0.022, life: 0.045, br: 0, rough: 0.3, every: 1 }; // Forked Volley's tether between its arrows
// the bowstring's points (stringPts), reused
const SA = new THREE.Vector3();
const SM = new THREE.Vector3();
const SB = new THREE.Vector3();
export function initSkillFx(g) {
  game = g;
}
// the Dark warrior's particle kit (particle-kit.js), null in the other themes
const VFX = () => game.DARK && game.fx.earth.vfx;
const toward = (w, q) => new THREE.Vector3(q.x - w.x, 0, q.z - w.z).normalize();
const kickIf = (mine, k) => {
  if (mine) game.kick = Math.max(game.kick || 0, k);
};

// the enemies an arrow passes within w m of its line from a to b: [creature, how far along it (0-1)], nearest first (a
// Pierce gem's punch-throughs)
function lineFoes(a, b, w) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const L2 = dx * dx + dz * dz || 1;
  const out = [];
  for (const entity of game.ents.values()) {
    if (!entity.d || entity.d.k === 'player' || entity.d.hp <= 0 || entity.zone !== game.myZone) {
      continue;
    }
    const k = ((entity.x - a.x) * dx + (entity.z - a.z) * dz) / L2;
    if (k < 0.05 || k > 1) continue;
    const px = a.x + dx * k - entity.x;
    const pz = a.z + dz * k - entity.z;
    if (px * px + pz * pz < w * w) out.push([entity, k]);
  }
  return out.sort((p, q) => p[1] - q[1]);
}

// draws a part of a skill later, unless its caster has left for another place by then
function drawLater(caster, action, milliseconds) {
  setTimeout(() => {
    if (caster.zone === game.myZone) action();
  }, milliseconds);
}

// play a skill's animation and effects from the server's 'skill' event
export function playSkill(e, v) {
  if (!v || v.zone !== game.myZone) return;
  const skill = ACTIVE[e.s];
  const t = e.tid && game.ents.get(e.tid);
  const at = e.x != null ? new THREE.Vector3(e.x, 0, e.z) : null;
  const here = game.headPos(v, 0);
  const mine = e.id === game.myId;
  const bowAnim = () => v.c.play(v.c.weapon === 'crossbow' ? 'xbow' : 'bow', 0.45);
  switch (e.s) {
    // the warrior's blows (looks redone better skill effects; effects.js sweep / cracks / knock / rally / whirl /
    // chargeRun) a blow at one enemy: the arc swept from the warrior through it (reach: its distance), then the knock
    // where it lands the warrior's blows (looks redone better skill effects; effects.js sweep / cracks / knock / rally
    // / whirl / chargeRun). Dark fantasy: the steel arcs stay, the knocks, cracks and rallies become the particle kit's
    // (particle-kit.js), each on its clip's contact frame (meshy-warrior.js MOVES), with the camera's kick a blow at one
    // enemy: the arc swept from the warrior through it (reach: its distance), then the knock where it lands
    case 'heavy':
      if (!v.c.skill?.('heavy')) v.c.swing();
      if (t) {
        drawLater(v, () => {
          const q = game.headPos(t, 0);
          const w = game.headPos(v, 0);
          const reach = Math.max(1.4, Math.hypot(q.x - w.x, q.z - w.z) + 0.4);
          const V = VFX();
          // (Dark: the weapon's trail draws the swing; the flat arc is the other themes')
          if (V) {
            if (v.zone === game.myZone) V.strike(game.headPos(t, 1.0), toward(w, q), 'heavy');
          } else {
            game.fx.sweep(w, Math.atan2(q.x - w.x, q.z - w.z), reach, 0xffb060, {
              arc: 1.2,
              y: 1.0,
              tilt: 0.35,
              dur: 0.24,
            });
            game.fx.knock(game.headPos(t, 1.0), 0xffd8a0, 1, 14);
            game.fx.dust(q);
          }
          if (mine) game.shake = 0.16;
          kickIf(mine, 0.35);
        }, 400);
      }
      break;
    case 'cleave': {
      if (!v.c.skill?.('cleave')) v.c.swing();
      const V = VFX();
      // (two sweeps in the clip: the hit on the first, 0.22 s; the second at 0.58)
      const near = () => v.zone === game.myZone;
      drawLater(v, () => {
        if (V) {
          if (near()) {
            V.sweep({
              place: v.c.root.position,
              facing: v.rot,
              reach: skill.radius + 0.3,
              arc: 1.5,
              duration: 0.3,
              color: [1.3, 0.5, 0.2],
              count: 110,
            });
          }
        } else {
          game.fx.sweep(here, v.rot, skill.radius + 0.3, 0xe8703a, { arc: 1.5, y: 1.0, dur: 0.32, sparks: 16 });
        }
        kickIf(mine, 0.2);
      }, 200);
      if (V) {
        drawLater(v, () => {
          if (near()) {
            V.sweep({
              place: v.c.root.position,
              facing: v.rot + Math.PI,
              reach: skill.radius,
              arc: 1.3,
              duration: 0.3,
              color: [1.2, 0.4, 0.15],
              count: 60,
            });
          }
        }, 560);
      }
      break;
    }
    case 'slam':
      if (!v.c.skill?.('slam')) v.c.play('slam', 0.6);
      drawLater(v, () => {
        const V = VFX();
        if (V) {
          if (v.zone === game.myZone) {
            V.impact(here, skill.radius, 'slam');
            game.fx.earth.erupt(here, { radius: skill.radius * 0.6, rocks: 7, hasSpikes: false });
          }
        } else {
          game.fx.cracks(here, skill.radius, 0xffa040);
        }
        if (mine) game.shake = 0.4;
        kickIf(mine, 0.5);
      }, 450);
      break;
    case 'leap':
      v.c.skill?.('leap');
      if (VFX()) {
        if (v.zone === game.myZone) VFX().impact(here, 1.6, 'hop');
      } else {
        game.fx.dustBurst(here, 0.8);
      }
      break; // the landing: 'land' in events/landings.js (cracks)
    case 'warcry': {
      if (!v.c.skill?.('warcry')) v.c.play('cry', 0.7);
      const V = VFX(); // (Dark: on the shout, 0.3 s in)
      if (V) {
        drawLater(v, () => {
          if (v.zone !== game.myZone) return;
          V.rally(game.headPos(v, 0), 'warcry');
          if (mine) game.shake = 0.12;
          kickIf(mine, 0.2);
        }, 300);
      } else {
        game.fx.rally(here, 0xff5a2a, { r: 3.2, h: 3.4 });
        if (mine) game.shake = 0.12;
      }
      break;
    }
    case 'whirl': {
      const n = 3 + (e.n || 0);
      const dur = 0.15 + n * 0.25;
      if (!v.c.skill?.('whirl', n)) v.c.play('spin', 0.85);
      if (VFX()) {
        if (v.zone === game.myZone) VFX().spin(v.c.root.position, skill.radius, dur);
      } else {
        game.fx.whirl(v.c.root.position, skill.radius, dur, 0xe8703a);
      }
      break;
    }
    // the warrior's tree skills (docs/warrior-paths.md): the Meshy warrior plays its own clips (skill), the code-built
    // figure its nearest move
    case 'bash':
      if (!v.c.skill?.('bash')) v.c.swing();
      if (t) {
        drawLater(v, () => {
          const V = VFX();
          const q = game.headPos(t, 0);
          if (V && v.zone === game.myZone) {
            V.strike(game.headPos(t, 1.1), toward(game.headPos(v, 0), q), 'bash');
          } else {
            game.fx.knock(game.headPos(t, 1.1), 0xd8e4f0, 1.1, 18);
            game.fx.shock(q, 1.6, 0x8ab0d0);
          }
          if (mine) game.shake = 0.2;
          kickIf(mine, 0.3);
        }, 300);
      }
      break;
    case 'wall': {
      if (!v.c.skill?.('wall') && !v.c.skill?.('block')) v.c.play('cry', 0.5);
      const V = VFX(); // (Dark: as the shield comes up, 0.25 s)
      if (V) {
        drawLater(v, () => {
          if (v.zone === game.myZone) V.rally(game.headPos(v, 0), 'wall');
        }, 250);
      } else {
        game.fx.rally(here, 0x8ab0d0, { r: 2.6, h: 2.8, motes: 28 });
      }
      break;
    }
    case 'riposte': {
      if (!v.c.skill?.('riposte') && !v.c.skill?.('taunt')) v.c.play('cry', 0.5);
      const V = VFX();
      if (V) {
        drawLater(v, () => {
          if (v.zone === game.myZone) V.rally(game.headPos(v, 0), 'riposte');
        }, 250);
      } else {
        game.fx.rally(here, 0xb8c8d8, { r: 2.2, h: 2.4, motes: 20, shell: false });
      }
      break;
    }
    case 'charge': {
      // the arrival: 'land' with ch (events/landings.js)
      v.c.skill?.('charge');
      const to = t ? game.headPos(t, 0) : at;
      if (to) game.fx.chargeRun(here, to, 0x8ab0d0);
      else game.fx.dustBurst(here, 1.6);
      if (VFX() && v.zone === game.myZone) VFX().charge(v.c.root.position, 0.45);
      break;
    }
    case 'unbreakable': {
      const stamp = !!v.c.skill?.('unbreakable');
      if (!stamp && !v.c.skill?.('block')) v.c.play('cry', 0.7);
      drawLater(
        v,
        () => {
          if (v.zone !== game.myZone) return;
          const V = VFX();
          if (V) V.rally(game.headPos(v, 0), 'unbreakable');
          else game.fx.rally(here, 0xf0d890, { r: 3.4, h: 4.5, motes: 44 });
          // (with the Dark warrior's stamp: on his foot coming down, 0.3 s)
          if (mine) game.shake = stamp ? 0.2 : 0.1;
          kickIf(mine && stamp, 0.3);
        },
        stamp ? 300 : 0,
      );
      break;
    }
    case 'execute':
      if (!v.c.skill?.('execute') && !v.c.skill?.('upslash')) v.c.swing();
      if (t) {
        drawLater(v, () => {
          const q = game.headPos(t, 0);
          const w = game.headPos(v, 0);
          const reach = Math.max(1.4, Math.hypot(q.x - w.x, q.z - w.z) + 0.4);
          const V = VFX();
          if (V) {
            if (v.zone === game.myZone) V.strike(game.headPos(t, 1.0), toward(w, q), 'execute');
          } else {
            game.fx.sweep(w, Math.atan2(q.x - w.x, q.z - w.z), reach, 0xd03030, {
              arc: 1.0,
              y: 1.1,
              tilt: -0.7,
              dur: 0.28,
              sparks: 14,
            });
            game.fx.knock(game.headPos(t, 1.0), 0xff6060, 1.2, 10);
            game.fx.blood(game.headPos(t, 1.0), 16);
          }
          if (mine) game.shake = 0.22;
          kickIf(mine, 0.45);
        }, 400);
      }
      break;
    case 'berserk': {
      if (!v.c.skill?.('berserk') && !v.c.skill?.('taunt')) v.c.play('cry', 0.8);
      const V = VFX(); // (Dark: on the roar after the taunt, 1.05 s in)
      if (V) {
        drawLater(v, () => {
          if (v.zone !== game.myZone) return;
          const p = game.headPos(v, 0);
          V.rally(p, 'berserk');
          if (mine) game.shake = 0.25;
          kickIf(mine, 0.35);
        }, 1050);
      } else {
        game.fx.rally(here, 0xff3a2a, { r: 3.6, h: 5, motes: 50 });
        if (mine) game.shake = 0.2;
      }
      break;
    }
    // Earthbreaker (docs/warrior-paths.md; earth.js): the slams land on the windup; the eruptions, aftershocks, Molten
    // Rift's blast and the maul's crash come with the server's 'quake' events (events/quakes.js), where and when they hit
    case 'fault':
    case 'tremor':
    case 'roar':
    case 'rift':
    case 'spires':
    case 'titan':
      quakeSkill(e, v, skill, t, at, here, mine);
      break;
    default:
      if (skill?.cls === 'archer') archerSkill(e, v, skill, t, at, here, mine, bowAnim);
  }
}

function fireImpact(point, radius, style, meteor, first, mine) {
  const fire = game.fx.fire;
  fire.burst(point, radius, meteor && first, false);
  fireBloom(fire, style, point, radius, meteor);
  if (meteor) {
    if (first) fire.debris(point);
    VFX()?.blast(point, radius, 'meteor');
    kickIf(mine, first ? 0.7 : 0.35);
  }
  if (mine) game.shake = Math.max(game.shake || 0, meteor ? (first ? 0.5 : 0.3) : 0.25);
}

function fireGround(event, caster, skill, at, mine, color, style) {
  const meteor = skill.big;
  const gem = meteor ? SHOWER : CLUSTER;
  const points = event.pts?.length ? event.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)) : [at];
  const radius = (event.r ?? skill.radius) * (event.pts?.length ? gem.r : 1);
  const flight = event.flight ?? Math.hypot(at.x - caster.x, at.z - caster.z) / 30;
  const delay = skill.delay ?? 0.2;
  const fire = game.fx.fire;
  const later = (seconds, action) =>
    drawLater(caster, action, seconds * 1000);

  if (!meteor) fire.charge(game.handPos(caster), delay);
  later(meteor ? 0.15 : delay, () => {
    const hand = game.handPos(caster).clone();
    const end = meteor ? hand.clone().add(new THREE.Vector3(0.6, 9, 0.4)) : at.clone().setY(0.3);
    const duration = meteor ? hand.distanceTo(end) / 32 : Math.max(0.08, flight);
    game.fx.arrow(hand, end, true, color, 'fire', { speed: hand.distanceTo(end) / duration });
    fireArrow(fire, style, hand, end, duration);
  });
  points.forEach((point, index) => {
    const gap = index * gem.gap;
    if (meteor) {
      later(flight + gap, () => fire.meteor(point, delay, radius, style));
    } else if (index) {
      later(flight + delay, () => {
        game.fx.lob(at.clone().setY(0.6), point.clone().setY(0.15), color, gap, 1);
      });
    }
    later(flight + delay + gap, () => fireImpact(point, radius, style, meteor, !index, mine));
  });
}

// archer skills, drawn by their kind of shot in their element's colour (docs/archer-paths.md)
function archerSkill(e, v, A, t, at, here, mine, bowAnim) {
  const el = A.el;
  const col = game.ELEMENT_COLORS[el] || 0xffd060;
  const anim = name => {
    if (!v.c.skill?.(name)) bowAnim();
  };
  // a Shape gem (e.shape: Pierce, Rain, Salvo; shared/gems.js) on a single shot or Ice Shot: the arrows it looses
  // instead, and `after` when the first lands on the target (a cone's shards burst there as ever)
  const shaped = e.shape && t && (A.kind === 'single' || A.kind === 'fork' || A.kind === 'cone') ? e.shape : null;
  // (clone: the shared vector is reused by every call)
  const shapedShot = after => {
    const to = game.headPos(t, 1.2).clone();
    const flight = () => (game.handPos(v).distanceTo(to) / 32) * 1000;
    const near2 = () => v.zone === game.myZone;
    if (shaped === 'pierce') {
      anim('power');
      if (LIGHT && near) game.fx.light.charge(game.handPos(v), 0.22);
      if (FIRE && near) game.fx.fire.charge(game.handPos(v), 0.22, 20);
      // a Pierce gem: a lance of light. The arrow flies on past the target to the end of its line (e.len m) with a long
      // glow tail, punching a ring of its colour out through each enemy on the line as it passes (with that element's
      // hit), the air torn behind it; a Multiply gem's twin follows it down the line as a phantom
      const loose = ghost => {
        if (!near2()) return;
        const from = game.handPos(v).clone();
        const dir = to.clone().sub(from).setY(0).normalize();
        const end = to.clone().addScaledVector(dir, e.len || 6);
        const distance = from.distanceTo(end);
        game.fx.arrow(from, end, true, col, el, { lance: true, ghost, tail: LIGHT });
        if (FIRE && !ghost) {
          game.fx.fire.line(from, end, false);
        } else if (!ghost) game.fx.streak(from, end, col, false);
        for (const [o, k] of lineFoes(from, end, 0.9)) {
          drawLater(v, () => {
            if (v.zone !== game.myZone) return;
            const p = game.headPos(o, 1.1).clone();
            game.fx.pierceRing(p, dir, col, 1.0);
            game.fx.impact(p, el || null, false);
            if (!ghost) game.snd.play('hit', o, { gain: 0.3, rate: 1.4 });
          }, ((k * distance) / 32) * 1000);
        }
        // (back: a Return gem's arrow from the end of the line)
        if (!ghost) back(end, (distance / 32) * 1000 + 60);
      };
      drawLater(v, () => {
        loose(false);
        if (after) drawLater(v, after, flight());
        if (e.twin) {
          drawLater(v, () => {
            game.fx.castFlash(game.handPos(v), el);
            loose(true);
          }, 70);
        }
      }, 220);
      if (mine) game.shake = 0.12;
    } else if (shaped === 'rain') {
      anim('rain');
      const at = game.headPos(t, 0).clone(); // the arrow shot at the sky, then arrows falling on the spot in waves
      if (near) {
        const h = game.handPos(v);
        drawLater(v, () => game.fx.arrow(h, h.clone().add(new THREE.Vector3(0.5, 9, 0.3)), true, col, el), 150);
      }
      drawLater(v, () => {
        if (!near2()) return;
        game.fx.rain(at, RAIN.r, RAIN.waves, col, el);
        game.snd.play(el === 'frost' ? 'icecrack' : el === 'fire' ? 'fire' : el === 'poison' ? 'poison' : 'arrow', at, {
          gain: 0.6,
        });
        if (after) after();
      }, 220 + RAIN.delay * 1000);
    } else if (shaped === 'salvo') {
      // three quick arrows off one held draw
      if (!v.c.skill?.('barrage')) bowAnim();
      for (let index = 0; index < SALVO.n; index++) {
        drawLater(v, () => {
          if (!near2()) return;
          game.fx.arrow(game.handPos(v), game.headPos(t, 1.2), index === 0, col, el, LIGHT ? { tail: true } : null);
          if (index) game.snd.play('bow', v, { gain: 0.5, rate: 1.1 });
          if (!index && after) drawLater(v, after, flight());
        }, 220 + index * SALVO.gap * 1000);
      }
    }
  };
  // (the Lightning path's skills draw with lightning.js)
  const FIRE = game.DARK && el === 'fire';
  const LIGHT = game.DARK && el === 'lightning';
  const near = v.zone === game.myZone;
  const flames = FIRE && near ? flameStyle(e) : null;
  // a Ballista gem (shared/gems.js): he crouches and sets the turret (the zone draws it; its shots are 'bshot' events)
  if (e.ballista) {
    if (!v.c.skill?.('trap')) bowAnim();
    if (near) game.snd.play('anvil', v, { gain: 0.4, rate: 1.3 });
    return;
  }
  // a Return gem: the arrow comes back the way a thrown blade does, swinging out wide on a curve, turning end over end
  // with a glowing wake, a ring where it turned, and a flare in his hand as he catches it (end cloned now: headPos
  // hands out one shared vector)
  const back = (end, delay) => {
    if (!e.ret || !near) return;
    const e0 = end.clone();
    drawLater(v, () => {
      if (v.zone !== game.myZone) return;
      const h = game.handPos(v).clone();
      const d = h.clone().sub(e0);
      const L = d.length() || 1;
      const side = new THREE.Vector3(-d.z, 0, d.x)
        .normalize()
        .multiplyScalar((Math.random() < 0.5 ? -1 : 1) * (0.9 + L * 0.12));
      game.fx.pierceRing(e0, d.clone().normalize(), col, 0.7);
      game.fx.arrow(e0, h, false, col, el, {
        via: e0
          .clone()
          .lerp(h, 0.5)
          .add(side)
          .setY(Math.max(e0.y, h.y) + 0.8),
        spin: 1,
        speed: 24,
        wake: true,
        tail: LIGHT,
        catchFx: true,
      });
      game.snd.play('arrow', e0, { gain: 0.5, rate: 0.85 });
    }, delay);
  };
  // a Multiply gem: the second arrow is a phantom of the first, all glow in the skill's colour, loosed a hair after it
  // a third of a metre to the side and flying beside it with a spectral wake; a flare off the bow as it leaves (toFn:
  // where to, read when it leaves)
  const twin = (toFn, heavy = false, delay = 290) => {
    if (!e.twin) return;
    drawLater(v, () => {
      if (v.zone !== game.myZone) return;
      const from = game.handPos(v).clone();
      const to = toFn().clone();
      const d = to.clone().sub(from).setY(0).normalize();
      const side = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(0.32);
      game.fx.castFlash(from, el);
      game.fx.arrow(from.add(side), to.addScaledVector(side, 0.5), heavy, col, el, { ghost: true, tail: LIGHT });
    }, delay);
  };
  // his right hand, where the Lightning casts leave from   // the Fire path's skills draw with fire.js
  const rhand = () => {
    const p = new THREE.Vector3();
    return v.c.handR?.(p) && p.y > 0.3 ? p : game.handPos(v);
  };
  const poison = game.DARK && el === 'poison' && near ? poisonStyle(e.rank) : null;
  const charge = LIGHT ? lightningStyle(e.rank, e.mt) : null;
  const fly = (to, heavy, then) =>
    drawLater(v, () => {
      if (v.zone !== game.myZone) return;
      const from = game.handPos(v);
      const trail = poison && venomTrail(game.fx, e.s, e.rank, from, to);
      const options = trail ? { venomTrail: trail } : null;
      if (charge && e.s === 'mark') {
        game.fx.arrow(from, to, heavy, col, el, { tail: true, current: volleyWake(game.fx, from, to, charge, 1) });
      } else {
        game.fx.arrow(from, to, heavy, col, el, options);
      }
      if (then) drawLater(v, then, Math.max(0.08, from.distanceTo(to) / 32) * 1000);
    }, 220);
  if (el && near && !FIRE && !LIGHT) {
    drawLater(v, () => game.fx.castFlash(game.handPos(v), el), 160);
  }
  switch (A.kind) {
    case 'single':
    case 'fork':
      if (shaped) {
        shapedShot();
        break;
      }
      anim('power');
      // Lightning Arrow, Conductive Mark: lightning drawn into the arrow; it crackles in flight and bursts in arcs on
      // the target
      if (LIGHT && near) game.fx.light.charge(game.handPos(v), 0.22);
      if (t && LIGHT && A.bolt) {
        // Lightning Arrow (Dark fantasy): no arrow, a bolt of lightning; its leaps are drawn by the 'arc' events
        // (events.js) while he draws, the bowstring turns to lightning (redrawn every other frame); on the release,
        // sparks thrown off the bow, the bolt, the air along it left glowing, and the ground under the enemy scorched
        if (near) {
          const light = game.fx.light;
          let f = 0;
          light._run(0.22, k => {
            if (f++ % 2 || !v.c.stringPts?.(SA, SM, SB)) return;
            light.charString(SA, SM, SB, k);
          });
        }
        drawLater(v, () => {
          if (v.zone !== game.myZone) return;
          const from = game.handPos(v);
          const to = game.headPos(t, 1.2);
          const d = new THREE.Vector3(to.x - from.x, 0, to.z - from.z).normalize();
          game.fx.light.muzzle(from, d, true);
          game.fx.light.beam(from, to, true);
          boltWake(game.fx, from, to, charge);
          game.fx.fire.scorch({ x: t.x, z: t.z }, 0.55, 4, 0.22);
          // a Multiply gem: a second bolt, a hair after, a lane beside the first
          if (e.twin) {
            drawLater(v, () => {
              if (v.zone !== game.myZone) return;
              const s = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(0.3);
              game.fx.light.beam(
                game.handPos(v).clone().add(s),
                game.headPos(t, 1.2).clone().addScaledVector(s, 0.6),
                false,
              );
            }, 90);
          }
          // a Return gem: a bolt back
          if (e.ret) {
            drawLater(v, () => {
              if (v.zone === game.myZone) game.fx.light.beam(game.headPos(t, 1.2), game.handPos(v), false);
            }, 160);
          }
          game.snd.play('thunder', t, { gain: 0.35, rate: 1.6 });
          if (mine) game.shake = 0.18;
        }, 220);
        break;
      }
      if (flames && t) {
        const fire = game.fx.fire;
        fire.charge(game.handPos(v), 0.22, 20);
        const end = game.headPos(t, 1.2);
        drawLater(v, () => {
          if (v.zone !== game.myZone) return;
          const hand = game.handPos(v).clone();
          const duration = Math.max(0.08, hand.distanceTo(end) / 32);
          game.fx.arrow(hand, end, true, col, el);
          fireArrow(fire, flames, hand, end, duration);
          drawLater(v, () => {
            if (v.zone !== game.myZone) return;
            ignite(fire, flames, game.headPos(t, 0.35));
            game.snd.play('fire', t, { gain: 0.45, rate: 1.3 });
          }, duration * 1000);
        }, 220);
        twin(() => game.headPos(t, 1.2));
        back(end, 280 + (game.handPos(v).distanceTo(end) / 32) * 1000);
        break;
      }
      if (t) {
        let then;
        if (poison) {
          then = () => {
            if (v.zone !== game.myZone) return;
            const point = game.headPos(t, 1);
            const infected = A.imbue?.infect;
            VFX()?.poisonHit(point, toward(game.headPos(v, 0), point), infected ? 'contagion' : 'venom');
            venomSplash(game.fx, point, poison, infected);
            if (infected) {
              VFX()?.poisonBurst(game.headPos(t, 0), 1.8, 'small');
              game.snd.play('poison', t, { gain: 0.6, rate: 0.9 });
            }
          };
        } else if (el === 'poison' && A.imbue?.infect && near) {
          then = () => {
            if (v.zone !== game.myZone) return;
            const p = game.headPos(t, 1.0).clone();
            game.fx.rotBurst(p, 3);
            game.fx.shock(game.headPos(t, 0), 1.8, 0x9ab040);
            game.snd.play('poison', t, { gain: 0.6, rate: 0.9 });
          };
        } else {
          then = null;
        }
        // Contagion Shot: spores burst off the hit, a ring of poison at its feet (the infection's own burst comes with
        // the 'fx' event)
        // (twin: a Multiply gem's phantom; back: a Return gem's)
        fly(game.headPos(t, 1.2), true, then);
        twin(() => game.headPos(t, 1.2));
        back(game.headPos(t, 1.2), 220 + (game.handPos(v).distanceTo(game.headPos(t, 1.2)) / 32) * 1000 + 60);
      }
      break;
    case 'cone':
      if (t) {
        const to = game.headPos(t, 1.2);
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
        if (shaped) {
          shapedShot(shardsAt);
          break;
        }
        anim('power');
        // Ice Shot: frost drawn into the arrow; it bursts into crystals on the target, splinters of real ice flying on
        // behind
        if (game.DARK && el === 'frost') {
          if (near) game.fx.frost.charge(game.handPos(v), 0.22);
          // while he draws, the bowstring frosts over, the cold gathering at the arrow's head; a puff of cold off the
          // bow as it goes
          if (near) {
            const frost = game.fx.frost;
            const d = new THREE.Vector3(t.x - v.x, 0, t.z - v.z).normalize();
            let f = 0;
            frost._run(null, 0.22, k => {
              if (f++ % 2 || !v.c.stringPts?.(SA, SM, SB)) return;
              frost.frostString(SA, SM, SB, k, d);
            });
            drawLater(v, () => {
              if (v.zone !== game.myZone) return;
              frost.shot(game.handPos(v), to, shardsAt, { accent: frostAccent(e) });
            }, 220);
          }
        } else {
          fly(to, true, shardsAt);
        }
        {
          const to2 = to.clone();
          twin(() => to2);
        }
        back(to, 220 + (game.handPos(v).distanceTo(to) / 32) * 1000 + 60);
      } else {
        anim('power');
      }
      break; // (twin: a Multiply gem's phantom, no second burst; back: a Return gem's)
    case 'pierce':
      anim('power');
      if (t) {
        const from = game.handPos(v).clone();
        const dir = game.headPos(t, 1.2).sub(from).setY(0).normalize();
        const to = from.clone().addScaledVector(dir, e.len ?? A.len);
        if (FIRE) {
          if (!near) break;
          game.fx.fire.charge(from, 0.22, 34);
          drawLater(v, () => {
            if (v.zone !== game.myZone) return;
            game.fx.fire.phoenix(from, to, flames, A.width);
            kickIf(mine, 0.45);
          }, 220);
          if (e.twin) {
            drawLater(v, () => {
              if (v.zone !== game.myZone) return;
              game.fx.castFlash(from, el);
              game.fx.arrow(from, to, false, col, el, { ghost: true });
            }, 290);
          }
          back(to, 280 + (from.distanceTo(to) / 30) * 1000);
          if (mine) game.shake = 0.35;
          break;
        }
        if (poison) {
          fly(to, true);
          drawLater(v, () => {
            if (v.zone !== game.myZone) return;
            game.fx.streak(from, to, col, true);
            game.snd.play('poison', v, { rate: 1.25, gain: 0.65 });
            if (e.twin) fly(to, false);
          }, 220);
          back(to, 220 + (from.distanceTo(to) / 36) * 1000);
          break;
        }
        back(to, 220 + (from.distanceTo(to) / 32) * 1000 + 60);
        drawLater(v, () => {
          game.fx.arrow(from, to, true, col, el);
          game.fx.streak(from, to, col, A.big);
          // Phoenix Arrow's wings
          if (A.big) {
            const side = new THREE.Vector3(-dir.z, 0, dir.x);
            for (const w of [-1, 1]) {
              const o = side
                .clone()
                .multiplyScalar(w * 0.7)
                .setY(0.25);
              game.fx.streak(from.clone().add(o.clone().multiplyScalar(0.3)), to.clone().add(o), col, false);
            }
          }
        }, 220);
        if (e.twin) {
          drawLater(v, () => {
            if (v.zone === game.myZone) {
              game.fx.castFlash(from, el);
              game.fx.arrow(from, to, false, col, el, { ghost: true, tail: LIGHT });
            }
          }, 290);
        }
        if (mine) game.shake = A.big ? 0.3 : 0.15;
      }
      break; // (a Multiply gem: a phantom down the line)
    case 'multishot':
      bowAnim();
      if (t) {
        if (LIGHT && near) game.fx.light.charge(game.handPos(v), 0.2);
        // Forked Volley (Dark fantasy): while he draws, two arrows of lightning nocked one above the other on the
        // string
        if (LIGHT && near) {
          const light = game.fx.light;
          const d = new THREE.Vector3(t.x - v.x, 0, t.z - v.z).normalize();
          let f = 0;
          light._run(0.22, k => {
            if (f++ % 2 || !v.c.stringPts?.(SA, SM, SB)) return;
            light.twinNock(SM, d, k);
          });
        }
        // Forked Volley: one arrow at the target, the others at the enemies the server picked (e.to): one standing
        // close beside it, else the target again (shared/sim/combat/arrows.js)
        drawLater(v, () => {
          if (v.zone !== game.myZone) return;
          const from = game.handPos(v);
          const ends = [game.headPos(t, 1.2)];
          const same = [false];
          // (into the same one: lower)
          (e.to || []).forEach(id => {
            const o = id && id !== e.tid && game.ents.get(id);
            ends.push(o ? game.headPos(o, 1.2) : game.headPos(t, 1.0));
            same.push(!o);
          });
          // a Pierce gem: each arrow on past its enemy
          if (e.shape === 'pierce') {
            for (const to of ends) {
              to.addScaledVector(to.clone().sub(from).setY(0).normalize(), e.len || 6);
            }
          }
          if (!LIGHT || !near) {
            for (const to of ends) {
              game.fx.arrow(from, to, false, col, el);
            }
            return;
          }
          // Dark fantasy: two arrows leave the bow together, half a metre apart, one above the other and each on the
          // side of its own enemy, and fly straight, each trailing a streak of lightning (an arrow's dark shaft alone
          // is lost in the dark: you saw only its glowing tip), joined by a crackling tether (Lightning Arrow, a bolt,
          // looks nothing like it); into one enemy they strike two places on it (a shoulder each), so their lanes stay
          // apart all the way
          const dir = new THREE.Vector3(ends[0].x - from.x, 0, ends[0].z - from.z).normalize();
          const side = new THREE.Vector3(-dir.z, 0, dir.x);
          const sideOf = to => Math.sign((to.x - from.x) * side.x + (to.z - from.z) * side.z) || 1;
          const s1 = ends[1] && !same[1] ? sideOf(ends[1]) : 1;
          const w = ends.map((to, index) => {
            if (index === 0) return -s1;
            return index === 1 ? s1 : (index % 2 ? 1 : -1) * s1;
          });
          const starts = ends.map((to, index) =>
            from
              .clone()
              .addScaledVector(side, w[index] * 0.22)
              .setY(from.y + (index ? -0.1 : 0.1)),
          );
          ends.forEach((to, index) => {
            if (same[index] || (index === 0 && same.includes(true))) {
              to.addScaledVector(side, w[index] * 0.25);
            }
          });
          game.fx.light.muzzle(from, dir); // sparks off the bow as they leave
          const arrows = ends.map((to, index) => {
            const origin = starts[index];
            const current = volleyWake(game.fx, origin, to, charge, w[index]);
            return game.fx.arrow(origin, to, false, col, el, { tail: true, current });
          });
          const duration = Math.max(0.08, from.distanceTo(ends[0]) / 32);
          let next = 0;
          game.fx.light._run(duration, progress => {
            if (progress < next) return;
            next = progress + 0.034 / duration;
            for (let index = 1; index < arrows.length; index++) {
              const first = arrows[index - 1];
              const second = arrows[index];
              if (!first.parent || !second.parent) continue;
              game.fx.light.bolt(first.position, second.position, charge.tier ? charge.filament : O_TETHER);
            }
          });
        }, 220);
      }
      break;
    case 'barrage':
      // Hail Barrage: a breath of frost first; each hailstone cracks on the target, the last freezes it in a burst of
      // crystals
      if (t && game.DARK && el === 'frost' && near) game.fx.frost.charge(game.handPos(v), 0.15);
      // (each arrow at the enemy the server gave it: e.to, the target and up to three round it). One draw held while
      // the six stream off the bow (meshy-hero.js 'barrage'), the string frosting over, a small puff of cold with each
      if (t && !v.c.skill?.('barrage')) bowAnim();
      if (t && game.DARK && el === 'frost' && near) {
        const frost = game.fx.frost;
        const d = new THREE.Vector3(t.x - v.x, 0, t.z - v.z).normalize();
        let f = 0;
        frost._run(null, 0.7, k => {
          if (f++ % 2 || !v.c.stringPts?.(SA, SM, SB)) return;
          frost.frostString(SA, SM, SB, Math.min(1, k * 3), d);
        });
      }
      const nA = Math.max(A.arrows, e.to?.length || 0); // (a Multiply gem: one more hailstone, in e.to)
      if (t) {
        for (let index = 0; index < nA; index++) {
          drawLater(v, () => {
            const tt = (e.to?.[index] && game.ents.get(e.to[index])) || t;
            const to = game.headPos(tt, 1.2);
            const from = game
              .handPos(v)
              .add(
                new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.12),
              );
            // a Pierce gem: on past its enemy
            if (e.shape === 'pierce') {
              to.addScaledVector(to.clone().sub(from).setY(0).normalize(), e.len || 6);
            }
            if (v.zone !== game.myZone) return;
            if (!game.DARK || el !== 'frost') return game.fx.arrow(from, to, false, col, el);
            const last = index === nA - 1;
            const frost = game.fx.frost;
            frost.shot(
              from,
              to,
              () => {
                if (v.zone !== game.myZone) return;
                if (last) {
                  frost.burst(to, 8, 0.9);
                  frost.wave(to, A.splash.r, 0.27);
                  frost.decal(to, A.splash.r, 2.5);
                  game.snd.play('freeze', tt, { gain: 0.6, rate: 1.2 });
                } else {
                  game.snd.play('shatter', tt, { gain: 0.3, rate: 1.3 + index * 0.055 });
                }
              },
              { hailIndex: index, finisher: last, accent: frostAccent(e) },
            );
          }, 140 + index * 90);
        }
      }
      break;
    case 'groundAoe':
      if (!at) break;
      if (A.pulses) {
        anim('power');
        if (!near) break;
        fly(at.clone().setY(0.3), true);
        A.pulses.forEach((pulse, index) => {
          const radius = (e.r ?? A.radius) * pulse.scale;
          const delay = (e.flight ?? 0) + A.delay + index * A.gap;
          drawLater(v, () => {
            if (v.zone !== game.myZone) return;
            game.fx.shock(at, radius, col);
            if (poison) {
              venomSplash(game.fx, at.clone().setY(0.4), poison, true);
              VFX()?.poisonBurst(at, radius, 'small');
            }
            const last = index === A.pulses.length - 1;
            game.snd.play(last ? 'thump' : 'poison', at, { rate: 1.2 - index * 0.2 });
            if (last && mine) game.shake = Math.max(game.shake, 0.32);
          }, delay * 1000);
        });
        break;
      }
      // Toxic Rain: the arrow shot at the sky, a sickly cloud gathering over the spot, and each wave of arrows drawn
      // as the server announces it ('wave' events, events/zones.js: fx.rainWave), so a Downpour gem's waves follow the enemy
      if (A.hits > 1) {
        anim('rain');
        if (near) {
          const h = game.handPos(v).clone();
          drawLater(v, () => {
            if (v.zone === game.myZone) {
              game.fx.arrow(h, h.clone().add(new THREE.Vector3(0.5, 9, 0.3)), true, col, el);
            }
          }, 150);
          drawLater(v, () => {
            if (v.zone === game.myZone) game.fx.toxicCloud(at);
          }, 380);
        }
        break;
      }
      if (FIRE) {
        anim(A.big ? 'rain' : 'power');
        if (near) fireGround(e, v, A, at, mine, col, flames);
        break;
      }
      // Meteor Arrow
      if (A.big && A.delay) {
        anim('rain');
        game.fx.meteor(at.clone().setY(0.4), A.delay);
        drawLater(v, () => {
          game.fx.boom(at, col);
          game.fx.shock(at, A.radius, col);
          game.fx.impact(at.clone().setY(0.5), el, true);
          if (mine) game.shake = 0.45;
        }, A.delay * 1000);
        break;
      }
      bowAnim();
      drawLater(v, () => {
        const top = A.delay ? at.clone().add(new THREE.Vector3(-2, 10, 1)) : game.handPos(v);
        game.fx.arrow(top, at.clone().setY(0.3), true, col, el);
        drawLater(v, () => {
          if (el === 'frost') {
            game.fx.shock(at, A.radius, 0xc8dce6);
            game.fx.statusBurst(at.clone().setY(0.6), 'frz');
          } else {
            game.fx.boom(at, col);
          }
          if (A.big) {
            game.fx.shock(at, A.radius, col);
            if (mine) game.shake = 0.4;
          }
        }, (A.delay || here.distanceTo(at) / 32) * 1000);
      }, 220);
      break;
    case 'zone':
      if (!at) break;
      if (A.zone?.k === 'trap' && game.DARK && el === 'frost') {
        // Frost Trap: crouch and throw the iron ring along the ground; it lands with a clank and a crack of frost
        if (!v.c.skill?.('trap')) bowAnim();
        if (near) {
          game.snd.play('icecast', v, { gain: 0.5, rate: 1.2 });
          drawLater(v, () => {
            if (v.zone !== game.myZone) return;
            game.fx.frost.throwTrap(game.handPos(v), at.clone().setY(0.05), 0.42);
            drawLater(v, () => {
              if (v.zone !== game.myZone) return;
              lightTrapBranches(game.fx.frost, frostAccent(e), at);
              game.snd.play('thunk', at, { gain: 0.7 });
              game.snd.play('icecrack', at, { gain: 0.5, rate: 1.4 });
              VFX()?.blast(at, 1.6, 'trap', 0.2);
              VFX()?.elementHit(at.clone().setY(0.2), null, 'frost', false);
              kickIf(mine, 0.15);
            }, 420);
          }, 300);
        }
      } else if (A.zone?.k === 'blizzard' && game.DARK && el === 'frost') {
        // Blizzard: both arms hurl an orb of ice at the sky; it bursts into the storm cloud
        // (made more of) the cold gathers between his hands as he winds up, snow spirals up round him, a puff of cold
        // is thrown up with the orb, and the orb bursts into a crown of crystals in the sky as the cloud forms; the
        // storm itself (effects/ground-skills/blizzard.js): a gust rolling out and a ring of ice crystals at its edge
        // as it opens,
        // snow spiralling in and up, gusts tearing round it, heavy ice bolts bursting into crystals where they strike,
        // the cloud lit from inside, and a last gust as it dies
        if (!v.c.skill?.('blizzard')) anim('rain');
        if (near) {
          const frost = game.fx.frost;
          game.snd.play('icecast', v, { gain: 0.8, rate: 0.8 });
          frost.charge(game.headPos(v, 1.3), 0.5);
          drawLater(v, () => {
            if (v.zone === game.myZone) frost.charge(game.headPos(v, 1.5), 0.25);
          }, 250);
          for (let index = 0; index < 16; index++) {
            const a = index * 0.4;
            const rr = 0.6 + index * 0.03;
            game.fx.norm.spawn(
              v.x + Math.cos(a) * rr,
              0.1 + index * 0.1,
              v.z + Math.sin(a) * rr,
              -Math.sin(a) * 2.2,
              1.6,
              Math.cos(a) * 2.2,
              0.5 + Math.random() * 0.2,
              0.08,
              0.03,
              [0.9, 0.94, 0.97, 0.85],
              [0.85, 0.9, 0.95, 0],
            );
          }
          drawLater(v, () => {
            if (v.zone !== game.myZone) return;
            frost.coldRelease(game.headPos(v, 1.5), new THREE.Vector3(0, 1, 0), 10);
            frost.orb(game.headPos(v, 1.3), at.clone().setY(6.8), 0.7, () => {
              if (v.zone !== game.myZone) return;
              frost.burst(at.clone().setY(6.8), 10, 1.4, 1.1);
              game.snd.play('icecrack', at, { gain: 0.9, far: 45 });
              game.snd.play('gale', at, { gain: 0.9, far: 45 });
              if (mine) game.shake = 0.25;
            });
          }, 500);
        }
      } else if (A.zone?.k === 'rod' && LIGHT) {
        // Storm Rod: lightning gathers in his hand, he hurls a crackling iron rod like a javelin, and the sky finds it
        // where it lands
        if (!v.c.skill?.('rod')) bowAnim();
        if (near) {
          game.fx.light.charge(rhand(), 0.3, 0.8);
          drawLater(v, () => {
            if (v.zone !== game.myZone) return;
            game.fx.light.throwRod(rhand(), at.clone().setY(0.8), 0.42, () => {
              if (v.zone !== game.myZone) return;
              game.snd.play('thunder', at, { gain: 0.65, rate: 1.3, far: 45 });
              game.snd.play('zap', at, { gain: 0.6 });
              stormForks(game.fx, at, charge, 1.25);
              VFX()?.blast(at, 2.4, 'rod', 0.5);
              if (mine) game.shake = Math.max(game.shake, 0.3);
              kickIf(mine, 0.3);
            });
          }, 320);
        }
      } else {
        // a trap is shot into the ground; the rest called down from the sky
        if (A.zone?.k === 'trap') bowAnim();
        else anim('rain');
        fly(at.clone().setY(0.2), true);
      }
      break;
    case 'buff':
      if (game.DARK && el === 'frost') {
        if (!v.c.skill?.('ward')) anim('focus');
        if (near) {
          game.snd.play('icecast', v, { gain: 0.7 });
          game.fx.frost.charge(game.headPos(v, 1.1), 0.35);
          drawLater(v, () => {
            if (v.zone !== game.myZone) return;
            game.fx.frost.wardRise(v.c.root.position);
            weaveWard(game.fx.frost, frostAccent(e), v.c.root.position);
            VFX()?.rally(game.headPos(v, 0), 'ward');
            game.snd.play('freeze', v, { gain: 0.55, rate: 1.1 });
            kickIf(mine, 0.2);
          }, 330);
        }
        break;
      }
      if (LIGHT) {
        // Stormcaller: power gathering in his raised hand, then a bolt from the sky into it, down through him into the
        // ground
        if (!v.c.skill?.('storm')) anim('focus');
        if (near) {
          drawLater(v, () => {
            if (v.zone === game.myZone) game.fx.light.charge(rhand(), 0.28, 1.3);
          }, 180);
          drawLater(v, () => {
            if (v.zone !== game.myZone) return;
            const hand = rhand();
            if (hand.y < 1.7) hand.set(v.x, 2.2, v.z);
            const feet = game.headPos(v, 0);
            game.fx.light.called(hand, feet);
            stormForks(game.fx, feet, charge, 1.45);
            VFX()?.rally(feet, 'storm');
            kickIf(mine, 0.4);
            game.snd.play('thunder', v, { gain: 0.9, far: 50 });
            game.snd.play('zap', v, { gain: 0.6, rate: 0.9 });
            if (mine) game.shake = Math.max(game.shake, 0.35);
          }, 500);
        }
        break;
      }
      if (poison) {
        anim('focus');
        drawLater(v, () => {
          if (v.zone !== game.myZone) return;
          const point = game.headPos(v, 0);
          VFX()?.rally(point, 'leech');
          leechDraw(game.fx, point, poison);
        }, 330);
        break;
      }
      anim('focus');
      if (FIRE) {
        if (near) {
          game.fx.fire.pillar(here);
          ignite(game.fx.fire, flames, v.c.root.position, 0.85, 2.45);
          drawLater(v, () => {
            if (v.zone === game.myZone) VFX()?.rally(here, 'kindle');
          }, 120);
        }
        kickIf(mine, 0.25);
        break;
      }
      game.fx.aura(here, col);
      break;
    case 'vault':
      v.c.skill?.('leap');
      if (FIRE) {
        kickIf(mine, 0.25);
        if (!near) break;
        const fire = game.fx.fire;
        const visible = () => v.zone === game.myZone;
        fire.launch(here);
        VFX()?.blast(here, 1.8, 'vault', 0.3);
        vaultWake(fire, flames, () => v.c.root.position, visible);
        if (e.comet) {
          fire._run(null, 0.55, () => {
            if (visible()) fire.trail(game.headPos(v, 0.9));
          });
          fire.embers({ x: here.x, y: 0.5, z: here.z }, 20, 3, 4);
        }
        break;
      }
      // the fire left behind comes as a zone
      game.fx.boom(here, col);
      break;
    case 'swarm':
      anim('power');
      if (t) {
        const to = game.headPos(t, 1.0).clone();
        fly(to, true, () => {
          if (v.zone !== game.myZone) return;
          game.fx.swarmBurst(to);
          game.snd.play('poison', t, { gain: 0.7, rate: 0.6 });
        });
      }
      // Plague Swarm: the arrow carries the swarm to its prey and bursts into flies on it (the swarm itself is a zone,
      // effects.js)
      break;
    case 'orb':
      if (LIGHT) {
        // Ball Lightning: it gathers between his hands and he pushes it off (the orb: a zone, lightning.js, gathering
        // for 0.45 s)
        if (!v.c.skill?.('orb')) anim('power');
        if (near) {
          drawLater(v, () => {
            if (v.zone !== game.myZone) return;
            game.snd.play('zap', v, { gain: 0.7, rate: 0.75 });
            game.snd.play('magic', v, { rate: 1.4, gain: 0.35 });
          }, 450);
        }
        break;
      }
      // the orb itself comes as a zone
      anim('power');
      break;
    case 'selfAoe':
      if (game.DARK && el === 'frost') {
        // Frost Nova: his fist hits the ground; a dome of ice swells out and shatters, a shockwave, two rings of
        // crystals, rime left behind
        if (!v.c.skill?.('nova')) anim('focus');
        if (near) game.snd.play('icecast', v, { gain: 0.6, rate: 0.9 });
        drawLater(v, () => {
          if (v.zone !== game.myZone) return;
          const c = game.headPos(v, 0);
          game.fx.frost.dome(c, A.radius, 0.6, true);
          game.fx.frost.wave(c, A.radius);
          game.fx.frost.spikes(c, A.radius * 0.9, 13, 2);
          game.fx.frost.decal(c, A.radius, 3.5);
          game.fx.statusBurst(game.headPos(v, 0.8), 'frz');
          game.snd.play('freeze', v, { gain: 1 });
          game.snd.play('thump', v, { gain: 0.6 });
          drawLater(v, () => game.snd.play('shatter', v, { gain: 0.9, rate: 0.9 }), 520);
          VFX()?.blast(c, A.radius, 'nova');
          if (mine) game.shake = 0.4;
          kickIf(mine, 0.6);
        }, 320);
        break;
      }
      // (a nova of another element)
      anim('focus');
      if (el !== 'frost') {
        if (FIRE && near) {
          game.fx.fire.burst(here, A.radius);
        } else {
          game.fx.shock(here, A.radius, col);
          game.fx.boom(here, col);
        }
        if (mine) game.shake = 0.3;
        break;
      }
      game.fx.iceSpikes(here, A.radius * 0.8, 16);
      game.fx.shock(here, A.radius, 0xc8dce6);
      game.fx.statusBurst(game.headPos(v, 0.8), 'frz');
      game.fx.shards(
        here.clone().setY(0.6),
        here.clone().setY(0.6).add(new THREE.Vector3(0.01, 0, 0)),
        A.radius,
        Math.PI,
      );
      if (mine) game.shake = 0.3;
      break;
  }
}

// the Earthbreaker way's slams (earth.js in Dark fantasy; the plain cracks and rings elsewhere)
const GOLD = 0xc89a4a;
const FAULT_SPEED = 36; // metres a second

function quakeSkill(e, v, A, t, at, here, mine) {
  const D = game.DARK;
  const earth = game.fx.earth;
  const near = () => v.zone === game.myZone;
  const h0 = here.clone();
  const windupMs = (A.windup ?? 0) * 1000;
  const style = earthStyle(e.mt);
  if (!v.c.skill?.(e.s)) v.c.play(e.s === 'roar' ? 'cry' : 'slam', 0.6);
  switch (e.s) {
    case 'fault': {
      const to = t ? game.headPos(t, 0) : null;
      const dir = new THREE.Vector3(Math.sin(v.rot ?? 0), 0, Math.cos(v.rot ?? 0));
      if (to) {
        dir.set(to.x - h0.x, 0, to.z - h0.z);
        if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1);
        dir.normalize();
      }
      const len = e.len || A.len;
      const from = h0.clone().addScaledVector(dir, 0.7);
      drawLater(v, () => {
        if (!near()) return;
        if (D) {
          earth.vfx.faultLine({ from, direction: dir, length: len, width: A.width, speed: FAULT_SPEED });
          splitFault(earth, style, { from, direction: dir, length: len, speed: FAULT_SPEED, width: A.width });
          game.fx.knock(from.clone().setY(0.3), 0xffa050, 0.8, 10);
        } else {
          game.fx.cracks(from, 1.6, 0xffa040);
        }
        if (mine) {
          game.shake = Math.max(game.shake || 0, 0.2);
          game.kick = Math.max(game.kick || 0, 0.5);
        }
      }, windupMs);
      break;
    }
    case 'tremor':
      drawLater(v, () => {
        if (!near()) return;
        if (earth.vfx) {
          earth.erupt(h0, { radius: A.radius * 0.6, rocks: 6 });
          earth.vfx.impact(h0, e.r || A.radius, 'tremor');
          gatherTremor(earth, style, h0, e.r || A.radius, A.erupt.delay);
        } else {
          game.fx.cracks(h0, A.radius, 0xffa040);
        }
        if (mine) game.shake = 0.4;
        kickIf(mine, 0.6);
      }, windupMs);
      break; // (its second blow: the 'erupt' event)
    case 'roar':
      drawLater(v, () => {
        if (!near()) return;
        game.fx.rally(h0, D ? style.glow : GOLD, { r: 3.2, h: 3.2, motes: 36 });
        if (earth.vfx) {
          earth.vfx.roar(h0);
          liftRoar(earth, style, h0);
        } else {
          game.fx.dustBurst(h0, 1.2);
          game.fx.ring(h0, 4, GOLD, 0.5);
        }
        if (mine) game.shake = 0.18;
      }, 300);
      break; // (on the stamp: 0.3 s)
    case 'rift':
      if (at && D) kindleRift(earth, style, at, e.r || A.radius, A.delay);
      else if (at) game.fx.ring(at, (e.r || A.radius) * 0.5, 0xff7a2a, A.delay ?? 0.45);
      break; // a hot ring at the spot until it bursts (the 'rift' event)
    case 'spires':
      drawLater(v, () => {
        if (!near()) return;
        const r = e.r || A.radius;
        if (D) {
          const duration = r / (A.wave || 14);
          earth.raiseSpikes(h0, { radius: r, duration });
          earth.vfx.spireWave(h0, r, duration);
          leadSpires(earth, style, h0, r, duration);
        } else {
          game.fx.iceSpikes(h0, r, 18);
        }
        if (!earth.vfx) game.fx.cracks(h0, 2, 0xffa040);
        if (mine) game.shake = 0.45;
        kickIf(mine, 0.5);
      }, windupMs);
      break;
    case 'titan':
      if (at) {
        const r = e.r || A.radius;
        if (D) {
          earth.dropMaul(at, r, A.delay);
          heraldTitan(earth, style, at, r, A.delay);
        } else {
          game.fx.warn(at.x, at.z, r, A.delay);
        }
      }
      if (mine) game.shake = 0.1;
      break; // the crash: the 'maul' event
  }
}
