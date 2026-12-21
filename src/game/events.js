// The client's side of the server's events (split out of src/main.js 17 Nov 2026): hits, deaths, skills, loot, quests,
// dungeons, chat... each turned into sound, effects, log lines and screens. Everything it shares with main.js goes
// through `game` (see main.js).
import { GLACIER, DUNGEONS, CAVE } from '../../shared/dungeon.js';
import { beginTownCast } from '../render/travel-marks.js';
import { RARITY, STONES, AFFIXES, TIER_COL } from '../../shared/items.js';
import { QUESTS, stepGoal, MAIN } from '../../shared/quests.js';
import { lastingRewards } from '../../tools/quest-text.mjs';
import { announceDeed, isWorthLogging } from './deed-notes.js';
import { ACTIVE, P_RANK, rankName, ELEMENTS, pathName, pathCol } from '../../shared/skills.js';
import { closeMark, lightningStyle, stormForks } from '../render/lightning-path.js';
import { widowThreads } from '../render/poison-path.js';
import { masteryFx } from './mastery-fx.js';
import { FUSE } from '../../shared/gems.js';
import { VENDORS, ZONES } from '../../shared/world.js';
import { wayById } from '../../shared/waystones.js';
const esc = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
import { chestBurst } from '../render/chests.js';
import { stickArrow, bloodAt } from './combat-feel.js';
import { THEME } from '../theme.js';
import * as THREE from 'three';
const BODY_OF = v => game.BODY[v.d.k] || game.BODY.default;   // [label height, half-width, height] (BODY in src/main.js)

let game;   // src/main.js's shared state (see its `game`), set before anything here runs
export function initEvents(g) { game = g; }
// a Fuse gem's fuses on an enemy, by its id (shared/gems.js; 24 Nov 2026, the user: the gems' effects looked plain): embers in the
// skill's colour orbiting its chest, one per fuse, pulsing faster as they mount, a mote drifting up off them; when they go off (the
// 'blast' event with its tid) they rush in over 0.14 s and the burst follows. One group of shared glow spheres, freed with the rest
const FUSES = new Map();
function fusePlant(v, n, col) {
  let F = FUSES.get(v.d.id);
  if (!F) { const g = new THREE.Group(); game.scene.add(g); const c = new THREE.Color(col); F = { g, v, c, done: false, a0: Math.random() * 6.28, tr: null }; FUSES.set(v.d.id, F);
    F.tr = { obj: g, t: 0, dur: 0, onUpdate: () => { const t = F.tr.t, p = game.headPos(F.v, 1.05); g.position.set(p.x, p.y, p.z); if ((F.v.d.hp <= 0 || F.v.gone) && !F.done) { F.done = true; F.tr.dur = t + 0.1; }
        const k = F.done ? Math.min(1, Math.max(0, 1 - (F.tr.dur - t) / 0.14)) : 0, N = g.children.length, r = 0.48 * (1 - k), w = 3 + 1.2 * N;
        g.children.forEach((m, i) => { const a = F.a0 + t * w + i * 6.2832 / N; m.position.set(Math.cos(a) * r, 0.12 * Math.sin(t * 5 + i * 1.7) * (1 - k), Math.sin(a) * r); m.scale.setScalar((0.75 + 0.3 * Math.sin(t * (6 + 2 * N) + i)) * (1 + k * 0.8)); });
        if (!F.done && Math.random() < 0.45) { const m = g.children[Math.floor(Math.random() * N)]; if (m) game.fx.add.spawn(g.position.x + m.position.x, g.position.y + m.position.y, g.position.z + m.position.z, 0, 0.2 + Math.random() * 0.3, 0, 0.35, 0.1, 0.02, [F.c.r, F.c.g, F.c.b, 0.8], [F.c.r, F.c.g, F.c.b, 0]); } },
      onEnd: () => { if (FUSES.get(F.v.d.id) === F) FUSES.delete(F.v.d.id); } };
    game.fx.transients.push(F.tr); }
  while (F.g.children.length < Math.min(n, FUSE.max)) F.g.add(game.fx.ember(col));
  F.tr.dur = F.tr.t + FUSE.delay + 0.3;
}
const fuseOff = F => { if (!F.done) { F.done = true; F.tr.dur = F.tr.t + 0.14; } };

// archer paths: arrows take their element's colour, and frozen enemies stand inside rough, pale ice
export const EL_ARROW = { fire: 0xffa04a, lightning: 0xb8c8ff, poison: 0xa8b04a, frost: 0xd4e4ec };
export const ICE_GEO = new THREE.IcosahedronGeometry(0.7, 1);
export const ICE_MAT = new THREE.MeshStandardMaterial({ color: 0x9fb4be, transparent: true, opacity: 0.26, roughness: 0.1, metalness: 0, flatShading: true, depthWrite: false });
let nextImpact = 0;

function bossSwipe(actor, event) {
  const alive = () => actor.zone === game.myZone && actor.d.hp > 0 && game.ents.get(event.id) === actor;
  const tint = actor.d.k === 'frost_colossus' ? 0x93e2ff : actor.d.k === 'candle_wraith' ? 0xc386ff : 0xffb477;
  const sweep = () => {
    if (alive()) game.fx.slash(game.headPos(actor, 0.9), actor.rot, 2.9, tint);
  };
  const delay = (event.contact || 0.23) * 1000;
  setTimeout(sweep, delay);
  if (event.c) setTimeout(() => {
    if (!alive()) return;
    actor.c.swing?.(game.DARK ? { ...event, side: -event.side } : undefined);
    setTimeout(sweep, delay);
  }, event.c * 1000);
}

export function handleEvent(e) {
  const v = game.ents.get(e.id), mine = e.id === game.myId;
  if (game.DARK && v?.zone === game.myZone && (e.e === 'tele' || e.e === 'candles' ||
      e.e === 'summon' || (e.e === 'charge' && e.d == null))) {
    v.c.prepareAttack?.(e);
  }
  switch (e.e) {
    case 'swing':
      if (!v) break;
      if (game.DARK && e.contact) v.c.swing?.(e);
      else v.c.swing?.();
      const rate = v.d.k === 'player' ? 1 : 0.9;
      game.snd.play('swing', v, { rate: e.big ? 0.6 : rate });
      if (e.c) game.snd.play('swing', v, { rate: 0.65, gain: 1.1, at: e.c });
      if (e.big && v.zone === game.myZone) bossSwipe(v, e);
      break;
    case 'charge': if (e.d == null) { if (v?.zone === game.myZone) { game.snd.play('roar', v, { rate: 0.85 }); game.fx.warnLine(v.x, v.z, e.x, e.z, e.t); v.c.roar?.(); } break; }   // the Hollow King lowers his head, then charges along the line (10 Dec 2026: it shared this case with the Charge gem below, which caught it)
      if (v?.zone === game.myZone && game.DARK) { const at = new THREE.Vector3(e.x, 0, e.z), D = Math.max(0.2, e.d), el = e.el, shake = k => { if (mine) game.shake = Math.max(game.shake || 0, k); };   // a Charge gem (shared/gems.js): planted on the enemy, it bursts in the skill's element
      if (el === 'fire') { game.fx.fire.scorch(at, 0.9, D + 0.6, 0.6); game.snd.play('fire', at, { gain: 0.3, rate: 1.4 }); setTimeout(() => { game.fx.fire.burst(at, e.r * 0.8); game.snd.play('fire', at, { gain: 0.7 }); shake(0.22); }, D * 1000); break; }   // a smoulder, then a fireball
      if (el === 'lightning') { game.fx.light.glow(e.x, e.z, 1.2, D); game.snd.play('charge', at, { gain: 0.35, rate: 1.8 }); setTimeout(() => { game.fx.light.hit(at.clone().setY(0.9), true); game.fx.light.glow(e.x, e.z, e.r, 0.35); game.fx.shock(at, e.r, 0xb8c8ff); game.snd.play('thunder', at, { gain: 0.5, rate: 1.5 }); shake(0.22); }, D * 1000); break; }   // a glow on the ground, then a crack of lightning
      if (el === 'poison') { game.fx.aura(at, 0xa6b04a); game.snd.play('poison', at, { gain: 0.3 }); setTimeout(() => { game.fx.boom(at, 0xc8a040); game.fx.shock(at, e.r, 0xa6b04a); game.snd.play('poison', at, { gain: 0.6, rate: 0.8 }); shake(0.15); }, D * 1000); break; }   // a spore pod swelling, then bursting
      game.fx.frost.crystal(at, e.r, D); game.snd.play('freeze', at, { gain: 0.25, rate: 1.6 });   // frost (and no element): the ice crystal that was Ice Shot's, grows, then bursts and freezes (frost.js)
      setTimeout(() => { game.snd.play('shatter', at, { gain: 0.9, rate: 0.8 }); game.snd.play('freeze', at, { gain: 0.7 }); shake(0.22); }, D * 1000); } break;
    case 'aggro': if (v && /bear/.test(v.d.k) && v.zone === game.myZone) v.c.roar?.();
      if (v && v.zone === game.myZone) game.snd.play(/bear|hollow_king/.test(v.d.k) ? 'roar' : /wolf/.test(v.d.k) ? 'growl' : 'grunt', v, /bear/.test(v.d.k) ? { rate: 0.95 } : { gain: 0.8 }); break;   // bears rear up and roar when they spot you
    case 'shoot': { const t = game.ents.get(e.tid); if (!v || !t) break; game.snd.play('bow', v, { rate: e.w === 'crossbow' ? 0.8 : 1 }); game.snd.play('arrow', v, { at: 0.04, rate: e.w === 'crossbow' ? 0.9 : 1.15 }); v.c.play(e.w === 'crossbow' ? 'xbow' : 'bow', e.w === 'crossbow' ? 0.45 : 0.5);
      setTimeout(() => game.fx.arrow(game.handPos(v), game.headPos(t, 1.2), e.w === 'crossbow', EL_ARROW[e.el], e.el), e.w === 'crossbow' ? 120 : 220); break; }
    case 'skill': game.playSkill(e, v); game.skillSound(e, v); if (e.mt) masteryFx(e, v);   // (mt: mastered or perfect, drawn better: mastery-fx.js)
      if (e.ov && v && v.zone === game.myZone) { game.fx.aura(game.headPos(v, 0), 0xffd060); game.snd.play('crit', v, { gain: 0.7, rate: 0.8 }); if (mine) game.shake = Math.max(game.shake || 0, 0.3); }   // an Overcharge gem's doubled cast
      break;
    case 'skillup': if (mine) { const nm = ACTIVE[e.s]?.name || e.s; game.snd.ui('levelup', { gain: 0.8, rate: 1.15 }); if (v) game.fx.levelUp(game.headPos(v, 0)); game.toast(`${nm} mastered: ${rankName(e.r)}<br><small style="font-size:18px">from here it takes skill books</small>`, 4200); game.log(`<b>${nm}</b> is mastered (${rankName(e.r)}). Skill books raise it from here.`, 'sys'); } break;
    case 'book': if (mine) { const nm = ACTIVE[e.s]?.name || e.s, more = e.left ? ` <small>(${e.left} book${e.left > 1 ? 's' : ''} left)</small>` : '';   // a skill book read (shared/books.js)
      if (e.ok) { const P = e.r >= P_RANK; game.snd.ui('levelup', { gain: P ? 1 : 0.6, rate: P ? 1 : 1.3 }); if (v) { if (P) game.fx.levelUp(game.headPos(v, 0)); else game.fx.sparkle(game.headPos(v, 0), 0xffd27a); } game.toast(P ? `${nm} is perfect` : `${nm} reaches ${rankName(e.r)}`, 2600); game.log(`The book teaches you: <b>${nm}</b> ${P ? 'is perfect' : `is now ${rankName(e.r)}`}.${more}`, 'loot'); }
      else { game.snd.ui('deny'); game.notice(`The book taught you nothing: ${nm} stays at ${rankName(e.r)}`); game.log(`The book of <b>${nm}</b> taught you nothing.${more}`, 'sys'); } } break;
    case 'gem': if (mine) { game.snd.ui('drop', { rate: e.op === 'unset' ? 0.8 : 1.25, gain: 0.7 });   // sockets and skill gems (shared/gems.js)
      const sk = ACTIVE[e.s]?.name || e.s; game.log(e.op === 'socket' ? `${sk} has ${e.n === 1 ? 'its first' : 'a second'} gem socket.` : e.op === 'set' ? `${game.esc(e.name)} set into ${sk}.` : `${game.esc(e.name)} taken out of ${sk}.`, 'sys'); } break;
    case 'roll': if (v) game.snd.play('roll', v); v?.c.play('roll', 0.42); if (v) game.fx.dust(v.c.root.position); break;
    case 'land': if (v) { game.snd.play('thump', v, { gain: 0.7, rate: 1.2 }); game.snd.play('rubble', v, { gain: 0.5, rate: 1.1 }); if (game.DARK && v.d.cls === 'archer') { if (v.zone === game.myZone) { game.fx.fire.land(game.headPos(v, 0)); if (e.r) { const q = game.headPos(v, 0).clone(); game.fx.fire.burst(q, e.r, true); game.fx.fire.debris(q, 10); game.fx.shock(q, e.r * 1.1, 0xff8a3a); game.snd.play('fire', v, { gain: 0.8, rate: 0.9 }); game.snd.play('thump', v, { gain: 0.6, rate: 0.8 }); } } if (mine) game.shake = e.r ? 0.5 : 0.2; break; }   // Flame Vault coming down (r: a Comet gem's burst of fire, with debris and a dust ring; 24 Nov 2026)
      const V = game.DARK && v.zone === game.myZone && game.fx.earth.vfx, kick = k => { if (mine) game.kick = Math.max(game.kick || 0, k); };   // (the Dark warrior's particle kit, quake-vfx.js; 8 Dec 2026)
      if (e.ch) { v.c.skill?.('chargeHit'); const p = game.headPos(v, 0);   // Shield Charge's arrival (the warrior, 26 Nov 2026): Dark, the shield's blow on his contact frame (chargeHit: 0.06 s)
        if (V) setTimeout(() => { const d = new THREE.Vector3(Math.sin(v.rot ?? 0), 0, Math.cos(v.rot ?? 0)); V.strike(game.headPos(v, 1.1).addScaledVector(d, 0.8), d, 'charge'); V.impact(p, 1.8, 'hop'); kick(0.35); }, 60);
        else { game.fx.dustBurst(p, 2.4); game.fx.shock(p, 2, 0xd0c0a0); } if (mine) game.shake = 0.25; break; }
      const drive = !!v.c.skill?.('land'); if (!drive) v.c.play('slam', 0.35); const crack = () => { const p = game.headPos(v, 0); if (V) { V.impact(p, 3, 'leap'); game.fx.earth.erupt(p, 1.8, true, 5, false, false); } else game.fx.cracks(p, 3, 0xffb060); if (mine) { game.shake = 0.35; if (drive) kick(0.5); } };   // (Dark: the kit's red-hot blow and a few hot stones, 8 Dec 2026)
      if (drive) setTimeout(crack, 90); else crack(); } break;   // Leap Slam's landing: the ground cracks (28 Nov 2026), as the Dark warrior's weapon goes in (0.09 s after he lands, 7 Dec 2026)
    case 'riposte': if (v && v.zone === game.myZone) { const a = game.ents.get(e.to); if (a) { const V = game.DARK && game.fx.earth.vfx; if (!V) game.fx.slash(game.headPos(a, 0), v.rot, 1.6); if (V) { const q = game.headPos(a, 0), w = game.headPos(v, 0); V.strike(game.headPos(a, 1.1), new THREE.Vector3(q.x - w.x, 0, q.z - w.z).normalize(), 'riposte'); } else game.fx.shock(game.headPos(a, 0), 1.2, 0xb8c8d8); } game.snd.play('swing', v, { rate: 1.3, gain: 0.6 }); } break;   // Riposte (the warrior): the blow answered
    case 'dodge': if (v) game.floatText(game.headPos(v, 2.2), e.ev ? 'Evaded' : 'Dodge', 'xp'); break;   // ev: Evasion (passive tree)
    case 'laststand': if (v) { game.floatText(game.headPos(v, 2.4), 'Last Stand', 'gold'); game.fx.aura(v.c.root.position, 0xffd27a); } if (mine) { game.snd.ui('magic', { rate: 1.1, gain: 0.8 }); game.log('<b class="gold">Last Stand</b>: you recover a quarter of your life'); } break;
    case 'potkeep': if (mine) game.log('Thrifty: <b>the potion was not used up</b>'); break;
    // the passive tree (v4, 10 Dec 2026): a boss quest's point, a refund, Second Wind
    case 'qpassive': if (mine) { game.toast(`+${e.n} Passive Point<br><small style="font-size:18px">for a boss quest</small>`); game.log(`A boss quest gave you <b class="gold">${e.n} passive point</b>.`, 'quest'); } break;
    case 'unpassive': if (mine) { game.snd.ui('coins'); game.log(`You refunded a passive for <b>${e.cost} gold</b>.`); } break;
    case 'block': if (v) { game.snd.play('block', v); game.floatText(game.headPos(v, 2.2), 'Block', 'dmg'); game.fx.sparks(game.headPos(v, 1.2), 10); } break;
    case 'mana': if (mine) game.snd.ui('potion'); if (v) game.floatText(game.headPos(v, 2.1), '+' + e.amt + ' mana', 'xp'); break;
    case 'gold': if (mine) { game.snd.ui('coins'); if (v) game.floatText(game.headPos(v, 2.3), `+${e.amt} gold`, 'gold'); game.log(e.why === 'sold' ? `Sold for <b class="gold">${e.amt} gold</b>` : `Picked up <b class="gold">${e.amt} gold</b>`, 'loot'); } break;   // a sale said "Picked up" until 17 Nov 2026
    case 'picked': v?.c.play?.('pickup'); if (mine) game.snd.ui('drop', { rate: 1.3, gain: 0.6 });   // he bends for it (the archer model)
      if (mine) game.log(`Picked up <b style="color:${e.c || RARITY[e.r].color}">${game.esc(e.n)}</b>`); break;
    case 'stone': if (mine) { const S = STONES[e.kind], nm = `<b style="color:${RARITY[e.r]?.color}">${game.esc(e.name)}</b>`, af = e.k && AFFIXES[e.k] ? `<b>${game.esc(AFFIXES[e.k].label(e.v ?? '#'))}</b>` : '';
      game.snd.ui('anvil', { gain: 0.7, rate: e.res === 'crumble' ? 0.8 : 1.5 });
      const ts = e.ts?.length ? ` (${e.ts.map(t => `<b style="color:${TIER_COL[t]}">T${t}</b>`).join(' ')})` : '', tg = e.t ? `<b style="color:${TIER_COL[e.t]}">T${e.t}</b> ` : '';   // the new rolls' tiers
      const what = { reroll: `${nm} rolls ${e.n} new affix${e.n === 1 ? '' : 'es'}${ts}`, seal: `${nm} keeps ${af} and rolls the rest anew${ts}`, add: `${nm} gains ${tg}${af}`, remove: `${nm} loses ${af}`,
        rare: `${nm} rises to Rare${ts}`, unique: `${nm} rises to Unique!${ts}`, crumble: `the stone crumbles; ${nm} stays Rare` }[e.res] || nm;
      game.log(`<span style="color:${S?.col}">${S?.name || 'Stone'}</span>: ${what}.${e.left ? ` (${e.left} left)` : ''}`, 'loot'); } break;
    case 'deny': if (mine) { game.notice(e.msg); game.snd.ui('deny'); game.ui.lookAnswered?.(); } break;
    case 'tnote': if (mine) game.notice(e.msg); break;   // trading (shared/sim/trade.js): a request sent, declined, a trade called off
    case 'traded': if (mine) { const got = [e.n && `${e.n} item${e.n === 1 ? '' : 's'}`, e.g && `${e.g} gold`].filter(Boolean).join(' and ');
      game.notice(`Trade with ${e.with} complete`); game.log(`You traded with ${game.esc(e.with)}${got ? `: you received ${got}` : ''}.`, 'loot'); game.snd.ui('coins'); } break;
    case 'chestopen': { const c = game.chestViews.get(e.cid); c?.openNow(); if (c && c.zn === game.myZone) { chestBurst(game.fx, e.x, e.z); game.snd.play('click', e, { rate: 0.8 }); game.snd.play('anvil', e, { gain: 0.35, rate: 1.6, at: 0.08 }); game.snd.play('coins', e, { at: 0.3 }); }
      if (mine) { v?.c.play?.('pickup', 0.6); game.floatText(new THREE.Vector3(e.x, 1.6, e.z), e.k === 'iron' ? 'Iron-bound Chest' : 'Wooden Chest', 'gold'); } break; }
    case 'drop': if (e.g && e.r < game.lootMin) break;   // filtered gear: no sound or sparkle
      if (e.o && e.o !== game.myId) break;   // someone else's (personal loot): not for you to hear or see
      if (game.me && Math.hypot(e.x - game.me.x, e.z - game.me.z) < 30) game.snd.play(e.r >= 1 ? 'rare' : 'drop', e, { gain: e.r >= 2 ? 0.8 : 0.6, far: 40 }); if (e.r >= 1) setTimeout(() => { const l = game.lootViews.get(e.id); if (l) game.fx.sparkle(l.pos, RARITY[e.r].color); }, 60); break;
    case 'pvp': if (v) game.log(`${game.esc(v.d.n)} ${e.on ? 'is now open to PvP' : 'left PvP'}.`, 'sys'); break;
    case 'hit': {
      if (!v) break;
      if (!e.dot) {
        const enemyHit = game.DARK && v.d.k !== 'player' && v.d.k !== 'escort';
        const pitch = enemyHit ? 0.91 + Math.random() * 0.18 : 1;
        game.snd.play('hit', v, { rate: pitch, gain: enemyHit ? 0.88 : 1 });
        if (enemyHit && e.by === game.myId && performance.now() >= nextImpact) {
          nextImpact = performance.now() + 85;
          game.snd.play('thump', v, { rate: pitch * (e.crit ? 0.76 : 1.28), gain: e.crit ? 0.55 : 0.28 });
        }
        if (e.crit) game.snd.play('crit', v);
        if (mine && Math.random() < 0.3) game.snd.play('grunt', v, { gain: 0.6 });
      }
      if (e.dot) { if (mine || e.by === game.myId) game.floatText(game.headPos(v, 1.9), e.dmg, mine ? 'hurt' : e.dot === 'fire' ? 'burn' : 'venom'); break; }
      if (v.d.ms && e.by === game.myId && !(game.shieldHintAt > game.time)) { game.shieldHintAt = game.time + 6; game.notice('Shielded: break her crystal pillars first'); }
      if (v.d.ia && e.by === game.myId && !(game.shieldHintAt > game.time)) { game.shieldHintAt = game.time + 6; game.notice('Ice armour: lead him past a burning brazier'); }
      if (v.c.rift && e.by === game.myId && !game.riftHint) { game.riftHint = true; game.notice('Rift Stone: creatures pour out as it cracks — break it for its treasure'); }
      // the blow lands (19 Nov 2026, combat feel): a crit of yours holds it still a moment and jolts the camera; an arrow
      // from any archer stays in it (src/game/combat-feel.js)
      if (e.crit && e.by === game.myId && v.d.k !== 'player') { v.stopT = Math.max(v.stopT || 0, 0.05); game.shake = Math.max(game.shake, 0.14); }
      { const a = e.by && game.ents.get(e.by);
        if (a?.d.k === 'player' && (a.d.wp === 'bow' || a.d.wp === 'crossbow') && v.d.k !== 'player' && !game.GOLEM.test(v.d.k) && !v.c.rift && !(v.arrowAt > game.time - 0.2)) {
          v.arrowAt = game.time; stickArrow(v, a.x, a.z, (game.BODY[v.d.k] || game.BODY.default)[2] * 0.55); } }
      v.c.hurt(); if (game.GOLEM.test(v.d.k)) game.fx.iceChips(game.headPos(v, 1.25), e.crit ? 18 : 10); else if (v.c.rift) game.fx.sparks(game.headPos(v, 1.3), e.crit ? 16 : 9); else game.fx.blood(game.headPos(v, 1.25), e.crit ? 22 : 12);
      if (e.by) { const a = game.ents.get(e.by); if (a && a.d.k === 'player') game.fx.sparks(game.headPos(v, 1.3), 5); }
      if (mine || e.by === game.myId || v.zone === game.myZone) game.floatText(game.headPos(v, 2.1), e.dmg + (e.crit ? '!' : ''), mine ? (e.fp * 3 >= e.dmg ? 'hurt frosty' : e.bp * 3 >= e.dmg ? 'hurt burning' : 'hurt') : e.crit ? 'crit' : 'dmg', !mine && e.by === game.myId ? { key: v.d.id, amt: e.dmg, crit: !!e.crit } : null);   // your hits arc away and add up (main.js floatText)   // a third or more of it frost: icy blue; fire: ember orange
      if (e.rot && v.zone === game.myZone) { game.fx.rotBurst(game.headPos(v, 1.1), e.rot); if (e.by === game.myId && Math.random() < 0.5) game.snd.play('poison', v, { gain: 0.25, rate: 1.5 }); }   // a Rot gem's hit (shared/gems.js; 24 Nov 2026): spores burst off it, more the more stacks of poison
      if (mine) game.shake = 0.25;
      break;
    }
    case 'shot': {
      const t = game.ents.get(e.tid); if (!v || !t) break; v.c.shoot();
      setTimeout(() => { const from = new THREE.Vector3(); v.c.muzzle.getWorldPosition(from); if (from.y < 0.5) from.set(v.x + Math.sin(v.rot) * 0.6, 1.35, v.z + Math.cos(v.rot) * 0.6); if (game.FAN) game.fx.bolt(from, game.headPos(t, 1.25), THEME.skill.bolt); else game.fx.muzzle(from, game.headPos(t, 1.3)); }, 180);
      if (mine) game.shake = 0.18;
      break;
    }
    case 'die':
      if (v && v.zone === game.myZone && game.GOLEM.test(v.d.k)) {   // a golem shatters: shards, glints and frost, the crack of breaking ice
        const s = v.d.k === 'frost_colossus' ? 2.6 : /ice_golem|matron|warden/.test(v.d.k) ? 1.5 : v.d.k === 'crystal_pillar' ? 1.1 : 0.8; game.fx.shatter(new THREE.Vector3(v.x, 0, v.z), s);
        game.snd.play('shatter', v, { rate: 1.15 - s * 0.18, gain: 0.7 + s * 0.15, far: 40 }); game.snd.play('icecrack', v, { rate: 0.8, gain: 0.6 }); if (s > 2) game.shake = 0.5; setTimeout(() => { v.gone = true; }, 120); }
      else if (v && v.zone === game.myZone && v.c.rift) { game.snd.play('rubble', v, { gain: 1.1, far: 45 }); game.snd.play('shatter', v, { rate: 0.6, gain: 0.8, far: 45 }); game.shake = Math.max(game.shake, 0.35); }   // a Rift Stone breaks
      else if (v && v.zone === game.myZone) { const k = v.d.k;   // a last cry: a wolf's, a beast's, or a man's
        game.snd.play(/wolf/.test(k) ? 'wdeath' : /bear|hollow_king/.test(k) ? 'bdeath' : 'hdeath', v, /hollow_king/.test(k) ? { rate: 0.75, gain: 1.2, far: 45 } : {}); }
      if (v && v.d.k !== 'player' && e.by === game.myId) {
        game.log(`You defeated <b>${game.esc(game.dname(v.d))}</b>.`);
      }
      // the killing blow (19 Nov 2026, combat feel): it holds still a moment in a white flash, a deeper thud under its cry
      // when it was yours, a bigger burst, the body knocked back along the shot (a wolf off its feet), blood where it lands
      if (v && v.d.k !== 'player' && v.d.k !== 'escort' && v.zone === game.myZone) {
        v.stopT = 0.08; v.c.flash?.();
        if (e.by === game.myId) { game.shake = Math.max(game.shake, 0.2); game.snd.play('hit', v, { rate: 0.55, gain: 0.95 }); game.snd.play('thunk', v, { rate: 0.6, gain: 0.8 }); }
        if (!game.GOLEM.test(v.d.k) && !v.c.rift && !v.d.still) {
          const [, br, bh] = game.BODY[v.d.k] || game.BODY.default, by = e.by && game.ents.get(e.by);
          game.fx.blood(game.headPos(v, bh * 0.6), 34);
          if (by) { let dx = v.x - by.x, dz = v.z - by.z; const d = Math.hypot(dx, dz) || 1; const kind = bh <= 1.2 ? [1.1, 0.35] : bh <= 2.2 && br < 0.8 ? [0.7, 0.12] : [0.4, 0.05];
            v.kb = { dx: dx / d, dz: dz / d, d: kind[0], hop: kind[1], t: 0 }; }
          bloodAt(v.x + (v.kb ? v.kb.dx * v.kb.d : 0), v.z + (v.kb ? v.kb.dz * v.kb.d : 0), br * 2.6, game.myZone);
        }
      }
      if (mine) game.log('You were struck down.', 'sys');
      break;
    case 'arc': { const t = game.ents.get(e.to); if (!t || t.zone !== game.myZone) break; const elS = e.el && e.el !== 'lightning' ? e.el : null;   // elS: a Chain gem's leap in another element (a streak in its colour)
      if (elS) game.snd.play(elS === 'frost' ? 'icecrack' : elS === 'plain' ? 'thunk' : elS, t, { gain: 0.45, rate: 1.2 }); else if (game.DARK) game.snd.play('zap', t, { gain: 0.55, rate: 0.9 + Math.random() * 0.3 }); else game.snd.play('lightning', t, { gain: 0.5, rate: 1.3 });
      const from = e.x != null ? new THREE.Vector3(e.x, game.fx.zoneTop?.(e.x, e.z) ?? 1.25, e.z) : v ? game.headPos(v, 1.2) : null;
      if (from && elS) { game.fx.streak(from, game.headPos(t, 1.2), EL_ARROW[elS] || 0xffd060, false); game.fx.impact(game.headPos(t, 1.0), elS === 'plain' ? null : elS, false); } else if (from && e.b && game.DARK) game.fx.light.beam(from, game.headPos(t, 1.2)); else if (from) game.fx.arc(from, game.headPos(t, 1.2)); break; }   // b: Lightning Arrow leaping on   // from a Storm Rod's crystal or a Ball Lightning's heart
    case 'zone': if (e.zn === game.myZone) {
      game.fx.zoneStart(e);
      if (e.k === 'ballista') { const at = new THREE.Vector3(e.x, 0, e.z); setTimeout(() => { if (!game.fx.zones?.has(e.zid) || game.myZone !== e.zn) return; game.fx.dustBurst(at, 0.6); game.snd.play('thunk', at, { gain: 0.6, rate: 0.9 }); game.snd.play('rubble', at, { gain: 0.3, rate: 1.2 }); }, 350); }
      else if (e.k === 'gas' && !e.kid) game.snd.play('poison', e, { gain: 0.8, rate: 0.65 }); else if (e.k === 'glacial') game.snd.play('icecrack', e, { gain: 0.35, rate: 0.8 }); } break;   // (24 Nov 2026) the gas billowing out; the ground freezing over under a sprung trap   // a Ballista gem's turret dropping in (effects.js ballista): dust and a thud as it lands
    case 'zoneend': game.fx.zoneEnd(e.zid); break;
    case 'tether': { if (e.zn !== game.myZone) break;   // a Tether gem's Storm Rods (shared/gems.js): a line of lightning between the two rods, from crystal to crystal
      const a = new THREE.Vector3(e.x, game.fx.zoneTop?.(e.x, e.z) ?? 1.25, e.z), b = new THREE.Vector3(e.x2, game.fx.zoneTop?.(e.x2, e.z2) ?? 1.25, e.z2), mid = { x: (e.x + e.x2) / 2, z: (e.z + e.z2) / 2 };
      if (game.DARK) { const L = game.fx.light; L.beam(a, b); L.glow(mid.x, mid.z, 2.2, 0.25, 0.6); let f = 0; L._run(0.45, () => { if (f++ % 2) return; L.bolt(a, b, { w: 0.03, life: 0.05, br: 0, rough: 0.25 }); });   // (24 Nov 2026) the line keeps crackling between the pulses: a thin bolt redrawn every other frame for 0.45 s
        for (let i = 0; i < 6; i++) { const k = Math.random(); game.fx.add.spawn(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k, (Math.random() - 0.5) * 1.5, Math.random() * 1.2, (Math.random() - 0.5) * 1.5, 0.2 + Math.random() * 0.2, 0.08, 0.02, [0.9, 0.94, 1, 1], [0.5, 0.6, 1, 0], 5); } } else game.fx.arc(a, b);
      game.snd.play('zap', mid, { gain: 0.4, rate: 0.8 + Math.random() * 0.2 }); break; }
    case 'vortex': if (v?.zone === game.myZone) {   // a Vortex gem's Frost Nova (looks redone 24 Nov 2026): the cold drags everything in: a ring closing in over the ground, streaks of frost rushing in from all round in a spiral, motes drawn in with them, and the cold rushing back out as a wave
      const c = game.headPos(v, 0.7).clone(), at = new THREE.Vector3(v.x, 0, v.z), r = e.r; game.fx.inRing(at, r, 0xa8dcff, 0.45);
      for (let i = 0; i < 20; i++) { const a = i * 0.95 + Math.random() * 0.3, d = r * (0.8 + Math.random() * 0.3), p = new THREE.Vector3(v.x + Math.sin(a) * d, 0.3 + Math.random() * 1.2, v.z + Math.cos(a) * d); setTimeout(() => { if (v.zone === game.myZone) game.fx.streak(p, c, 0xa8dcff, false); }, i * 14); }
      for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, d = r * (0.7 + Math.random() * 0.4), y = 0.1 + Math.random() * 1.6; game.fx.norm.spawn(v.x + Math.sin(a) * d, y, v.z + Math.cos(a) * d, -Math.sin(a) * d / 0.45, (0.7 - y) / 0.45, -Math.cos(a) * d / 0.45, 0.45, 0.1, 0.03, [0.88, 0.94, 0.98, 0.9], [0.8, 0.9, 1, 0]); }
      setTimeout(() => { if (v.zone === game.myZone && game.DARK) game.fx.frost.wave(at, r * 0.8); }, 420);
      game.snd.play('gale', v, { gain: 0.8, rate: 1.4 }); game.snd.play('icecrack', v, { gain: 0.4, rate: 0.9 }); if (mine) game.shake = Math.max(game.shake, 0.2); } break;
    case 'quake': if (e.zn === game.myZone) { const at = new THREE.Vector3(e.x, 0, e.z), r = e.r || 3, D = game.DARK, E = game.fx.earth, near = game.me && Math.hypot(game.me.x - e.x, game.me.z - e.z) < 14;   // Earthbreaker's blows landing (shared/sim.js delayed fx; earth.js, 6 Dec 2026)
      if (e.k === 'maul') { if (D && E.vfx) { E.vfx.impact(at, r, 'titan'); E.erupt(at, r, false, 22, false); game.fx.flash.color.set(0xffb050); game.fx.flash.position.set(at.x, 1.5, at.z); game.fx.flash.intensity = 45; } else { game.fx.cracks(at, r * 1.2, 0xffc060, 2.6); game.fx.shock(at, r * 1.5, 0xc89a4a); game.fx.dustBurst(at, r * 0.5); }   // (Dark: three.quarks, quake-vfx.js)
        game.snd.play('thump', at, { gain: 1, rate: 0.6 }); game.snd.play('anvil', at, { gain: 0.5, rate: 0.5 }); game.snd.play('rubble', at, { gain: 0.9, rate: 0.7 }); if (e.id === game.myId || near) game.shake = Math.max(game.shake || 0, e.id === game.myId ? 0.6 : 0.3); if (e.id === game.myId) game.kick = 1; }   // Titan's Fall
      else if (e.k === 'rift') { if (!E.vfx) game.fx.cracks(at, r, 0xff6a1a); if (D) { E.erupt(at, r, true, 14); game.fx.fire.burst(at, r * 0.8); } else game.fx.boom(at, 0xff6a1a); game.snd.play('rubble', at, { gain: 0.7, rate: 0.9 }); game.snd.play('fire', at, { gain: 0.6, rate: 0.9 }); if (e.id === game.myId) { game.shake = Math.max(game.shake || 0, 0.35); game.kick = Math.max(game.kick || 0, 0.6); } }   // Molten Rift (its burning ground: the 'zone' event)
      else { const echo = e.k === 'echo'; if (D) E.erupt(at, r, false, echo ? 6 : 12, echo ? 'echo' : 'erupt'); else game.fx.shock(at, r, 0xc89a4a); if (!echo && !E.vfx) game.fx.cracks(at, r * 0.8, 0xffa040, 1.2); game.snd.play('rubble', at, { gain: echo ? 0.35 : 0.6, rate: echo ? 1.3 : 0.95 }); game.snd.play('thump', at, { gain: echo ? 0.25 : 0.5, rate: 0.9 }); if (e.id === game.myId) { game.shake = Math.max(game.shake || 0, echo ? 0.12 : 0.3); if (!echo) game.kick = Math.max(game.kick || 0, 0.7); } }   // Tremor's eruption and the aftershocks ('erupt'), Bedrock Roar's echo
    } break;
    case 'snare':
      if (game.DARK && v?.zone === game.myZone) {
        widowThreads(game.fx, v, e.rank, e.t);
        game.snd.play('poison', v, { rate: 0.82, gain: 0.75 });
      }
      break;
    case 'boom': { const at2 = new THREE.Vector3(e.x, 0, e.z);
      if (e.el === 'nova') { game.snd.play('freeze', e, { far: 45 }); game.snd.play('shatter', e, { far: 45, gain: 0.7 }); game.fx.shock(at2, e.r || 5, 0xa8dcff); game.fx.iceSpikes(at2, (e.r || 5) * 0.8, 16); game.fx.frost?.wave?.(at2, e.r || 5); break; }   // a frost nova or a crystal burst (the glacier's guardians)
      if (e.el === 'frost' && game.DARK) {
        game.snd.play('freeze', e, { far: 45 }); game.snd.play('thump', e, { far: 45, gain: 0.6 }); setTimeout(() => game.snd.play('shatter', e, { far: 45, gain: 0.8 }), 440);
        game.fx.frost.springTrap(at2, e.r || 3.5);
        game.fx.statusBurst(at2.clone().setY(0.6), 'frz');
        if (e.rearm && e.zid) game.fx.zoneRearm(e.zid, e.rearm); break; }   // a Minefield gem's mine that will spring again (24 Nov 2026): it stays, dimmed, until it is armed again
      game.snd.play('thump', e, { far: 45 }); game.snd.play('rubble', e, { far: 45, rate: 0.8 });
      if (e.el === 'frost') { game.fx.iceSpikes(at2, 2.4, 10); game.fx.shock(at2, 3.5, 0xc8dce6); game.fx.statusBurst(at2.clone().setY(0.6), 'frz'); game.fx.shards(at2.clone().setY(0.5), at2.clone().setY(0.5).add(new THREE.Vector3(0.01, 0, 0)), 3.5, Math.PI); break; }
      if (e.el === 'burst') { game.fx.boom(at2, 0xc83a2a); game.fx.shock(at2, 3, 0xd0453a); break; }   // Shrapnel (passive tree): a slain enemy bursts
      if (e.el === 'holy') { game.fx.shock(at2, 3, 0xffe2a0); game.fx.shock(at2, 1.6, 0xfff6e0); game.fx.aura(at2, 0xffd27a); break; }   // Saint's Ruin
      if (e.el === 'void') { game.fx.shock(at2, e.r || 2.2, 0x9a4adc); game.fx.shock(at2, (e.r || 2.2) * 0.55, 0xe0b0ff); game.fx.dustBurst(at2, (e.r || 2.2) * 0.8); if ((e.r || 0) > 3) game.shake = Math.max(game.shake, 0.35); break; }   // the Candlewarden's scythe sweep or a candle bursting (violet)
      if (e.el === 'slam') {
        const radius = e.r || 3.6;
        game.fx.shock(at2, radius, e.ice ? 0x9cdfff : 0xb08a5a);
        if (e.ice && game.DARK) game.fx.iceSpikes(at2, radius * 0.78, 12);
        else game.fx.dustBurst(at2, radius * 0.94);
        game.shake = Math.max(game.shake, 0.45);
        break;
      }
      if (e.el === 'fire' && game.DARK) { game.fx.fire.burst(at2, 2.6); break; }   // a burning enemy going up (Phoenix Arrow's pyre)
      game.fx.boom(at2, e.el === 'gas' ? 0xc8a040 : 0xff7a2a); game.fx.shock(at2, 3, e.el === 'gas' ? 0xa6b04a : 0xff8a3a); break; }
    case 'blast': { if (v?.zone !== game.myZone) break; const at = new THREE.Vector3(e.x, 0, e.z), r = e.r || 2.5;   // a Blast gem (shared/gems.js): the hit bursts in the skill's element
      if (e.n) { const F = e.tid && FUSES.get(e.tid); if (F) fuseOff(F); const col = EL_ARROW[e.el] || 0xffd060;   // a Fuse gem's fuses going off (n of them): the embers rush in, a ring out, more sparks the more there were
        setTimeout(() => { if (v.zone !== game.myZone) return; game.fx.shock(at, r * (0.7 + 0.12 * e.n), col); game.fx.pierceRing(at.clone().setY(1.05), new THREE.Vector3(0, 1, 0), col, 0.5 + 0.15 * e.n, 0.35); game.fx.sparks(at.clone().setY(1), 6 + 4 * e.n); game.snd.play('thump', at, { gain: 0.3 + 0.08 * e.n, rate: 1.1 }); if (mine) game.shake = Math.max(game.shake || 0, 0.08 + 0.04 * e.n); }, F ? 130 : 0); }
      if (e.el === 'fire') { if (game.DARK) game.fx.fire.burst(at, r * 0.8); else game.fx.boom(at, 0xff7a2a); game.snd.play('fire', at, { gain: 0.5, rate: 1.3 }); }
      else if (e.el === 'frost') { if (game.DARK) { game.fx.frost.burst(at.clone().setY(0.8), 8, 0.8); game.fx.frost.decal(at, r * 0.7, 2); } else game.fx.iceSpikes(at, r * 0.8, 8); game.fx.shock(at, r, 0xc8dce6); game.snd.play('icecrack', at, { gain: 0.5, rate: 1.3 }); }
      else if (e.el === 'lightning') { if (game.DARK) { game.fx.light.hit(at.clone().setY(0.9), true); game.fx.light.glow(e.x, e.z, r, 0.3); } game.fx.shock(at, r, 0xb8c8ff); game.snd.play('zap', at, { gain: 0.5, rate: 0.8 }); }
      else if (e.el === 'poison') { game.fx.boom(at, 0xc8a040); game.fx.shock(at, r, 0xa6b04a); game.snd.play('poison', at, { gain: 0.5 }); }
      else { game.fx.boom(at, 0xffd060); game.fx.shock(at, r, 0xffd060); game.snd.play('thump', at, { gain: 0.4 }); }
      if (mine) game.shake = Math.max(game.shake || 0, 0.1); break; }
    case 'bshot': { const t = game.ents.get(e.tid); if (!t || t.zone !== game.myZone) break; const from = new THREE.Vector3(e.x, 1.12, e.z), to = game.headPos(t, 1.2).clone(), el = ACTIVE[e.s]?.el, col = EL_ARROW[el] || 0xffd060, at = { x: e.x, z: e.z };   // a Ballista gem's turret firing (shared/gems.js; 24 Nov 2026): it swings onto its target, kicks and reloads (effects.js ballista), a flare at its head and a heavy bolt with the skill's trail; a phantom beside it for a Multiply gem, the bolt curving back to the turret for a Return gem
      const Z = game.fx.zones?.get(e.zid), d = to.clone().sub(from).setY(0).normalize(); if (Z?.mesh) { Z.mesh.userData.aim?.(Math.atan2(t.x - e.x, t.z - e.z)); Z.mesh.userData.shot?.(col); }
      from.addScaledVector(d, 0.45); game.fx.arrow(from, to, true, col, el, el === 'lightning' && game.DARK ? { tail: true } : null); game.fx.castFlash(from, el); game.snd.play('bow', at, { gain: 0.5, rate: 0.8 }); game.snd.play('click', at, { gain: 0.35, rate: 1.5 });
      if (e.twin) setTimeout(() => { const t2 = game.ents.get(e.tid); if (!t2 || t2.zone !== game.myZone) return; const s = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(0.3); game.fx.arrow(from.clone().add(s), game.headPos(t2, 1.2).clone().addScaledVector(s, 0.5), false, col, el, { ghost: true, tail: el === 'lightning' && game.DARK }); }, 70);
      if (e.ret) setTimeout(() => { const t2 = game.ents.get(e.tid); if (!t2 || t2.zone !== game.myZone) return; const e0 = game.headPos(t2, 1.2).clone(), h = from.clone(), dd = h.clone().sub(e0), L = dd.length() || 1, side = new THREE.Vector3(-dd.z, 0, dd.x).normalize().multiplyScalar((Math.random() < 0.5 ? -1 : 1) * (0.8 + L * 0.1));
        game.fx.pierceRing(e0, dd.clone().normalize(), col, 0.6); game.fx.arrow(e0, h, false, col, el, { via: e0.clone().lerp(h, 0.5).add(side).setY(1.9), spin: 1, speed: 24, wake: true, catchFx: true }); }, from.distanceTo(to) / 32 * 1000 + 60); break; }
    case 'beacon': { if (v?.zone !== game.myZone) break; const col = EL_ARROW[ACTIVE[e.s]?.el] || 0xffe08a;   // a Beacon gem (shared/gems.js; looks redone 24 Nov 2026): the buff reaches the allies round the archer: a pillar of light in the skill's colour at the archer with a ring sweeping out, a streak to each ally and a smaller pillar and glow at theirs
      game.fx.pillar(game.headPos(v, 0).clone(), col, 5, 1.5, 1.2); game.fx.shock(game.headPos(v, 0), e.rally ? 5 : e.r || 8, col); for (const id of e.to || []) { const o = game.ents.get(id); if (o) { game.fx.streak(game.headPos(v, 1.2).clone(), game.headPos(o, 1.2).clone(), col, false); setTimeout(() => { if (o.zone === game.myZone) { game.fx.pillar(game.headPos(o, 0).clone(), col, 3, 1, 0.9); game.fx.aura(game.headPos(o, 0), col); } }, 180); } }
      game.snd.play('magic', v, { gain: 0.5, rate: 1.2 });
      if ((e.to || []).includes(game.myId)) game.notice(e.rally ? `${game.esc(v.d.n)}'s ${ACTIVE[e.s]?.name || 'shout'} rallies you` : `${ACTIVE[e.s]?.name || 'A buff'} from ${game.esc(v.d.n)}`); break; }   // (rally: a party member's War Cry, shared/sim/party.js)
    case 'icebreak': { if (!v || v.zone !== game.myZone) break; const at = new THREE.Vector3(e.x, 0, e.z), B = v ? BODY_OF(v) : null, h = B?.[2] ?? 1.8, r = B?.[1] ?? 0.5;   // killed frozen (9 Dec 2026): the body breaks like ice, shards flung all round, rime where it stood
      if (game.DARK) { game.fx.frost.shards(at.clone().setY(h * 0.5), new THREE.Vector3(1, 0, 0), 2.2 + r * 2, Math.PI, 34, 16, 2.5); game.fx.frost.burst(at.clone().setY(h * 0.45), 12, 0.8 + r * 0.4, 0.8); game.fx.frost.spikes(at, 0.9 + r, 6, 1, 0.9); game.fx.frost.decal(at, 1 + r, 3); game.fx.frost.flash(at.clone().setY(0.9), 18); }
      else game.fx.shatter(at, 0.7);
      game.snd.play('shatter', at, { gain: 0.85, rate: 1.05 + Math.random() * 0.1 }); game.snd.play('icecrack', at, { gain: 0.6 }); if (v) setTimeout(() => { v.gone = true; }, 60); break; }
    case 'react': { if (v?.zone !== game.myZone) break; const at = new THREE.Vector3(e.x, 0, e.z), r = e.r || 3, at1 = at.clone().setY(0.9);   // a reaction gem (shared/gems.js; looks redone 24 Nov 2026, the user: the gems' effects looked plain): Shatter's frozen kill, Wildfire's burn passed on, Overload's discharge
      if (e.k === 'shatter') {   // the frozen body bursts: a dome of ice swelling over it and shattering into shards, crystals up round it, a wave and rime on the ground, chips and glints, a white flash
        if (game.DARK) { game.fx.frost.dome(at, r * 0.5, 0.28, true); game.fx.frost.spikes(at, r * 0.7, 9, 1, 1.3); game.fx.frost.wave(at, r); game.fx.frost.decal(at, r * 0.8, 3); game.fx.frost.flash(at1, 26); } else game.fx.iceSpikes(at, r * 0.8, 10);
        game.fx.shatter(at, 0.7); game.fx.shock(at, r, 0xc8dce6); game.fx.statusBurst(at.clone().setY(0.6), 'frz'); game.snd.play('shatter', at, { gain: 0.8, rate: 1.1 }); game.snd.play('icecrack', at, { gain: 0.6 }); game.snd.play('thump', at, { gain: 0.4 }); if (mine) game.shake = Math.max(game.shake || 0, 0.22); }
      else if (e.k === 'wildfire') {   // the pyre: a burst where it died with embers thrown up, flames racing along the ground to each enemy it lights (e.to) and a ring of fire catching round its feet
        if (game.DARK) { game.fx.fire.burst(at, r * 0.45); game.fx.fire.embers({ x: at.x, y: 0.6, z: at.z }, 30, 3.5, 5); } else game.fx.boom(at, 0xff7a2a);
        for (const id of e.to || []) { const o = game.ents.get(id); if (!o) continue; const d = Math.hypot(o.x - at.x, o.z - at.z); if (game.DARK) game.fx.fire.run(at, o, 22); else game.fx.streak(at.clone().setY(1), game.headPos(o, 1), EL_ARROW.fire, false);
          setTimeout(() => { if (o.zone !== game.myZone) return; const q = game.headPos(o, 0).clone(); if (game.DARK) { game.fx.fire.ring(q, 0.55, 8, 0.9, 0.7, 1.2); game.fx.fire.light(q.x, 1, q.z, 16); } game.fx.statusBurst(game.headPos(o, 0.9), 'ign'); game.snd.play('fire', o, { gain: 0.35, rate: 1.3 }); }, d / 22 * 1000); }
        game.snd.play('fire', at, { gain: 0.7, rate: 1.05 }); if (mine) game.shake = Math.max(game.shake || 0, 0.12); }
      else if (e.k === 'overload') {   // the storm answers: a bolt down into the enemy from above, the charge leaping as bolts to each enemy round it (e.to), bolts crawling over the ground, a glow and two rings
        if (game.DARK) { const L = game.fx.light; L.bolt({ x: e.x + (Math.random() - 0.5), y: 5.5, z: e.z + (Math.random() - 0.5) }, at1, { w: 0.1, life: 0.3, br: 3, down: 0.6, rough: 0.12, every: 0.05, flash: 32 }); L.hit(at1, true); L.glow(e.x, e.z, r, 0.45, 1);
          for (let i = 0; i < 4; i++) { const a = Math.random() * 6.28, l = 0.8 + Math.random() * 1.2; L.bolt({ x: e.x, y: 0.03, z: e.z }, { x: e.x + Math.cos(a) * l, y: 0.03, z: e.z + Math.sin(a) * l }, { w: 0.024, life: 0.16, br: 0, rough: 0.25 }); }
          for (const id of e.to || []) { const o = game.ents.get(id); if (o) L.beam(at1, game.headPos(o, 1.1).clone(), false); } }
        game.fx.shock(at, r, 0xb8c8ff); game.fx.shock(at, r * 0.5, 0xeeeeff); game.snd.play('thunder', at, { gain: 0.5, rate: 1.25 }); game.snd.play('zap', at, { gain: 0.6, rate: 0.7 }); if (mine) game.shake = Math.max(game.shake || 0, 0.25); }
      break; }
    case 'strike': {
      const point = new THREE.Vector3(e.x, 0, e.z);
      game.snd.play('lightning', e, { far: 45 });
      game.fx.skyBolt(point);
      if (game.DARK && e.rank) stormForks(game.fx, point, lightningStyle(e.rank), e.r);
      break;
    }
    // the dungeon
    case 'brazier': if (mine) { const at = new THREE.Vector3(e.x, 1.2, e.z); game.snd.play('fire', { x: e.x, z: e.z }, { gain: 1, rate: 0.85 }); game.snd.play('thump', { x: e.x, z: e.z }, { gain: 0.5 }); game.fx.boom(at, 0xff7a2a);
      game.notice(`Brazier lit (${e.n}/${e.of})`); game.log(e.n < e.of ? `A brazier flares up on the lake (${e.n}/${e.of}).` : 'The third brazier flares up.', 'quest'); } break;
    case 'gate': if (mine) { const seal = e.g === 'colossus';
      game.toast(seal ? `${e.name} breaks<br><small style="font-size:18px">The way into the Colossus's hall is open</small>` : `${e.name} melts<br><small style="font-size:18px">The ways north and east are open</small>`);
      game.log(seal ? `<b>${e.name}</b> breaks under the three runes. The way into the Hall of the Colossus is open.` : `<b>${e.name}</b> melts away. The ways north to the Crystal Grotto and east to the Crevasse are open.`, 'quest');
      game.snd.ui('quest', { gain: 0.8 }); const w = game.world.glacierObj?.walls.find(q => q.gate.id === e.g); if (w) { game.snd.play('icecrack', { x: w.pts[0][0], z: w.pts[0][1] }, { gain: 1, rate: 0.8, far: 60 }); w.pts.forEach(([x, z], i) => i % 2 || game.fx.shatter(new THREE.Vector3(x, 0, z), 0.9)); } game.shake = 0.35; } break;
    case 'aim':
      if (v?.zone === game.myZone) {
        if (!e.a) game.fx.warnLine(e.x, e.z, e.tx, e.tz, e.t);
        if (game.DARK) v.c.prepareAttack?.(e);
        v.c.shoot?.();
      }
      break;
    case 'iceshard': if (v?.zone === game.myZone && e.b === 'fire') { const from = new THREE.Vector3(e.x, 0, e.z); game.fx.fire.run(from, new THREE.Vector3(e.x + e.vx * e.t, 0, e.z + e.vz * e.t), Math.hypot(e.vx, e.vz)); game.snd.play('fire', v, { gain: 0.5, rate: 1.3 }); break; }   // a Hollow Cultist's firebolt (10 Dec 2026): a run of flame along the ground
    if (v?.zone === game.myZone && e.b !== 'fire') { const m = e.a || e.b === 'blade' || e.b === 'bone' ? new THREE.Mesh(game.SHOT.arrowGeo, game.SHOT.arrowMat) : new THREE.Mesh(game.SHOT.geo, game.ICICLE.mat);   // (13 Dec 2026: and a knife, a bone or a frost bolt, as an arrow or an icicle)   // (e.a: a Bone Archer's arrow)
      m.position.set(e.x, 1.25, e.z); m.rotation.y = Math.atan2(e.vx, e.vz); game.scene.add(m); game.SHOT.live.set(e.sid, { m, vx: e.vx, vz: e.vz, t: e.t }); if (e.a) game.snd.play('bow', v, { gain: 0.5, far: 30 }); else game.snd.play('icecast', v, { gain: 0.5, rate: 1.4, far: 30 }); } break;
    case 'shardend': { if (e.b === 'fire') { game.fx.fire.burst(new THREE.Vector3(e.x, 0, e.z), 1.2); break; } const q = game.SHOT.live.get(e.sid); if (q) { game.scene.remove(q.m); game.SHOT.live.delete(e.sid); if (!e.a && (!e.b || e.b === 'frost')) game.fx.iceChips(new THREE.Vector3(e.x, 1.1, e.z), 8); } } break;
    case 'icicles': if (v?.zone === game.myZone) { for (const [x, z] of e.pts) { game.fx.warn(x, z, e.r, e.t); game.dropIcicle(x, z, e.t); } game.snd.play('icecast', v, { rate: 0.6, gain: 0.8, far: 40 }); setTimeout(() => game.snd.play('shatter', game.me || v, { gain: 0.9, rate: 0.9 }), e.t * 1000); } break;
    case 'phase': if (v?.zone === game.myZone) { game.shake = 0.5; game.snd.play('roar', v, { rate: 0.55, gain: 1.1, far: 60 });
      if (e.n === 2) { game.toast('His ice armour forms<br><small style="font-size:18px">Lead him past a burning brazier to melt it</small>'); game.log('The Colossus grows a shell of ice. It melts beside the burning braziers in his hall.', 'quest'); }
      if (e.n === 3) { game.toast('The storm breaks<br><small style="font-size:18px">Whiteouts, and golems out of the snow</small>'); game.log('The Colossus calls the storm: whiteouts, and Shard Golems out of the snow. He strikes faster now.', 'quest'); } } break;
    case 'armour': if (v?.zone === game.myZone) { if (e.on) game.notice('His ice armour forms again'); else { game.notice('His ice armour shatters!'); game.fx.shatter(new THREE.Vector3(e.x, 0, e.z), 2.2); game.snd.play('shatter', v, { gain: 1, rate: 0.8, far: 60 }); game.snd.play('icecrack', v, { gain: 0.8, far: 60 }); game.shake = 0.3; } } break;
    case 'whiteout': if (mine) game.whiteout(e.t); break;
    case 'enrage': if (v?.zone === game.myZone) { game.toast('The Colossus rages<br><small style="font-size:18px">His blows are far harder now</small>'); game.log('The Colossus rages: every blow far harder now.', 'quest'); game.snd.play('roar', v, { rate: 0.5, gain: 1.2, far: 80 }); game.shake = 0.6; } break;
    case 'firstclear': if (mine) { setTimeout(() => game.toast(`First clear of ${e.name}<br><small style="font-size:18px">+${e.xp} experience, and a Unique at the Colossus's feet</small>`), 2600); game.log(`Your first clear of <b>${e.name}</b>: +${e.xp} experience, and a Unique lies at the Colossus's feet.`, 'quest'); } break;
    case 'stonewave': if (v && v.zone === game.myZone) { v.c.wave?.(); game.snd.play('roar', v, { rate: 0.7, gain: 0.8, far: 40 }); game.snd.play('magic', v, { rate: 0.6, gain: 0.7 }); if (Math.hypot(v.x - (game.me?.x ?? 0), v.z - (game.me?.z ?? 0)) < 30) game.notice(e.i === 2 ? 'The rift tears wide: its last wave comes out' : 'The Rift Stone cracks, and creatures pour out'); } break;
    case 'stonebreak': if (v && v.zone === game.myZone && Math.hypot(v.x - (game.me?.x ?? 0), v.z - (game.me?.z ?? 0)) < 30) { game.toast('The Rift Stone breaks<br><small style="font-size:18px">Its treasure lies scattered</small>'); game.log('The <b>Rift Stone</b> breaks, and its treasure spills out.', 'quest'); game.snd.ui('quest', { gain: 0.6 }); } break;
    case 'wayout': if (mine) { game.notice('A way out has opened where the boss fell'); game.log('A golden portal has opened where the boss fell: step into it to leave, back to the dungeon\'s door.', 'quest'); game.snd.ui('magic', { rate: 0.8, gain: 0.9 }); game.fx.aura(new THREE.Vector3(e.x, 0, e.z), 0xffb040); } break;
    case 'minidown': if (mine) { game.toast(`${e.name} falls<br><small style="font-size:18px">Take the Frost Rune</small>`); game.log(`<b>${e.name}</b> falls, and a Frost Rune lies where it stood.`, 'quest'); game.snd.ui('quest', { gain: 0.7 }); } break;
    case 'rune': if (mine) { game.snd.play('icecast', game.me, { gain: 0.9, rate: 1.2 }); game.notice(`Frost Rune (${e.n}/${e.of})`); game.log(e.n < e.of ? `You take a Frost Rune (${e.n}/${e.of}).` : 'You hold all three Frost Runes. The Colossus Seal gives way.', 'quest'); } break;
    case 'regrow': if (game.myZone === 'glacier') { game.fx.sparkle(new THREE.Vector3(e.x, 0, e.z), 0xb890ff); game.snd.play('icecrack', { x: e.x, z: e.z }, { gain: 0.6, rate: 1.3 }); if (game.ents.get(e.id)?.d.aggro !== undefined) game.notice('The Matron grows a crystal pillar back'); } break;
    case 'knock': if (mine) { game.shake = 0.4; game.fx.dustBurst(new THREE.Vector3(e.x, 0, e.z), 1); } break;
    case 'dgstart': if (mine) { if (e.dk === 'glacier') { game.toast(`${GLACIER.name}<br><small style="font-size:18px">Light the three braziers to melt the Ice Wall</small>`); game.log(`You enter <b>${GLACIER.name}</b>. An Ice Wall seals the way on from the Frozen Lake: light the three braziers on the lake to melt it.`, 'quest'); game.glacierFresh = true; }
      else { const DG = DUNGEONS[e.dk] || CAVE, where = DG.theme === 'ice' ? 'here' : 'in the cave'; game.toast(`${DG.name}<br><small style="font-size:18px">Kill all the monsters ${where}</small>`); game.log(`You enter <b>${DG.name}</b>. Kill every creature ${where}.`, 'quest'); } } break;
    case 'bossrise': if (mine) { game.snd.ui('roar', { rate: 0.55, gain: 1 }); { const ice = game.DGN(game.myZone)?.theme === 'ice'; game.toast(`${e.name} awakens<br><small style="font-size:18px">${game.myZone === 'glacier' ? 'The seal is broken. The ice itself stirs.' : ice ? 'The ice is clear. Its master comes.' : 'The cave is clear. Its master comes.'}</small>`); game.log(`<b>${e.name}</b> has woken in the deepest chamber.`, 'quest'); game.shake = 0.6; game.fx.shock(new THREE.Vector3(e.x, 0, e.z), 6, ice ? 0x9fd8f0 : 0x8a6a4a); } } break;
    case 'dgclear': if (mine) { game.snd.ui('quest', { gain: 1 }); game.snd.ui('levelup', { rate: 0.8 }); const dn = (game.DGN(game.myZone) || CAVE).name; game.toast(`${e.name} has fallen<br><small style="font-size:18px">${dn} is cleared</small>`); game.log(`<b>${e.name}</b> has fallen. ${dn} is cleared — take its treasure and leave the way you came in.`, 'quest'); } break;
    case 'tele':
      if (v?.zone === game.myZone) {
        game.snd.play('roar', v, { rate: 0.7, gain: 1.1 });
        if (e.at) {
          for (const [x, z] of e.at) game.fx.warn(x, z, e.r, e.t);
        } else game.fx.warn(e.x, e.z, e.r, e.t);
        v.c.roar?.();
      }
      break;
    // a creature's own skill (10 Dec 2026; ENEMY_SKILL, shared/sim/enemy-skills.js): its red shape on the ground first...
    case 'eskill':
      if (game.DARK && v?.zone === game.myZone) v.c.prepareAttack?.(e);
      if (v?.zone === game.myZone && e.sh === 'back') {
        game.fx.dustBurst(new THREE.Vector3(e.x, 0, e.z), 0.8);
        game.snd.play('roll', v, { gain: 0.5 });
        break;
      }
      if (v?.zone === game.myZone && e.sh === 'rage') { v.c.roar?.(); game.snd.play('roar', v, { gain: 0.9, rate: 0.85 }); break; }   // a rage starting (it lands as 'rage')
      if (v?.zone === game.myZone) { const L = e.len || 0, sa = Math.sin(e.a), ca = Math.cos(e.a);
      if (e.at) for (const [x, z] of e.at) game.fx.warn(x, z, e.r, e.t);   // a barrage: a circle for each
      if (e.sh === 'ring' || e.sh === 'circle' || e.sh === 'pool') game.fx.warn(e.x, e.z, e.r, e.t);
      else if (e.sh === 'cone') game.fx.warnCone(e.x, e.z, e.a, e.r, e.arc, e.t);
      else if (e.sh === 'line' || e.sh === 'lunge') game.fx.warnLine(e.x, e.z, e.x + sa * L, e.z + ca * L, e.t);
      else if (e.sh === 'bolt') game.fx.warnLine(v.x, v.z, e.x, e.z, e.t);
      if (e.sh === 'ring' || e.sh === 'howl') v.c.roar?.();
      else setTimeout(() => {
        if (game.ents.get(e.id) !== v || v.d.hp <= 0 || v.zone !== game.myZone) return;
        if (v.d.st === 'frozen' || v.d.st === 'stunned') return;
        v.c.swing?.();
      }, Math.max(0, e.t * 1000 - 260));
      game.snd.play(/bear/.test(v.d.k) ? 'roar' : /wolf/.test(v.d.k) ? 'growl' : 'grunt', v, { gain: 0.6, rate: 0.9 }); } break;
    // ...and then the blow landing (el: what it looks like)
    case 'eboom': if (e.at) { if (v?.zone === game.myZone || !v) e.at.forEach(([x, z], i) => setTimeout(() => handleEvent({ ...e, at: null, sh: 'circle', x, z, quiet: i > 0 }), i * 70)); break; }   // a barrage: each circle lands, a moment apart
      if (v?.zone === game.myZone || !v) { const sa = Math.sin(e.a), ca = Math.cos(e.a), r = e.r || 1.6, L = e.len || r;
      const at = new THREE.Vector3(e.x, 0, e.z); if (e.sh === 'cone') at.set(e.x + sa * r * 0.55, 0, e.z + ca * r * 0.55); else if (e.sh === 'line' || e.sh === 'lunge') at.set(e.x + sa * L * 0.5, 0, e.z + ca * L * 0.5);
      const far = e.sh === 'cone' ? new THREE.Vector3(e.x + sa * r, 0, e.z + ca * r) : new THREE.Vector3(e.x + sa * L, 0, e.z + ca * L), from = new THREE.Vector3(e.x, 0, e.z);
      const rr = e.sh === 'cone' ? r * 0.55 : e.sh === 'line' || e.sh === 'lunge' ? 1.2 : r;
      if (e.el === 'slam') { game.fx.shock(at, rr, 0xb08a5a); game.fx.dustBurst(at, rr * 0.8); game.snd.play('thump', at, { far: 40 }); }
      else if (e.el === 'kick') { game.fx.dustBurst(at, 1); game.snd.play('thump', at, { gain: 0.6, rate: 1.3 }); }
      else if (e.el === 'fire') { if (e.sh === 'cone') game.fx.fire.run(from, far, 18); else game.fx.fire.burst(at, Math.min(rr, 2.5)); game.snd.play('fire', at, { gain: 0.7 }); }
      else if (e.el === 'frost' || e.el === 'nova') { game.fx.shock(at, rr, 0xa8dcff); game.fx.iceSpikes(at, rr * 0.75, e.el === 'nova' ? 16 : 9); game.snd.play('freeze', at, { far: 40 }); if (e.el === 'nova') game.snd.play('shatter', at, { gain: 0.7 }); }
      else if (e.el === 'poison') { if (e.sh === 'pool') game.fx.pool(e.x, e.z, r, e.t || 4, 0x6f8a22); else game.fx.aura(at, 0xa6b04a); game.snd.play('poison', at, { gain: 0.6 }); }
      else if (e.el === 'storm') { game.fx.light.glow(e.x, e.z, rr, 0.35); game.fx.shock(at, rr, 0xb8c8ff); game.snd.play('thunder', at, { gain: 0.6, rate: 1.3 }); }
      else if (e.el === 'grasp') { game.fx.shock(at, rr, 0x5a4a6a); game.fx.dustBurst(at, rr * 0.6); game.snd.play('rubble', at, { gain: 0.6 }); }
      /* a Bone Archer's volley: plain arrows coming down */ else if (e.el === 'arrows') { for (let i = 0; i < 6; i++) { const q = Math.random() * 6.28, d = Math.sqrt(Math.random()) * r, to = new THREE.Vector3(e.x + Math.cos(q) * d, 0.05, e.z + Math.sin(q) * d); game.fx.arrow(to.clone().add(new THREE.Vector3(Math.random() * 2 - 1, 9, Math.random() * 2 - 1)), to, false, 0xd8c8a8, null); } game.fx.dustBurst(at, r * 0.6); if (!e.quiet) game.snd.play('arrow', at, { gain: 0.6 }); }
      else if (e.el === 'bite' && v) { game.fx.slash(game.headPos(v, 0.6), v.rot, 1.6, 0xd8c8a8); game.snd.play('growl', v, { gain: 0.7 }); }
      const me = game.me; if (me && me.zone === game.myZone && Math.hypot(me.x - at.x, me.z - at.z) < rr + 1) game.shake = Math.max(game.shake || 0, e.el === 'slam' || e.el === 'storm' ? 0.3 : 0.15); } break;
    case 'rage': if (v?.zone === game.myZone) { game.fx.aura(game.headPos(v, 0), 0xd0402a); game.fx.shock(game.headPos(v, 0), 3, 0xd0402a); game.floatText(game.headPos(v, 2.6), 'Enraged', 'crit'); } break;   // a creature's rage (13 Dec 2026)
    case 'howl': if (v?.zone === game.myZone) { v.c.roar?.(); game.snd.play('howl', v, { gain: 0.9 }); game.fx.shock(game.headPos(v, 0), 6, 0x8a7a5a); } break;   // a Pack Leader's howl: its pack swings faster
    case 'candles': if (v?.zone === game.myZone) { for (const [x, z] of e.at) game.fx.warn(x, z, e.r, e.t); game.snd.play('freeze', v, { rate: 0.6, gain: 0.7 }); v.c.roar?.(); } break;   // the Candlewarden lights candles under you: red circles, then they burst
    case 'summon': if (v?.zone === game.myZone && e.w) { game.snd.play('roar', v, { rate: 0.55, gain: 0.9 }); v.c.roar?.(); game.fx.shock(game.headPos(v, 0), 7, 0x7a3aac); break; }   // the Candlewarden calls the dead (wraiths)
      if (v?.zone === game.myZone) { game.snd.play('howl', v, { gain: 0.9 }); game.snd.play('roar', v, { rate: 0.65, at: 0.3 }); v.c.roar?.(); game.fx.shock(game.headPos(v, 0), 7, 0x6a5a8a); if (mine || v.d.aggro) game.shake = 0.35; } break;   // calls wolves out of the dark
    case 'bloom': if (v) { game.fx.boom(game.headPos(v, 0), 0x8aa040); game.fx.shock(game.headPos(v, 0), 4, 0xa6b04a); } break;
    case 'spread': { if (!v || v.zone !== game.myZone) break; const to = e.to && game.ents.get(e.to);   // Contagion Shot (24 Nov 2026): with `to`, a stack jumping to a neighbour while the infected lives: a streak of spores to it and a splash on it; without, its death spreading all its poison round it: a burst of spores and a ring over the ground
      if (to) { game.fx.streak(game.headPos(v, 1.1), game.headPos(to, 1.1), 0x9ab040, false); game.fx.impact(game.headPos(to, 1.0), 'poison', false); game.fx.rotBurst(game.headPos(to, 1.0), 1); game.snd.play('poison', to, { gain: 0.35, rate: 1.5 }); }
      else { const c = game.headPos(v, 0.8).clone(); game.fx.shock(game.headPos(v, 0), 5, 0xa6b04a); game.fx.rotBurst(c, 6); game.fx.statusBurst(c, 'infect'); for (let i = 0; i < 10; i++) game.fx.norm.spawn(c.x, 0.4, c.z, (Math.random() - 0.5) * 4, Math.random() * 1.2, (Math.random() - 0.5) * 4, 1 + Math.random() * 0.6, 0.6, 1.6, [0.48, 0.56, 0.2, 0.45], [0.4, 0.46, 0.16, 0], 0, 1.5); game.snd.play('poison', v, { gain: 0.8, rate: 0.7 }); } break; }
    case 'wave':
      if (e.zn === game.myZone) {
        const at = new THREE.Vector3(e.x, 0, e.z);
        const element = ACTIVE[e.s]?.el || null;
        game.fx.rainWave(at, e.r, EL_ARROW[element] || 0xffd060, element, e.rank);
        const sound = element === 'poison' ? 'poison' : 'arrow';
        game.snd.play(sound, at, { gain: 0.5, rate: 0.9 + Math.random() * 0.3, at: 0.25 });
      }
      break;
    case 'snare': if (e.zn === game.myZone) {   // a Snare gem's Frost Trap (24 Nov 2026): the sprung trap drags the pack onto it: a ring closing in over the ground, streaks of frost rushing in from all round, motes drawn in with them, a cold flash
      const at = new THREE.Vector3(e.x, 0, e.z), c = new THREE.Vector3(e.x, 0.6, e.z), r = e.r; game.fx.inRing(at, r, 0xa8dcff, 0.4);
      for (let i = 0; i < 16; i++) { const a = i * 0.95 + Math.random() * 0.3, d = r * (0.75 + Math.random() * 0.3), p = new THREE.Vector3(e.x + Math.sin(a) * d, 0.3 + Math.random() * 1.0, e.z + Math.cos(a) * d); setTimeout(() => { if (game.myZone === e.zn) game.fx.streak(p, c, 0xa8dcff, false); }, i * 12); }
      for (let i = 0; i < 30; i++) { const a = Math.random() * 6.28, d = r * (0.6 + Math.random() * 0.4), y = 0.1 + Math.random() * 1.2; game.fx.norm.spawn(e.x + Math.sin(a) * d, y, e.z + Math.cos(a) * d, -Math.sin(a) * d / 0.3, (0.5 - y) / 0.3, -Math.cos(a) * d / 0.3, 0.3, 0.1, 0.03, [0.88, 0.94, 0.98, 0.9], [0.8, 0.9, 1, 0]); }
      if (game.DARK) game.fx.frost.flash(c, 18); game.snd.play('gale', at, { gain: 0.7, rate: 1.5 }); game.snd.play('icecrack', at, { gain: 0.4, rate: 1.1 }); } break;
    case 'zmove': game.fx.zoneMove(e.zid, e.x, e.z); break;   // a Plague Swarm on the move (24 Nov 2026)
    case 'bite': if (v && v.zone === game.myZone) { const p = game.headPos(v, 1.0).clone(); game.fx.rotBurst(p, 1); for (let i = 0; i < 6; i++) game.fx.norm.spawn(p.x, p.y, p.z, (Math.random() - 0.5) * 3, Math.random() * 1.5, (Math.random() - 0.5) * 3, 0.2 + Math.random() * 0.2, 0.06, 0.03, [0.1, 0.12, 0.04, 1], [0.08, 0.1, 0.03, 0], 1); if (Math.random() < 0.5) game.snd.play('poison', v, { gain: 0.22, rate: 1.7 + Math.random() * 0.3 }); } break;   // the swarm feeding: a nip of spores and flies off it
    case 'fx': if (v && v.zone === game.myZone) { if (e.id === game.myId && (e.k === 'stun' || e.k === 'frz')) { game.notice(e.k === 'stun' ? 'Stunned' : 'Frozen'); game.shake = Math.max(game.shake || 0, 0.2); }   // (10 Dec 2026) a creature's stun or freeze on you
      if (e.k === 'stun' || e.k === 'frz') v.c.cancelAttack?.();
      if (game.DARK && e.k === 'mark') {
        closeMark(game.fx, v, lightningStyle(e.rank), () => v.zone === game.myZone && game.ents.get(e.id) === v);
      }
      if (e.k === 'wind') { if (e.id === game.myId) game.floatText(game.headPos(v, 2.2), 'Second Wind', 'gold'); }   // (the passive tree: stamina back after rolling out of an enemy skill)
      else if (e.k === 'shroud') { game.fx.aura(game.headPos(v, 0), 0x6a5aaa); game.snd.play('magic', v, { rate: 0.5 }); if (e.id === game.myId) game.notice('Nightfall shrouds you'); }
      else if (e.k === 'fuse') { fusePlant(v, e.n || 1, EL_ARROW[e.el] || 0xffd060); game.fx.sparks(game.headPos(v, 1.1), 4); game.snd.play('charge', v, { gain: 0.2, rate: 2 }); }   // a Fuse gem's fuse planted (shared/gems.js): an ember set orbiting it (fusePlant)
      else if (e.k === 'infect') { game.fx.statusBurst(game.headPos(v, 1.0), 'infect'); game.snd.play('poison', v, { gain: 0.5, rate: 1.2 }); }   // Contagion Shot's infection taking hold (24 Nov 2026)
      else if (e.k === 'shock') { const B = BODY_OF(v); if (game.DARK) game.fx.light.shockBurst(v.c.root.position, B); else game.fx.sparkle(game.headPos(v, 1.6), 0x9ab8ff); game.snd.play('zap', v, { gain: 0.5, rate: 1.1 }); }   // a Shock takes: stunned and charged (9 Dec 2026)
      else if (e.k === 'discharge') { const B = BODY_OF(v); if (game.DARK) game.fx.light.discharge(v.c.root.position, B); else game.fx.sparks(game.headPos(v, 1), 10); game.snd.play('zap', v, { gain: 0.7, rate: 0.8 }); if (e.id !== game.myId) game.shake = Math.max(game.shake || 0, 0.08); }   // the charged hit
      else if (e.k === 'stun') { game.fx.sparkle(game.headPos(v, 1.9), 0xffe08a); game.snd.play('thunk', v, { gain: 0.6, rate: 1.4 }); }   // stunned (the warrior's blows, 26 Nov 2026): stars
      else if (e.k === 'reset') { game.fx.aura(game.headPos(v, 0), 0xc04040); if (e.id === game.myId) game.notice(`${ACTIVE[e.s]?.name || 'Skill'} ready`); }   // Execute's kill ends its cooldown
      else if (e.k === 'ouro') { /* the Legendary ring */ game.fx.aura(game.headPos(v, 0), 0x3ad69a); game.fx.shock(game.headPos(v, 0), 2.2, 0x3ad69a); game.snd.play('magic', v, { rate: 0.8 }); if (e.id === game.myId) game.notice('The Ouroboros wakes: skills cost no mana'); } else { game.fx.statusBurst(game.headPos(v, 1.1), e.k); if (e.k === 'frz') { game.snd.play('freeze', v, { gain: 0.45, rate: 1.15 }); if (game.DARK) game.fx.frost.burst(game.headPos(v, 1.0), 5, 0.5); } } } break;
    case 'respec': if (mine) { game.toast(`Skill tree reset<br><small style="font-size:18px">${e.cost} gold · choose again</small>`); game.log(`You reset your skill tree for <b>${e.cost} gold</b>.`, 'quest'); } break;
    case 'pathpick': if (mine) { const A = ACTIVE[e.s]; game.toast(`${A.name}<br><small style="font-size:18px">${pathName(e.el)} skill unlocked</small>`); game.log(`You unlocked <b style="color:${pathCol(e.el)}">${A.name}</b>.`, 'quest'); } break;
    case 'heal': if (mine) game.snd.ui('potion'); if (v) { game.fx.heal(game.headPos(v, 0.2)); game.floatText(game.headPos(v, 2.1), '+' + e.amt, 'heal'); } break;
    case 'xp': if (mine) game.floatText(game.headPos(v, 2.4), '+' + e.amt + ' xp', 'xp'); break;
    case 'lvl': if (mine) game.snd.ui('levelup', { gain: 1 }); v?.c.play?.('cheer'); if (v) {   // a fist pump (the archer model)
      game.fx.levelUp(game.headPos(v, 0)); if (mine) game.toast(THEME.id === 'dark' ? `<div class="lvlup"><em>Level</em><b>${e.lvl}</b><small>+1 skill point · +1 passive point · the smith has new stock</small></div>` : `Level ${e.lvl}<br><small style="font-size:18px">+1 skill point · +1 passive point · the smith has new stock</small>`, 3600); else game.log(`${game.esc(v.d.n)} reached level ${e.lvl}.`, 'sys'); } break;
    case 'nomana': if (mine) { game.notice('Not enough mana'); game.snd.ui('deny'); } break;
    case 'trade': if (mine) { game.snd.ui('coins', { gain: 0.7, rate: 1.3 }); game.ui.tradeResult?.(e); const V = VENDORS.find(v => v.id === e.v);   // the gem trader (shared/gems.js tradeGems)
      game.log(`${game.esc(V?.name.split(' ')[0] || 'The lapidary')} takes ${e.from.map(g => `<b>${game.esc(g.name)} ${['I', 'II', 'III'][(g.g || 1) - 1]}</b>`).join(', ')} and gives you <b style="color:#ffd27a">${game.esc(e.to.name)} ${['I', 'II', 'III'][(e.to.g || 1) - 1]}</b>.`, 'loot'); } break;
    case 'reroll': if (mine) { game.snd.ui('anvil', { gain: 1, rate: 1.15 }); game.ui.rerollResult?.(e); game.log(`Oswin rerolls <b>${game.esc(e.name)}</b>: quality ${e.from}% → ${e.to}%.`, 'loot'); } break;
    case 'stashtab': if (mine) { game.snd.ui('coins'); game.log(`Your stash has a new tab (tab ${e.n}) for <b class="gold">${e.cost.toLocaleString('en-US')} gold</b>.`, 'loot'); } break;
    case 'mats': if (mine) game.log(`Received ${[e.scrap && `<b>${e.scrap} Iron Scrap</b>`, e.gstone && `<b class="gold">${e.gstone} Golden Stone${e.gstone > 1 ? 's' : ''}</b>`].filter(Boolean).join(' and ')}`, 'loot'); break;   // a quest's materials
    case 'arms': if (mine) { game.snd.ui('drop', { rate: 0.8 }); game.log(`You hand over <b>${e.n} ${e.n > 1 ? 'pieces' : 'piece'}</b> for the armoury.`, 'quest'); } break;
    case 'salvage': if (mine) { game.snd.ui('anvil', { gain: 0.9, rate: 0.85 }); game.ui.salvageResult?.(e); game.log(`Oswin breaks down ${e.n} item${e.n > 1 ? 's' : ''}: <b>+${e.scrap} Iron Scrap</b>${e.gstone ? `, <b style="color:#f2c84a">+${e.gstone} Golden Stone${e.gstone > 1 ? 's' : ''}</b>` : ''}.`, 'loot'); } break;
    case 'lookdone':
      if (mine) {
        game.snd.ui('magic', { gain: 0.8, rate: 1.2 });
        game.ui.lookDone?.(e);
        game.log(`<b>${game.esc(e.to)}</b> takes the look of ${game.esc(e.lost)} (${e.cost} gold).`, 'loot');
      }
      break;
    case 'forge': if (mine) { game.snd.ui(e.ok ? 'anvil' : 'crack', { gain: 1 }); game.ui.forgeResult?.(e); if (e.ok) game.log(`The forge holds: <b>${game.esc(e.name)}</b>.`, 'loot'); else game.log(`The forging failed${e.up < e.from ? `; it fell back to <b>+${e.up}</b>` : ''}.`, 'sys'); } break;
    case 'nostam': if (mine) { game.snd.ui('deny'); game.notice('Too winded to roll'); game.ui.winded?.(); } break;
    case 'questaccept': if (mine) { game.snd.ui('page'); game.log(`Quest accepted: <b>${QUESTS[e.q].title}</b>`, 'quest'); if (QUESTS[e.q].deed) announceDeed(game.toast, e.q); else if (QUESTS[e.q].auto) game.toast(`${QUESTS[e.q].title}<br><small style="font-size:18px">${QUESTS[e.q].steps[0].text}</small>`); } break;
    case 'qprog': if (mine) { const step = QUESTS[e.q].steps[e.s], goal = stepGoal(step); if (goal > 1 && isWorthLogging(e.n, goal)) game.log(`${step.text}: ${e.n}/${goal}`, 'quest'); if (step.type === 'reach' && step.lore && e.n >= goal) game.showLore(step.place || QUESTS[e.q].title, step.lore); } break;
    case 'qstep': if (mine) game.toast(`New objective<br><small style="font-size:18px">${QUESTS[e.q].steps[e.s].text}</small>`); break;
    case 'qready': if (mine) game.snd.ui('quest', { gain: 0.7 }); if (mine) game.toast(`Objective complete<br><small style="font-size:18px">Return to ${game.npcName(QUESTS[e.q].to)}</small>`); break;
    // the bounty board (26 Nov 2026; shared/bounty.js)
    case 'bountytake': if (mine) { game.snd.ui('page'); game.log(`Contract taken: <b>${esc(e.title)}</b> · ${esc(e.text)}`, 'quest'); } break;
    case 'bountyprog': if (mine) game.log(`${esc(e.title)}: ${e.n}/${e.goal}`, 'quest'); break;
    case 'bountydone': if (mine) { game.snd.ui('quest', { gain: 0.7 }); game.toast(`Contract fulfilled<br><small style="font-size:18px">${esc(e.title)} · claim it at the Bounty Board</small>`); } break;
    case 'bountyclaim': if (mine) { game.snd.ui('quest', { gain: 0.6 }); game.log(`Contract paid: <b>${esc(e.title)}</b>`, 'quest'); } break;
    case 'bountydrop': if (mine) game.log(`Contract dropped: ${esc(e.title)}`, 'quest'); break;
    case 'bountynew': if (mine) { game.snd.ui('page'); game.toast('Dawn<br><small style="font-size:18px">New contracts on the Bounty Board</small>'); } break;
    case 'qitem': if (mine && v) { game.floatText(game.headPos(v, 2.4), '+ ' + e.item, 'gold'); game.fx.sparkle(game.headPos(v, 0), 0xffd27a); } break;
    case 'gather': if (mine) { const lore = QUESTS[e.q].steps[e.s]?.lore?.[e.i]; if (lore) setTimeout(() => game.showLore(e.item, lore), 700); }
      if (mine && v) { v.c.play('pickup', 0.75); game.floatText(game.headPos(v, 2.4), '+ ' + e.item, 'gold'); const g = game.gatherViews.get(e.q + ':' + e.i); if (g) { game.fx.sparkle(g.g.position, 0xffd27a); game.world.town.remove(g.g); game.gatherViews.delete(e.q + ':' + e.i); } } break;
    case 'escorted': if (mine) game.log(`${game.npcName(QUESTS[e.q].steps.find(s2 => s2.type === 'escort').npc)} made it safely.`, 'quest'); break;
    case 'questfail': if (mine) { game.toast(`Quest failed<br><small style="font-size:18px">${game.npcName(e.npc)} has fallen. Speak to them to try again.</small>`); game.log(`<b>${QUESTS[e.q].title}</b> failed: ${game.npcName(e.npc)} has fallen.`, 'sys'); } break;
    case 'questdone': if (mine) { game.snd.ui('quest', { gain: 1 }); const q = QUESTS[e.q]; game.toast(e.q === MAIN.at(-1) ? `Act 1 complete<br><small style="font-size:18px">${q.title}</small>` : `Quest complete<br><small style="font-size:18px">${[q.title, ...lastingRewards(q.reward)].join('<br>')}</small>`); for (const bonus of lastingRewards(q.reward)) game.log(`Yours now: <b class="gold">${bonus}</b>`, 'quest'); game.log(`Quest complete: <b>${q.title}</b>`, 'quest'); if (q.main && q.next) game.log(`Next in the story: ${game.esc(q.next)}`, 'quest'); } break;   // (15 Dec 2026)
    case 'chat': {   // everyone reads it in the log (with where the speaker is, if not here); those in the same place see it over their head
      const here = v && v.zone === game.myZone, where = v && !here ? ` <i class="where">· ${game.esc(v.zone === 'away' ? 'elsewhere' : THEME.zones?.[v.zone] || ZONES[v.zone]?.name || 'elsewhere')}</i>` : '';
      game.log(`<b class="${mine ? 'me' : ''}">${game.esc(v?.d.n || 'Someone')}:</b> ${game.esc(e.text)}${where}`, 'chat');
      if (here) { v.bubble?.el.remove(); const el = document.createElement('div'); el.className = 'bubble' + (mine ? ' me' : ''); el.textContent = e.text; game.labels.appendChild(el); v.bubble = { el, t: Math.min(9, 4 + e.text.length * 0.06) }; }
      if (!mine && game.DARK) game.snd.ui('click', { gain: 0.35, rate: 1.6 });
      break; }
    case 'tpcast':
      if (v && v.zone === game.myZone) {
        beginTownCast(v.c, game.fx, e.t);
        game.snd.play('magic', v, { rate: 0.6, gain: 0.8 });
      }
      if (mine) {
        game.tpCasting = e.t;
        game.notice('Opening a portal to town…');
      }
      break;
    case 'tpcancel':
      if (v) v.c.townCast = null;
      if (mine) {
        game.tpCasting = 0;
        game.notice(e.why === 'hit' ? 'The portal spell was broken' : 'Town portal cancelled');
      }
      break;
    case 'waylit': if (mine) { game.notice(`Waystone lit: ${wayById(e.w)?.name || ''}`); game.log(`You light the waystone at ${game.esc(wayById(e.w)?.name || '')}. Click any lit waystone to travel here, and you will wake here if you fall nearby.`, 'sys'); game.snd.ui('magic', { rate: 1.2, gain: 0.8 }); } break;   // (15 Dec 2026, shared/waystones.js)
    case 'portal':
      if (v) v.c.townCast = null;
      if (v) game.fx.portal(game.headPos(v, 0));
      if (mine) game.snd.ui('magic', { rate: 0.7, gain: 0.9 });
      if (mine && e.via === 'way') {
        game.tpCasting = 0;
        const title = wayById(e.w)?.name || 'the waystone';
        game.log(`You travel to ${game.esc(title)}.`, 'sys');
        if (game.DARK) {
          game.loadScreen.show('way', { title });
          game.loadScreen.hide();
        }
      }
      else if (mine && e.via) { game.tpCasting = 0;   // through a town portal: its own loading screen, gone again once you're there
        const back = e.via === 'tpback', dgz = back ? game.DGN(e.zone) : game.DGN(game.myZone), cave = !!dgz;
        game.loadScreen.show(back ? 'tpback' : 'tptown', { title: back ? (cave ? dgz.name : game.placeName(game.lastTpFar?.[3], game.lastTpFar?.[4])) : 'Ravenhold', cave, dg: dgz });
        if (e.zone === game.myZone) game.loadScreen.hide(); }
      else if (mine && (game.DGN(e.zone) || game.DGN(game.myZone))) {
        const destination = game.DGN(e.zone);
        const kind = destination ? 'enter' : game.dgPhase === 'done' ? 'cleared' : 'leave';
        game.loadScreen.show(kind, { dg: destination || game.DGN(game.myZone) });
        if (e.zone === game.myZone) {
          if (game.DARK) game.loadScreen.hide();
          else setTimeout(() => game.loadScreen.hide(), 900);
        }
      }
      if (mine) { game.$('fade').style.opacity = 1; setTimeout(() => game.$('fade').style.opacity = 0, 280); } break;   // (this break was lost inside the comment above from 14 Nov: leaving a dungeon fell through to 'respawn' and showed the death screen)
    case 'respawn': if (mine && e.cp) {
      game.loadScreen.show('death', { dg: game.DGN(game.myZone), cp: true });
      if (game.DARK) game.loadScreen.hide();
      else setTimeout(() => game.loadScreen.hide(), 1800);
      game.log('You wake at the Ice Gate. Everything you have done here stays done.', 'sys');
    }
    else if (mine) { if (game.DGN(game.myZone)) { const dgz = game.DGN(game.myZone); game.loadScreen.show('death', { dg: dgz }); game.log(`You wake outside ${dgz.name}. Going back in starts it afresh.`, 'sys'); }   // died in a dungeon
      else if (e.way) game.log(`You wake at the waystone at ${game.esc(wayById(e.way)?.name || '')}.`, 'sys');   // (15 Dec 2026)
      game.$('fade').style.opacity = 1; setTimeout(() => game.$('fade').style.opacity = 0, 300); } break;
  }
}
