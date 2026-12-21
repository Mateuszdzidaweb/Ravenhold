import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { attachArmourDetails } from '../render/armour-details.js';

const decoder = new DRACOLoader().setDecoderPath('/draco/');
const loader = new GLTFLoader().setDRACOLoader(decoder);
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);
const key = new THREE.DirectionalLight(0xffe4bf, 3);
key.position.set(-3, 4, 5);
const rim = new THREE.DirectionalLight(0xaddcff, 4);
rim.position.set(3, 2, -3);
scene.add(key, rim, new THREE.HemisphereLight(0xfff8ee, 0xd1bdad, 2));
camera.position.z = 5;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(384, 384);

async function loadShape(id) {
  if (id.startsWith('crown/')) {
    const head = new THREE.Group();
    attachArmourDetails({ head }, 'helmet', Number(id.split('/')[1]), false, [], []);
    return head;
  }
  return (await loader.loadAsync('/models/' + id + '.glb')).scene;
}

export async function renderModel(id) {
  const shape = await loadShape(id);
  const pivot = new THREE.Group();
  pivot.add(shape);
  pivot.rotation.set(0.15, -0.42, id.startsWith('items/') && !id.includes('shield') ? -0.52 : 0);
  scene.add(pivot);
  const box = new THREE.Box3().setFromObject(pivot, true);
  const size = box.getSize(new THREE.Vector3());
  const scale = 1.82 / Math.max(size.x, size.y);
  pivot.scale.setScalar(scale);
  pivot.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-scale);
  try {
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  } finally {
    scene.remove(pivot);
    shape.traverse(object => {
      if (!object.isMesh) return;
      if (!id.startsWith('crown/')) {
        object.geometry.dispose();
        for (const value of Object.values(object.material)) {
          if (value?.isTexture) value.dispose();
        }
      }
      object.material.dispose();
      object.skeleton?.dispose();
    });
  }
}
