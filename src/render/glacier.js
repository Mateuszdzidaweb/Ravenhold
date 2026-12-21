// Frostfang Glacier (shared/glacier.js), as seen: the ice cave in the side of Frostfang Ridge on the main map, and the
// glacier itself: snowy ledges between dark snow-capped cliffs and misty chasms, frosted dead pines, cold blue dusk and
// snow falling. Built like the Hollow Deep (src/render/cave.js, PERFORMANCE.md): the land is one height-mapped mesh
// with the floor texture on the paths, rocks, shards and pines are instanced in 40 m chunks, the rest a few instanced
// meshes; glowing crystals and the light under them are emissive materials and one additive mesh; its one real light is
// the campfire at the Ice Gate.
// It builds any dungeon with the 'ice' theme (shared/maps/dungeons.json): the
// glacier's own places (the lake, the crevasse, the falls, the shrine, the Colossus's hall...) are furnished where a
// dungeon has them, and the objectives (braziers, gates) where it lists them. The inside is in
// src/render/dungeons/glacier-interior.js, loaded when someone first goes in; this file keeps the mouth and the shared
// pieces.
import * as THREE from 'three';
import { GLACIER } from '../../shared/glacier.js';
import { many, TRI_RELIEF, reliefNormal } from './cave.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const R = (a, b) => a + Math.random() * (b - a);
export const TAU = Math.PI * 2;
export const placeIn = G => id =>
  G.rooms.find(r => r.id === id) || (G.polys || []).find(polygon => polygon.id === id) || null;
export const BOX = new THREE.BoxGeometry(1, 1, 1);

// a long faceted ice shard (an octahedron drawn out), and a lumpy rock
export const SHARD = (() => {
  const geometry = new THREE.OctahedronGeometry(0.5, 0);
  geometry.scale(0.55, 1.8, 0.5);
  geometry.translate(0, 0.9, 0);
  return geometry;
})();

export const ROCK = (() => {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const positions = geometry.attributes.position;
  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index);
    const y = positions.getY(index);
    const z = positions.getZ(index);
    const k = 1 + Math.sin(x * 3.1 + z * 2.3) * 0.12 + Math.cos(y * 4.2 + x * 1.7) * 0.1;
    positions.setXYZ(index, x * k, y * k, z * k);
  }
  geometry.computeVertexNormals();
  return geometry;
})();

// the same rock with snow lying on its upper faces (vertex colours; instances only turn about the vertical, so up stays
// up)
export const SNOWROCK = (() => {
  const geometry = ROCK.clone().toNonIndexed();
  geometry.computeVertexNormals();
  const normal = geometry.attributes.normal;
  const positions = geometry.attributes.position;
  const col = [];
  for (let index = 0; index < normal.count; index++) {
    const k = THREE.MathUtils.smoothstep(
      normal.getY(index) + Math.sin(positions.getX(index) * 5.3 + positions.getZ(index) * 4.1) * 0.12,
      0.6,
      0.85,
    );
    col.push(0.24 + 0.64 * k, 0.27 + 0.64 * k, 0.33 + 0.62 * k);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geometry;
})();

export const rockMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true });
const TILE_ROCK = 5.0; // the rock scan's tile, metres

// the rock scan projected from three sides, as GLSL: c = the scan's colour at world position p with world normal n
export const TRI_GLSL = `vec3 triRock(sampler2D t, vec3 p, vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; vec3 q = p / ${TILE_ROCK.toFixed(
  1,
)};
  vec3 c = texture2D(t, q.zy).rgb * w.x + texture2D(t, q.xz).rgb * w.y + texture2D(t, q.xy).rgb * w.z; return mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 0.15) * 6.4; }`;

// snow-capped rock (the SNOWROCK shape's vertex colours say where the snow lies): the scan on the rock, the snow left
// white
// (shared by the glacier and its ice cave on the main map)
export function snowRockMat(P) {
  const material = rockMat();
  if (!P) return material;
  material.onBeforeCompile = shader => {
    // (its relief:)
    shader.uniforms.uRock = { value: P.map };
    if (P.normal) shader.uniforms.uRockN = { value: P.normal };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  { mat4 mm = modelMatrix;
  #ifdef USE_INSTANCING
    mm = mm * instanceMatrix;
  #endif
    vWp = (mm * vec4(transformed, 1.0)).xyz; vWn = normalize(mat3(mm) * objectNormal); }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D uRock; varying vec3 vWp; varying vec3 vWn;\n' +
          TRI_GLSL +
          (P.normal ? '\nuniform sampler2D uRockN;\n' + TRI_RELIEF : ''),
      )
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\n' +
          (P.normal ? reliefNormal(TILE_ROCK, 1.0, '1.0 - smoothstep(0.45, 0.8, dot(vColor.rgb, vec3(0.333)))') : ''),
      ) // (the rock, not its snow)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  { float rk = 1.0 - smoothstep(0.45, 0.8, dot(vColor.rgb, vec3(0.333))); diffuseColor.rgb *= mix(vec3(1.0), triRock(uRock, vWp, normalize(vWn)) * 1.15, rk); }`,
      );
  };
  material.customProgramCacheKey = () => 'iceRock' + (P.normal ? 'N' : '');
  return material;
}

// a dead pine, frosted: a dark trunk and whorls of drooping white-rimed branches, 1 high (scaled per tree)
export const PINE = (() => {
  const parts = [];
  const tint = (geometry, c) => {
    const count = geometry.attributes.position.count;
    geometry.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(
        Array.from({ length: count * 3 }, (_, i) => c[i % 3]),
        3,
      ),
    );
    return geometry;
  };
  parts.push(tint(new THREE.CylinderGeometry(0.006, 0.03, 1, 5).translate(0, 0.5, 0), [0.16, 0.15, 0.15]));
  let seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 8; k++) {
    const y = 0.22 + k * 0.09;
    const L = (1.02 - y) * 0.42;
    for (let j = 0; j < 3; j++) {
      const a = (j / 3 + k * 0.37 + rnd() * 0.2) * Math.PI * 2;
      const geometry = new THREE.CylinderGeometry(0.002, 0.009, L, 3);
      geometry
        .translate(0, L / 2, 0)
        .rotateZ(-(Math.PI / 2 - 0.35 - rnd() * 0.25))
        .rotateY(a)
        .translate(0, y, 0);
      parts.push(tint(geometry, k % 2 ? [0.78, 0.82, 0.88] : [0.66, 0.71, 0.78]));
    }
  }
  return mergeGeometries(
    parts.map(part => part.toNonIndexed()),
    false,
  );
})();

// smooth value noise, the same every time
export const hash = (x, z) => {
  const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
};

export function noise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  return (
    (hash(ix, iz) * (1 - u) + hash(ix + 1, iz) * u) * (1 - v) +
    (hash(ix, iz + 1) * (1 - u) + hash(ix + 1, iz + 1) * u) * v
  );
}

export const iceMat = (hex, o = {}) =>
  new THREE.MeshStandardMaterial({
    color: hex,
    roughness: 0.18,
    metalness: 0.05,
    flatShading: true,
    emissive: 0x0c2230,
    emissiveIntensity: 0.6,
    ...o,
  });

// many copies of one shape with a colour each, in 40 m chunks so off-screen ones aren't drawn
export function chunked(geo, mat, list, g, tint, shadow = true) {
  const by = new Map();
  for (const r of list) {
    const k = Math.floor(r.x / 40) + ':' + Math.floor(r.z / 40);
    (by.get(k) || by.set(k, []).get(k)).push(r);
  }
  const colour = new THREE.Color();
  for (const part of by.values()) {
    const m = many(geo, mat, part, shadow);
    if (tint) part.forEach((r, index) => m.setColorAt(index, tint(colour)));
    g.add(m);
  }
}

// ---------------------------------------------------------------- the ice cave in Frostfang Ridge (main map)
export function buildGlacierMouth(out, G = GLACIER) {
  const mouth = G.mouth;
  const group = new THREE.Group();
  group.position.set(mouth.x, 0, mouth.z);
  group.name = 'glacier-mouth';
  // a mound of snowy rock with blue ice shards bursting out of it, open to the west (towards the wilds)
  const rocks = [];
  const shards = [];
  for (let index = 0; index <= 11; index++) {
    const a = -Math.PI * 0.62 + (index / 11) * Math.PI * 1.24;
    const r = R(3.2, 4.2);
    rocks.push({
      x: Math.cos(a) * r + 1.2,
      y: R(0.7, 1.4),
      z: Math.sin(a) * r,
      sx: R(1.3, 2.0),
      sy: R(1.4, 2.6),
      sz: R(1.2, 1.8),
      ry: R(0, TAU),
    });
  }
  for (let index = 0; index < 6; index++) {
    const a = -0.7 + index * 0.28;
    rocks.push({
      x: Math.cos(a) * 2.6 + 1.2,
      y: R(3.0, 3.6),
      z: Math.sin(a) * 2.2,
      sx: R(1.1, 1.5),
      sy: R(0.9, 1.2),
      sz: R(1.0, 1.4),
      ry: R(0, TAU),
    });
  }
  for (let index = 0; index < 14; index++) {
    const a = R(-1.4, 1.4);
    const r = R(2.6, 5);
    shards.push({
      x: Math.cos(a) * r + 1.2,
      y: R(0, 0.6),
      z: Math.sin(a) * r,
      s: R(0.9, 1.9),
      rx: R(-0.5, 0.5),
      ry: R(0, TAU),
      rz: R(-0.5, 0.5),
    });
  }
  // (Dark fantasy: the wilds' rock scan under the snow, like inside)
  group.add(many(SNOWROCK, snowRockMat(out.tex?.rockP), rocks));
  group.add(many(SHARD, iceMat(0x9fd8f0), shards));
  // the way in: a deep blue opening in the mound (soft-edged, upright, facing west) under an arch of leaning ice spears
  const dark = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const x = canvas.getContext('2d');
    const radialGradient = x.createRadialGradient(32, 40, 2, 32, 40, 32);
    radialGradient.addColorStop(0, 'rgba(2,10,20,1)');
    radialGradient.addColorStop(0.6, 'rgba(8,30,48,0.95)');
    radialGradient.addColorStop(1, 'rgba(20,60,90,0)');
    x.fillStyle = radialGradient;
    x.fillRect(0, 0, 64, 64);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  })();
  const shade = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 3.6),
    new THREE.MeshBasicMaterial({ map: dark, transparent: true, depthWrite: false }),
  );
  shade.rotation.y = -Math.PI / 2;
  shade.position.set(0.2, 1.5, 0);
  group.add(shade);
  const hole = new THREE.Mesh(
    new THREE.CircleGeometry(1.9, 28).scale(1, 0.8, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: dark, transparent: true, depthWrite: false }),
  );
  hole.position.set(0.6, 0.06, 0);
  group.add(hole);
  const arch = [];
  // two rows meeting overhead
  for (const sd of [-1, 1]) {
    for (let index = 0; index < 4; index++) {
      arch.push({
        x: -0.6 + index * 0.35,
        y: 0,
        z: sd * R(1.7, 2.2),
        s: R(1.4, 1.8),
        rx: -sd * R(0.38, 0.55),
        ry: R(0, TAU),
        rz: R(-0.1, 0.1),
      });
    }
  }
  group.add(many(SHARD, iceMat(0x7fd0f2, { emissive: 0x1c6a96, emissiveIntensity: 0.9 }), arch));
  // snow lying round it, thinning out at the edge (a soft round texture, so it doesn't end in a hard white disc)
  const st = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const x = canvas.getContext('2d');
    const radialGradient = x.createRadialGradient(64, 64, 10, 64, 64, 64);
    radialGradient.addColorStop(0, 'rgba(255,255,255,0.85)');
    radialGradient.addColorStop(0.55, 'rgba(255,255,255,0.55)');
    radialGradient.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = radialGradient;
    x.fillRect(0, 0, 128, 128);
    for (let index = 0; index < 400; index++) {
      x.fillStyle = `rgba(160,180,195,${R(0.05, 0.2)})`;
      x.fillRect(R(0, 128), R(0, 128), R(1, 4), R(1, 2));
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  })();
  const snow = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: st, color: 0xb4c2cc, roughness: 0.95, transparent: true, depthWrite: false }),
  );
  snow.position.set(0.5, 0.035, 0);
  group.add(snow);
  (out.noAO ||= []).push(snow);
  // a flurry round the mouth
  out.emitters.push({ type: 'snow', zone: 'town', pos: new THREE.Vector3(mouth.x, 0, mouth.z), rate: 10, r: 9 });
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(1.6, 24).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0x9fc4dc,
      emissive: 0x000000,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    }),
  );
  glow.position.set(-1.4, 0.05, 0);
  group.add(glow);
  const pick = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.4, 4), new THREE.MeshBasicMaterial({ visible: false }));
  pick.position.set(-0.4, 1.6, 0);
  group.add(pick);
  out.pickables.push({
    mesh: pick,
    kind: 'portal',
    id: `${G.key}-in`,
    label: `Enter ${G.name} (dungeon, level ${G.minLevel}+)`,
    glow,
  });
  return group;
}

// the Crystal Matron's pillars (milestone 2): a cluster of violet crystal, glowing, on a rock; a creature on the server
// (it has life and can be shot) but drawn as a thing: this stands in for a character model (main.js makeView)
export function pillarView() {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xe6ccff,
    emissive: 0x7a3ad0,
    emissiveIntensity: 1.6,
    roughness: 0.15,
    flatShading: true,
  });
  for (const [s, x, z, rx, rz] of [
    [2.4, 0, 0, 0, 0],
    [1.5, 0.38, 0.1, 0.1, -0.35],
    [1.3, -0.34, -0.1, -0.1, 0.38],
    [1.0, 0.05, 0.38, 0.4, 0],
  ]) {
    const mesh = new THREE.Mesh(SHARD, mat);
    mesh.scale.setScalar(s);
    mesh.position.set(x, 0, z);
    mesh.rotation.set(rx, s * 2, rz);
    mesh.castShadow = true;
    root.add(mesh);
  }
  const base = new THREE.Mesh(
    SNOWROCK,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }),
  );
  base.scale.set(0.8, 0.35, 0.8);
  root.add(base);
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(2.2, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0x8a50ff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  glow.position.y = 0.05;
  root.add(glow);
  let flash = 0;
  let t = Math.random() * 9;
  return {
    root,
    mats: [mat],
    muzzle: new THREE.Object3D(),
    skinned: false,
    update(dt) {
      t += dt;
      flash = Math.max(0, flash - dt * 4);
      mat.emissiveIntensity = 1.4 + 0.35 * Math.sin(t * 2.2) + flash * 3;
    },
    hurt() {
      flash = 1;
    },
    setDead() {},
    swing() {},
    roar() {},
    shoot() {},
    play() {},
    setSit() {},
    dispose() {
      mat.dispose();
      base.material.dispose();
      glow.geometry.dispose();
      glow.material.dispose();
    },
  };
}
