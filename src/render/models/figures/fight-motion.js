// Movement laid over a figure's clips so that it doesn't just stand there in a fight: it crouches, leans in, shifts its
// weight and watches; an attack winds up, lunges and comes back; a hit knocks it back a little.
import { createCombatMotion } from '../../enemy-motion.js';

const STANDS_STILL = 0.8; // metres a second: faster than this it isn't in its fighting stance

// The parts of a lunge, as shares of its time.
const WIND_UP = 0.22;
const STRIKE = 0.42;

const FLINCH_TIME = 0.22; // seconds
const LYING = -Math.PI / 2; // radians: dead, for a figure without a clip for it

// Metres forward and up; radians forward, sideways and round.
const STRAIGHT = { forward: 0, up: 0, pitch: 0, roll: 0, turn: 0 };

export class FightMotion {
  // `height`: metres. `isFourLegged`: animals lunge further and lean less. `attackTime`: seconds.
  constructor(body, { height, isFourLegged, attackTime }) {
    this.body = body;
    this.height = height;
    this.isFourLegged = isFourLegged;
    this.attackTime = attackTime;
    this.standsAt = body.position.y;
    this.facing = body.rotation.y;
    this.lungeLength = (isFourLegged ? 0.38 : 0.22) * height;
    this.lean = isFourLegged ? 0.07 : 0.11;
    this.fighting = 0; // 0 to 1: how far it is into its stance
    this.clock = Math.random() * 20; // seconds: no two move together
    this.lungeAge = null; // seconds, or null for none
    this.lungeTime = attackTime;
    this.flinchLeft = 0; // seconds
    this.bigAttack = createCombatMotion();
    this.pose = { ...STRAIGHT }; // this frame's
  }

  prepareAttack(event) {
    this.bigAttack.begin(event);
  }

  cancelAttack() {
    this.bigAttack.clear();
  }

  // `event.contact`: seconds until the blow lands, if the server says.
  swing(event) {
    this.lungeAge = 0;
    this.lungeTime = this.attackTime;
    if (!event?.contact) return;
    this.bigAttack.begin(event);
    this.lungeTime = event.contact / STRIKE;
  }

  flinch() {
    this.flinchLeft = FLINCH_TIME;
  }

  die(hasClip) {
    this.bigAttack.clear();
    this.lungeAge = null;
    if (!hasClip) this.body.rotation.x = LYING;
  }

  revive() {
    this.body.rotation.x = 0;
  }

  // `isFighting`: the server says so. `speed`: metres a second.
  update(dt, { isFighting, speed, isDead }) {
    this.clock += dt;
    const isInStance = isFighting && !isDead && speed < STANDS_STILL;
    this.fighting += ((isInStance ? 1 : 0) - this.fighting) * Math.min(1, dt * 6);
    if (isDead) {
      this.lieStill();
      return;
    }
    Object.assign(this.pose, STRAIGHT);
    if (this.fighting > 0.005) this.addStance();
    if (this.lungeAge !== null) this.addLunge(dt);
    if (this.flinchLeft > 0) this.addFlinch(dt);
    this.applyPose();
    this.bigAttack.update(this.body, this.height, dt, this.isFourLegged);
  }

  addStance() {
    const { pose, fighting, height, clock } = this;
    pose.pitch += fighting * (this.lean + 0.035 * Math.sin(clock * 3.3)); // leans in, heaving
    pose.roll += fighting * 0.07 * Math.sin(clock * 2.1); // from foot to foot
    pose.turn += fighting * 0.16 * Math.sin(clock * 1.3) * Math.sin(clock * 0.7 + 1); // watching
    pose.up -= fighting * height * (0.05 + 0.025 * (0.5 + 0.5 * Math.sin(clock * 4.2))); // crouched, bobbing
    pose.forward += fighting * height * 0.05 * Math.sin(clock * 1.9); // edging in and out
  }

  addLunge(dt) {
    const { pose, height, lungeLength } = this;
    this.lungeAge += dt;
    const share = this.lungeAge / this.lungeTime;
    if (share >= 1) {
      this.lungeAge = null;
    } else if (share < WIND_UP) {
      const gathered = share / WIND_UP;
      pose.forward -= lungeLength * 0.35 * gathered;
      pose.pitch -= 0.12 * gathered;
      pose.up -= height * 0.04 * gathered;
    } else if (share < STRIKE) {
      const struck = (share - WIND_UP) / (STRIKE - WIND_UP);
      pose.forward += lungeLength * (-0.35 + 1.35 * struck);
      pose.pitch += -0.12 + 0.34 * struck;
    } else {
      const left = (1 - (share - STRIKE) / (1 - STRIKE)) ** 2;
      pose.forward += lungeLength * left;
      pose.pitch += 0.22 * left;
    }
  }

  addFlinch(dt) {
    this.flinchLeft -= dt;
    const left = Math.max(0, this.flinchLeft / FLINCH_TIME);
    this.pose.forward -= this.height * 0.07 * left;
    this.pose.pitch -= 0.14 * left;
  }

  applyPose() {
    const { position, rotation } = this.body;
    const { pose } = this;
    position.z = pose.forward;
    position.y = this.standsAt + pose.up;
    rotation.set(pose.pitch, this.facing + pose.turn, pose.roll);
  }

  // Its clip lays it down from wherever it was leaning.
  lieStill() {
    const { position, rotation } = this.body;
    if (rotation.x === LYING) return;
    position.z = 0;
    position.y = this.standsAt;
    rotation.set(rotation.x, this.facing, 0);
  }
}
