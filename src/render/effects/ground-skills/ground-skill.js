// What every skill on the ground shares: where it is, how long it has lasted, what is drawn for it, and chance.
import * as THREE from 'three';

const FULL_TURN = 6.28; // radians
const STAIN_HEIGHT = 0.035; // metres, just above the ground

export class GroundSkill {
  // `event`: the server's 'zone' event
  constructor(fx, { x, z, r, dur }) {
    this.fx = fx;
    this.x = x;
    this.z = z;
    this.radius = r;
    this.duration = dur; // seconds
    this.age = 0; // seconds
    this.isGone = false;
    this.objects = []; // what is taken away with it
    this.timers = {};
  }

  // Every frame, once its age has moved on. Each kind has its own.
  update() {}

  end() {
    this.isGone = true;
    for (const object of this.objects) {
      this.fx.scene.remove(object);
      freeObject(object);
    }
  }

  addToScene(object) {
    this.objects.push(object);
    this.fx.scene.add(object);
    return object;
  }

  // A flat disc of colour under it, unseen until fadeStain.
  addStain(color) {
    const shape = new THREE.CircleGeometry(this.radius, 40).rotateX(-Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false });
    this.stain = this.addToScene(new THREE.Mesh(shape, material));
    this.stain.position.set(this.x, STAIN_HEIGHT, this.z);
  }

  fadeStain(opacity) {
    this.stain.material.opacity = this.fade(3, 2) * opacity;
  }

  // 0 to 1: it comes in and goes out at these speeds (3: over a third of a second).
  fade(speedIn, speedOut) {
    return Math.min(1, this.age * speedIn, (this.duration - this.age) * speedOut);
  }

  isWithin(distance, x, z) {
    return Math.hypot(this.x - x, this.z - z) < distance;
  }

  // Whether something that happens `rate` times a second happens this frame.
  happens(rate, dt) {
    return Math.random() < rate * dt;
  }

  // The same, more often the wider the skill.
  happensInside(rate, dt) {
    return Math.random() < rate * dt * this.radius;
  }

  // Whether `seconds` have passed since this last said so.
  isTimeFor(name, seconds, dt) {
    this.timers[name] = (this.timers[name] || 0) + dt;
    if (this.timers[name] < seconds) return false;
    this.timers[name] = 0;
    return true;
  }

  randomSpot() {
    const angle = Math.random() * FULL_TURN;
    const distance = Math.sqrt(Math.random()) * this.radius;
    return { x: this.x + Math.cos(angle) * distance, z: this.z + Math.sin(angle) * distance };
  }

  // The one light all effects share. It never gets weaker than it is.
  lightUp(color, height, strength) {
    const { flash } = this.fx;
    flash.color.set(color);
    flash.position.set(this.x, height, this.z);
    flash.intensity = Math.max(flash.intensity, strength);
  }
}

function freeObject(object) {
  if (object.userData.dispose) {
    object.userData.dispose();
    return;
  }
  object.geometry?.dispose();
  object.material?.dispose();
}
