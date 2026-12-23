// Plays a figure's clips: one that repeats (standing, walking), and over it one that plays once (an attack).
import * as THREE from 'three';

const ONCE = ['attack', 'hit', 'death'];

export class ClipPlayer {
  constructor(body, clips) {
    this.body = body;
    this.mixer = new THREE.AnimationMixer(body);
    this.actions = Object.fromEntries(clips.map(clip => [clip.name, this.mixer.clipAction(clip)]));
    this.repeated = null;
    this.once = null;
    this.isDead = false;
    for (const name of ONCE) {
      this.actions[name]?.setLoop(THREE.LoopOnce, 1);
    }
    if (this.has('death')) this.actions.death.clampWhenFinished = true;
    this.mixer.addEventListener('finished', ({ action }) => {
      if (action === this.once && !this.isDead) this.endOnce();
    });
    this.repeat(this.has('idle') ? 'idle' : clips[0]?.name);
  }

  has(name) {
    return name in this.actions;
  }

  // Seconds; 0 if there is no such clip.
  durationOf(name) {
    return this.actions[name]?.getClip().duration ?? 0;
  }

  // Goes over to a clip and stays in it. Without that clip, carries on as before.
  repeat(name) {
    const next = this.actions[name];
    if (!next || next === this.repeated) return;
    next.reset().setEffectiveWeight(1).fadeIn(0.2).play();
    this.repeated?.fadeOut(0.2);
    this.repeated = next;
  }

  setSpeed(name, speed) {
    if (this.has(name)) this.actions[name].timeScale = speed;
  }

  playOnce(name, speed) {
    const action = this.actions[name];
    if (!action || this.isDead) return;
    action.reset();
    action.timeScale = speed;
    action.setEffectiveWeight(1).fadeIn(0.08).play();
    this.once = action;
  }

  endOnce() {
    this.once.fadeOut(0.15);
    this.once = null;
  }

  die() {
    this.isDead = true;
    this.once?.stop();
    this.once = null;
    if (!this.has('death')) return;
    this.repeated?.fadeOut(0.1);
    this.repeated = this.actions.death.reset().fadeIn(0.1).play();
  }

  revive() {
    this.isDead = false;
    this.actions.death?.stop();
    this.repeated = null;
    this.repeat('idle');
  }

  update(dt) {
    this.mixer.update(dt);
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.body);
  }
}
