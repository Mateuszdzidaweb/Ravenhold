// Effects that run for a set time, each drawn by a function of how far through it is.

export class RunningEffects {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
  }

  // Calls `step(progress, dt)` each frame for `duration` seconds, progress going from 0 to 1. `object`, if any, is in
  // the scene for that time. `own`: what to free afterwards.
  add(object, duration, step, own = []) {
    if (object) this.scene.add(object);
    this.list.push({ object, duration, age: 0, step, own });
  }

  // Backwards, as finished ones are taken out on the way.
  update(dt) {
    for (let index = this.list.length - 1; index >= 0; index--) {
      const effect = this.list[index];
      effect.age += dt;
      effect.step(Math.min(1, effect.age / effect.duration), dt);
      if (effect.age < effect.duration) continue;
      this.finish(effect);
      this.list.splice(index, 1);
    }
  }

  finish({ object, own }) {
    if (object) this.scene.remove(object);
    for (const resource of own) {
      resource.dispose();
    }
  }
}
