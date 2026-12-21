const RELEASE_SECONDS = 0.32;
const LEAP_SECONDS = 0.35;

function bossPose(body, height, shape, side, load, release) {
  const brace = Math.sin(Math.PI * Math.min(1, load * 0.62)) * (1 - release) ** 2;
  const strike = Math.sin(Math.PI * Math.max(0, load - 0.8) * 2.5 + (release * Math.PI) / 2);
  if (shape === 'slam') {
    body.position.y += height * (0.09 * brace - 0.14 * strike);
    body.rotation.x += 0.52 * strike - 0.28 * brace;
  } else if (shape === 'charge') {
    body.position.y -= height * 0.12 * brace;
    body.rotation.x += 0.23 * brace;
  } else if (shape === 'sweep' || shape === 'maul') {
    const arc = shape === 'sweep' ? 1.2 : 0.52;
    body.rotation.y += side * arc * (brace - 1.6 * strike);
    body.rotation.z += side * 0.15 * (brace - strike);
    body.position.y -= height * 0.06 * strike;
  } else if (shape === 'nova' || shape === 'candles' || shape === 'summon') {
    body.position.y += height * (0.08 * brace - 0.1 * strike);
    body.rotation.x += 0.28 * (strike - brace);
    body.rotation.y += side * 0.2 * brace;
  } else {
    return false;
  }
  return true;
}

export function createCombatMotion() {
  let shape = null;
  let elapsed = 0;
  let contact = 0;
  let recovery = 0;
  let side = 1;
  let leap = false;

  function begin(event) {
    shape = event.big ? 'maul' : event.move || event.sh || event.e;
    elapsed = 0;
    contact = Math.max(0.08, event.contact || event.t || (shape === 'summon' ? 1.2 : 0.32));
    leap = !!event.leap || shape === 'back';
    recovery = leap ? LEAP_SECONDS : RELEASE_SECONDS;
    side = event.side || -side;
  }

  function clear() {
    shape = null;
  }

  function update(body, height, dt, four) {
    if (!shape) return;
    elapsed += dt;
    if (elapsed >= contact + recovery) {
      clear();
      return;
    }
    const load = Math.min(1, elapsed / contact);
    const release = Math.max(0, (elapsed - contact) / recovery);
    const gather = Math.sin(load * Math.PI * 0.72) * (1 - release) ** 2;
    const snap = Math.sin(release * Math.PI);
    const sweep = shape === 'swing' || shape === 'cone' || shape === 'ring';
    const aim = shape === 'aim' || shape === 'bolt' || shape === 'barrage';
    const pounce = shape === 'lunge' || leap;
    if (bossPose(body, height, shape, side, load, release)) return;
    if (sweep) {
      const twist = Math.sin(load * Math.PI * 1.5) * (1 - release) ** 2;
      body.rotation.y += side * twist * (four ? 0.18 : 0.34);
      body.rotation.z += side * (gather - snap) * 0.1;
    } else if (aim) {
      body.rotation.y += side * 0.18 * gather;
      body.rotation.x += 0.08 * gather - 0.15 * snap;
      body.position.y += height * 0.035 * gather;
    } else {
      body.position.y -= height * (pounce ? 0.11 : 0.045) * gather;
      body.rotation.x += pounce ? 0.16 * gather : 0.2 * (snap - gather);
      body.rotation.z += side * 0.08 * gather;
      if (leap) body.position.y += height * 0.27 * snap;
    }
  }

  return { begin, clear, update };
}
