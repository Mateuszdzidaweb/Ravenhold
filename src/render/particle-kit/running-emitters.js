// Particle systems that go on for a set time, some of them moving as they do.

export class RunningEmitters {
  constructor() {
    this.list = [];
  }

  // Lets `systems` emit for `duration` seconds. `move(age)`, if given, is called each frame, the last included. Returns
  // what stops them early.
  add(systems, duration, move) {
    this.release(systems);
    const entry = { systems, duration, move, age: 0 };
    this.list.push(entry);
    return () => {
      entry.age = duration;
    };
  }

  // When systems are used again before they were done, their earlier use must not move or stop them any more.
  release(systems) {
    this.list = this.list.filter(entry => !entry.systems.some(system => systems.includes(system)));
  }

  // Backwards, as finished ones are taken out on the way. What they have already thrown off lives on.
  update(dt) {
    for (let index = this.list.length - 1; index >= 0; index--) {
      const entry = this.list[index];
      entry.age += dt;
      entry.move?.(entry.age);
      if (entry.age < entry.duration) continue;
      for (const system of entry.systems) {
        system.endEmit();
      }
      this.list.splice(index, 1);
    }
  }
}
