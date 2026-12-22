// The people with quests: a beam of light stands over them, and a ring lies at their feet, while they have something
// for you.
import * as THREE from 'three';
import { npcQuests } from '../../../shared/quests.js';
import { createNameLabel, updateNameLabel } from '../../ui/name-label.js';
import { hasNews } from '../../ui/npc-dialog.js';
import { addClickTarget } from './click-target.js';

const LABEL_HEIGHT = 2.15; // metres
const BEAM_HEIGHT = 26;

const BEAM_VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec3 vN, vV;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;

// brightest near the ground and in the middle, with slow waves going up
const BEAM_FRAGMENT_SHADER = `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vN, vV;
  void main() {
    float edge = pow(1.0 - abs(dot(vN, vV)), 1.5);
    float core = 1.0 - edge;
    float h = vUv.y;
    float a = (core * 0.22 + 0.12) * pow(1.0 - h, 1.4) * smoothstep(0.0, 0.12, h) * smoothstep(0.0, 0.03, h);
    a *= 0.8 + 0.2 * sin(uTime * 2.0 + h * 20.0);
    gl_FragColor = vec4(vec3(1.0, 0.75, 0.3) * a * 1.2, a);
  }`;

// { npc, figure, target, label, labelSpot, beam, ring, hasOffer }
export const questGivers = [];

let game; // src/main.js's shared state
let shapes; // { beam, ring }, shared by all of them
let materials;

// `clock`: the shaders' shared time, { value: seconds }.
export function initQuestGivers(sharedState, clock) {
  game = sharedState;
  shapes = {
    beam: new THREE.CylinderGeometry(0.55, 0.75, BEAM_HEIGHT, 24, 1, true),
    ring: new THREE.RingGeometry(0.5, 0.9, 40).rotateX(-Math.PI / 2),
  };
  materials = { beam: createBeamMaterial(clock), ring: createRingMaterial() };
}

export function addQuestGiver(npc, figure) {
  const beam = new THREE.Mesh(shapes.beam, materials.beam);
  beam.position.set(npc.x, BEAM_HEIGHT / 2, npc.z);
  const ring = new THREE.Mesh(shapes.ring, materials.ring);
  ring.position.set(npc.x, 0.05, npc.z);
  game.world.town.add(beam, ring);
  questGivers.push({
    npc,
    figure,
    target: addClickTarget(figure, { npc }),
    label: createNameLabel(npc.name),
    labelSpot: new THREE.Vector3(npc.x, LABEL_HEIGHT, npc.z),
    beam,
    ring,
    hasOffer: false,
  });
}

export function updateQuestGivers(time) {
  const player = game.meQ();
  const isInTownZone = game.myZone === 'town';
  for (const giver of questGivers) {
    updateNameLabel(giver.label, giver.labelSpot, isInTownZone);
    const quests = npcQuests(player, giver.npc.id);
    const isCalling = hasNews(quests);
    giver.hasOffer = quests.some(({ kind }) => kind === 'offer');
    giver.beam.visible = isCalling;
    giver.ring.visible = isCalling;
    giver.ring.rotation.y = time;
  }
}

function createBeamMaterial(clock) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: clock },
    vertexShader: BEAM_VERTEX_SHADER,
    fragmentShader: BEAM_FRAGMENT_SHADER,
  });
}

function createRingMaterial() {
  return new THREE.MeshBasicMaterial({
    color: 0xffc860,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}
