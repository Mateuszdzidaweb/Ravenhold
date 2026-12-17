// Live 3D figure of the player for the character window: the same procedural character as in
// the world, wearing the same weapon, shield and armour. Own small renderer, only runs while shown.
// Drag on it to turn the figure.
import * as THREE from 'three';
import { makeCharacter } from './characters.js';

export function createPreview(width = 200, height = 300, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: true }); // kept so the portrait can be copied from it
  renderer.setPixelRatio(opts.pixelRatio || Math.min(devicePixelRatio, 2)); renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = false;
  const el = renderer.domElement; el.className = 'figure3d';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, width / height, 0.1, 30);
  camera.position.set(0, 1.1, 4.6); camera.lookAt(0, 0.9, 0);
  scene.add(new THREE.HemisphereLight(0xcfd6e0, 0x2a2018, 0.9));
  const key = new THREE.DirectionalLight(0xffe2b8, 2.6); key.position.set(2.2, 3.2, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8aa8ff, 1.6); rim.position.set(-2.5, 2, -2.5); scene.add(rim);
  const fill = new THREE.PointLight(0xff9a50, 1.2, 6); fill.position.set(-1.2, 0.4, 1.6); scene.add(fill);
  // what the figure stands on: a small disc of cobblestones fading out at its edge (the Dark fantasy character window, 18 Nov
  // 2026: no frame round the figure), or a dark stone plinth with a brass ring
  if (opts.stage === 'cobble') {
    const floor = new THREE.Mesh(new THREE.CircleGeometry(0.72, 40), new THREE.MeshStandardMaterial({ map: cobbleDisc(), transparent: true, depthWrite: false, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);
    camera.fov = 27; camera.position.set(0, 1.55, 4.7); camera.lookAt(0, 0.8, 0); camera.updateProjectionMatrix();   // a little from above, so the floor shows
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
  }
  function setEquip(wp, sh, ar, wq = 0, sq = 0, wl = null) { want = { wp: wp || null, sh: !!sh, ar: ar || [0, 0, 0, 0], wq, sq, wl }; apply(); }   // wl: the weapon's Legendary or set id (its bow look)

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

// rounded setts in a few shades with dark joints, a shadow under the feet, and the edge fading to nothing: drawn once, 256 px
function cobbleDisc() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#16120e'; g.fillRect(0, 0, N, N);
  const cell = 30;
  for (let row = -1; row * cell < N + cell; row++) for (let col = -1; col * cell < N + cell; col++) {
    const x = col * cell + (row % 2 ? cell / 2 : 0) + (rnd() - 0.5) * 5, y = row * cell * 0.92 + (rnd() - 0.5) * 5;
    const l = 30 + rnd() * 22, w = cell * (0.40 + rnd() * 0.06), h = cell * (0.38 + rnd() * 0.06);
    g.fillStyle = `hsl(${28 + rnd() * 12}, ${10 + rnd() * 8}%, ${l * 0.7}%)`;
    g.beginPath(); g.ellipse(x, y, w, h, rnd() * Math.PI, 0, Math.PI * 2); g.fill();
    g.fillStyle = `hsla(35, 20%, ${l * 0.85}%, 0.35)`;   // the worn top of each stone
    g.beginPath(); g.ellipse(x - w * 0.15, y - h * 0.2, w * 0.55, h * 0.45, 0, 0, Math.PI * 2); g.fill();
  }
  let r = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N * 0.22);   // the figure's shadow
  r.addColorStop(0, 'rgba(0,0,0,0.75)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, N, N);
  g.globalCompositeOperation = 'destination-in';   // fade out towards the edge
  r = g.createRadialGradient(N / 2, N / 2, N * 0.12, N / 2, N / 2, N / 2);
  r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.55, 'rgba(0,0,0,0.75)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, N, N);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
