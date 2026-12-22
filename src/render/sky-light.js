// The light and reflections that come from the sky all round, on water, steel and glass: a drawn sky, and for Dark
// fantasy a photographed one, overcast over pines (Poly Haven's misty_pines, CC0; tools/sky_env.py).
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { THEME } from '../theme.js';

const PHOTO = '/img/sky/env.hdr';
const BLUR = 0.02;

const VERTEX_SHADER = `
  varying vec3 vP;
  void main() {
    vP = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const FRAGMENT_SHADER = `
  varying vec3 vP;
  void main() {
    float h = normalize(vP).y;
    vec3 c = mix(vec3(0.55, 0.5, 0.42), vec3(1.0, 0.86, 0.66), smoothstep(-0.2, 0.05, h));
    c = mix(c, vec3(0.45, 0.62, 0.9), smoothstep(0.05, 0.6, h));
    gl_FragColor = vec4(c * 1.2, 1.0);
  }`;

// Lights the scene with the drawn sky at once. Resolves when the photographed one, if the theme has it, has taken its
// place. Wait for that before the first frame: swapped in later, the sun's shadows went missing.
export async function addSkyLight(renderer, scene) {
  const generator = new THREE.PMREMGenerator(renderer);
  scene.environment = generator.fromScene(createDrawnSky(), BLUR).texture;
  if (THEME.id !== 'dark') return;
  try {
    const photo = await new RGBELoader().loadAsync(PHOTO);
    const drawn = scene.environment;
    scene.environment = generator.fromScene(createPhotoSky(photo), BLUR).texture;
    drawn.dispose();
    photo.dispose();
  } catch (error) {
    console.warn('sky env failed', error);
  }
}

function createDrawnSky() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });
  const sky = new THREE.Scene();
  sky.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), material));
  return sky;
}

function createPhotoSky(photo) {
  photo.mapping = THREE.EquirectangularReflectionMapping;
  const sky = new THREE.Scene();
  sky.background = photo;
  return sky;
}
