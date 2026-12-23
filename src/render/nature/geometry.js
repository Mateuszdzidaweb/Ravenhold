// Shapes put together point by point.
import * as THREE from 'three';

export class ShapeBuilder {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.uvs = [];
    this.colors = [];
    this.triangles = [];
  }

  get pointCount() {
    return this.positions.length / 3;
  }

  // `color`: for shapes that have one at every point.
  addPoint([x, y, z], normal, uv, color) {
    this.positions.push(x, y, z);
    this.normals.push(...normal);
    this.uvs.push(...uv);
    if (color) this.colors.push(color.r, color.g, color.b);
  }

  // Two triangles between four points, going round it.
  addQuad(a, b, c, d) {
    this.triangles.push(a, b, c, a, c, d);
  }

  build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    if (this.colors.length) geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.triangles);
    return geometry;
  }
}
