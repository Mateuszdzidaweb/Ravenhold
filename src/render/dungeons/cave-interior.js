// The Hollow Deep's inside (moved out of src/render/cave.js): the floor, the walls and the furnishings of any dungeon
// with the 'cave' theme. Loaded only when someone first goes into one
// (src/game/places/dungeon-scenes.js); the cave mouth on the main map stays in cave.js.
import * as THREE from 'three';
import { CAVE } from '../../../shared/dungeon.js';
import { THEME } from '../../theme.js';
import { propInstance, MODELS } from '../models.js';
import { dungeonTextures } from '../textures.js';
import { R, TAU, ROCK, rockMat, rocks, chunkedRocks, many, lightPools, TRI_RELIEF, reliefNormal } from '../cave.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---------------------------------------------------------------- the new look (the first dungeon
// "too boring"). Until then the cave was lit by one even grey light from above, with a smooth beige floor and
// flat-coloured boulders, so nothing had depth. Now (Dark fantasy; PERFORMANCE.md has the numbers):
// - light: a dim cold ambient, and CAVE_LIGHTS real point lights (no shadows) that follow the torches, braziers,
// crystals
//    and mushrooms nearest the hero, fading in and out so none pops (caveLights);
// - surfaces: the wilds' photographed dirt-and-gravel (track) on the floor, with its normal map, under the cave's own
// layout
// (darker by the walls, damp, moss, cracks); their photographed rock on the walls and stalagmites, projected from three
//    sides (no UVs on the boulders). The textures are the ones the wilds already load: shared, no new downloads;
//  - air: shafts of pale light from cracks in the ceiling, with dust in them, and embers over the fires (mist was tried
//    over the lake and the grotto: the particle sprites read as square blotches in the dark, so it was left out);
// - props: the cart, anvils, barrels, crates and carcasses the game already has, shaped stalagmites, crystals lit at
// the tips.
const CAVE_LIGHTS = 6;
const LIGHT_REACH = 18;
// (the floor 3.2 until its gravel read as fine speckle from the camera)
const TILE_FLOOR = 4.5;
const TILE_ROCK = 4.5;
// the floor: the layout canvas (map) times the photographed dirt, tiled every TILE_FLOOR m in world space, and its
// relief Crypt (optional, Dark fantasy): Medieval Blocks flagstones, a block's tile every TILE_CRYPT m, where the
// paving mask (cryptMask: the burial chambers, ragged at the edge) is white
const TILE_CRYPT = 2.4;

function floorMat(layout, P, crypt, mask) {
  // matte (Lambert: no shine to work out per light, which is most of a light's cost on the biggest surface in view)
  const material = new THREE.MeshLambertMaterial({ map: layout });
  if (!P) return material;
  const C = !!(crypt && mask);
  material.onBeforeCompile = shader => {
    shader.uniforms.uDet = { value: P.map };
    shader.uniforms.uDetN = { value: P.normal };
    if (C) {
      shader.uniforms.uCry = { value: crypt.map };
      shader.uniforms.uCryN = { value: crypt.normal };
      shader.uniforms.uMask = { value: mask };
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWuv;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n  vWuv = (modelMatrix * vec4(transformed, 1.0)).xz / ${TILE_FLOOR.toFixed(2)};`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D uDet; uniform sampler2D uDetN; varying vec2 vWuv;' +
          (C
            ? `
uniform sampler2D uCry; uniform sampler2D uCryN; uniform sampler2D uMask; float cryK;
#define CRY_UV (vWuv * ${(TILE_FLOOR / TILE_CRYPT).toFixed(4)})`
            : ''),
      )
      .replace(
        '#include <map_fragment>',
        `vec4 sampledDiffuseColor = texture2D(map, vMapUv);
  vec3 det = texture2D(uDet, vWuv).rgb; det = mix(vec3(dot(det, vec3(0.299, 0.587, 0.114))), det, 0.35) * 8.0;   // the scan's own brightness evened out: it adds detail, not light
  ${
    C
      ? `cryK = texture2D(uMask, vMapUv).r; { vec3 c = texture2D(uCry, CRY_UV).rgb; det = mix(det, mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 0.35) * 7.8, cryK); }   // (7.8: the blocks' brighter mean, matched to the mud's)`
      : ''
  }
  diffuseColor *= vec4(sampledDiffuseColor.rgb * det, 1.0);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
  { vec3 nm = texture2D(uDetN, vWuv).xyz * 2.0 - 1.0; ${
    C ? 'nm = mix(nm, texture2D(uCryN, CRY_UV).xyz * 2.0 - 1.0, cryK); ' : ''
  }normal = normalize((viewMatrix * vec4(normalize(vec3(nm.x * 1.3, nm.z, -nm.y * 1.3)), 0.0)).xyz); }`,
      );
  };
  material.customProgramCacheKey = () => (C ? 'caveFloorCrypt' : 'caveFloor');
  return material;
}

// rock with the photographed scan projected from three sides (the boulders have no UVs), greyed and tinted by the
// material's colour and each boulder's own
// wet: (Dark fantasy) the rocks round the lake and beside the torches are damp: darker, with runnels of seeping water
// down them, wetter at the foot, that glint where a torch's light falls on them (the walls are matte, so the glint is
// the light's own diffuse share added again on the wet streaks: no specular, no new light). How wet each rock is comes
// per instance (aWet, worked out once when the cave is built), so no per-pixel search for the lake or torches
function scanRockMat(hex, P, key, wet = false) {
  const material = new THREE.MeshLambertMaterial({ color: hex, flatShading: true }); // matte, like the floor
  if (!P) return material;
  material.onBeforeCompile = shader => {
    // (its relief:)
    shader.uniforms.uRock = { value: P.map };
    if (P.normal) shader.uniforms.uRockN = { value: P.normal };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWp; varying vec3 vWn;' +
          (wet ? ' attribute float aWet; varying float vWet;' : ''),
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>${wet ? '\n  vWet = aWet;' : ''}
  { mat4 mm = modelMatrix;
  #ifdef USE_INSTANCING
    mm = mm * instanceMatrix;
  #endif
    vWp = (mm * vec4(transformed, 1.0)).xyz; vWn = normalize(mat3(mm) * objectNormal); }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D uRock; varying vec3 vWp; varying vec3 vWn;' +
          (P.normal ? '\nuniform sampler2D uRockN;\n' + TRI_RELIEF : ''),
      )
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\n' + (P.normal ? reliefNormal(TILE_ROCK, 1.0) : ''),
      )
      .replace(
        '#include <map_fragment>',
        `{ vec3 w = pow(abs(normalize(vWn)), vec3(4.0)); w /= w.x + w.y + w.z; vec3 q = vWp / ${TILE_ROCK.toFixed(2)};
  vec3 c = texture2D(uRock, q.zy).rgb * w.x + texture2D(uRock, q.xz).rgb * w.y + texture2D(uRock, q.xy).rgb * w.z;
  diffuseColor.rgb *= mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 0.2) * 6.4; }` +
          (wet
            ? `
  if (vWet > 0.01) { float run = smoothstep(0.5, 0.85, sin(vWp.x * 6.1 + vWp.z * 4.7 + sin(vWp.y * 1.9 + vWp.x * 2.3) * 1.4) * 0.5 + 0.5);   // runnels down the rock
    float foot = 1.0 - smoothstep(0.1, 0.8, vWp.y);   // wetter at the foot
    gWet = vWet * (0.55 + 0.45 * max(run, foot)); gGl = vWet * run;
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.68, 0.7, 0.72), gWet); }`
            : ''),
      )
      .replace('void main() {', wet ? 'float gWet = 0.0, gGl = 0.0;\nvoid main() {' : 'void main() {')
      .replace(
        '#include <opaque_fragment>',
        wet
          ? 'outgoingLight += reflectedLight.directDiffuse * gGl * 3.5;\n#include <opaque_fragment>'
          : '#include <opaque_fragment>',
      );
    if (wet) {
      shader.fragmentShader = shader.fragmentShader.replace(
        'varying vec3 vWp; varying vec3 vWn;',
        'varying vec3 vWp; varying vec3 vWn; varying float vWet;',
      );
    }
  };
  material.customProgramCacheKey = () => 'caveRock' + key + (wet ? 'Wet' : '') + (P.normal ? 'N' : '');
  return material;
}

// cut stone (coffins, the altar, plinths, brazier pillars; Dark fantasy): the crypt's blocks projected from three sides
// in each box's own (scaled) space, so the courses run level along a coffin however it's turned; offset by the box's
// position, so no two show the same blocks. Unit boxes only (the scale comes from the instance matrix)
const TILE_CUT = 1.6;

function cutStoneMat(hex, P) {
  const material = new THREE.MeshLambertMaterial({ color: hex });
  material.onBeforeCompile = shader => {
    shader.uniforms.uStone = { value: P.map };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLp; varying vec3 vLn;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  { vec3 sc = vec3(1.0), off = vec3(0.0);
  #ifdef USE_INSTANCING
    sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); off = instanceMatrix[3].xyz;
  #endif
    vLp = transformed * sc + vec3(off.x + off.z, off.y, off.z - off.x); vLn = objectNormal; }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uStone; varying vec3 vLp; varying vec3 vLn;')
      .replace(
        '#include <map_fragment>',
        `{ vec3 w = pow(abs(normalize(vLn)), vec3(4.0)); w /= w.x + w.y + w.z; vec3 q = vLp / ${TILE_CUT.toFixed(2)};
  vec3 c = texture2D(uStone, q.zy).rgb * w.x + texture2D(uStone, q.xz).rgb * w.y + texture2D(uStone, q.xy).rgb * w.z;
  diffuseColor.rgb *= mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 0.25) * 6.4; }`,
      );
  };
  material.customProgramCacheKey = () => 'caveCutStone';
  return material;
}

// the burial chambers' paving: white where the flagstones are, fading out over the outer part of each chamber and
// broken by worn patches where the mud has crept over (one small canvas, blurred once)
const CRYPT_ROOMS = ['catacomb', 'ossuary', 'shrine', 'throne'];

function cryptMask(D) {
  const bounds = D.bounds;
  const S = 2;
  const W = Math.round((bounds.maxX - bounds.minX) * S);
  const H = Math.round((bounds.maxZ - bounds.minZ) * S);
  const rooms = D.rooms.filter(r => CRYPT_ROOMS.includes(r.id));
  if (!rooms.length) return null;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const context = canvas.getContext('2d');
  const P = (x, z) => [(x - bounds.minX) * S, (z - bounds.minZ) * S];
  context.fillStyle = '#000';
  context.fillRect(0, 0, W, H);
  for (const r of rooms) {
    const [x, y] = P(r.x, r.z);
    const radialGradient = context.createRadialGradient(x, y, r.r * 0.55 * S, x, y, r.r * 0.95 * S);
    radialGradient.addColorStop(0, '#fff');
    radialGradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = radialGradient;
    context.fillRect(x - r.r * S, y - r.r * S, 2 * r.r * S, 2 * r.r * S);
    // worn patches
    for (let index = 0; index < Math.round(r.r * 1.2); index++) {
      const an = R(0, TAU);
      const d = r.r * R(0.35, 0.9);
      const [px, py] = P(r.x + Math.cos(an) * d, r.z + Math.sin(an) * d);
      const rr = R(0.8, 2.2) * S;
      const radialGradient = context.createRadialGradient(px, py, 0, px, py, rr);
      radialGradient.addColorStop(0, 'rgba(0,0,0,0.85)');
      radialGradient.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = radialGradient;
      context.fillRect(px - rr, py - rr, 2 * rr, 2 * rr);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

// cobwebs (Dark fantasy): one small canvas of a ragged orb web, drawn once, on leaning planes against the walls (their
// tops resting on the rock, sagging out over the room), lit like the rock so they show grey where a torch or crystal
// reaches and fade into the dark elsewhere. One instanced mesh for all of them
let WEB_TEX = null;

function webTexture() {
  if (WEB_TEX) return WEB_TEX;
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const context = canvas.getContext('2d');
  const cx = S * 0.46;
  const cy = S * 0.42;
  const N = 13;
  const sp = [];
  context.strokeStyle = '#fff';
  context.lineCap = 'round';
  // spokes, out to the frame
  for (let index = 0; index < N; index++) {
    const a = (index / N) * TAU + R(-0.12, 0.12);
    const L = S * R(0.38, 0.52);
    sp.push([a, L]);
    context.globalAlpha = R(0.6, 0.9);
    context.lineWidth = 1.4;
    context.beginPath();
    context.moveTo(cx, cy);
    context.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L);
    context.stroke();
  }
  context.lineWidth = 1;
  // the spiral, sagging between spokes, torn in places
  for (let k = 0; k < 15; k++) {
    const f = 0.08 + k * 0.062;
    context.beginPath();
    let on = false;
    for (let index = 0; index <= N; index++) {
      const [a, L] = sp[index % N];
      const [a2, L2] = sp[(index + 1) % N];
      const b = a2 < a ? a2 + TAU : a2;
      const p = [cx + Math.cos(a) * L * f, cy + Math.sin(a) * L * f];
      const q = [cx + Math.cos(b) * L2 * f, cy + Math.sin(b) * L2 * f];
      const m = (a + b) / 2;
      const sag = 0.86;
      if (Math.random() < 0.13) {
        on = false;
        continue;
      }
      if (!on) {
        context.moveTo(...p);
        on = true;
      }
      context.quadraticCurveTo(
        cx + ((Math.cos(m) * (L + L2)) / 2) * f * sag,
        cy + ((Math.sin(m) * (L + L2)) / 2) * f * sag,
        ...q,
      );
    }
    context.globalAlpha = R(0.45, 0.8);
    context.stroke();
  }
  // loose strands hanging
  context.globalAlpha = 0.35;
  for (let index = 0; index < 6; index++) {
    context.beginPath();
    const x = R(0, S);
    const y = R(0, S * 0.3);
    context.moveTo(x, y);
    context.quadraticCurveTo(R(0, S), R(S * 0.3, S * 0.8), R(0, S), R(S * 0.6, S));
    context.stroke();
  }
  WEB_TEX = new THREE.CanvasTexture(canvas);
  WEB_TEX.colorSpace = THREE.NoColorSpace;
  return WEB_TEX;
}

// leaning back, its top against the wall
const WEB = new THREE.PlaneGeometry(1, 1).rotateX(-0.85).translate(0, 0, -0.15);

// bones and skulls in Dark fantasy. They were a plain rod and a plain ball. Now a long bone swells into knobs at both
// ends (a lathe), and a skull is a cranium with a brow, cheeks and a jaw, its eye sockets and nose hole shaded dark in
// the shader (from the shape's own position: no texture), both grimed underneath where they lie in the dirt and each a
// little different in tint (from where it lies: no per-instance data)
const BONE = (() => {
  const pts = [];
  for (let index = 0; index <= 12; index++) {
    const y = -0.275 + (0.55 * index) / 12;
    const e = Math.abs(y) / 0.275;
    const k = Math.max(0, (e - 0.72) / 0.28);
    pts.push(new THREE.Vector2(0.026 + 0.03 * Math.sin(k * Math.PI * 0.8) * (1 - 0.35 * k) + 0.004 * e, y));
  }
  pts[0].x = pts[12].x = 0.012;
  return new THREE.LatheGeometry(pts, 7).rotateZ(Math.PI / 2);
})();

const SKULL_TIP = 1.2;

const SKULL = (() => {
  const geometry = new THREE.SphereGeometry(0.13, 14, 10);
  const positions = geometry.attributes.position;
  for (let index = 0; index < positions.count; index++) {
    let x = positions.getX(index);
    let y = positions.getY(index);
    let z = positions.getZ(index);
    const f = Math.max(0, z / 0.13);
    const lo = Math.max(0, -y / 0.13);
    // long, the face narrowing to the jaw
    z *= 1.15;
    y *= 0.88;
    x *= 1 - 0.28 * f * lo;
    // the face set back under the brow; a flatter base
    if (f > 0.2 && lo > 0.2) z -= 0.03 * lo * f;
    if (lo > 0.55) y += 0.02 * (lo - 0.55);
    positions.setXYZ(index, x, y, z);
  }
  // tipped back, its face turned up to the camera (which looks down on it)
  geometry.computeVertexNormals();
  return geometry.rotateX(-SKULL_TIP);
})();

function boneMat(color, roughness, skull) {
  const material = new THREE.MeshStandardMaterial({ color, roughness });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBp; varying float vBt, vBy;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n  vBp = position;${
          skull
            ? ` vBp.yz = vec2(position.y * ${Math.cos(SKULL_TIP).toFixed(4)} - position.z * ${Math.sin(
                SKULL_TIP,
              ).toFixed(4)}, position.y * ${Math.sin(SKULL_TIP).toFixed(4)} + position.z * ${Math.cos(
                SKULL_TIP,
              ).toFixed(4)});`
            : ''
        } vBt = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453); vBy = (instanceMatrix * vec4(position, 1.0)).y;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBp; varying float vBt, vBy;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  diffuseColor.rgb *= mix(vec3(0.9, 0.88, 0.83), vec3(1.08, 1.05, 0.98), vBt) * mix(0.45, 1.0, smoothstep(0.0, ${
    skull ? '0.14' : '0.07'
  }, vBy));   // its own tint; grimed where it lies in the dirt` +
          (skull
            ? `
  if (vBp.z > 0.06) {   // the face: two eye sockets (x mirrored) and the nose hole, dark and soft-edged
    float eye = 1.0 - smoothstep(0.024, 0.04, length(vec2(abs(vBp.x) - 0.047, vBp.y - 0.006)));
    float nose = 1.0 - smoothstep(0.008, 0.02, length(vec2(abs(vBp.x) * 1.6, vBp.y + 0.045)));
    diffuseColor.rgb *= 1.0 - 0.88 * max(eye, nose) * smoothstep(0.06, 0.1, vBp.z);
  }`
            : ` diffuseColor.rgb *= 0.82 + 0.18 * smoothstep(0.08, 0.2, abs(vBp.x));   // the shaft darker than its worn knobs`),
      );
  };
  material.customProgramCacheKey = () => (skull ? 'skullS' : 'boneS');
  return material;
}

// a stalagmite: a lumpy, slightly bent cone (one shape for all of them)
const STALAG = (() => {
  const geometry = new THREE.ConeGeometry(1, 1, 9, 6).translate(0, 0.5, 0);
  const positions = geometry.attributes.position;
  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index);
    const y = positions.getY(index);
    const z = positions.getZ(index);
    const k = 1 + 0.2 * Math.sin(x * 6 + y * 9) + 0.14 * Math.cos(z * 7 + y * 13);
    const bend = 0.12 * y * y;
    positions.setXYZ(index, x * k + bend, y, z * k);
  }
  geometry.computeVertexNormals();
  return geometry;
})();

// the CAVE_LIGHTS real lights, kept on the light sources nearest the hero (sources: { x, y, z, col, i, dist, flick }).
// Each light stays on its source while that source is among the nearest; a source's light fades with its distance
// against the first one left out, so one coming in starts dark and one going out has gone dark: nothing pops. No
// allocation per frame
function caveLights(g, sources) {
  const lights = [];
  const held = new Array(CAVE_LIGHTS).fill(null);
  for (let index = 0; index < CAVE_LIGHTS; index++) {
    const light = new THREE.PointLight(0xffffff, 0, 10, 1.8);
    light.castShadow = false;
    g.add(light);
    lights.push(light);
  }
  sources.forEach((source, index) => {
    source.slot = -1;
    source.ph = index * 1.37;
    source.top = 0;
  });
  let t = 0;
  let frame = 0;
  return (dt, at) => {
    t += dt;
    frame++;
    // nearest first, a strong fire before a faint crystal
    for (const source of sources) {
      source.d = Math.hypot(source.x - at.x, source.z - at.z);
      source.k = source.d - source.i * 0.6;
    }
    let cut = LIGHT_REACH; // the distance of the nearest source left without a light
    for (let k = 0; k <= CAVE_LIGHTS; k++) {
      let b = null;
      for (const source of sources) {
        if (source.top !== frame && source.d < LIGHT_REACH && (!b || source.k < b.k)) b = source;
      }
      if (!b) break;
      if (k === CAVE_LIGHTS) {
        cut = b.k;
        break;
      }
      b.top = frame;
    }
    for (let index = 0; index < CAVE_LIGHTS; index++) {
      const s = held[index];
      if (s && s.top !== frame) {
        s.slot = -1;
        held[index] = null;
      }
    }
    for (const source of sources) {
      if (source.top === frame && source.slot < 0) {
        const i = held.indexOf(null);
        if (i < 0) break;
        held[i] = source;
        source.slot = i;
        const light = lights[i];
        light.position.set(source.x, source.y, source.z);
        light.color.setHex(source.col);
        light.distance = source.dist;
      }
    }
    for (let index = 0; index < CAVE_LIGHTS; index++) {
      const s = held[index];
      const light = lights[index];
      if (!s) {
        light.intensity = 0;
        continue;
      }
      const fade = Math.min(1, Math.max(0, (cut - s.k) / 1.5), (LIGHT_REACH - s.d) / 4);
      const fl = s.flick
        ? 1 - 0.13 * Math.sin(t * 9 + s.ph) * Math.sin(t * 5.3 + s.ph * 0.3) - 0.06 * Math.sin(t * 23 + s.ph * 2)
        : 1;
      light.intensity = s.i * fl * fade;
    }
  };
}

// shafts of pale light from cracks in the ceiling: open cones, brightest at the floor, fading upward and at their edges
// (all of them one merged mesh, one draw call)
const SHAFT_VERT =
  'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }';
const SHAFT_FRAG =
  'uniform float uTime; varying vec2 vUv; varying vec3 vN, vV; void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float a = edge * pow(1.0 - vUv.y, 2.6) * (0.85 + 0.15 * sin(uTime * 0.7 + vUv.x * 25.0)); gl_FragColor = vec4(vec3(0.55, 0.62, 0.72) * a * 0.075, 1.0); }';

function shafts(list, uTime) {
  if (!list.length) return null;
  const geo = mergeGeometries(
    list.map(s => new THREE.CylinderGeometry(s.r * 0.45, s.r, 9, 16, 1, true).translate(s.x, 4.5, s.z)),
  );
  const mesh = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      vertexShader: SHAFT_VERT,
      fragmentShader: SHAFT_FRAG,
      uniforms: { uTime },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  mesh.renderOrder = 3;
  return mesh;
}

// ---------------------------------------------------------------- the cave
// the cave's open shape drawn on a canvas: rooms grown or shrunk by `grow` metres, tunnels widened by 2×grow
function shape(D, context, P, S, grow, style) {
  context.fillStyle = style;
  context.strokeStyle = style;
  context.lineCap = 'round';
  for (const r of D.rooms) {
    const [x, y] = P(r.x, r.z);
    context.beginPath();
    context.arc(x, y, Math.max(0.5, r.r + grow) * S, 0, TAU);
    context.fill();
  }
  for (const tunnel of D.tunnels) {
    const [x1, y1] = P(tunnel.x1, tunnel.z1);
    const [x2, y2] = P(tunnel.x2, tunnel.z2);
    context.lineWidth = Math.max(0.5, tunnel.w + 2 * grow) * S;
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  }
}

// the floor: darker towards the walls (as if the light can't reach there), lighter in the middle of each chamber, with
// grit, cracks, damp and moss. Drawn sharp, blurred once (PERFORMANCE.md: never filter many shapes)
function floorTexture(D) {
  const bounds = D.bounds;
  const S = 6;
  const W = Math.round((bounds.maxX - bounds.minX) * S);
  const H = Math.round((bounds.maxZ - bounds.minZ) * S);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const context = canvas.getContext('2d');
  const P = (x, z) => [(x - bounds.minX) * S, (z - bounds.minZ) * S];
  context.fillStyle = '#000';
  context.fillRect(0, 0, W, H);
  shape(D, context, P, S, 1.0, '#2a241e');
  shape(D, context, P, S, -0.6, '#4a4036');
  shape(D, context, P, S, -2.4, '#655748');
  context.globalCompositeOperation = 'source-atop';
  for (let index = 0; index < 14000; index++) {
    context.fillStyle = Math.random() < 0.5 ? 'rgba(255,240,220,0.07)' : 'rgba(0,0,0,0.14)';
    context.fillRect(Math.random() * W, Math.random() * H, R(1, 3.5), R(1, 3.5));
  }
  for (let index = 0; index < 380; index++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    const r = R(6, 34);
    const radialGradient = context.createRadialGradient(x, y, 0, x, y, r);
    const k = Math.random();
    // damp, moss, puddles
    radialGradient.addColorStop(
      0,
      k < 0.55 ? 'rgba(8,6,5,0.38)' : k < 0.8 ? 'rgba(52,70,40,0.32)' : 'rgba(30,40,52,0.35)',
    );
    radialGradient.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = radialGradient;
    context.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  context.strokeStyle = 'rgba(10,8,6,0.55)';
  context.lineWidth = 1.2;
  for (let index = 0; index < 520; index++) {
    let x = Math.random() * W;
    let y = Math.random() * H;
    let ang = Math.random() * TAU;
    context.beginPath();
    context.moveTo(x, y);
    // cracks
    for (let k = 0; k < 4; k++) {
      ang += R(-0.7, 0.7);
      x += Math.cos(ang) * R(4, 10);
      y += Math.sin(ang) * R(4, 10);
      context.lineTo(x, y);
    }
    context.stroke();
  }
  // what happened here, painted into the floor: old blood where beasts and the king feed, soot round the forge's pit,
  // pale bone dust in the burial chambers, the cultists' dark rune circle in the shrine
  const at = id => D.rooms.find(r => r.id === id);
  const blot = (x, y, r, col) => {
    const radialGradient = context.createRadialGradient(x, y, 0, x, y, r);
    radialGradient.addColorStop(0, col);
    radialGradient.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = radialGradient;
    context.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  for (const [id, n, col] of [
    ['den', 9, 'rgba(60,8,6,0.55)'],
    ['nest', 7, 'rgba(60,8,6,0.5)'],
    ['throne', 14, 'rgba(70,6,6,0.5)'],
    ['pit', 5, 'rgba(50,8,6,0.45)'],
    ['catacomb', 10, 'rgba(200,190,170,0.16)'],
    ['ossuary', 10, 'rgba(200,190,170,0.16)'],
  ]) {
    const r = at(id);
    if (!r) continue;
    for (let index = 0; index < n; index++) {
      const a2 = R(0, TAU);
      const d = R(0, r.r * 0.75);
      const [x, y] = P(r.x + Math.cos(a2) * d, r.z + Math.sin(a2) * d);
      blot(x, y, R(5, 16), col);
    }
  }
  {
    const r = at('forge');
    if (r) {
      const [x, y] = P(r.x, r.z);
      blot(x, y, 6 * S, 'rgba(6,4,3,0.85)');
    }
  }
  {
    const r = at('shrine');
    if (r) {
      const [x, y] = P(r.x, r.z);
      context.strokeStyle = 'rgba(30,6,30,0.6)';
      context.lineWidth = 3;
      for (const rr of [3.4, 2.6]) {
        context.beginPath();
        context.arc(x, y, rr * S, 0, TAU);
        context.stroke();
      }
      context.beginPath();
      for (let k = 0; k <= 5; k++) {
        const a2 = -Math.PI / 2 + (k * TAU * 2) / 5;
        context.lineTo(x + Math.cos(a2) * 2.6 * S, y + Math.sin(a2) * 2.6 * S);
      }
      context.stroke();
    }
  }
  const b = document.createElement('canvas');
  b.width = W;
  b.height = H;
  const bx = b.getContext('2d');
  bx.filter = 'blur(3px)';
  bx.drawImage(canvas, 0, 0);
  const texture = new THREE.CanvasTexture(b);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// (a canvas rock texture rendered these black on instanced boulders; plain colour with per-rock tints reads well from
// above)
const caveRockMat = hex => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95, flatShading: true });

export function buildCave(out, D = CAVE) {
  const group = new THREE.Group();
  group.name = D.key;
  const bounds = D.bounds;
  const uTime = out.uTime || { value: 0 };
  const inCave = D.inside;
  const room = id => D.rooms.find(r => r.id === id);
  const Z = D.key;
  // the wilds' photo scans (src/render/textures.js), and the light sources caveLights follows
  const P = out.tex || {};
  const lightSrc = [];
  // Dark fantasy: a muddy, stony scan on the floor and a rock-wall scan on the walls and stalagmites
  // (tools/dungeon_textures.py) instead of the wilds' track and boulder scans
  const DT = P.trackP ? dungeonTextures() : {};
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ).rotateX(-Math.PI / 2),
    floorMat(floorTexture(D), DT.caveFloor || P.trackP, DT.crypt, DT.crypt && cryptMask(D)),
  );
  floor.position.set((bounds.minX + bounds.maxX) / 2, 0, (bounds.minZ + bounds.maxZ) / 2);
  floor.receiveShadow = true;
  group.add(floor);
  // the walls: boulders all round the open space, two rows deep, taller further out (in chunks, so off-screen ones
  // aren't drawn)
  const walls = [];
  for (let x = bounds.minX; x <= bounds.maxX; x += 1.3) {
    for (let z = bounds.minZ; z <= bounds.maxZ; z += 1.3) {
      const px = x + R(-0.4, 0.4);
      const pz = z + R(-0.4, 0.4);
      // open space, and a margin so the rocks don't bulge over where you can walk
      if (inCave(px, pz, -0.85)) continue;
      if (inCave(px, pz, -2.3)) {
        walls.push({
          x: px,
          y: R(0.4, 0.9),
          z: pz,
          sx: R(0.75, 1.15),
          sy: R(1.1, 1.9),
          sz: R(0.75, 1.15),
          ry: R(0, TAU),
        });
      } else if (inCave(px, pz, -4.2) && Math.random() < 0.75) {
        walls.push({ x: px, y: R(1.2, 2.2), z: pz, sx: R(1.3, 2.0), sy: R(2.0, 3.4), sz: R(1.3, 2.0), ry: R(0, TAU) });
      }
    }
  }
  // torches: beside the far end of every tunnel, against its wall
  const torches = D.tunnels.map(tunnel => {
    const dx = tunnel.x2 - tunnel.x1;
    const dz = tunnel.z2 - tunnel.z1;
    const distance = Math.hypot(dx, dz);
    const side = tunnel.w / 2 - 0.35;
    return [
      tunnel.x2 - (dx / distance) * 1.2 - (dz / distance) * side,
      tunnel.z2 - (dz / distance) * 1.2 + (dx / distance) * side,
    ];
  });
  const WETR = THEME.id === 'dark' && (DT.caveWall || P.rockP);
  const lake = room('lake');
  const sm = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const wetOf = r => {
    let w = lake ? 1 - sm(lake.r * 0.8, lake.r + 3.5, Math.hypot(r.x - lake.x, r.z - lake.z)) : 0;
    for (const [x, z] of torches) {
      w = Math.max(w, 0.85 * (1 - sm(1.5, 4.5, Math.hypot(r.x - x, r.z - z))));
    }
    return w;
  };
  const wallMat = scanRockMat(0x7a7068, DT.caveWall || P.rockP, 'w', !!WETR);
  // stalagmites and fallen rocks inside the chambers, kept off the middle so they don't block fights
  const stal = [];
  const small = [];
  for (const r of D.rooms) {
    if (r.id === 'mouth' || r.id === 'lake') continue;
    for (let index = 0; index < Math.round(r.r * 0.9); index++) {
      const a = R(0, TAU);
      const d = r.r * R(0.72, 0.92);
      const x = r.x + Math.cos(a) * d;
      const z = r.z + Math.sin(a) * d;
      if (!inCave(x, z, 0.4)) continue;
      const big = R(0.8, 2.4);
      stal.push({
        x,
        z,
        sx: R(0.28, 0.48),
        sy: big,
        sz: R(0.28, 0.48),
        rx: R(-0.1, 0.1),
        ry: R(0, TAU),
        rz: R(-0.1, 0.1),
      });
      // smaller ones at its foot
      for (let k = 0; k < 2; k++) {
        const x2 = x + R(-0.7, 0.7);
        const z2 = z + R(-0.7, 0.7);
        if (inCave(x2, z2, 0.4)) {
          stal.push({ x: x2, z: z2, sx: R(0.14, 0.26), sy: big * R(0.3, 0.6), sz: R(0.14, 0.26), ry: R(0, TAU) });
        }
      }
    }
    for (let index = 0; index < Math.round(r.r * 1.4); index++) {
      const a = R(0, TAU);
      const d = r.r * R(0.3, 0.95);
      const x = r.x + Math.cos(a) * d;
      const z = r.z + Math.sin(a) * d;
      if (!inCave(x, z, 0.3)) continue;
      small.push({ x, y: 0.08, z, sx: R(0.12, 0.35), sy: R(0.08, 0.2), sz: R(0.12, 0.35), ry: R(0, TAU) });
    }
  }
  group.add(many(STALAG, scanRockMat(0x8a7e70, DT.caveWall || P.rockP, 's'), stal));
  if (WETR) {
    for (const wall of walls.concat(small)) {
      wall.wet = wetOf(wall);
    }
  }
  chunkedRocks(walls, wallMat, group);
  group.add(rocks(small, wallMat));
  const pools = []; // light on the floor, filled in as things are placed
  // glowing crystals: two clusters against the wall of every chamber (blue and violet); their light is the bloom and a
  // pool
  const cry = [];
  const cols = [];
  D.rooms.forEach((r, index) => {
    for (let k = 0; k < 2; k++) {
      const a = index * 2.3 + k * 2.9;
      const d = r.r * 0.86;
      const cx = r.x + Math.cos(a) * d;
      const cz = r.z + Math.sin(a) * d;
      if (!inCave(cx, cz, 0.2)) continue;
      const col = (index + k) % 2 ? 0xb07aff : 0x6ad0ff;
      pools.push({ x: cx, z: cz, r: 3.2, col: new THREE.Color(col).multiplyScalar(0.2).toArray(), flick: 0 });
      lightSrc.push({ x: cx, y: 1.2, z: cz, col, i: 4.5, dist: 10, flick: 0 });
      for (let n = 0; n < 5; n++) {
        cry.push({
          x: cx + R(-0.6, 0.6),
          z: cz + R(-0.6, 0.6),
          s: R(0.4, 1.1),
          rx: R(-0.5, 0.5),
          ry: R(0, TAU),
          rz: R(-0.5, 0.5),
        });
        cols.push(col);
      }
    }
  });
  {
    const material = new THREE.MeshBasicMaterial({ color: 0xffffff }); // dim at the foot, blazing at the tip
    material.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vH;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vH = position.y;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vH;')
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\n  diffuseColor.rgb *= 0.35 + 1.1 * smoothstep(0.0, 1.4, vH);',
        );
    };
    material.customProgramCacheKey = () => 'caveCrystal';
    const m = many(
      new THREE.OctahedronGeometry(0.5, 0).scale(0.35, 1.6, 0.35).translate(0, 0.6, 0),
      material,
      cry,
      false,
    );
    const colour = new THREE.Color();
    cols.forEach((col, index) => m.setColorAt(index, colour.set(col).multiplyScalar(1.5)));
    group.add(m);
  }
  const fire = (x, z, y, rate, scale, pool = 5.5, light = 7) => {
    out.emitters.push({ type: 'fire', zone: Z, pos: new THREE.Vector3(x, y, z), rate, scale });
    pools.push({ x, z, r: pool, col: [0.3, 0.14, 0.04], flick: 1 });
    if (light) {
      lightSrc.push({ x, y: y + 0.3, z, col: 0xff9348, i: light * 1.4, dist: pool * 2.9, flick: 1 });
    }
  };
  for (const [x, z] of torches) {
    fire(x, z, 1.65, 22, 0.5, 4.8);
  }
  group.add(
    many(
      new THREE.CylinderGeometry(0.05, 0.07, 1.6, 6).translate(0, 0.8, 0),
      new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.9 }),
      torches.map(([x, z]) => ({ x, z })),
    ),
  );
  // collected, then drawn as one instanced mesh each
  const props = { wood: [], stone: [], bone: [], skull: [], cloth: [] };
  // cut stone (altar, coffins, plinths): the crypt's blocks in Dark fantasy, else the scanned rock
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4a3220, roughness: 0.85 });
  const stoneMat = DT.crypt ? cutStoneMat(0x6a6058, DT.crypt) : scanRockMat(0x6a6058, P.rockP, 'b');
  // ---- the shrine: the cultists' altar with candles and a purple rune on the floor (red rings mean the boss is about
  // to hit)
  const sh = room('shrine');
  if (sh) {
    props.stone.push({ x: sh.x + 2, y: 0.45, z: sh.z - 4, sx: 2.2, sy: 0.9, sz: 1.1 });
    for (let index = 0; index < 5; index++) {
      out.emitters.push({
        type: 'fire',
        zone: Z,
        pos: new THREE.Vector3(sh.x + 1.2 + index * 0.4, 1.0, sh.z - 4 + R(-0.3, 0.3)),
        rate: 6,
        scale: 0.18,
      });
    }
    pools.push({ x: sh.x + 2, z: sh.z - 4, r: 3.5, col: [0.24, 0.12, 0.035], flick: 1 });
    lightSrc.push({ x: sh.x + 2, y: 1.4, z: sh.z - 4, col: 0xffa060, i: 5, dist: 9, flick: 1 });
    const rune = new THREE.Mesh(
      new THREE.RingGeometry(2.2, 2.45, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0x7a3aa8).multiplyScalar(1.2),
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      }),
    );
    rune.position.set(sh.x, 0.05, sh.z);
    group.add(rune);
  }
  // ---- the catacomb: stone coffins along the wall, skulls and bones
  const ca = room('catacomb');
  if (ca) {
    for (let index = 0; index < 6; index++) {
      const a = (index / 6) * TAU + 0.3;
      const x = ca.x + Math.cos(a) * ca.r * 0.78;
      const z = ca.z + Math.sin(a) * ca.r * 0.78;
      props.stone.push({ x, y: 0.35, z, sx: 0.9, sy: 0.7, sz: 2.1, ry: -a + Math.PI / 2 });
    }
  }
  if (ca) {
    for (let index = 0; index < 26; index++) {
      const a = R(0, TAU);
      const d = R(1, ca.r * 0.8);
      props.skull.push({ x: ca.x + Math.cos(a) * d, y: 0.1, z: ca.z + Math.sin(a) * d, s: R(0.8, 1.1), ry: R(0, TAU) });
    }
  }
  // cobwebs in the catacomb and the ossuary: against the wall all round, none across a tunnel's mouth
  if (THEME.id === 'dark') {
    const webs = [];
    for (const r of [ca, room('ossuary')]) {
      if (r) {
        for (let index = 0, n = 0; index < 40 && n < 9; index++) {
          const a = R(0, TAU);
          const d = r.r * 0.9;
          const x = r.x + Math.cos(a) * d;
          const z = r.z + Math.sin(a) * d;
          // on open floor, the wall just behind (not a tunnel)
          if (!inCave(x, z, 0.2) || inCave(r.x + Math.cos(a) * (r.r + 1.6), r.z + Math.sin(a) * (r.r + 1.6), 0)) {
            continue;
          }
          const s = R(1.1, 1.8);
          webs.push({
            x,
            y: R(1.0, 1.6),
            z,
            sx: s,
            sy: s * R(0.8, 1.1),
            sz: s,
            ry: Math.atan2(r.x - x, r.z - z) + R(-0.3, 0.3),
          });
          n++;
        }
      }
    }
    if (webs.length) {
      group.add(
        many(
          WEB,
          new THREE.MeshLambertMaterial({
            color: 0xd0ccc0,
            emissive: 0x1c1b18,
            alphaMap: webTexture(),
            transparent: true,
            opacity: 0.7,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
          webs,
          false,
        ),
      );
    }
  }
  // ---- the mine: rails through it and the tunnels either side, timber props on the walls, a cart, lanterns
  const mi = room('mine');
  const rail = [];
  const railPath = !mi
    ? []
    : D.tunnels.filter(
        tunnel =>
          Math.hypot(tunnel.x1 - mi.x, tunnel.z1 - mi.z) < mi.r + 3 ||
          Math.hypot(tunnel.x2 - mi.x, tunnel.z2 - mi.z) < mi.r + 3,
      ); // the tunnels either side of the mine
  for (const t of railPath) {
    const dx = t.x2 - t.x1;
    const dz = t.z2 - t.z1;
    const distance = Math.hypot(dx, dz);
    const ux = dx / distance;
    const uz = dz / distance;
    // sleepers
    for (let k = 0; k <= distance; k += 0.9) {
      const x = t.x1 + ux * k;
      const z = t.z1 + uz * k;
      props.wood.push({ x, y: 0.03, z, sx: 1.3, sy: 0.06, sz: 0.2, ry: Math.atan2(ux, uz) + Math.PI / 2 });
    }
    for (const s of [-0.45, 0.45]) {
      rail.push({
        x: (t.x1 + t.x2) / 2 - uz * s,
        y: 0.08,
        z: (t.z1 + t.z2) / 2 + ux * s,
        sx: 0.06,
        sy: 0.05,
        sz: distance,
        ry: Math.atan2(ux, uz),
      });
    }
    // props
    for (let k = 1.5; k < distance - 1; k += 3.2) {
      for (const s of [-1, 1]) {
        const off = (t.w / 2 - 0.2) * s;
        props.wood.push({
          x: t.x1 + ux * k - uz * off,
          y: 1.2,
          z: t.z1 + uz * k + ux * off,
          sx: 0.22,
          sy: 2.4,
          sz: 0.22,
        });
      }
    }
  }
  group.add(
    many(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x6a6460, roughness: 0.4, metalness: 0.8 }),
      rail,
      false,
    ),
  );
  // the game's own props (already loaded with it; propInstance clones share their shapes and materials), where they fit
  const prop = (type, x, z, ry = R(0, TAU), s = 1) => {
    const object = propInstance(type, x, z, ry, s);
    if (object) {
      object.traverse(part => {
        if (part.isMesh) {
          part.castShadow = false;
          part.receiveShadow = true;
        }
      });
      group.add(object);
    }
    return !!object;
  };
  // the cart
  if (mi && !prop('cart', mi.x + 2, mi.z - 1, 0.4, 0.9)) {
    props.wood.push({ x: mi.x + 2, y: 0.55, z: mi.z - 1, sx: 1.2, sy: 0.8, sz: 1.8, ry: 0.4 });
  }
  if (mi) {
    for (const [a, t] of [
      [1.6, 'crate'],
      [1.85, 'crate'],
      [3.4, 'barrel'],
      [3.6, 'barrel'],
      [5.4, 'crate'],
    ]) {
      prop(t, mi.x + Math.cos(a) * mi.r * 0.72, mi.z + Math.sin(a) * mi.r * 0.72);
    }
  }
  {
    const dn = room('den');
    if (dn) {
      prop('deer_carcass', dn.x - 2, dn.z + 2.5, 0.8);
      prop('deer_carcass', dn.x + 3.5, dn.z - 2, 2.6, 0.9);
    }
  }
  {
    const ns = room('nest');
    if (ns) prop('deer_carcass', ns.x + 1.5, ns.z - 2, 4.1, 0.85);
  }
  if (mi) {
    for (const a of [0.8, 2.6, 4.4]) {
      fire(mi.x + Math.cos(a) * mi.r * 0.8, mi.z + Math.sin(a) * mi.r * 0.8, 1.4, 10, 0.3, 3.5, 4);
    }
  }
  // ---- the lake: a flooded chamber you wade through
  const lk = room('lake');
  if (lk) {
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(lk.r * 0.85, 48).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: 0x0c2228,
        roughness: 0.1,
        metalness: 0.3,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      }),
    ); // dark, glossy still water
    water.position.set(lk.x, 0.06, lk.z);
    water.renderOrder = 1;
    group.add(water);
    for (let index = 0; index < 8; index++) {
      const a = R(0, TAU);
      const d = R(2, lk.r * 0.7);
      props.stone.push({
        x: lk.x + Math.cos(a) * d,
        y: 0.1,
        z: lk.z + Math.sin(a) * d,
        sx: R(0.4, 0.8),
        sy: R(0.3, 0.6),
        sz: R(0.4, 0.8),
        ry: R(0, TAU),
      });
    }
  }
  // ---- the grotto: glowing mushrooms in clumps, and drifting spores
  const gr = room('grotto');
  const stems = [];
  const caps = [];
  if (gr) {
    for (let c = 0; c < 9; c++) {
      const a = R(0, TAU);
      const d = R(gr.r * 0.4, gr.r * 0.9);
      const cx = gr.x + Math.cos(a) * d;
      const cz = gr.z + Math.sin(a) * d;
      if (!inCave(cx, cz, 0.4)) continue;
      pools.push({ x: cx, z: cz, r: 2.6, col: [0.04, 0.18, 0.15], flick: 0 });
      if (c % 2 === 0) {
        lightSrc.push({ x: cx, y: 0.9, z: cz, col: 0x3ae0b8, i: 2.6, dist: 7, flick: 0 });
      }
      for (let n = 0; n < 6; n++) {
        const x = cx + R(-0.7, 0.7);
        const z = cz + R(-0.7, 0.7);
        const h = R(0.25, 0.9);
        stems.push({ x, z, sx: 0.06 + h * 0.06, sy: h, sz: 0.06 + h * 0.06 });
        caps.push({ x, y: h, z, sx: 0.18 + h * 0.3, sy: 0.12 + h * 0.12, sz: 0.18 + h * 0.3 });
      }
    }
  }
  group.add(
    many(
      new THREE.CylinderGeometry(1, 1.2, 1, 6).translate(0, 0.5, 0),
      new THREE.MeshStandardMaterial({ color: 0xc8c0b0, roughness: 0.8 }),
      stems,
      false,
    ),
  );
  group.add(
    many(
      new THREE.SphereGeometry(1, 10, 6, 0, TAU, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0x2aa890).multiplyScalar(0.85) }),
      caps,
      false,
    ),
  );
  if (gr) {
    out.emitters.push({ type: 'wisps', zone: Z, pos: new THREE.Vector3(gr.x, 0, gr.z), rate: 3 });
  }
  // ---- the forge: the cultists' fire pit ringed with stones, anvils, banners on the walls
  const fo = room('forge');
  if (fo) {
    {
      // the pit's ring of stones
      const ring = [];
      for (let index = 0; index < 12; index++) {
        const a = (index / 12) * TAU + R(-0.08, 0.08);
        ring.push({
          x: fo.x + Math.cos(a) * 1.65,
          y: 0.18,
          z: fo.z + Math.sin(a) * 1.65,
          sx: R(0.32, 0.42),
          sy: R(0.24, 0.34),
          sz: R(0.3, 0.4),
          ry: R(0, TAU),
        });
      }
      group.add(rocks(ring, scanRockMat(0x4a4038, P.rockP, 'w')));
    }
    for (let index = 0; index < 3; index++) {
      out.emitters.push({
        type: 'fire',
        zone: Z,
        pos: new THREE.Vector3(fo.x + R(-0.4, 0.4), 0.25, fo.z + R(-0.4, 0.4)),
        rate: 30,
        scale: 1.0,
      });
    }
    pools.push({ x: fo.x, z: fo.z, r: 8, col: [0.42, 0.17, 0.04], flick: 1 });
    lightSrc.push({ x: fo.x, y: 1.4, z: fo.z, col: 0xff7a2a, i: 10, dist: 15, flick: 1 });
    out.emitters.push({ type: 'ember', zone: Z, pos: new THREE.Vector3(fo.x, 0.6, fo.z), rate: 7 });
    // anvils
    for (const a of [1.2, 3.9]) {
      if (!prop('anvil', fo.x + Math.cos(a) * 5, fo.z + Math.sin(a) * 5, a)) {
        props.stone.push({
          x: fo.x + Math.cos(a) * 5,
          y: 0.45,
          z: fo.z + Math.sin(a) * 5,
          sx: 0.6,
          sy: 0.9,
          sz: 1.2,
          ry: a,
        });
      }
    }
    for (const [a, t] of [
      [2.4, 'barrel'],
      [2.6, 'barrel'],
      [5.2, 'crate'],
      [5.5, 'barrel'],
    ]) {
      prop(t, fo.x + Math.cos(a) * fo.r * 0.78, fo.z + Math.sin(a) * fo.r * 0.78);
    }
  }
  for (const [rid, n] of [
    ['forge', 4],
    ['shrine', 3],
    ['hall', 2],
    ['gate', 2],
  ]) {
    // banners hung on the walls
    const r = room(rid);
    if (!r) continue;
    for (let index = 0; index < n; index++) {
      const a = (index / n) * TAU + 0.6;
      const x = r.x + Math.cos(a) * (r.r - 0.55);
      const z = r.z + Math.sin(a) * (r.r - 0.55);
      if (!inCave(x, z, 0.1)) continue;
      props.cloth.push({ x, y: 1.5, z, sx: 0.9, sy: 2.2, sz: 0.04, ry: -a + Math.PI / 2 });
    }
  }
  // ---- the throne: braziers round the arena, a gilded circle, the throne of rock and bones
  const th = room('throne');
  if (th) {
    for (let index = 0; index < 6; index++) {
      const a = (index / 6) * TAU + 0.5;
      const x = th.x + Math.cos(a) * th.r * 0.82;
      const z = th.z + Math.sin(a) * th.r * 0.82;
      props.stone.push({ x, y: 0.5, z, sx: 0.5, sy: 1.0, sz: 0.5 });
      fire(x, z, 1.15, 26, 0.65, 6.5, 9);
      out.emitters.push({ type: 'ember', zone: Z, pos: new THREE.Vector3(x, 1.2, z), rate: 1.5 });
    }
    for (const r of [th.r * 0.55, th.r * 0.6]) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.08, r, 64).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(0xb08a3a).multiplyScalar(1.1),
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        }),
      );
      ring.position.set(th.x, 0.05, th.z);
      group.add(ring);
    }
    const thr = [];
    for (let index = 0; index < 7; index++) {
      const a = -0.9 + index * 0.3;
      thr.push({
        x: th.x + 9.5 + Math.cos(a) * 1.6,
        y: R(0.8, 1.6),
        z: th.z + Math.sin(a) * 2.4,
        sx: R(0.9, 1.3),
        sy: R(1.6, 2.6),
        sz: R(0.8, 1.1),
        ry: R(0, TAU),
      });
    }
    group.add(rocks(thr, caveRockMat(0x4a4038)));
  }
  // ---- statues (Poly Haven scans, CC0): veiled, chained gothic statues on low plinths
  // either side of the shrine's altar and of the Hollow King's throne, marble busts on tall plinths between the
  // catacomb's coffins and round the ossuary. Dark fantasy only (MODELS.ph is loaded there); matte like the rest of the
  // cave, one instanced mesh per scan
  // (a scan's front is +z)
  const statues = [];
  const busts = [];
  const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  if (MODELS.ph.gothic_statue) {
    if (sh) {
      for (const s of [-1, 1]) {
        const x = sh.x + 2 + s * 2.7;
        const z = sh.z - 5;
        if (inCave(x, z, 0.8)) statues.push({ x, z, ry: face(x, z, sh.x, sh.z + 4) });
      }
    }
    if (th) {
      for (const s of [-1, 1]) {
        const x = th.x + 8.5;
        const z = th.z + s * 5.2;
        if (inCave(x, z, 0.8)) statues.push({ x, z, ry: face(x, z, th.x, th.z) });
      }
    }
  }
  if (MODELS.ph.marble_bust_01) {
    for (const rid of ['catacomb', 'ossuary']) {
      const r = room(rid);
      if (!r) continue;
      for (let index = 0; index < 3; index++) {
        const a = 0.82 + (index / 3) * TAU;
        const x = r.x + Math.cos(a) * r.r * 0.7;
        const z = r.z + Math.sin(a) * r.r * 0.7;
        if (inCave(x, z, 0.4)) busts.push({ x, z, ry: face(x, z, r.x, r.z) });
      }
    }
  }
  const scan = (id, list, y, s, tint) => {
    for (const p of MODELS.ph[id] || []) {
      const material = new THREE.MeshLambertMaterial({
        map: p.mat.map,
        normalMap: p.mat.normalMap,
        color: tint,
        emissive: 0x1a1610,
      }); // (a faint glow so the pale stone reads in the dark)
      group.add(
        many(
          p.geo,
          material,
          list.map(q => ({ x: q.x, y, z: q.z, ry: q.ry, s })),
        ),
      );
    }
  };
  for (const statue of statues) {
    props.stone.push({ x: statue.x, y: 0.3, z: statue.z, sx: 1.9, sy: 0.6, sz: 1.9, ry: statue.ry });
  }
  for (const bust of busts) {
    props.stone.push({ x: bust.x, y: 0.55, z: bust.z, sx: 0.75, sy: 1.1, sz: 0.75, ry: bust.ry });
  }
  if (statues.length) scan('gothic_statue', statues, 0.6, 1.6, 0xd8d0c4);
  if (busts.length) scan('marble_bust_01', busts, 1.1, 2.4, 0xd8d0c4);
  for (const rid of ['throne', 'ossuary', 'catacomb', 'den']) {
    const r = room(rid);
    if (!r) continue;
    const n = rid === 'throne' ? 50 : 18;
    for (let index = 0; index < n; index++) {
      const a = R(0, TAU);
      const d = R(1.5, r.r * 0.88);
      props.bone.push({ x: r.x + Math.cos(a) * d, y: 0.04, z: r.z + Math.sin(a) * d, s: R(0.7, 1.4), ry: R(0, TAU) });
    }
  }
  // draw the collected props, one instanced mesh each
  group.add(many(new THREE.BoxGeometry(1, 1, 1), woodMat, props.wood));
  group.add(many(new THREE.BoxGeometry(1, 1, 1), stoneMat, props.stone));
  if (THEME.id === 'dark') {
    group.add(many(BONE, boneMat(0x8a8272, 0.85, false), props.bone, false));
    group.add(many(SKULL, boneMat(0x9c9482, 0.8, true), props.skull, false));
  } else {
    group.add(
      many(
        new THREE.CylinderGeometry(0.035, 0.03, 0.55, 5).rotateZ(Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x8a8272, roughness: 0.85 }),
        props.bone,
        false,
      ),
    ); // old, dirty bone (was near white, stark in the dark)
    group.add(
      many(
        new THREE.SphereGeometry(0.13, 8, 6).scale(1, 0.85, 1.15),
        new THREE.MeshStandardMaterial({ color: 0x9c9482, roughness: 0.8 }),
        props.skull,
        false,
      ),
    );
  }
  group.add(
    many(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshStandardMaterial({ color: 0x5a1418, roughness: 0.9, side: THREE.DoubleSide }),
      props.cloth,
      false,
    ),
  );
  // the way out: daylight falling in at the mouth
  const exit = D.exit;
  pools.push({ x: exit.x + 1, z: exit.z, r: 5, col: [0.3, 0.29, 0.24], flick: 0 });
  lightSrc.push({ x: exit.x + 1.5, y: 3, z: exit.z, col: 0xe6ecff, i: 7, dist: 14, flick: 0 });
  // shafts of pale light through cracks in the ceiling, with dust drifting in them, in the bigger open chambers
  const shaftList = [];
  for (const rid of ['hall', 'crossing', 'gallery', 'hub', 'pool', 'ossuary']) {
    const r = room(rid);
    if (!r) continue;
    const x = r.x + R(-0.3, 0.3) * r.r;
    const z = r.z + R(-0.3, 0.3) * r.r;
    const rr = R(1.0, 1.4);
    shaftList.push({ x, z, r: rr });
    pools.push({ x, z, r: rr * 1.9, col: [0.1, 0.12, 0.15], flick: 0 });
    lightSrc.push({ x, y: 4, z, col: 0xc4d4ff, i: 6, dist: 13, flick: 0 });
    out.emitters.push({ type: 'motes', zone: Z, pos: new THREE.Vector3(x, 0, z), rate: 2.2, r: rr });
  }
  {
    const m = shafts(shaftList, uTime);
    if (m) group.add(m);
  }

  // (the real lights do most of it now)
  for (const pool of pools) {
    pool.col = pool.col.map(v => v * 0.55);
  }
  // Dark fantasy: the tunnels between the lit chambers were black in the middle. Faint cold pools down each one's
  // middle, a pool every 3.5 m (added to the floor's light pools: no lights, no new draw call)
  if (THEME.id === 'dark') {
    for (const tunnel of D.tunnels) {
      const distance = Math.hypot(tunnel.x2 - tunnel.x1, tunnel.z2 - tunnel.z1);
      const n = Math.max(1, Math.round(distance / 3.5));
      for (let index = 0; index < n; index++) {
        const k = (index + 0.5) / n;
        pools.push({
          x: tunnel.x1 + (tunnel.x2 - tunnel.x1) * k,
          z: tunnel.z1 + (tunnel.z2 - tunnel.z1) * k,
          r: tunnel.w * 0.95,
          col: [0.017, 0.019, 0.024],
          flick: 0,
        });
      }
    }
  }
  group.add(lightPools(pools, uTime));
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(1.4, 24).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0x000000, transparent: true, opacity: 0.4 }),
  );
  glow.position.set(exit.x, 0.06, exit.z);
  group.add(glow);
  const pick = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3), new THREE.MeshBasicMaterial({ visible: false }));
  pick.position.set(exit.x, 1.5, exit.z);
  group.add(pick);
  out.pickables.push({
    mesh: pick,
    kind: 'portal',
    id: `${D.key}-out`,
    label: `Leave ${D.key === 'cave' ? 'the cave' : D.name}`,
    glow,
  });
  // see-through overlays (light pools, water, rune rings, the exit's glow) must stay out of the ambient-occlusion pass,
  // or it treats them as solid floor and darkens everything round them
  group.traverse(part => {
    if (part.isMesh && part.material?.transparent) (out.noAO ||= []).push(part);
  });
  // src/game/frame.js calls it every frame while you're in here, with the camera's focus
  group.userData.tick = caveLights(group, lightSrc);
  group.visible = false;
  return group;
}
