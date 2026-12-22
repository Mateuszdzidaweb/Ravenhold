// Stones: the lumpy shapes they are made of, and a texture that needs no unwrapping.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// A small flattened stone for the roads (80 triangles), about 1 m in radius.
export const PEBBLE = createLumpyBall(1, (x, y, z) => {
  const swell = 1 + Math.sin(x * 3.3 + z * 2.1) * 0.16 + Math.cos(y * 4.1 + x * 1.9) * 0.1;
  return [x * swell, y * swell * 0.62, z * swell];
});

// A smooth boulder, about 1 m in radius.
export const BOULDER = createLumpyBall(3, (x, y, z) => {
  const swell =
    1 + Math.sin(x * 2.7 + z * 1.9) * 0.13 + Math.cos(y * 3.6 + x * 1.3) * 0.09 + Math.sin(z * 5.1 + y * 2.2) * 0.04;
  return [x * swell, y * swell, z * swell];
});

// The corners are welded together, so the shading comes out smooth.
function createLumpyBall(detail, moveCorner) {
  const ball = new THREE.IcosahedronGeometry(1, detail).deleteAttribute('normal').deleteAttribute('uv');
  const geometry = mergeVertices(ball);
  const corners = geometry.attributes.position;
  for (let index = 0; index < corners.count; index++) {
    corners.setXYZ(index, ...moveCorner(corners.getX(index), corners.getY(index), corners.getZ(index)));
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Lays the material's texture over a shape from three sides, `size` metres a repeat, for shapes with no UVs of their
// own.
export function projectFromThreeSides(material, size) {
  const repeat = size.toFixed(2);
  material.onBeforeCompile = shader => {
    shader.vertexShader =
      'varying vec3 vTpP, vTpN;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vTpP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        vTpN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
      #else
        vTpP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTpN = normalize(mat3(modelMatrix) * objectNormal);
      #endif`,
      );
    shader.fragmentShader =
      'varying vec3 vTpP, vTpN;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec3 tw = pow(abs(normalize(vTpN)), vec3(4.0)); tw /= tw.x + tw.y + tw.z;
      diffuseColor *= texture2D(map, vTpP.zy / ${repeat}) * tw.x
        + texture2D(map, vTpP.xz / ${repeat}) * tw.y
        + texture2D(map, vTpP.xy / ${repeat}) * tw.z;`,
      );
  };
  material.customProgramCacheKey = () => 'triplanar' + size;
  return material;
}
