// Standing, walking and running: which clip a figure plays at the speed it moves, and how fast, so that its feet don't
// slide.
import * as THREE from 'three';
import { strideSpeedOf, walkSpeedOf } from './walk-clips.js';

const { clamp } = THREE.MathUtils;

// Metres a second.
const WALK_SPEED = 1.6; // of a model that doesn't say
const RUN_SPEED = 5.2;
const RUNS_FROM = 3.2;
const WALKS_FROM = 0.4;

const HEAVY_BREATHING = 0.9; // how much faster it breathes in a fight

export class Gait {
  // `size`: how much bigger than the model it is, with longer strides. `fitsStride`: walk by the measured stride.
  constructor(clips, model, { size, fitsStride }) {
    const { gait } = model;
    const measured = fitsStride && !gait ? strideSpeedOf(model, 'walk') : 0;
    this.clips = clips;
    this.model = model;
    this.size = size;
    this.walkSpeed = (gait?.walk || measured || WALK_SPEED) * size;
    this.runSpeed = (gait?.run || RUN_SPEED) * size;
    this.runsFrom = gait ? THREE.MathUtils.lerp(this.walkSpeed, this.runSpeed, 0.35) : RUNS_FROM;
    this.standingClip = null; // instead of 'idle': talking, working
    this.walkingClip = null; // instead of 'walk': carrying something
    this.speed = 0;
  }

  setStandingClip(name) {
    this.standingClip = this.clips.has(name) ? name : null;
  }

  setWalkingClip(name) {
    this.walkingClip = this.clips.has(name) ? name : null;
  }

  follow(speed, dt) {
    this.speed += (speed - this.speed) * Math.min(1, dt * 10);
  }

  // `fighting`: 0 to 1.
  playClip(fighting) {
    const { clips, speed } = this;
    if (speed > this.runsFrom && clips.has('run')) {
      clips.repeat('run');
      clips.setSpeed('run', clamp(speed / this.runSpeed, 0.6, 1.5));
    } else if (speed > WALKS_FROM && clips.has('walk')) {
      this.walk();
    } else if (this.standingClip) {
      clips.repeat(this.standingClip);
    } else {
      clips.repeat('idle');
      clips.setSpeed('idle', 1 + fighting * HEAVY_BREATHING);
    }
  }

  walk() {
    const { clips, speed, walkingClip } = this;
    clips.repeat(walkingClip ?? 'walk');
    clips.setSpeed('walk', clamp(speed / this.walkSpeed, 0.5, 2.0));
    if (!walkingClip) return;
    const ownSpeed = walkSpeedOf(this.model, walkingClip) * this.size || this.walkSpeed;
    clips.setSpeed(walkingClip, clamp(speed / ownSpeed, 0.5, 2.5));
  }
}
