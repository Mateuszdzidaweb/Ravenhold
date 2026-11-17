// The map editor's 3D view (16 Nov 2026): the map as the game draws it, beside or instead of the 2D plan. It builds the
// town with the game's own code (render/world.js buildWorld, the Meshy props, the dungeons' doors) or a dungeon with its
// builder (render/cave.js, render/glacier.js), from what's being edited (applied to this page's copy of the shared lists,
// never saved by this). Creature spawns, chest spots and the dungeon's markers are simple shapes on top, and what's
// selected gets a gold ring. Props, buildings and roads rebuild a moment after an edit; the markers follow at once.
// Cheap on purpose: nothing is drawn unless something changed (a camera move, a rebuild, an edit), and nothing while the
// view is hidden. No post-processing (the game adds ambient occlusion, bloom and its colour grade on top).
import * as THREE from 'three';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { THEME } from '../theme.js';
import { makeTextures } from '../render/textures.js';
import { buildWorld } from '../render/world.js';
import { loadModels } from '../render/models.js';
import { buildCaveMouth } from '../render/cave.js';
import { buildCave } from '../render/dungeons/cave-interior.js';
import { buildGlacierMouth } from '../render/glacier.js';
import { buildGlacier } from '../render/dungeons/glacier-interior.js';
import { applyTownMap, applyDungeonZones } from '../../shared/world.js';
import { applyDungeons, DUNGEONS } from '../../shared/dungeon.js';

// S(): { mode: 'town' | 'dungeon', map, dfile, key, sel: [{ L, o, pt? }], layers }; onPick(x, z, shift): a click in 3D
export function createView3D({ el, S, onPick, onMove, hue, status }) {
  const canvas = document.createElement('canvas'); el.appendChild(canvas);
  const badge = document.createElement('div'); badge.className = 'v3-badge'; el.appendChild(badge);
  const tools = document.createElement('div'); tools.className = 'v3-tools';
  tools.innerHTML = '<button data-a="game" title="Look as the players do: the game\'s camera angle, at this spot">Game camera</button><button data-a="top" title="Straight down, like the 2D plan">Top</button>';
  el.appendChild(tools);
  let renderer = null, scene, camera, controls, sun, hemi, T = null, built = null, markers = null, ready = false, loading = null, visible = false, need = true, stale = true, rebuildT = 0, raf = 0, syncing = false;
  const say = t => { badge.textContent = t; badge.style.display = t ? 'block' : 'none'; };

  async function init() {
    if (loading) return loading;
    loading = (async () => {
      say('Loading the game\'s models…');
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(THEME.camera.fov || 34, 1, 0.5, 900);   // the game's lens, so 'Game camera' frames what players see
      controls = new MapControls(camera, canvas); controls.enableDamping = false; controls.screenSpacePanning = false; controls.maxPolarAngle = Math.PI * 0.47; controls.minDistance = 4; controls.maxDistance = 420;
      controls.addEventListener('change', () => { need = true; if (!syncing) onMove?.(controls.target.x, controls.target.z); });
      sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04;
      hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); scene.add(sun, sun.target, hemi);
      // the sky the game reflects in water, steel and glass (as src/main.js)
      { const pm = new THREE.PMREMGenerator(renderer), sky = new THREE.Scene();
        sky.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
          fragmentShader: 'varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = mix(vec3(0.55,0.5,0.42), vec3(1.0,0.86,0.66), smoothstep(-0.2,0.05,h)); c = mix(c, vec3(0.45,0.62,0.9), smoothstep(0.05,0.6,h)); gl_FragColor = vec4(c,1.); }' })));
        scene.environment = pm.fromScene(sky, 0.02).texture; pm.dispose(); }
      await loadModels(id => say('Loading ' + id + '…'));
      T = makeTextures(THEME.tex);
      new ResizeObserver(() => { need = true; }).observe(el);
      canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointerup', up);
      tools.onclick = e => { const a = e.target.dataset.a; if (a === 'game') gameCamera(); if (a === 'top') topCamera(); };
      ready = true;
    })();
    return loading;
  }

  // ---------------------------------------------------------------- building the world from what's being edited
  function disposeTree(g) {   // free what a build made (the shared textures in T stay)
    const keep = new Set(Object.values(T || {}).flatMap(t => Object.values(t || {})).filter(v => v?.isTexture));
    g.traverse(o => { o.geometry?.dispose();
      for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v?.isTexture && !keep.has(v)) v.dispose(); m.dispose(); } });
  }
  async function rebuild() {
    if (!ready || !visible) { stale = true; return; }
    stale = false; const s = S(), t0 = performance.now(); say('Building the 3D view…'); await new Promise(r => setTimeout(r, 30));
    if (built) { scene.remove(built); disposeTree(built); for (const t of built.userData.own || []) t.dispose(); built = null; }
    // this page's copy of the shared lists takes what's being edited (the game's builders read them)
    applyTownMap(JSON.parse(JSON.stringify(s.map)));
    applyDungeons(JSON.parse(JSON.stringify(s.dfile))); applyDungeonZones();
    const g = new THREE.Group(), o = { emitters: [], pickables: [], uTime: { value: 0 } };
    if (s.mode === 'town') {
      const w = buildWorld(T, { uTime: { value: 0 } }); g.add(w.town); g.userData.own = w.ownTextures || [];
      for (const L of w.lamps) L.light.intensity = 0;   // daylight: the lamps are out
      for (const D of Object.values(DUNGEONS)) g.add(D.theme === 'ice' ? buildGlacierMouth(o, D) : buildCaveMouth(o, D));
      light('town');
    } else {
      const D = DUNGEONS[s.key]; if (!D) { say('No such dungeon'); return; }
      const d = D.theme === 'ice' ? buildGlacier(o, D) : buildCave(o, D); d.visible = true; g.add(d);
      light(D.theme === 'ice' ? 'ice' : 'cave');
    }
    built = g; scene.add(g); markersNow(); need = true;
    say(''); status?.(`3D view built in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  }
  function light(kind) {
    const D = THEME.day; sun.color.set(D.sun); sun.intensity = D.sunI; hemi.color.set(D.hemiS); hemi.groundColor.set(D.hemiG); hemi.intensity = D.hemiI;   // (the theme's colours are plain numbers: set, not copy)
    renderer.toneMappingExposure = D.exp; scene.environmentIntensity = D.env; scene.background = new THREE.Color(D.fog); sun.castShadow = true;
    if (kind === 'cave') { sun.intensity = 0; sun.castShadow = false; hemi.color.set(0xb0a898); hemi.groundColor.set(0x3a2e24); hemi.intensity = 2.0; renderer.toneMappingExposure = 1.55; scene.environmentIntensity = 0.35; scene.background = new THREE.Color(0x000000); }
    if (kind === 'ice') { sun.intensity = 1.9; sun.color.set(0xdce8ff); hemi.color.set(0x8aa8d0); hemi.groundColor.set(0x1c2838); hemi.intensity = 0.85; renderer.toneMappingExposure = 0.92; scene.environmentIntensity = 0.35; scene.background = new THREE.Color(0x4a6078); }
  }

  // ---------------------------------------------------------------- markers: spawns, chest spots, the dungeon's places, the selection
  const CONE = new THREE.ConeGeometry(0.32, 1.1, 6).translate(0, 0.55, 0), BOX = new THREE.BoxGeometry(0.8, 0.5, 0.55).translate(0, 0.25, 0), RING = new THREE.TorusGeometry(1, 0.06, 6, 40).rotateX(Math.PI / 2);
  const flat = c => new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, opacity: 0.95 });   // rings show through awnings and roofs
  function markersNow() {
    if (!ready) return;
    if (markers) { scene.remove(markers); markers.traverse(o => { if (o.isInstancedMesh) o.dispose?.(); if (o.material && o.userData.own) o.material.dispose(); }); }
    const s = S(), g = new THREE.Group(), m4 = new THREE.Matrix4(), col = new THREE.Color();
    const many = (geo, pts, colOf, scale = 1) => { if (!pts.length) return; const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), pts.length); im.userData.own = true;
      pts.forEach((p, i) => { im.setMatrixAt(i, m4.makeScale(scale * (p.s || 1), scale * (p.s || 1), scale * (p.s || 1)).setPosition(p.x, 0.02, p.z)); im.setColorAt(i, col.set(colOf(p))); }); g.add(im); };
    if (s.mode === 'town') {
      if (s.layers.enemySpawns) many(CONE, s.map.enemySpawns, p => `hsl(${hue(p.kind)}, 65%, 52%)`);
      if (s.layers.chestSpots) many(BOX, s.map.chestSpots, p => p.kind === 'iron' ? '#9a9aa8' : '#c08a40');
    } else {
      const D = s.dfile.dungeons.find(d => d.key === s.key); if (D) {
        if (s.layers.packs !== false) many(CONE, D.packs.flatMap(P => P.pts.map(([x, z]) => ({ x, z, kind: P.kind }))), p => `hsl(${hue(p.kind)}, 65%, 52%)`);
        many(BOX, D.chests || [], () => '#9a9aa8');
        many(CONE, [{ ...D.start, c: '#7ad07a', s: 1.6 }, { ...D.exit, c: '#5ab0ff', s: 1.6 }, { ...D.boss, c: '#ff5a4a', s: 2.4 }], p => p.c);
        many(CONE, [...(D.braziers || []), ...(D.hallBraziers || [])], () => '#ff8a2a', 1.3); many(CONE, D.minis || [], () => '#b890ff', 2);
      }
    }
    // the selection: a gold ring round each selected thing (a road or tunnel: at its middle)
    const at = it => { const o = it.o; if (it.pt != null && o.pts) return { x: o.pts[it.pt][0], z: o.pts[it.pt][1], r: 1.2 };
      if (o.pts && Array.isArray(o.pts[0])) { const p = o.pts[o.pts.length >> 1]; return { x: p[0], z: p[1], r: Math.max(2, (o.w || 2) / 2 + 1) }; }
      if ('cx' in o) return { x: o.cx, z: o.cz, r: Math.hypot(o.w, o.d) / 2 + 0.5 }; if ('x1' in o) return { x: (o.x1 + o.x2) / 2, z: (o.z1 + o.z2) / 2, r: Math.max(2, Math.hypot(o.x2 - o.x1, o.z2 - o.z1) / 2) };
      return { x: o.x, z: o.z, r: Math.max(0.9, (o.r || (o.w ? Math.hypot(o.w, o.d) / 2 : 0.6)) + 0.4) }; };
    for (const it of s.sel.slice(0, 200)) { const p = at(it); if (!isFinite(p.x)) continue; const r = new THREE.Mesh(RING, flat(0xffd86a)); r.userData.own = true; r.renderOrder = 10; r.position.set(p.x, 0.15, p.z); r.scale.setScalar(p.r); g.add(r); }
    markers = g; scene.add(g); need = true;
  }

  // ---------------------------------------------------------------- the camera
  const CAM = THEME.camera, gameDir = new THREE.Vector3(Math.sin(CAM.yaw) * Math.cos(CAM.pitch), Math.sin(CAM.pitch), Math.cos(CAM.yaw) * Math.cos(CAM.pitch)).normalize();
  function place(x, z, dir, dist) { syncing = true; controls.target.set(x, 0, z); camera.position.copy(controls.target).addScaledVector(dir, dist); controls.update(); syncing = false; need = true; }
  function gameCamera() { const t = controls.target; place(t.x, t.z, gameDir, CAM.type === 'persp' ? CAM.dist : 32); }
  function topCamera() { const t = controls.target; place(t.x, t.z, new THREE.Vector3(0, 1, 0.001).normalize(), camera.position.distanceTo(t)); }

  // ---------------------------------------------------------------- picking: a click (not a drag) selects what's there
  let downAt = null; const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  function down(e) { downAt = { x: e.clientX, y: e.clientY }; }
  function up(e) {
    if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 4 || e.button !== 0) { downAt = null; return; } downAt = null;
    const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
    // buildings: their boxes (a roof clicked is the building); otherwise where the ray meets the ground
    const s = S(); let best = null, bd = Infinity;
    if (s.mode === 'town') for (const b of s.map.buildings) { const box = new THREE.Box3(new THREE.Vector3(b.cx - b.w / 2, 0, b.cz - b.d / 2), new THREE.Vector3(b.cx + b.w / 2, (b.floors || 2) * 3 + 3, b.cz + b.d / 2));
      const p = ray.ray.intersectBox(box, new THREE.Vector3()); if (p) { const d = p.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = { x: b.cx, z: b.cz }; } } }
    if (!best && ray.ray.intersectPlane(ground, hit)) best = { x: hit.x, z: hit.z };
    if (best) onPick(best.x, best.z, e.shiftKey);
  }

  // ---------------------------------------------------------------- drawing: only when something changed, only while visible
  function frame() {
    raf = 0; if (!visible || !ready) return;
    const w = el.clientWidth, h = el.clientHeight;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); need = true; }
    if (need) { need = false;
      const t = controls.target, off = new THREE.Vector3(...THEME.sunDir).normalize().multiplyScalar(80), span = Math.min(120, Math.max(30, camera.position.distanceTo(t) * 0.9));
      Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 260 }); sun.shadow.camera.updateProjectionMatrix();
      sun.target.position.set(t.x, 0, t.z); sun.position.copy(sun.target.position).add(off);
      renderer.render(scene, camera); }
    raf = requestAnimationFrame(frame);
  }

  return {
    get ready() { return ready; },
    async show(on, x, z) {
      visible = on; el.style.display = on ? 'block' : 'none'; if (!on) { if (raf) cancelAnimationFrame(raf); raf = 0; return; }
      await init(); if (!camera.userData.placed) { camera.userData.placed = true; place(x, z, gameDir, 60); }
      if (stale || !built) await rebuild(); need = true; if (!raf) raf = requestAnimationFrame(frame);
    },
    // an edit: the markers now, the world a moment after the last change (props, buildings, roads, shapes)
    changed(worldToo) { if (!ready) { stale = true; return; } markersNow(); if (worldToo) { stale = true; clearTimeout(rebuildT); rebuildT = setTimeout(() => visible && rebuild(), 900); } },
    selection() { if (ready && visible) markersNow(); },
    modeChanged(x, z) { stale = true; if (ready) { place(x, z, gameDir, 60); if (visible) rebuild(); } },
    focus(x, z) { if (!ready) return; const d = camera.position.distanceTo(controls.target), dir = camera.position.clone().sub(controls.target).normalize(); place(x, z, dir, d); },
    target() { return ready ? { x: controls.target.x, z: controls.target.z } : null; },
    rebuild,
    get _dbg() { return { scene, camera, controls, renderer, built, markers, visible, ready, need }; },   // for tests
  };
}
