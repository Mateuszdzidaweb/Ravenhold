// A figure's flash when it is hit: red, or white for the blow that kills it.

const RED_TIME = 0.18; // seconds
const RED_GLOW = 3; // for each second left
const WHITE_TIME = 0.14;
const WHITE_GLOW = 2.2;

export class HitFlash {
  constructor(materials) {
    this.materials = materials;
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
      const glow = (Math.max(0, this.whiteLeft) / WHITE_TIME) * WHITE_GLOW;
      this.setGlow(glow, glow, glow);
    } else if (this.redLeft > 0) {
      this.redLeft -= dt;
      this.setGlow(Math.max(0, this.redLeft) * RED_GLOW, 0, 0);
    }
  }

  setGlow(red, green, blue) {
    for (const material of this.materials) {
      material.emissive?.setRGB(red, green, blue);
    }
  }
}
