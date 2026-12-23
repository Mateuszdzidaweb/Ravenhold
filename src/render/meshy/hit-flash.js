// The figure flashes red as it is hit.
const FLASH_SECONDS = 0.18;
const BRIGHTNESS = 3;

export function createHitFlash(materials) {
  const flash = {
    left: 0, // seconds

    // 1 as he is hit, down to 0
    get strength() {
      return Math.max(0, flash.left / FLASH_SECONDS);
    },

    start() {
      flash.left = FLASH_SECONDS;
    },

    update(seconds) {
      if (flash.left <= 0) return;
      flash.left -= seconds;
      const red = Math.max(0, flash.left) * BRIGHTNESS;
      for (const material of materials) material.emissive.setRGB(red, 0, 0);
    },
  };
  return flash;
}
