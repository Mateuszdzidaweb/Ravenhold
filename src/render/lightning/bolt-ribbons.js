// How bolts are drawn: ribbons turned to the camera, white-hot in the middle of a blue glow. All of them are one mesh,
// filled again every frame.
import * as THREE from 'three';
import { skipSoftShadows } from '../scene.js';
import { GLOW } from './glow.js';

const MOST_SEGMENTS = 2048;
const CORNERS = 4; // of a segment

// aOther: the segment's other end. aInfo: which side of the ribbon (-1 or 1), half its width in metres, its
// brightness, and whether this is the segment's far end (0 or 1).
const VERTEX_SHADER = `
attribute vec3 aOther;
attribute vec4 aInfo;
varying float vSide;
varying float vBrightness;
void main() {
  vec4 here = modelViewMatrix * vec4(position, 1.0);
  vec4 other = modelViewMatrix * vec4(aOther, 1.0);
  vec2 along = (other.xy - here.xy) * (aInfo.w > 0.5 ? -1.0 : 1.0);
  along = length(along) > 1e-5 ? normalize(along) : vec2(1.0, 0.0);
  // no wider than a set share of the view: the top of a bolt from the sky, near the camera, would fill the screen
  float halfWidth = min(aInfo.y, -here.z * 0.0062);
  here.xy += vec2(-along.y, along.x) * aInfo.x * halfWidth;
  vSide = aInfo.x;
  vBrightness = aInfo.z;
  gl_Position = projectionMatrix * here;
}`;

const FRAGMENT_SHADER = `
uniform vec3 uGlow;
varying float vSide;
varying float vBrightness;
void main() {
  float aside = abs(vSide);
  float core = 1.0 - smoothstep(0.1, 0.36, aside);
  float glow = (1.0 - aside) * (1.0 - aside);
  gl_FragColor = vec4(uGlow * glow * 1.3 + vec3(0.82, 0.9, 1.0) * core * 2.1, vBrightness);
}`;

export class BoltRibbons {
  constructor(scene) {
    this.segments = 0;
    this.positions = createChanging(3);
    this.others = createChanging(3);
    this.info = createChanging(4);
    this.attributes = [this.positions, this.others, this.info];
    this.mesh = new THREE.Mesh(this.createGeometry(), createMaterial());
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    scene.add(this.mesh);
    skipSoftShadows(scene, [this.mesh]);
  }

  createGeometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('aOther', this.others);
    geometry.setAttribute('aInfo', this.info);
    geometry.setIndex(new THREE.BufferAttribute(createTriangles(), 1));
    geometry.setDrawRange(0, 0);
    return geometry;
  }

  // Before the frame's first one.
  clear() {
    this.segments = 0;
  }

  // A ribbon through `count` points (x, y, z after one another). `narrowing`: how much of its width it loses by its
  // end, 0 to 1. What doesn't fit is left out.
  add(points, count, halfWidth, brightness, narrowing = 0) {
    const last = count - 1;
    for (let index = 0; index < last && this.segments < MOST_SEGMENTS; index++) {
      const near = halfWidth * (1 - (narrowing * index) / last);
      const far = halfWidth * (1 - (narrowing * (index + 1)) / last);
      this.addSegment(points, index * 3, near, far, brightness);
    }
  }

  // Its corners: the two sides of its near end, then of its far end.
  addSegment(points, at, nearWidth, farWidth, brightness) {
    const first = this.segments * CORNERS;
    const info = this.info.array;
    for (let corner = 0; corner < CORNERS; corner++) {
      const isFar = corner > 1;
      const vertex = first + corner;
      copyPoint(this.positions.array, vertex * 3, points, isFar ? at + 3 : at);
      copyPoint(this.others.array, vertex * 3, points, isFar ? at : at + 3);
      info[vertex * 4] = corner % 2 === 0 ? -1 : 1;
      info[vertex * 4 + 1] = isFar ? farWidth : nearWidth;
      info[vertex * 4 + 2] = brightness;
      info[vertex * 4 + 3] = isFar ? 1 : 0;
    }
    this.segments++;
  }

  // Hands the graphics card the frame's ribbons.
  send() {
    this.mesh.geometry.setDrawRange(0, this.segments * 6);
    if (this.segments === 0) return;
    for (const attribute of this.attributes) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.segments * CORNERS * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }
}

function createChanging(itemSize) {
  const values = new Float32Array(MOST_SEGMENTS * CORNERS * itemSize);
  return new THREE.BufferAttribute(values, itemSize).setUsage(THREE.DynamicDrawUsage);
}

// Two for each segment.
function createTriangles() {
  const corners = new Uint16Array(MOST_SEGMENTS * 6);
  for (let segment = 0; segment < MOST_SEGMENTS; segment++) {
    const first = segment * CORNERS;
    corners.set([first, first + 1, first + 2, first + 2, first + 1, first + 3], segment * 6);
  }
  return corners;
}

function createMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: { uGlow: { value: GLOW } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function copyPoint(target, to, source, from) {
  target[to] = source[from];
  target[to + 1] = source[from + 1];
  target[to + 2] = source[from + 2];
}
