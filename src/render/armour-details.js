import * as THREE from 'three';

const geometries = new Map();
const metals = [0xb48b5a, 0xc6d4d8, 0xfac363, 0xffae53];
const leathers = [0x543421, 0x463024, 0x384c36, 0x253e4a, 0x283135];
const steels = [0x4c443b, 0x535963, 0x48586a, 0x49383a, 0x343d50];

let grain;

function surfaceGrain() {
  if (grain) return grain;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  let seed = 23;
  for (let offset = 0; offset < data.length; offset += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const value = 175 + (seed >>> 24) * 0.31;
    data.fill(value, offset, offset + 3);
    data[offset + 3] = 255;
  }
  grain = new THREE.DataTexture(data, size, size);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.generateMipmaps = true;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.magFilter = THREE.LinearFilter;
  grain.needsUpdate = true;
  return grain;
}

function createBuilder() {
  const positions = [];
  const colors = [];
  const coordinates = [];
  const indices = [];
  const color = new THREE.Color();

  function vertex(point, tint, shade) {
    positions.push(...point);
    coordinates.push(point[0] * 4 + point[2] * 2, point[1] * 4 + point[2]);
    color.setHex(tint).multiplyScalar(shade);
    colors.push(color.r, color.g, color.b);
  }

  function shell(rows, tint, arc = Math.PI, offset = 0) {
    const segments = Math.ceil((16 * arc) / Math.PI);
    let previous;
    for (const [height, width, depth, peak = 0, shade = 1] of rows) {
      const start = positions.length / 3;
      for (let step = 0; step <= segments; step++) {
        const angle = arc * ((2 * step) / segments - 1);
        const ridge = Math.max(0, 1 - Math.abs(angle) * 0.92);
        vertex([width * Math.sin(angle), height + peak * ridge, offset + depth * Math.cos(angle)], tint, shade);
        if (!step || previous === undefined) continue;
        const upper = previous + step;
        const lower = start + step;
        indices.push(upper - 1, lower - 1, upper, upper, lower - 1, lower);
      }
      previous = start;
    }
  }

  function facet(tip, left, bottom, right, center, tint) {
    const corners = [tip, left, bottom, right];
    const shades = [1.45, 0.7, 0.52, 1];
    corners.forEach((corner, index) => {
      const start = positions.length / 3;
      vertex(corner, tint, shades[index]);
      vertex(corners[(index + 1) % 4], tint, shades[index]);
      vertex(center, tint, shades[index] * 1.3);
      indices.push(start, start + 1, start + 2);
    });
  }

  function build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(coordinates, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  return { shell, facet, build };
}

function openHelm(model, look) {
  const { rank, metal, base } = look;
  const crest = 0.134 + rank * 0.006;
  model.shell(
    [
      [crest, 0, 0],
      [0.119, 0.061, 0.071],
      [0.084, 0.094, 0.104],
      [0.036, 0.105, 0.119, 0.032],
      [0.013, 0.106, 0.121, 0.041, 0.6],
      [0.013, 0.078, 0.084, 0.041, 0.35],
    ],
    base,
  );
  model.shell(
    [
      [0.034, 0.107, 0.122, 0.034],
      [0.024, 0.109, 0.124, 0.038, 1.25],
      [0.014, 0.108, 0.123, 0.024, 0.58],
    ],
    metal,
  );
  if (!rank) return;
  for (const side of [-1, 1]) {
    const edge = side * 0.102;
    model.facet(
      [edge, 0.043, 0],
      [edge, 0.012, -0.057],
      [edge, -0.026 - rank * 0.011, 0.014],
      [side * 0.092, 0.012, 0.058],
      [side * 0.113, 0.001, 0.022],
      base,
    );
    if (rank < 3) continue;
    model.facet(
      [side * 0.113, 0.087, -0.066],
      [edge, 0.017, 0.045],
      [edge, -0.017, 0.034],
      [side * 0.115, 0.024, -0.032],
      [side * 0.12, 0.036, 0.007],
      metal,
    );
  }
  if (rank >= 2) {
    model.facet(
      [0, 0.11, 0.091],
      [-0.018, 0.075, 0.116],
      [0, 0.054, 0.126],
      [0.018, 0.075, 0.116],
      [0, 0.078, 0.127],
      metal,
    );
  }
  if (rank === 4) {
    model.facet(
      [0, 0.194, 0.046],
      [-0.015, 0.143, 0.017],
      [0, 0.101, -0.144],
      [0.015, 0.143, 0.017],
      [0, 0.186, -0.064],
      0x9f3423,
    );
  }
}

function crown(model, look) {
  if (!look.archer) return openHelm(model, look);
  const { metal, base, rank } = look;
  const width = 0.105;
  for (const side of [-1, 1]) {
    const edge = width * side;
    const count = rank;
    for (let blade = 0; blade < count; blade++) {
      const height = 0.055 + rank * 0.023 - blade * 0.026;
      const reach = edge + side * (0.025 + blade * 0.009);
      const front = 0.056 - blade * 0.016;
      model.facet(
        [reach, height, -0.138],
        [edge - side * 0.012, 0.069, front],
        [edge, 0.002, front],
        [edge + side * 0.035, 0.07 - blade * 0.02, -0.01],
        [edge + side * 0.021, 0.081, front - 0.024],
        blade % 2 ? base : metal,
      );
    }
  }
}

function shoulder(model, look) {
  const { archer, metal, rank, base } = look;
  const size = (archer ? 0.081 : 0.095) + 0.006 * rank;
  const layers = archer ? Math.ceil(rank / 2) : rank;
  for (let layer = layers - 1; layer >= 0; layer--) {
    const top = -0.036 * layer;
    const radius = size - 0.006 * layer;
    const point = archer ? -0.032 : -0.012;
    model.shell(
      [
        [top + 0.085, 0, 0],
        [top + 0.067, radius * 0.67, radius * 0.67],
        [top + 0.028, radius, radius],
        [top - 0.017, radius * 1.04, radius, point, 0.68],
      ],
      base,
    );
    model.shell(
      [
        [top - 0.01, radius * 1.05, radius * 1.015, point],
        [top - 0.021, radius * 1.05, radius * 1.015, point, 0.65],
        [top - 0.025, radius * 0.86, radius * 0.86, point, 0.3],
      ],
      metal,
    );
  }
}

function guard(model, look, boots) {
  const { archer, metal, base, rank } = look;
  let radius;
  if (boots) {
    if (archer) {
      radius = 0.066;
    } else {
      radius = 0.057;
    }
  } else {
    radius = 0.047;
  }
  const top = boots ? -0.187 + rank * 0.034 : -0.173 + rank * 0.028;
  const bottom = boots ? -0.36 : -0.251;
  const peak = (archer ? 0.008 : 0.011) * rank;
  const arc = archer ? 1.46 : 2.05;
  model.shell(
    [
      [top, radius * 0.6, radius * 0.6, peak, 0.4],
      [top, radius, radius, peak],
      [top - 0.04, radius * 1.03, radius, peak * 0.5],
      [bottom, radius * 0.74, radius * 0.83, -0.012, 0.55],
      [bottom, radius * 0.55, radius * 0.55, -0.012, 0.3],
    ],
    base,
    arc,
  );
  model.shell(
    [
      [top + 0.003, radius, radius, peak],
      [top - 0.011, radius * 1.04, radius * 1.03, peak, 0.7],
    ],
    metal,
    arc,
  );
  if (rank < 2) return;
  const middle = top - 0.03;
  model.facet(
    [0, top + peak, radius],
    [-0.022, middle, radius],
    [0, bottom, radius * 0.89],
    [0.022, middle, radius],
    [0, middle, radius + 0.012],
    metal,
  );
  if (rank > 2) {
    const cuff = radius * 0.83;
    model.shell(
      [
        [bottom + 0.025, cuff, cuff * 1.07],
        [bottom + 0.012, cuff, cuff * 1.07, 0, 0.6],
      ],
      metal,
    );
  }
}

function breastplate(model, look) {
  const { archer, metal, base, rank } = look;
  const layers = archer ? 1 : rank - 1;
  for (let layer = layers - 1; layer >= 0; layer--) {
    const height = 0.464 - layer * 0.072;
    const width = 0.181 - layer * 0.008;
    const depth = 0.157 - layer * 0.007;
    const length = layer ? 0.099 : 0.135;
    model.shell(
      [
        [height, width * 0.84, depth * 0.74, -0.025],
        [height - length * 0.56, width, depth],
        [height - length, width * 0.96, depth * 0.96, -0.045, 0.55],
      ],
      base,
      1.32,
    );
    model.shell(
      [
        [height - length + 0.008, width * 0.98, depth, -0.045],
        [height - length, width * 0.97, depth * 0.99, -0.045, 0.54],
      ],
      metal,
      1.32,
    );
  }
  for (const side of [-1, 1]) {
    const span = side * 0.125;
    model.facet(
      [span, 0.423, 0.115],
      [span * 0.54, 0.391, 0.15],
      [0, 0.347, 0.158],
      [span * 0.56, 0.372, 0.152],
      [span * 0.54, 0.382, 0.156],
      metal,
    );
  }
  model.facet(
    [0, 0.444, 0.149],
    [-0.032, 0.381, 0.158],
    [0, 0.301, 0.157],
    [0.032, 0.381, 0.158],
    [0, 0.381, 0.174],
    metal,
  );
}

function geometryFor(slot, look) {
  const key = [slot, look.archer, look.tier, look.rarity].join(':');
  if (geometries.has(key)) return geometries.get(key);
  const model = createBuilder();
  if (slot === 'helmet') {
    crown(model, look);
  } else if (slot === 'chest') {
    breastplate(model, look);
  } else if (slot === 'body') shoulder(model, look);
  else guard(model, look, slot === 'boots');
  const geometry = model.build();
  geometries.set(key, geometry);
  return geometry;
}

export function removeArmour(objects, materials) {
  for (const mesh of objects ?? []) {
    mesh.removeFromParent();
    const index = materials.indexOf(mesh.material);
    if (index >= 0) materials.splice(index, 1);
    mesh.material.dispose();
    mesh.skeleton?.dispose();
  }
}

export function attachArmourDetails(fit, slot, code, archer, objects, materials) {
  if (slot === 'legs') return;
  const tier = Math.floor((code - 1) / 4);
  const rarity = (code - 1) % 4;
  const rank = Math.max(tier, rarity);
  if (!rank && (archer || slot !== 'helmet')) return;
  const base = (archer ? leathers : steels)[tier];
  const look = { archer, tier, rank, rarity, base, metal: metals[rarity] };
  const joint = { body: 'sh', gloves: 'el', boots: 'knee' }[slot];
  const mounts = slot === 'helmet' ? [fit.head] : [fit.joints[joint + '_n'], fit.joints[joint + '_p']];
  if (slot === 'body' && rank >= 2) mounts.push(fit.torso);
  for (const mount of mounts) {
    const geometry = geometryFor(mount === fit.torso ? 'chest' : slot, look);
    const material = new THREE.MeshStandardMaterial({
      map: surfaceGrain(),
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: archer ? 0.72 : 0.58,
      metalness: archer ? 0.08 : 0.18,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'armourDetail_' + slot;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mount.add(mesh);
    objects.push(mesh);
    materials.push(material);
  }
}
