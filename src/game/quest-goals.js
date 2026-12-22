// Where your quests send you, and the pillar of light over the nearest place to reach. The minimap and the world map
// show the way there.
import * as THREE from 'three';
import { questTargets } from '../../shared/world.js';

const PILLAR_HEIGHT = 30; // metres
const PULSE_SPEED = 2.5;
const HUNT_EDGE = 0.7; // of a hunting ground's radius: you are there a little inside it
const KINDS_WITH_PILLAR = ['reach', 'escort']; // people and creatures have marks of their own

let game; // src/main.js's shared state
let pillar;
let goals = []; // { q: quest id, kind, x, z, r: radius }, one quest after another

export function initQuestGoals(sharedState) {
  game = sharedState;
  pillar = createPillar();
  game.world.town.add(pillar);
}

export function getQuestGoals() {
  return goals;
}

export function findQuestGoals() {
  goals = game.myZone === 'town' ? questTargets(game.meQ()) : [];
}

// Every frame. `time`: seconds since the start.
export function updateQuestPillar(time) {
  const goal = findNextGoal();
  pillar.visible = Boolean(goal) && KINDS_WITH_PILLAR.includes(goal.kind);
  if (!pillar.visible) return;
  pillar.position.set(goal.x, PILLAR_HEIGHT / 2, goal.z);
  pillar.material.opacity = 0.16 + 0.08 * Math.sin(time * PULSE_SPEED);
}

// The nearest place of the first quest.
function findNextGoal() {
  const { ents, me, myId, myZone } = game;
  const view = ents.get(myId);
  if (!view || myZone !== 'town' || !(me?.hp > 0)) return null;
  let nearest = null;
  let nearestDistance = Infinity;
  for (const goal of goals) {
    if (goal.q !== goals[0].q) break;
    const distance = distanceToEdge(view, goal);
    if (!nearest || distance < nearestDistance) {
      nearest = goal;
      nearestDistance = distance;
    }
  }
  return nearest;
}

function distanceToEdge(view, { x, z, r, kind }) {
  const radius = kind === 'hunt' ? r * HUNT_EDGE : r;
  return Math.hypot(x - view.x, z - view.z) - radius;
}

function createPillar() {
  const shape = new THREE.CylinderGeometry(0.9, 1.3, PILLAR_HEIGHT, 24, 1, true);
  const light = new THREE.MeshBasicMaterial({
    color: 0xffc850,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(shape, light);
  mesh.visible = false;
  return mesh;
}
