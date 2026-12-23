// Loading photo-scanned surfaces. A texture comes back at once, and fills when its file arrives.
import * as THREE from 'three';
import { sharpable } from '../sharp-textures.js';

const loader = new THREE.TextureLoader();

// `isColour`: a picture, and not numbers for the shader such as slopes.
export function loadPhoto(url, { isColour = false, repeats = true } = {}) {
  const texture = loader.load(url);
  texture.wrapS = texture.wrapT = repeats ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (isColour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// A scan's files: <path>_c.webp its colour, _n its slopes, and _arm its crevices and roughness (red and green).
// `repeat`: tiles to one unit of the model's UVs, [across, down]. `hasSharp`: it has 2048 px files too (_c_2k, _n_2k),
// shown while the graphics setting allows them (sharp-textures.js).
export function loadScan(path, { hasArm = true, hasSharp = false, repeat = null } = {}) {
  const scan = {
    map: loadPhoto(`${path}_c.webp`, { isColour: true }),
    normal: loadPhoto(`${path}_n.webp`),
    arm: hasArm ? loadPhoto(`${path}_arm.webp`) : null,
  };
  if (hasSharp) {
    sharpable(scan.map, `${path}_c_2k.webp`);
    sharpable(scan.normal, `${path}_n_2k.webp`);
  }
  if (repeat) {
    for (const texture of Object.values(scan)) texture?.repeat.set(...repeat);
  }
  return scan;
}
