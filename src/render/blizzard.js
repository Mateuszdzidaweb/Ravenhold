import * as THREE from 'three';
import { M_RANK, P_RANK } from '../../shared/skills.js';

const TURN = Math.PI * 2;
const WIND_SEGMENTS = 32;
const ICE = 0x88eaff;
const GOLD = 0xffcd71;
const SHARD = new THREE.OctahedronGeometry(0.5);
const SPARK = [0.52, 0.89, 1, 1];
const SUNLIGHT = [1, 0.76, 0.32, 1];
const FADE = [0.22, 0.56, 1, 0];

export function createBlizzard(particles, { x, z, radius, rank, duration }) {
  const isPerfect = rank >= P_RANK;
  const mastery = THREE.MathUtils.clamp((rank - M_RANK + 1) / (P_RANK - M_RANK), 0, 1);
  const style = { isPerfect, mastery, radius };
  const wind = createWind(style);
  const hail = createHail(style, particles);
  const storm = new THREE.Group();
  storm.position.set(x, 0, z);
  storm.add(wind, hail);

  storm.userData.tick = time => {
    const fadeIn = THREE.MathUtils.smoothstep(time, 0, 0.45);
    const fadeOut = THREE.MathUtils.smoothstep(time, duration - 0.55, duration);
    const fade = fadeIn * (1 - fadeOut);
    wind.rotation.y = -time * (1.45 + mastery * 0.35) - fadeOut * 0.85;
    wind.scale.setScalar(1 - fadeOut * 0.38);
    wind.material.opacity = (0.54 + mastery * 0.18) * fade;
    hail.userData.tick(time, fade, storm.position);
  };
  storm.userData.dispose = () => {
    wind.geometry.dispose();
    wind.material.dispose();
    hail.material.dispose();
    hail.dispose();
  };
  return storm;
}

function createWind({ radius, mastery, isPerfect }) {
  const vertices = [];
  const colours = [];
  const indices = [];
  const arms = mastery > 0 ? 5 : 3;
  for (let arm = 0; arm < arms; arm++) {
    const start = TURN * arm / arms;
    const tint = new THREE.Color(ICE);
    if (isPerfect && arm % 2) tint.setHex(GOLD);
    const width = radius * (0.048 + mastery * 0.015);
    for (let segment = 0; segment <= WIND_SEGMENTS; segment++) {
      const along = segment / WIND_SEGMENTS;
      const angle = start + along * 1.85;
      const taper = Math.sin(Math.PI * along);
      const reach = radius * (0.6 + 0.4 * along);
      const height = 0.07 + taper * (0.18 + arm % 3 * 0.23);
      const base = vertices.length / 3;
      for (let band = -1; band <= 1; band++) {
        const distance = reach + band * taper * width;
        vertices.push(distance * Math.cos(angle), height + band * taper * 0.14, distance * Math.sin(angle));
        const light = band === 0 ? taper * taper : 0;
        colours.push(tint.r, tint.g, tint.b, light);
      }
      if (!segment) continue;
      for (let band = 0; band < 2; band++) {
        const end = base + band;
        indices.push(end - 3, end, end + 1, end - 3, end + 1, end - 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 4));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0,
    depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  material.forceSinglePass = true;
  return new THREE.Mesh(geometry, material);
}

function createHail(style, particles) {
  const count = 76 + Math.round(style.mastery * 30);
  const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0 });
  const hail = new THREE.InstancedMesh(SHARD, material, count);
  hail.frustumCulled = false;
  hail.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const pose = new THREE.Object3D();
  const flakes = [];
  for (let index = 0; index < count; index++) {
    const isGold = style.isPerfect && index % 5 === 0;
    const colour = new THREE.Color(index % 3 ? 0xe6faff : ICE);
    if (isGold) colour.setHex(GOLD);
    hail.setColorAt(index, colour);
    flakes.push({
      phase: Math.random(),
      speed: 1.1 + Math.random() * 0.6,
      angle: index * 2.39996,
      distance: Math.sqrt(Math.random()) * style.radius * 0.94,
      length: 0.18 + Math.random() * 0.29 + style.mastery * 0.13,
      tint: isGold ? SUNLIGHT : SPARK,
      landed: false,
    });
  }
  hail.userData.tick = (time, fade, origin) => {
    material.opacity = fade * 0.88;
    for (let index = 0; index < count; index++) {
      const flake = flakes[index];
      positionHail(pose, flake, time);
      hail.setMatrixAt(index, pose.matrix);
      const landed = pose.position.y <= 0.06;
      if (landed && !flake.landed && fade > 0.4 && index % 3 === 0) {
        particles.spawn(origin.x + pose.position.x, 0.08, origin.z + pose.position.z,
          0, 1.35, 0, 0.28, 0.18, 0.01, flake.tint, FADE, 4);
      }
      flake.landed = landed;
    }
    hail.instanceMatrix.needsUpdate = true;
  };
  return hail;
}

function positionHail(pose, flake, time) {
  const cycle = time * flake.speed + flake.phase;
  const phase = cycle % 1;
  const fall = Math.min(1, phase / 0.82);
  const angle = flake.angle + Math.floor(cycle) * 2.4 + fall * 0.55;
  const distance = flake.distance * (0.93 + fall * 0.07);
  const height = 0.05 + (1 - fall * fall) * 6.65;
  const length = flake.length * (0.45 + fall * 0.55);
  const melt = 1 - THREE.MathUtils.smoothstep(phase, 0.82, 1);
  pose.position.set(Math.cos(angle) * distance, height, Math.sin(angle) * distance);
  pose.rotation.set(0, -angle, 0, 'YXZ');
  pose.rotation.x = fall === 1 ? Math.PI / 2 : -Math.atan2(distance * 0.55, 13.3 * fall + 0.01);
  pose.scale.set(0.065, length, 0.065).multiplyScalar(melt);
  pose.updateMatrix();
}
