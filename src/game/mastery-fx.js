// A mastered skill looks better. Drawn on top of the skill's own effects (skill-fx.js), from the 'skill' event's mt: 1
// mastered (M1-M10), 2 perfect. Mastered: a spiral of motes in the skill's colour round the caster, phantom arrows
// beside the archer's (a trail of sparks on the warrior's blow), a crown of motes where it lands. Perfect: two spirals
// with white-gold in them, a column of light, twice the phantoms and the particle kit's big blast on the spot. Only the
// pooled particles and kit (no lights, no new materials but the column's).
import * as THREE from 'three';
import { ACTIVE } from '../../shared/skills.js';
import { hasFrostAccent } from '../render/frost-mastery.js';

let game;
export function initMasteryFx(g) {
  game = g;
}

const MC = {
  fire: [1, 0.5, 0.15],
  lightning: [0.65, 0.72, 1],
  poison: [0.55, 1, 0.25],
  frost: [0.6, 0.85, 1],
  bulwark: [0.6, 0.78, 1],
  fury: [1, 0.35, 0.12],
  root: [1, 0.82, 0.45],
};

const HEX = {
  fire: 0xff8a3a,
  lightning: 0xa8b4ff,
  poison: 0x9ae048,
  frost: 0x9adcff,
  bulwark: 0x9ac4f0,
  fury: 0xff6a3a,
  root: 0xffd27a,
};

const GOLD = [1, 0.95, 0.75];
const R = (a, b) => a + Math.random() * (b - a);
const ARROWS = new Set(['single', 'fork', 'cone', 'pierce', 'multishot', 'barrage']);
const SIDE = new THREE.Vector3();
const FROM = new THREE.Vector3();
const TO = new THREE.Vector3();
const AT = new THREE.Vector3();

// a spiral of motes climbing round `p`
function helix(p, c, n, gold) {
  for (let index = 0; index < n; index++) {
    const k = index / n;
    const a = k * 12.57 + (gold && index % 2 ? Math.PI : 0);
    const C = gold && index % 2 ? GOLD : c;
    const r = 0.62 - k * 0.18;
    game.fx.add.spawn(
      p.x + Math.cos(a) * r,
      0.1 + k * 1.7,
      p.z + Math.sin(a) * r,
      -Math.sin(a) * 1.5,
      R(0.9, 1.5),
      Math.cos(a) * 1.5,
      R(0.5, 0.85),
      gold ? 0.17 : 0.14,
      0.02,
      [C[0], C[1], C[2], 1],
      [c[0], c[1], c[2], 0],
      0,
      1,
    );
  }
}

// a crown of motes thrown up round the rim of `r` m at (x, z), and some from the middle
function crown(x, z, r, c, n, gold) {
  for (let index = 0; index < n; index++) {
    const a = (index / n) * 6.28;
    const C = gold && index % 2 ? GOLD : c;
    const rr = index % 3 ? r : r * R(0.2, 0.8);
    game.fx.add.spawn(
      x + Math.cos(a) * rr,
      0.12,
      z + Math.sin(a) * rr,
      Math.cos(a) * 0.5,
      R(2, gold ? 4.6 : 3.4),
      Math.sin(a) * 0.5,
      R(0.55, 0.95),
      gold ? 0.2 : 0.16,
      0.03,
      [C[0], C[1], C[2], 1],
      [c[0], c[1], c[2], 0],
      3,
    );
  }
}

// the kit's big blow of the skill's kind, for a perfect one
function blow(p, r, el) {
  const V = game.fx.earth.vfx;
  if (!V) return;
  if (el === 'poison') {
    V.poisonBurst(p, r, 'small');
  } else if (el === 'fire') {
    V.blast(p, r, 'phoenix', 0.6);
  } else if (el === 'frost') {
    V.blast(p, r, 'nova');
  } else if (el === 'lightning') {
    V.blast(p, r, 'orb', 0.6);
  } else {
    V.impact(p, r, 'hop');
  }
}

export function masteryFx(e, v) {
  const skill = ACTIVE[e.s];
  if (!e.mt || !skill || !v || !game.DARK || v.zone !== game.myZone) return;
  const P = e.mt >= 2;
  const el = skill.el || 'root';
  if (el === 'quake') return; // its skills show it themselves (render/earthbreaker.js)
  const c = MC[el] || MC.root;
  const col = HEX[el] || HEX.root;
  const t = e.tid != null && game.ents.get(e.tid);
  const near = () => v.zone === game.myZone;
  const here = game.headPos(v, 0);
  helix(here, c, P ? 46 : 22, P);
  if (hasFrostAccent(e)) return;
  const customPath = el === 'fire' || el === 'poison' || el === 'lightning';
  if (skill.cls === 'archer' && customPath && !e.shape && !e.ballista) return;
  if (P) game.fx.pillar(here, col, 3.6, 0.9, 0.7);
  const archer = skill.cls === 'archer';
  if (archer && ARROWS.has(skill.kind) && t) {
    // phantoms flying beside the arrow, and the spot it strikes
    setTimeout(() => {
      if (!near()) return;
      FROM.copy(game.handPos(v));
      TO.copy(game.headPos(t, 1.2));
      SIDE.set(-(TO.z - FROM.z), 0, TO.x - FROM.x).normalize();
      game.fx.castFlash(FROM, skill.el);
      for (const w of P ? [-0.45, 0.45] : [0.35]) {
        game.fx.arrow(
          FROM.clone().addScaledVector(SIDE, w),
          TO.clone().addScaledVector(SIDE, w * 0.4),
          P,
          col,
          skill.el || null,
          { ghost: true, lance: P },
        );
      }
      setTimeout(() => {
        if (!near()) return;
        AT.copy(game.headPos(t, 0));
        crown(AT.x, AT.z, P ? 1.1 : 0.8, c, P ? 34 : 18, P);
        if (P && skill.el) blow(AT, 1.6, el);
      }, (FROM.distanceTo(TO) / 32) * 1000);
    }, 230);
  } else if (t) {
    // a blow at one enemy: sparks off the blade's sweep, and where it lands
    setTimeout(
      () => {
        if (!near()) return;
        const V = game.fx.earth.vfx;
        V?.sweep({
          place: v.c.root.position,
          facing: v.rot ?? 0,
          reach: 1.7,
          arc: 1.5,
          duration: 0.28,
          color: c,
          count: P ? 130 : 60,
        });
        AT.copy(game.headPos(t, 0));
        crown(AT.x, AT.z, P ? 1.1 : 0.8, c, P ? 34 : 18, P);
        if (P) blow(AT, 1.8, el);
      },
      skill.kind === 'charge' ? 500 : 380,
    );
  } else {
    // on the ground, round himself, or a buff
    const ground = e.x != null;
    const x = ground ? e.x : here.x;
    const z = ground ? e.z : here.z;
    const r = skill.buff ? 1 : Math.min(4.5, skill.zone?.r ?? skill.radius ?? 1.5);
    let wait;
    if (skill.kind === 'leap' || skill.kind === 'vault') {
      wait = 600;
    } else if (skill.cls === 'warrior') {
      wait = 420;
    } else if (skill.buff) {
      wait = 120;
    } else {
      wait = 480;
    }
    setTimeout(() => {
      if (!near()) return;
      crown(x, z, r, c, P ? 60 : 30, P);
      if (P && !skill.buff) blow(AT.set(x, 0, z), Math.max(1.6, r * 0.7), el);
    }, wait);
  }
}
