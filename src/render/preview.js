// Live 3D figure of the player for the character window: the same procedural character as in
// the world, wearing the same weapon, shield and armour. Own small renderer, only runs while shown.
// Drag on it to turn the figure.
import * as THREE from 'three';
import { makeCharacter } from './characters.js';
import { equipmentReady } from './item-models.js';

export function createPreview(width = 200, height = 300, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: true }); // kept so the portrait can be copied from it
  renderer.setPixelRatio(opts.pixelRatio || Math.min(devicePixelRatio, 2)); renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = false;
  const el = renderer.domElement; el.className = 'figure3d';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, width / height, 0.1, 30);
  camera.position.set(0, 1.1, opts.cameraDistance ?? 4.6);
  camera.lookAt(0, 0.9, 0);
  scene.add(new THREE.HemisphereLight(0xcfd6e0, 0x2a2018, 0.9));
  const key = new THREE.DirectionalLight(0xffe2b8, 2.6); key.position.set(2.2, 3.2, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8aa8ff, 1.6); rim.position.set(-2.5, 2, -2.5); scene.add(rim);
  const fill = new THREE.PointLight(0xff9a50, 1.2, 6); fill.position.set(-1.2, 0.4, 1.6); scene.add(fill);
  if (opts.stage === 'woodland') {
    camera.fov = 26;
    camera.position.set(0, 1.55, 4.7);
    camera.lookAt(0, 0.8, 0);
    camera.updateProjectionMatrix();
  } else {
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.08, 32), new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 0.9 }));
  plinth.position.y = -0.04; scene.add(plinth);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.008, 4, 48), new THREE.MeshStandardMaterial({ color: 0x8a6a3a, metalness: 0.8, roughness: 0.4 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.002; scene.add(ring);
  }

  let ch = null, lookId = null, want = { wp: null, sh: false, ar: [0, 0, 0, 0] };
  let yaw = 0.35, yawT = 0.35, running = false, last = 0, raf = 0;

  function setLook(id, force = false) {   // force: build again, e.g. once the 3D models have loaded (the stand-in body was used before)
    if (!id || (id === lookId && !force)) return; lookId = id;
    if (ch) { scene.remove(ch.root); }
    ch = makeCharacter(id); ch.holdOut?.(); scene.add(ch.root);   // the archer shows his weapon in hand here, not on his back
    ch.root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    lastGear = null; apply();
  }
  let lastGear = null;
  function apply() {
    if (!ch) return; const k = JSON.stringify(want); if (k === lastGear) return; lastGear = k;
    ch.setGear?.(want.wp, want.sh, want.wq, want.sq, want.wl); ch.setStyle?.(want.wp === 'sword2' || want.wp === 'hammer' ? 'melee2' : 'melee1'); ch.setArmour?.(want.ar);
    ch.setGlints?.(want.glints);
  }
  function setEquip(wp, sh, ar, wq = 0, sq = 0, wl = null, glints = 0) {
    want = { wp: wp || null, sh: !!sh, ar: ar || [0, 0, 0, 0], wq, sq, wl, glints };
    apply();
  }

  // turn by dragging
  el.addEventListener('pointerdown', e => {
    e.stopPropagation(); el.setPointerCapture(e.pointerId); const sx = e.clientX, y0 = yawT;
    const mv = ev => { yawT = y0 + (ev.clientX - sx) * 0.012; };
    const up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); };
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
  });

  // drawn at most 20 times a second while it stands idle (17 Nov 2026: the character window now shows it whenever your bag
  // is open, shopping too), at full speed while it's turning
  let since = 1;
  function frame(t) {
    if (!running) return; raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    if (!ch) return;
    since += dt; const turning = Math.abs(yawT - yaw) > 0.002;
    if (!turning && since < 0.05) return;
    yaw += (yawT - yaw) * Math.min(1, since * 8);
    ch.root.rotation.y = yaw; ch.update(Math.min(0.1, since), 0); since = 0;
    renderer.render(scene, camera);
  }
  return {
    el, setLook, setEquip,
    async renderEquipped() {
      const character = ch;
      const outfit = want;
      const ready = await equipmentReady(character, outfit);
      if (!ready || character !== ch || outfit !== want) return false;
      character.root.rotation.y = yaw;
      character.update(0.016, 0);
      renderer.render(scene, camera);
      return true;
    },
    turn(direction) { yawT += direction * Math.PI / 4; },
    setPixelRatio(r) { if (Math.abs(renderer.getPixelRatio() - r) < 0.01) return; renderer.setPixelRatio(r); renderer.setSize(width, height); if (running && ch) renderer.render(scene, camera); },   // sharper when the page is zoomed up (big screens)
    // copy a head-and-shoulders crop of the figure into a 2D canvas (the character window's portrait)
    drawPortrait(ctx, size) {
      if (!ch) return; const W = el.width, H = el.height, v = new THREE.Vector3(0, 1.62, 0).project(camera);
      const cx = (v.x * 0.5 + 0.5) * W, cy = (-v.y * 0.5 + 0.5) * H, crop = 0.42 / (2 * camera.position.z * Math.tan(camera.fov * Math.PI / 360)) * H;
      ctx.clearRect(0, 0, size, size); ctx.drawImage(el, cx - crop / 2, cy - crop / 2, crop, crop, 0, 0, size, size);
    },
    start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
  };
}
