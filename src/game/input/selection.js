// What the cursor rests on (hovered), and the enemy you clicked or cast at (the target).
const DOOR_CURSOR_KINDS = ['portal', 'tp', 'chest', 'brazier'];
const DOORWAY_GLOW = [0.35, 0.22, 0]; // red, green, blue
const HOVER_RING_HEIGHT = 0.05; // metres above the ground; the target's ring lies over it
const TARGET_RING_HEIGHT = 0.06;

let game; // src/main.js's shared state
let hovered = null; // from thingUnderCursor
let targetId = null;

export function initSelection(sharedState) {
  game = sharedState;
}

export function hoverOver(thing) {
  hovered = thing && thing.kind !== 'ground' ? thing : null;
  const classes = document.body.classList;
  classes.toggle('c-attack', hovered?.kind === 'enemy');
  classes.toggle('c-door', DOOR_CURSOR_KINDS.includes(hovered?.kind));
  classes.toggle('c-npc', hovered?.kind === 'npc');
}

export function setTarget(id) {
  targetId = id;
}

export function clearSelection() {
  hovered = null;
  targetId = null;
}

export function isSelected(view) {
  return hovered?.view === view || targetId === view.d.id;
}

// The target's view, or undefined when there is none or it is out of sight.
export function targetView() {
  return targetId ? game.ents.get(targetId) : undefined;
}

// Every frame: the rings under the hovered enemy and the target, and the glow of a hovered doorway.
export function showSelection() {
  for (const pickable of game.world.pickables) {
    const { emissive } = pickable.glow.material;
    if (!emissive) continue;
    if (hovered?.pickable === pickable) emissive.setRGB(...DOORWAY_GLOW);
    else emissive.setRGB(0, 0, 0);
  }
  const enemy = hovered?.kind === 'enemy' ? hovered.view : null;
  placeRing(game.fx.hoverRing, enemy, HOVER_RING_HEIGHT);

  const target = targetView();
  const isInSight = target && target.zone === game.myZone && target.d.hp > 0;
  placeRing(game.fx.targetRing, isInSight ? target : null, TARGET_RING_HEIGHT);
}

function placeRing(ring, view, height) {
  ring.visible = Boolean(view);
  if (view) ring.position.set(view.x, height, view.z);
}
