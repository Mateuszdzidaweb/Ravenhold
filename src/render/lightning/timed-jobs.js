// Things done every frame for a set time, then something once.

export class TimedJobs {
  constructor() {
    this.list = [];
  }

  // `step(progress)`: progress from 0 up to, but never at, 1. `end`, if any, is called instead once the time is up.
  add(seconds, step, end) {
    this.list.push({ seconds, age: 0, step, end });
  }

  // Backwards, as finished ones are taken out on the way.
  update(dt) {
    for (let index = this.list.length - 1; index >= 0; index--) {
      const job = this.list[index];
      job.age += dt;
      if (job.age < job.seconds) {
        job.step(job.age / job.seconds);
        continue;
      }
      this.list.splice(index, 1);
      job.end?.();
    }
  }
}
