// Drawing the finished frame, with its effects: glow, soft shadows, smooth edges (src/render/post.js).
import { makePost } from '../../render/post.js';
import { camera } from './camera.js';
import { getLevel } from './quality.js';
import { applyNewSize, getGpuScale } from './resolution.js';

const GRAIN_LOOP = 10; // seconds: the film grain's clock starts again, as shaders lose precision with big numbers

let game; // src/main.js's shared state
let post;
let hasEffects = true;

export function initDrawing(sharedState) {
  game = sharedState;
  post = makePost(game.renderer, game.scene, camera);
  post.setQuality(getLevel());
}

export function getPost() {
  return post;
}

export function togglePostEffects() {
  hasEffects = !hasEffects;
  game.toast(hasEffects ? 'Post-FX on' : 'Post-FX off');
}

export function drawPicture(time) {
  post.grade.uniforms.uTime.value = time % GRAIN_LOOP;
  game.scene.updateMatrixWorld(); // once a frame: src/render/scene.js
  applyNewSize();
  const gpuScale = getGpuScale();
  const timer = gpuScale.begin();
  if (hasEffects) post.render();
  else game.renderer.render(game.scene, camera);
  gpuScale.end(timer);
}
