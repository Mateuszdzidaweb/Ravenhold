// A figure's flash when it is hit: red, or white for the blow that kills it.

const RED_TIME = 0.18; // seconds
const RED_GLOW = 3; // for each second left
const WHITE_TIME = 0.14;
const WHITE_GLOW = 2.2;

export class HitFlash {
  constructor(materials) {
    this.materials = materials;
    this.ownGlows = materials.map(material => material.emissive?.clone()); // back to these afterwards
    this.redLeft = 0; // seconds
    this.whiteLeft = 0;
  }

  startRed() {
    this.redLeft = RED_TIME;
  }

  startWhite() {
    this.whiteLeft = WHITE_TIME;
  }

  // The white one waits while the game holds still for a killing blow (`dt` 0).
  update(dt) {
    if (this.whiteLeft > 0) {
      this.whiteLeft -= dt;
      const glow = (this.whiteLeft / WHITE_TIME) * WHITE_GLOW;
      if (glow > 0) this.setGlow(glow, glow, glow);
      else this.endGlow();
    } else if (this.redLeft > 0) {
      this.redLeft -= dt;
      if (this.redLeft > 0) this.setGlow(this.redLeft * RED_GLOW, 0, 0);
      else this.endGlow();
    }
  }

  setGlow(red, green, blue) {
    for (const material of this.materials) {
      material.emissive?.setRGB(red, green, blue);
    }
  }

  endGlow() {
    this.materials.forEach((material, index) => material.emissive?.copy(this.ownGlows[index]));
  }
}
