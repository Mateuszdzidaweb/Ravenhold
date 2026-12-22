// A pillar of light (a Beacon gem's, and a level gained): a soft beam turned to face the camera, bright down its
// middle, fading to the sides and upwards.
import * as THREE from 'three';

const TEXTURE_WIDTH = 64; // pixels
const TEXTURE_HEIGHT = 128; // pixels
const FOOT = 0.04; // the part of the beam that fades in from the ground

let beamTexture = null; // painted once, for all of them

// `width` and `height` in metres, `duration` in seconds. The rest are parts of 1:
//   opacity     at its brightest
//   riseTime    the part of its time it takes to rise
//   fadeStart   the part of its time after which it fades
//   thinning    how much of its width it loses by the end
export function raisePillar(fx, { x, y, z }, look) {
  const { color, width, height, duration, opacity = 0.9, riseTime = 0.15, fadeStart = 0.35, thinning = 0.4 } = look;
  const pillar = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(color),
      map: beamTexture ?? paintBeam(),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  pillar.position.set(x, y + height / 2, z);
  fx.scene.add(pillar);
  fx.transients.push({
    obj: pillar,
    t: 0,
    dur: duration,
    onUpdate: progress => {
      const risen = Math.min(1, progress / riseTime);
      const faded = Math.max(0, (progress - fadeStart) / (1 - fadeStart));
      pillar.scale.set(1 - progress * thinning, risen, 1);
      pillar.position.y = y + (height / 2) * risen;
      if (fx.camera) pillar.lookAt(fx.camera.position.x, pillar.position.y, fx.camera.position.z);
      pillar.material.opacity = opacity * risen * (1 - faded);
    },
  });
}

function paintBeam() {
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_WIDTH;
  canvas.height = TEXTURE_HEIGHT;
  const context = canvas.getContext('2d');
  const image = context.createImageData(TEXTURE_WIDTH, TEXTURE_HEIGHT);
  for (let row = 0; row < TEXTURE_HEIGHT; row++) {
    for (let column = 0; column < TEXTURE_WIDTH; column++) {
      const offset = (row * TEXTURE_WIDTH + column) * 4;
      const alpha = Math.round(beamStrength(column, row) * 255);
      image.data.set([255, 255, 255, alpha], offset);
    }
  }
  context.putImageData(image, 0, 0);
  beamTexture = new THREE.CanvasTexture(canvas);
  return beamTexture;
}

// How bright the beam is at a pixel, 0 to 1.
function beamStrength(column, row) {
  const fromMiddle = Math.abs(column / (TEXTURE_WIDTH - 1) - 0.5) * 2;
  const height = 1 - row / (TEXTURE_HEIGHT - 1);
  const across = Math.max(0, 1 - fromMiddle) ** 1.8;
  const upwards = (1 - height) ** 1.3;
  const foot = height < FOOT ? height / FOOT : 1;
  return across * upwards * foot;
}
