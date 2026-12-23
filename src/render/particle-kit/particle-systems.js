// Makes the particle systems and draws them all, in one batch per material. The kinds that several effects share are
// methods here, each with its usual settings; `settings` replaces any of them.
import * as THREE from 'three';
import {
  ApplyForce,
  BatchedRenderer,
  CircleEmitter,
  ColorOverLife,
  ColorRange,
  ConeEmitter,
  FrameOverLife,
  HemisphereEmitter,
  LimitSpeedOverLife,
  ParticleSystem,
  PointEmitter,
  RenderMode,
  RotationOverLife,
  SizeOverLife,
} from 'three.quarks';
import { skipSoftShadows } from '../scene.js';
import { paintGlowDot, paintRing, paintSmokeSheet } from './particle-pictures.js';
import {
  ANY_ANGLE,
  between,
  burst,
  color,
  constant,
  DOWN,
  DUST,
  fadeOut,
  GRIT_FADE,
  overLife,
  SPARKS_COOLING,
  UP,
} from './values.js';

const { AdditiveBlending, NormalBlending } = THREE;
const SMOKE_SHEET_SIDE = 4; // pictures

export class ParticleSystems {
  constructor(scene) {
    this.scene = scene;
    this.batches = new BatchedRenderer();
    this.batches.renderOrder = 6;
    scene.add(this.batches);
    skipSoftShadows(scene, [this.batches]);
    const smoke = paintSmokeSheet();
    const dot = paintGlowDot();
    const ring = paintRing();
    this.materials = {
      smoke: createMaterial(smoke, NormalBlending),
      glow: createMaterial(dot, AdditiveBlending),
      ring: createMaterial(ring, AdditiveBlending),
      grit: createMaterial(dot, NormalBlending),
    };
  }

  update(dt) {
    this.batches.update(dt);
  }

  // Paused until `start` (below).
  create(settings) {
    const system = new ParticleSystem({
      looping: false,
      worldSpace: true,
      autoDestroy: false,
      emissionOverTime: constant(0),
      renderMode: RenderMode.BillBoard,
      ...settings,
    });
    this.batches.addSystem(system);
    this.scene.add(system.emitter);
    system.pause();
    return system;
  }

  createSmoke(settings) {
    return this.create({
      duration: 0.2,
      shape: new CircleEmitter({ radius: 1.2, thickness: 1 }),
      startLife: between(1.6, 2.6),
      startSpeed: between(5, 11),
      startSize: between(1.8, 3),
      startRotation: ANY_ANGLE,
      startColor: new ColorRange(...DUST),
      emissionBursts: burst(24),
      material: this.materials.smoke,
      uTileCount: SMOKE_SHEET_SIDE,
      vTileCount: SMOKE_SHEET_SIDE,
      startTileIndex: constant(0),
      behaviors: [
        new LimitSpeedOverLife(overLife(1, 0.35, 0.1, 0), 0.92),
        new SizeOverLife(overLife(0.6, 1.2, 1.7, 2.1)),
        new ColorOverLife(fadeOut()),
        playSmokeSheet(),
        new RotationOverLife(between(-0.6, 0.6)),
        new ApplyForce(UP, constant(0.9)),
      ],
      ...settings,
    });
  }

  // Drawn out along their flight.
  createSparks(settings) {
    return this.create({
      duration: 0.1,
      shape: new HemisphereEmitter({ radius: 1 }),
      startLife: between(0.45, 1.1),
      startSpeed: between(7, 17),
      startSize: between(0.08, 0.16),
      startColor: color(1.2, 0.7, 0.3),
      emissionBursts: burst(80),
      material: this.materials.glow,
      renderMode: RenderMode.StretchedBillBoard,
      rendererEmitterSettings: { speedFactor: 0.06, lengthFactor: 0 },
      behaviors: [new ApplyForce(DOWN, constant(18)), new ColorOverLife(SPARKS_COOLING)],
      ...settings,
    });
  }

  // Specks of light that drift up. Give it `shape`, `duration` and its behaviors.
  createMotes(settings) {
    return this.create({ material: this.materials.glow, ...settings });
  }

  createGrit(settings) {
    return this.create({
      startColor: color(0.3, 0.26, 0.22),
      material: this.materials.grit,
      behaviors: [new ApplyForce(DOWN, constant(16)), new ColorOverLife(GRIT_FADE)],
      ...settings,
    });
  }

  // One flash of light. `life`: seconds.
  createFlare(life) {
    return this.create({
      duration: 0.05,
      shape: new PointEmitter(),
      startLife: constant(life),
      startSpeed: constant(0),
      emissionBursts: burst(1),
      material: this.materials.glow,
      behaviors: [new SizeOverLife(overLife(0.6, 1.1, 1, 0.7)), new ColorOverLife(fadeOut())],
    });
  }

  // One ring that spreads over the ground.
  createShockRing(settings) {
    return this.create({
      duration: 0.05,
      shape: new PointEmitter(),
      startLife: constant(0.6),
      startSpeed: constant(0),
      emissionBursts: burst(1),
      material: this.materials.ring,
      renderMode: RenderMode.HorizontalBillBoard,
      behaviors: [new SizeOverLife(overLife(1, 3, 4.5, 5)), new ColorOverLife(fadeOut())],
      ...settings,
    });
  }

  createAcid(settings) {
    return this.create({
      duration: 0.05,
      shape: new ConeEmitter({ radius: 0.12, angle: 0.8, thickness: 1 }),
      startLife: between(0.45, 0.9),
      startSpeed: between(2.5, 6),
      startSize: between(0.09, 0.17),
      startColor: color(0.55, 1, 0.2),
      emissionBursts: burst(20),
      material: this.materials.glow,
      renderMode: RenderMode.StretchedBillBoard,
      rendererEmitterSettings: { speedFactor: 0.05, lengthFactor: 0 },
      behaviors: [new ApplyForce(DOWN, constant(14)), new ColorOverLife(fadeOut())],
      ...settings,
    });
  }

  createSpores(settings) {
    return this.createMotes({
      duration: 0.05,
      startLife: between(0.9, 1.8),
      startSpeed: between(0.2, 0.9),
      startSize: between(0.06, 0.12),
      startColor: color(0.6, 0.95, 0.3),
      emissionBursts: burst(12),
      behaviors: [
        new ApplyForce(UP, constant(0.6)),
        new ColorOverLife(fadeOut()),
        new SizeOverLife(overLife(1, 1, 0.7, 0.2)),
      ],
      ...settings,
    });
  }
}

export const playSmokeSheet = () => new FrameOverLife(overLife(0, 5, 10, 15));

// A system throws its particles along its own z. Laid flat, a circle lies on the ground and a hemisphere opens upward.
export function layFlat(system) {
  system.emitter.rotation.x = -Math.PI / 2;
  return system;
}

export function placeAt(system, x, y, z) {
  system.emitter.position.set(x, y, z);
  system.emitter.updateMatrixWorld(true);
}

const target = new THREE.Vector3();

// At `place`, throwing along `direction` (a unit vector on the ground), tipped up by `lift`.
export function aimAlong(system, place, direction, lift) {
  target.set(place.x + direction.x, place.y + lift, place.z + direction.z);
  system.emitter.position.copy(place);
  system.emitter.lookAt(target);
  system.emitter.updateMatrixWorld(true);
}

// From the beginning; what is left of its last use disappears.
export function start(...systems) {
  for (const system of systems) {
    system.restart();
  }
}

function createMaterial(map, blending) {
  return new THREE.MeshBasicMaterial({
    map,
    blending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}
