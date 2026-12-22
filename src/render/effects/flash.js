// The one light all effects share: a flash jumps to wherever something bright happens, and fades by itself.

// As bright as this, whatever it was before.
export function setFlash(fx, place, color, strength) {
  fx.flash.color.set(color);
  fx.flash.position.copy(place);
  fx.flash.intensity = strength;
}

// Never dimmer than it is, so that a small effect can't put out a big one.
export function flashAt(fx, place, color, strength) {
  setFlash(fx, place, color, Math.max(fx.flash.intensity, strength));
}

// Carried along by something in flight, in whatever colour it has.
export function moveFlash(fx, place, strength) {
  fx.flash.position.copy(place);
  fx.flash.intensity = strength;
}
