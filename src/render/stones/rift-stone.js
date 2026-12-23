// Rift Stones (rules in shared/rift.js): a dark standing stone split by glowing veins, in the colour of its map's
// rifts. The veins breathe, and widen as it loses life. Shards circle it, faster as it weakens, over a ring of runes
// that turns on the ground, and motes rise off it. A hit jolts it, each wave it lets out bursts it, and when it breaks
// the stone sinks and its shards fly off.
//
// Cost: one mesh of 4,000 triangles, five shards and two planes for each stone, and no lights; the wilds have four at
// most.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { createGroundMarks } from './rift-stone/ground-marks.js';
import { getRiftColour } from './rift-stone/rift-colours.js';
import { createShards } from './rift-stone/shards.js';
import { createVeinedRock } from './rift-stone/veined-rock.js';
import { createStillFigure } from './still-figure.js';

const SINK_TIME = 1.6; // seconds
const SINK_DEPTH = 2.2; // metres

export function createRiftStone(zone, effects) {
  const colour = getRiftColour(zone);
  const root = new THREE.Group();
  const body = new THREE.Group(); // what a hit jolts
  const rock = createVeinedRock(colour);
  const marks = createGroundMarks(colour);
  const shards = createShards(colour);
  body.add(rock.mesh, ...shards.meshes);
  root.add(body, marks.glow, marks.ring);

  const stone = {
    root,
    body,
    rock,
    marks,
    shards,
    effects,
    colour: new THREE.Color(colour),
    time: randomBetween(0, 9), // seconds, so that no two breathe together
    life: 1, // share of it left
    // each jumps up, and fades to 0
    flash: 0,
    jolt: 0,
    burst: 0,
    untilMote: 0, // seconds
    isBroken: false,
    brokenFor: 0, // seconds
  };

  return createStillFigure({
    root,
    mats: [rock.material],
    rift: true,
    // Told every frame.
    setLife(share) {
      stone.life = share;
    },
    update(dt) {
      stone.time += dt;
      stone.flash = Math.max(0, stone.flash - dt * 4);
      stone.jolt = Math.max(0, stone.jolt - dt * 3);
      stone.burst = Math.max(0, stone.burst - dt * 1.2);
      if (stone.isBroken) sink(stone, dt);
      else breathe(stone, dt);
    },
    hurt() {
      stone.flash = 1;
      stone.jolt = Math.max(stone.jolt, 0.5);
    },
    // A wave pours out of it.
    wave() {
      stone.burst = 1;
      stone.jolt = 1;
      const place = root.getWorldPosition(new THREE.Vector3());
      effects?.shock(place, 4.5, colour);
      effects?.aura(place, colour);
    },
    setDead(isDead) {
      if (isDead && !stone.isBroken) breakApart(stone, colour);
      else if (!isDead && stone.isBroken) standAgain(stone);
    },
    dispose() {
      rock.material.dispose();
      shards.dispose();
      marks.dispose();
    },
  });
}

// The weaker it gets, the wider the veins, the faster the shards and the stronger the pulse.
function breathe(stone, dt) {
  const { body, rock, marks, shards, time, flash, jolt, burst } = stone;
  const damage = 1 - stone.life;
  const pulse = 0.5 + 0.5 * Math.sin(time * (1.6 + damage * 3));
  rock.cracks.value += (damage - rock.cracks.value) * Math.min(1, dt * 3);
  rock.glow.value = 0.3 + pulse * (0.3 + damage * 0.4) + flash * 1.2 + burst * 1.5;
  marks.glow.material.opacity = 0.12 + pulse * 0.08 + burst * 0.3;
  marks.ring.material.opacity = 0.3 + pulse * 0.2 + burst * 0.4;
  marks.ring.rotation.y += dt * (0.25 + damage * 0.6);
  marks.ring.scale.setScalar(1 + burst * 0.6);
  body.position.set(Math.sin(time * 61) * jolt * 0.08, jolt * 0.06, Math.cos(time * 53) * jolt * 0.08);
  shards.circle(dt, {
    time,
    speed: 0.6 + damage * 1.6 + burst * 3,
    push: burst * 0.8,
  });
  stone.untilMote -= dt;
  if (stone.effects && stone.untilMote <= 0) {
    stone.untilMote = 0.16 - damage * 0.08;
    releaseMote(stone);
  }
}

function releaseMote({ root, effects, colour: { r, g, b } }) {
  const place = root.getWorldPosition(new THREE.Vector3());
  const angle = randomBetween(0, Math.PI * 2);
  const distance = randomBetween(0.3, 1.1);
  effects.add.spawn(
    place.x + Math.cos(angle) * distance,
    randomBetween(0.2, 1.8),
    place.z + Math.sin(angle) * distance,
    0,
    randomBetween(0.6, 1.3),
    0,
    randomBetween(1.2, 2),
    randomBetween(0.1, 0.18),
    0.02,
    [r, g, b, 0.9],
    [r, g, b, 0],
    -0.2,
  );
}

function breakApart(stone, colour) {
  const { root, shards, effects } = stone;
  stone.isBroken = true;
  stone.brokenFor = 0;
  shards.flyOff();
  const place = root.getWorldPosition(new THREE.Vector3());
  effects?.boom(place, colour);
  effects?.sparkle(place, colour);
  effects?.dustBurst(place, 1.5);
}

// Into the ground, while its light dies.
function sink(stone, dt) {
  const { rock, marks, shards } = stone;
  stone.brokenFor += dt;
  const share = Math.min(1, stone.brokenFor / SINK_TIME);
  rock.mesh.position.y = -share * share * SINK_DEPTH;
  rock.mesh.rotation.z = share * 0.25;
  rock.glow.value = Math.max(0, 1.2 - share * 1.5);
  marks.glow.material.opacity = 0.2 * (1 - share);
  marks.ring.material.opacity = 0.5 * (1 - share);
  shards.fall(dt, share);
}

function standAgain(stone) {
  stone.isBroken = false;
  stone.rock.mesh.position.y = 0;
  stone.rock.mesh.rotation.z = 0;
}
