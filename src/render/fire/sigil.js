// The fire sigil: a burning ring of flame-shaped marks round a star, drawn on the ground.
import * as THREE from 'three';
import { paintOnce } from '../effects/paint-once.js';
import { GROUND_SQUARE, PICTURE_VERTEX_SHADER } from './ground-shapes.js';

const TAU = Math.PI * 2;
const SIZE = 256; // pixels
const MIDDLE = SIZE / 2;
const MARKS = 8;

const FRAGMENT_SHADER = `
uniform sampler2D uTex;
uniform float uOpacity, uTime;
varying vec2 vUv;
void main() {
  float shown = texture2D(uTex, vUv).a * uOpacity * (0.75 + 0.25 * sin(uTime * 5.0));
  if (shown < 0.01) discard;
  gl_FragColor = vec4(vec3(1.0, 0.14, 0.01) * 1.5, shown);
}`;

const getPicture = paintOnce(SIZE, context => {
  context.strokeStyle = '#fff';
  context.fillStyle = '#fff';
  drawCircle(context, 0.9, 3);
  drawCircle(context, 0.72, 1.5);
  for (let index = 0; index < MARKS; index++) {
    drawMark(context, (index / MARKS) * TAU);
  }
  drawStar(context);
});

// 1 m wide. How much of it shows is `material.uniforms.uOpacity`. `time`: a uniform, in seconds.
export function createSigil(time, opacity) {
  const material = new THREE.ShaderMaterial({
    vertexShader: PICTURE_VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTex: { value: getPicture() }, uOpacity: { value: opacity }, uTime: time },
  });
  const sigil = new THREE.Mesh(GROUND_SQUARE, material);
  sigil.renderOrder = 3;
  return sigil;
}

// `share`: its radius, of half the picture.
function drawCircle(context, share, lineWidth) {
  context.lineWidth = lineWidth;
  context.beginPath();
  context.arc(MIDDLE, MIDDLE, MIDDLE * share, 0, TAU);
  context.stroke();
}

function drawMark(context, angle) {
  context.save();
  context.translate(MIDDLE + Math.cos(angle) * MIDDLE * 0.81, MIDDLE + Math.sin(angle) * MIDDLE * 0.81);
  context.rotate(angle + Math.PI / 2);
  context.beginPath();
  context.moveTo(0, -11);
  context.quadraticCurveTo(7, -1, 0, 9);
  context.quadraticCurveTo(-7, -1, 0, -11);
  context.fill();
  context.restore();
}

function drawStar(context) {
  context.lineWidth = 2;
  context.beginPath();
  for (let point = 0; point <= 5; point++) {
    const angle = ((point * 2) / 5) * TAU - Math.PI / 2;
    context.lineTo(MIDDLE + Math.cos(angle) * MIDDLE * 0.6, MIDDLE + Math.sin(angle) * MIDDLE * 0.6);
  }
  context.stroke();
}
