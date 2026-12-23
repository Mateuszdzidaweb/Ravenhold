// The cave's real lights: a few, always at the light sources nearest to you. A source's light fades with its distance
// against the first source left out, so one that comes in starts dark and one that goes out has gone dark: nothing
// pops. Runs every frame, so it creates nothing.
import * as THREE from 'three';
import { getFlicker } from '../flicker.js';

const LIGHTS = 6; // more cost too much (PERFORMANCE.md)
const REACH = 18; // metres
const FADE_AT_REACH = 4; // metres
const FADE_AT_CUT = 1.5; // metres
const PULL = 0.6; // metres nearer that a source counts for each unit of brightness

// `sources`: { x, y, z, colour, brightness, reach, flickers }.
// Returns the update for each frame: (seconds since the last, what the camera looks at).
export function createCaveLights(group, sources) {
  const lamps = createLamps(group);
  const candidates = sources.map((source, index) => ({
    ...source,
    phase: index * 1.37,
    distance: 0,
    rank: 0, // the distance, less for a bright source
    isChosen: false,
    isLit: false,
  }));
  let time = 0; // seconds
  return (dt, lookingAt) => {
    time += dt;
    rankCandidates(candidates, lookingAt);
    const cut = chooseNearest(candidates);
    releaseLamps(lamps);
    giveLamps(lamps, candidates);
    for (const lamp of lamps) {
      lamp.light.intensity = lamp.source ? getBrightness(lamp.source, cut, time) : 0;
    }
  };
}

function createLamps(group) {
  return Array.from({ length: LIGHTS }, () => {
    const light = new THREE.PointLight(0xffffff, 0, 10, 1.8);
    light.castShadow = false;
    group.add(light);
    return { light, source: null };
  });
}

function rankCandidates(candidates, { x, z }) {
  for (const candidate of candidates) {
    candidate.distance = Math.hypot(candidate.x - x, candidate.z - z);
    candidate.rank = candidate.distance - candidate.brightness * PULL;
    candidate.isChosen = false;
  }
}

// Returns the rank of the first one left out.
function chooseNearest(candidates) {
  for (let count = 0; count < LIGHTS; count++) {
    const nearest = findNearest(candidates);
    if (!nearest) return REACH;
    nearest.isChosen = true;
  }
  return findNearest(candidates)?.rank ?? REACH;
}

function findNearest(candidates) {
  let nearest = null;
  for (const candidate of candidates) {
    if (candidate.isChosen || candidate.distance >= REACH) continue;
    if (!nearest || candidate.rank < nearest.rank) nearest = candidate;
  }
  return nearest;
}

function releaseLamps(lamps) {
  for (const lamp of lamps) {
    if (!lamp.source || lamp.source.isChosen) continue;
    lamp.source.isLit = false;
    lamp.source = null;
  }
}

function giveLamps(lamps, candidates) {
  for (const candidate of candidates) {
    if (candidate.isChosen && !candidate.isLit) moveLamp(findFreeLamp(lamps), candidate);
  }
}

function findFreeLamp(lamps) {
  for (const lamp of lamps) {
    if (!lamp.source) return lamp;
  }
  return null;
}

function moveLamp(lamp, source) {
  lamp.source = source;
  source.isLit = true;
  lamp.light.position.set(source.x, source.y, source.z);
  lamp.light.color.setHex(source.colour);
  lamp.light.distance = source.reach;
}

function getBrightness({ brightness, distance, rank, flickers, phase }, cut, time) {
  const fade = Math.min(1, Math.max(0, (cut - rank) / FADE_AT_CUT), (REACH - distance) / FADE_AT_REACH);
  return brightness * fade * (flickers ? getFlicker(time, phase) : 1);
}
