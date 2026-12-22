// The parts of the world that move by themselves: hanging signs, the windmill, floating crystals, magic circles,
// firelight and water. src/render/world.js lists them as it builds them.
const SWING_SPEED = 1.7;
const SWING_ANGLE = 0.08; // radians
const BOB_SPEED = 1.3;
const CIRCLE_TURN_SPEED = 0.05; // radians a second

let game; // src/main.js's shared state

export function initMovingParts(sharedState) {
  game = sharedState;
}

// Every frame. `time`: seconds of play.
export function updateMovingParts(dt, time) {
  const { world } = game;
  for (const sign of world.swing) {
    sign.rotation.x = Math.sin(time * SWING_SPEED) * SWING_ANGLE;
  }
  for (const part of world.spin) {
    turnPart(part, dt, time);
  }
  for (const circle of world.pulse) {
    pulseCircle(circle, time);
  }
  for (const fireLight of world.fireLights) {
    flicker(fireLight, time);
  }
  world.water.material.normalMap.offset.set(time * 0.012, time * 0.007);
}

function turnPart({ obj, speed, axis, bob, y }, dt, time) {
  const angle = dt * speed;
  if (game.myZone === 'town') obj.rotation.z -= angle; // the windmill's sails
  if (axis === 'z') {
    obj.rotation.z += angle;
    return;
  }
  obj.rotation.y += angle;
  if (bob) obj.position.y = y + Math.sin(time * BOB_SPEED) * bob;
}

function pulseCircle({ mat, base, amp, speed, rot }, time) {
  mat.opacity = base + Math.sin(time * speed) * amp;
  if (rot) rot.rotation.z = time * CIRCLE_TURN_SPEED;
}

function flicker({ light, base, soft }, time) {
  const waves = Math.sin(time * 13 + base) * 0.06 + Math.sin(time * 7.3) * 0.07;
  light.intensity = base * (0.82 + waves + Math.random() * (soft ? 0.04 : 0.1));
}
