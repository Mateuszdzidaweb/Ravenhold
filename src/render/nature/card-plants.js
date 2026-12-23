// Photographed plants on cards that sway in the wind and are brushed aside by walkers. Each plant shows one cell of a
// picture with several (tools/bush_atlas.py).
import * as THREE from 'three';
import { GRASS_PUSH, PUSH_GLSL } from './grass-push.js';
import { createInSquares, createInstances } from './instances.js';

const SQUARE = 20; // metres
const SWAY = 1.5; // metres
const LIT_FROM_ABOVE = [0, 1, 0];
const ALPHA_TEST = 0.45;

const DARKER_INSIDE = `
#include <color_fragment>
diffuseColor.rgb *= mix(0.45, 1.06, smoothstep(0.0, 0.85, vHeight));`;

const LIT_LIKE_GROUND = 'normal = normalize((viewMatrix * vec4(0.2, 1.0, 0.15, 0.0)).xyz);';

// `cards`: of one plant, each { points, uvs }, in rows of two from the bottom up.
// `picture`: { texture, columns, rows, cardStep }: each card shows the cell `cardStep` after the last one's.
// `movement`: how far the wind (`sway`) and walkers (`push`) move it, in metres a metre up.
// `plants`: { x, z, matrix, color, cell } each.
export function createCardPlants({ time, plants, cards, picture, movement, castsShadow }) {
  const shape = createShape(cards);
  const material = createMaterial({ time, picture, movement });
  const shadowMaterial = castsShadow ? createShadowMaterial(picture) : null;
  const group = createInSquares(plants, { size: SQUARE, sway: SWAY }, inSquare => {
    const geometry = shape.clone();
    const cells = new Float32Array(inSquare.map(plant => plant.cell));
    geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 1));
    const mesh = createInstances(geometry, material, inSquare);
    mesh.castShadow = castsShadow;
    if (shadowMaterial) mesh.customDepthMaterial = shadowMaterial;
    return mesh;
  });
  shape.dispose();
  return group;
}

function createShape(cards) {
  const positions = [];
  const uvs = [];
  const normals = [];
  const cardNumbers = [];
  const triangles = [];
  cards.forEach(({ points, uvs: cardUvs }, card) => {
    const first = positions.length / 3;
    points.forEach((point, index) => {
      positions.push(...point);
      uvs.push(...cardUvs[index]);
      normals.push(...LIT_FROM_ABOVE);
      cardNumbers.push(card);
    });
    for (let row = 0; row < points.length - 2; row += 2) {
      const at = first + row;
      triangles.push(at, at + 1, at + 3, at, at + 3, at + 2);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('aCard', new THREE.Float32BufferAttribute(cardNumbers, 1));
  geometry.setIndex(triangles);
  return geometry;
}

function createMaterial({ time, picture, movement }) {
  const material = new THREE.MeshStandardMaterial({
    map: picture.texture,
    alphaTest: ALPHA_TEST,
    side: THREE.DoubleSide,
    roughness: 0.86,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uTime = time;
    shader.uniforms.uPush = GRASS_PUSH;
    shader.vertexShader =
      `uniform float uTime; attribute float aCell; attribute float aCard; varying float vHeight;\n${PUSH_GLSL}\n` +
      shader.vertexShader
        .replace('#include <uv_vertex>', `${pickCell(picture)}\nvHeight = clamp(position.y / 0.9, 0.0, 1.0);`)
        .replace('#include <project_vertex>', move(movement));
    shader.fragmentShader =
      'varying float vHeight;\n' +
      shader.fragmentShader
        .replace('#include <color_fragment>', DARKER_INSIDE)
        .replace('#include <normal_fragment_maps>', LIT_LIKE_GROUND);
  };
  material.customProgramCacheKey = () => `card-plants-${pictureKey(picture)}`;
  return material;
}

// Shadows with the shape of the leaves.
function createShadowMaterial(picture) {
  const material = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: picture.texture,
    alphaTest: ALPHA_TEST,
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader =
      'attribute float aCell; attribute float aCard;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', pickCell(picture));
  };
  material.customProgramCacheKey = () => `card-plants-shadow-${pictureKey(picture)}`;
  return material;
}

const pictureKey = ({ columns, rows, cardStep }) => `${columns}-${rows}-${cardStep}`;

const pickCell = ({ columns, rows, cardStep }) => `
#include <uv_vertex>
float cell = mod(aCell + aCard * ${cardStep.toFixed(1)}, ${(columns * rows).toFixed(1)});
float column = mod(cell, ${columns.toFixed(1)});
float row = floor(cell / ${columns.toFixed(1)});
vMapUv = vec2((column + uv.x) / ${columns.toFixed(1)}, 1.0 - (row + 1.0 - uv.y) / ${rows.toFixed(1)});`;

const move = ({ sway, push }) => `
vec4 place = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
vec4 root = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
float bend = clamp(position.y, 0.0, 1.2);
bend *= bend;
float gust = sin(uTime * 1.3 + root.x * 0.19 + root.z * 0.11) * 0.6;
gust += sin(uTime * 2.7 + root.x * 0.8 + position.x * 3.0) * 0.3 + 0.2;
place.x += gust * ${sway.toFixed(3)} * bend;
place.z += gust * ${(sway * 0.6).toFixed(3)} * bend;
place.xz += pushAt(root.xz, 0.3, 1.4).xy * ${push.toFixed(3)} * bend;
vec4 mvPosition = viewMatrix * place;
gl_Position = projectionMatrix * mvPosition;`;
