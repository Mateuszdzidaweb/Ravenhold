// Cracks in the ground that open, glow and cool: a star under a blow, or a line for Fault Line.
import * as THREE from 'three';
import { skipSoftShadowsUntilRemoved } from '../scene.js';
import { paintCrackLine, paintCrackStar } from './crack-pictures.js';
import { MOLTEN_CRACK_SHADER } from './molten-crack-shader.js';

const STAR_OPENING_TIME = 0.12; // seconds
const LINE_WIDENING = 2.2; // the picture is wider than the crack in it
const FAR_BELOW = -500; // metres

const createSquare = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export class MoltenCracks {
  constructor(scene) {
    this.scene = scene;
    this.time = 0;
    this.list = [];
    this.starPicture = paintCrackStar();
    this.linePicture = paintCrackLine();
    this.starShape = createSquare();
    this.lineShape = createSquare().translate(0, 0, 0.5); // starts at its place
    this.keepShaderReady();
  }

  // One that is always there, out of sight: the shader is built at load, not in a fight.
  keepShaderReady() {
    const keeper = new THREE.Mesh(this.starShape, createMaterial(this.starPicture));
    keeper.position.y = FAR_BELOW;
    keeper.scale.setScalar(0.001);
    this.scene.add(keeper);
  }

  // `size`: metres across. `duration`: seconds. `heat`: 1 for lava, 0 for cold stone.
  breakGround({ place, size, duration, heat }) {
    const star = new THREE.Mesh(this.starShape, createMaterial(this.starPicture, { heat }));
    star.position.set(place.x, justAbove(0.05), place.z);
    star.rotation.y = Math.random() * 6.28;
    star.scale.setScalar(size);
    this.add(star, duration, STAR_OPENING_TIME);
  }

  // `direction`: a unit vector on the ground. `length` and `width`: metres. Times in seconds.
  openLine({ from, direction, length, width, openingTime, duration }) {
    const line = new THREE.Mesh(this.lineShape, createMaterial(this.linePicture, { isLine: true }));
    line.position.set(from.x, justAbove(0.045), from.z);
    line.rotation.y = Math.atan2(direction.x, direction.z);
    line.scale.set(width * LINE_WIDENING, 1, length);
    this.add(line, duration, openingTime);
  }

  add(crack, duration, openingTime) {
    crack.renderOrder = 3;
    this.scene.add(crack);
    skipSoftShadowsUntilRemoved(this.scene, crack);
    this.list.push({ crack, duration, openingTime, age: 0 });
  }

  // Backwards, as finished ones are taken out on the way.
  update(dt) {
    this.time += dt;
    for (let index = this.list.length - 1; index >= 0; index--) {
      const entry = this.list[index];
      const { material } = entry.crack;
      const { uniforms } = material;
      entry.age += dt;
      const progress = Math.min(1, entry.age / entry.openingTime);
      uniforms.uAge.value = entry.age / entry.duration;
      uniforms.uTime.value = this.time;
      uniforms.uOpen.value = uniforms.uLine.value ? progress : starOpening(progress);
      if (entry.age < entry.duration) continue;
      this.scene.remove(entry.crack);
      material.dispose();
      this.list.splice(index, 1);
    }
  }
}

// Fast at first, from a third of its size. Once open it is past 1, as the picture's corners are further out than that.
function starOpening(progress) {
  if (progress >= 1) return 2;
  return 0.3 + 0.7 * (1 - (1 - progress) ** 2);
}

// Metres. Not all at one height: two cracks in one place would flicker.
const justAbove = height => height + Math.random() * 0.004;

function createMaterial(picture, { isLine = false, heat = 1 } = {}) {
  return new THREE.ShaderMaterial({
    ...MOLTEN_CRACK_SHADER,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: picture },
      uAge: { value: 0 },
      uTime: { value: 0 },
      uOpen: { value: 0 },
      uLine: { value: isLine ? 1 : 0 },
      uHot: { value: heat },
    },
  });
}
