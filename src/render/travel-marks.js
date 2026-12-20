import * as THREE from 'three';

const textures = new Map();

function createSeal(portal) {
  if (textures.has(portal)) return textures.get(portal);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const pen = canvas.getContext('2d');
  pen.translate(128, 128);
  const halo = pen.createRadialGradient(0, 0, 0, 0, 0, 124);
  halo.addColorStop(0, portal ? '#96eaff88' : '#fff6d688');
  halo.addColorStop(1, '#ffffff00');
  pen.fillStyle = halo;
  pen.fillRect(-128, -128, 256, 256);
  pen.shadowColor = portal ? '#48daff' : '#321604';
  pen.shadowBlur = portal ? 9 : 5;
  pen.lineJoin = 'round';
  pen.strokeStyle = portal ? '#ffffff' : '#39210f';
  pen.fillStyle = '#fff';
  pen.lineWidth = 4;
  const count = portal ? 16 : 4;
  if (portal) {
    for (const radius of [62, 103]) {
      pen.beginPath();
      pen.arc(0, 0, radius, 0, Math.PI * 2);
      pen.lineWidth = radius === 62 ? 3 : 2;
      pen.stroke();
    }
  }
  for (let index = 0; index < count; index++) {
    pen.beginPath();
    if (portal) {
      pen.moveTo(0, -72);
      pen.lineTo(0, -94);
      pen.lineTo(9, -85);
      pen.lineTo(0, -78);
      if (index % 2) {
        pen.moveTo(-7, -90);
        pen.lineTo(0, -82);
      }
      pen.lineWidth = 3;
      pen.stroke();
      pen.rotate(2 * Math.PI / count);
      continue;
    }
    pen.arc(0, 0, 86, 0.17, Math.PI / 2 - 0.17);
    pen.stroke();
    pen.strokeStyle = '#fff';
    pen.lineWidth = 3;
    pen.stroke();
    pen.strokeStyle = '#39210f';
    pen.lineWidth = 4;
    pen.beginPath();
    pen.moveTo(0, -46);
    pen.lineTo(18, -99);
    pen.lineTo(0, -86);
    pen.lineTo(-18, -99);
    pen.closePath();
    pen.stroke();
    pen.fill();
    pen.rotate(2 * Math.PI / count);
  }
  pen.rotate(Math.PI / 4);
  if (portal) {
    pen.strokeRect(-37, -37, 74, 74);
    pen.rotate(Math.PI / 4);
    pen.strokeRect(-37, -37, 74, 74);
  } else {
    pen.strokeRect(-15, -15, 30, 30);
    pen.fillRect(-15, -15, 30, 30);
  }
  const texture = new THREE.CanvasTexture(canvas);
  textures.set(portal, texture);
  return texture;
}

export function createTravelMark(portal = false) {
  const material = new THREE.MeshBasicMaterial({
    map: createSeal(portal),
    color: portal ? 0x54c4ff : 0xffdc89,
    transparent: true,
    depthWrite: false,
    blending: portal ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const size = portal ? 2.9 : 0.78;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), material);
  mesh.visible = false;
  return mesh;
}

const from = new THREE.Vector3();
const target = new THREE.Vector3();
const rotation = new THREE.Quaternion();
const parent = new THREE.Quaternion();

function direct(bone, end, facing, weight, x, y, z) {
  if (!bone || !end) return;
  end.getWorldPosition(from);
  from.sub(bone.getWorldPosition(target)).normalize();
  target.set(x, y, z).normalize().applyQuaternion(facing);
  rotation.setFromUnitVectors(from, target);
  bone.parent.getWorldQuaternion(parent);
  rotation.premultiply(parent.invert()).multiply(parent.invert());
  rotation.multiply(bone.quaternion);
  bone.quaternion.slerp(rotation, weight);
}

function summonPose(root, arms, progress) {
  const weight = THREE.MathUtils.smoothstep(progress, 0, 0.22);
  const lift = THREE.MathUtils.smoothstep(progress, 0.21, 0.88);
  const reach = Math.sin(progress * Math.PI);
  for (const { arm, elbow, hand, side } of arms) {
    direct(arm, elbow, root.quaternion, weight, side * (0.42 + reach), lift * 1.5 - 0.75, 0.5);
    direct(elbow, hand, root.quaternion, weight, -side * 0.42, 0.45 + lift, 1 - lift * 0.72);
  }
}

export function beginTownCast(character, effects, duration) {
  const mark = createTravelMark(true);
  const root = character.root;
  const arms = [-1, 1].map(side => {
    const name = side > 0 ? 'Left' : 'Right';
    return {
      side,
      arm: root.getObjectByName(name + 'Arm'),
      elbow: root.getObjectByName(name + 'ForeArm'),
      hand: root.getObjectByName(name + 'Hand'),
    };
  });
  const spark = new THREE.Vector3();
  const start = performance.now();
  const cast = {
    obj: mark,
    dur: duration,
    t: 0,
    pose() {
      const progress = Math.min(1, (performance.now() - start) / (duration * 1000));
      summonPose(root, arms, progress);
    },
    onUpdate(progress) {
      mark.visible = character.townCast === cast && root.visible && !!root.parent;
      if (!mark.visible) {
        cast.t = duration + 1;
        return;
      }
      mark.position.copy(root.position);
      mark.position.y += 0.045;
      mark.rotation.y = progress * (2 + progress * 3);
      mark.scale.setScalar(0.55 + 0.45 * THREE.MathUtils.smoothstep(progress, 0, 0.3));
      mark.material.opacity = Math.min(0.72, progress * 5) + 0.28 * progress ** 8;
      const step = Math.floor(progress * duration * 32);
      if (step === lastStep) return;
      lastStep = step;
      for (const { hand } of arms) {
        if (!hand) continue;
        hand.getWorldPosition(spark);
        effects.add.spawn(spark.x, spark.y, spark.z, 0, 0.65, 0,
          0.19, 0.12 + progress * 0.22, 0.025, [0.22, 0.74, 1, 0.85], [0.09, 0.32, 1, 0], 0, 0);
      }
      for (let strand = 0; strand < 3; strand++) {
        const angle = progress * 14 + strand * Math.PI * 2 / 3;
        const radius = 0.94 - progress ** 5 * 0.78;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        effects.add.spawn(root.position.x + x, 0.1, root.position.z + z, -x * 0.7, 1.6 + 4 * progress, -z * 0.7,
          0.42, 0.16, 0.025, [0.5, 0.92, 1, 1], [0.13, 0.39, 1, 0], 0, 0);
      }
    },
    onEnd() {
      if (character.townCast === cast) character.townCast = null;
    },
  };
  let lastStep = -1;
  character.townCast = cast;
  effects.scene.add(mark);
  effects.transients.push(cast);
}
