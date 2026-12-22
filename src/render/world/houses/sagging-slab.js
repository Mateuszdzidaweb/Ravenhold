// A roof slab that sags in the middle, as old roofs do, with a slightly uneven surface.
import * as THREE from 'three';

// `scale`: metres of roof to one repeat of its texture.
export function createSaggingSlab({ length, thickness, slope, scale, sag }) {
  const geometry = new THREE.BoxGeometry(length, thickness, slope, 12, 1, 5);
  const corners = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  const uv = geometry.attributes.uv;
  for (let index = 0; index < corners.count; index++) {
    const x = corners.getX(index);
    const y = corners.getY(index);
    const z = corners.getZ(index);
    const alongLength = x / (length / 2); // -1 to 1
    const downSlope = z / slope + 0.5; // 0 to 1
    const drop = sag * (1 - alongLength * alongLength) * Math.sin(Math.PI * downSlope);
    corners.setY(index, y - drop + (unevenness(x, z) - 0.5) * 0.05);
    if (Math.abs(normals.getY(index)) > 0.5) uv.setXY(index, x / scale, z / scale);
    else if (Math.abs(normals.getX(index)) > 0.5) uv.setXY(index, z / scale, y / scale);
    else uv.setXY(index, x / scale, y / scale);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// 0 to 1, always the same at one point, so corners that meet stay together.
function unevenness(x, z) {
  const noise = Math.sin(x * 91.7 + z * 47.3) * 9631.3;
  return noise - Math.floor(noise);
}
