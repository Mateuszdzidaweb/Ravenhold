// The pictures the building kit's surfaces wear (public/img/buildings).
import * as THREE from 'three';

export const pictureOf = (name, kind) => `/img/buildings/${name}_${kind}.webp`;

// Made ready for shapes that come from a model file. `isColor`: a picture, not measurements.
export function prepareTexture(texture, isColor = false) {
  texture.flipY = false;
  texture.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}
