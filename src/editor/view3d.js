// The map editor's 3D view: the map as the game draws it, beside or instead of the 2D plan. It builds the town with the
// game's own code (render/world.js buildWorld, the Meshy props, the dungeons' doors) or a dungeon with its builder
// (render/cave.js, render/dungeons/glacier-mouth.js), from what's being edited (applied to this page's copy of the
// shared lists, never saved by this). Creature spawns, chest spots and the dungeon's markers are simple shapes on top,
// and what's selected gets a gold ring. Props, buildings and roads rebuild a moment after an edit; the markers follow
// at once. Cheap on purpose: nothing is drawn unless something changed (a camera move, a rebuild, an edit), and nothing
// while the view is hidden. No post-processing (the game adds ambient occlusion, bloom and its colour grade on top).
import * as THREE from 'three';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { THEME } from '../theme.js';
import { makeTextures } from '../render/textures.js';
import { buildWorld } from '../render/world.js';
import { loadModels } from '../render/models.js';
import { buildCaveMouth } from '../render/cave.js';
import { buildCave } from '../render/dungeons/cave-interior.js';
import { buildGlacierMouth } from '../render/dungeons/glacier-mouth.js';
import { buildGlacier } from '../render/dungeons/glacier-interior.js';
import { applyTownMap, applyDungeonZones } from '../../shared/world.js';
import { applyDungeons, DUNGEONS } from '../../shared/dungeon.js';

// S: { mode: 'town' | 'dungeon', map, dfile, key, sel: [{ L, o, pt? }], layers }; onPick(x, z, shift): a click in 3D
export function createView3D({ el: element, S, onPick, onMove, hue, status }) {
  const canvas = document.createElement('canvas');
  element.appendChild(canvas);
  const badge = document.createElement('div');
  badge.className = 'v3-badge';
  element.appendChild(badge);
  const tools = document.createElement('div');
  tools.className = 'v3-tools';
  tools.innerHTML =
    '<button data-a="game" title="Look as the players do: the game\'s camera angle, at this spot">Game camera</button><button data-a="top" title="Straight down, like the 2D plan">Top</button>';
  element.appendChild(tools);
  let renderer = null;
  let scene;
  let camera;
  let controls;
  let sun;
  let hemi;
  let T = null;
  let built = null;
  let markers = null;
  let ready = false;
  let loading = null;
  let visible = false;
  let need = true;
  let stale = true;
  let rebuildT = 0;
  let raf = 0;
  let syncing = false;
  const say = t => {
    badge.textContent = t;
    badge.style.display = t ? 'block' : 'none';
  };

  async function init() {
    if (loading) return loading;
    loading = (async () => {
      say("Loading the game's models…");
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      scene = new THREE.Scene();
      // the game's lens, so 'Game camera' frames what players see
      camera = new THREE.PerspectiveCamera(THEME.camera.fov || 34, 1, 0.5, 900);
      controls = new MapControls(camera, canvas);
      controls.enableDamping = false;
      controls.screenSpacePanning = false;
      controls.maxPolarAngle = Math.PI * 0.47;
      controls.minDistance = 4;
      controls.maxDistance = 420;
      controls.addEventListener('change', () => {
        need = true;
        if (!syncing) onMove?.(controls.target.x, controls.target.z);
      });
      sun = new THREE.DirectionalLight(0xffffff, 3);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.bias = -0.0003;
      sun.shadow.normalBias = 0.04;
      hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
      scene.add(sun, sun.target, hemi);
      // the sky the game reflects in water, steel and glass (as src/main.js)
      {
        const pm = new THREE.PMREMGenerator(renderer);
        const sky = new THREE.Scene();
        sky.add(
          new THREE.Mesh(
            new THREE.SphereGeometry(50, 32, 16),
            new THREE.ShaderMaterial({
              side: THREE.BackSide,
              vertexShader:
                'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
              fragmentShader:
                'varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = mix(vec3(0.55,0.5,0.42), vec3(1.0,0.86,0.66), smoothstep(-0.2,0.05,h)); c = mix(c, vec3(0.45,0.62,0.9), smoothstep(0.05,0.6,h)); gl_FragColor = vec4(c,1.); }',
            }),
          ),
        );
        scene.environment = pm.fromScene(sky, 0.02).texture;
        pm.dispose();
      }
      await loadModels(id => say('Loading ' + id + '…'));
      // it draws only when something changes, and the pictures can arrive after the map is built
      THREE.DefaultLoadingManager.onLoad = () => {
        need = true;
      };
      T = makeTextures(THEME.tex);
      new ResizeObserver(() => {
        need = true;
      }).observe(element);
      canvas.addEventListener('pointerdown', down);
      canvas.addEventListener('pointerup', up);
      tools.onclick = event => {
        const a = event.target.dataset.a;
        if (a === 'game') gameCamera();
        if (a === 'top') topCamera();
      };
      ready = true;
    })();
    return loading;
  }

  // ---------------------------------------------------------------- building the world from what's being edited
  function disposeTree(object) {
    // free what a build made (the shared textures in T stay)
    const keep = new Set(
      Object.values(T || {})
        .flatMap(t => Object.values(t || {}))
        .filter(v => v?.isTexture),
    );
    object.traverse(part => {
      part.geometry?.dispose();
      for (const m of [].concat(part.material || [])) {
        for (const v of Object.values(m)) {
          if (v?.isTexture && !keep.has(v)) v.dispose();
        }
        m.dispose();
      }
    });
  }
  async function rebuild() {
    if (!ready || !visible) {
      stale = true;
      return;
    }
    stale = false;
    const s = S();
    const now = performance.now();
    say('Building the 3D view…');
    await new Promise(r => setTimeout(r, 30));
    if (built) {
      scene.remove(built);
      disposeTree(built);
      for (const t of built.userData.own || []) {
        t.dispose();
      }
      built = null;
    }
    // this page's copy of the shared lists takes what's being edited (the game's builders read them)
    applyTownMap(JSON.parse(JSON.stringify(s.map)));
    applyDungeons(JSON.parse(JSON.stringify(s.dfile)));
    applyDungeonZones();
    const group = new THREE.Group();
    const o = { emitters: [], pickables: [], uTime: { value: 0 } };
    if (s.mode === 'town') {
      const world = buildWorld(T, { uTime: { value: 0 } });
      group.add(world.town);
      group.userData.own = world.ownTextures || [];
      // daylight: the lamps are out
      for (const lamp of world.lamps) {
        lamp.light.intensity = 0;
      }
      for (const dungeon of Object.values(DUNGEONS)) {
        group.add(dungeon.theme === 'ice' ? buildGlacierMouth(o, dungeon) : buildCaveMouth(o, dungeon));
      }
      light('town');
    } else {
      const dungeon = DUNGEONS[s.key];
      if (!dungeon) {
        say('No such dungeon');
        return;
      }
      const d = dungeon.theme === 'ice' ? buildGlacier(o, dungeon) : buildCave(o, dungeon);
      d.visible = true;
      group.add(d);
      light(dungeon.theme === 'ice' ? 'ice' : 'cave');
    }
    built = group;
    scene.add(group);
    markersNow();
    need = true;
    say('');
    status?.(`3D view built in ${((performance.now() - now) / 1000).toFixed(1)} s`);
  }
  function light(kind) {
    // (the theme's colours are plain numbers: set, not copy)
    const D = THEME.day;
    sun.color.set(D.sun);
    sun.intensity = D.sunI;
    hemi.color.set(D.hemiS);
    hemi.groundColor.set(D.hemiG);
    hemi.intensity = D.hemiI;
    renderer.toneMappingExposure = D.exp;
    scene.environmentIntensity = D.env;
    scene.background = new THREE.Color(D.fog);
    sun.castShadow = true;
    if (kind === 'cave') {
      sun.intensity = 0;
      sun.castShadow = false;
      hemi.color.set(0xb0a898);
      hemi.groundColor.set(0x3a2e24);
      hemi.intensity = 2.0;
      renderer.toneMappingExposure = 1.55;
      scene.environmentIntensity = 0.35;
      scene.background = new THREE.Color(0x000000);
    }
    if (kind === 'ice') {
      sun.intensity = 1.9;
      sun.color.set(0xdce8ff);
      hemi.color.set(0x8aa8d0);
      hemi.groundColor.set(0x1c2838);
      hemi.intensity = 0.85;
      renderer.toneMappingExposure = 0.92;
      scene.environmentIntensity = 0.35;
      scene.background = new THREE.Color(0x4a6078);
    }
  }

  // ---------------------------------------------------------------- markers: spawns, chest spots, the dungeon's
  // places, the selection
  const CONE = new THREE.ConeGeometry(0.32, 1.1, 6).translate(0, 0.55, 0);
  const BOX = new THREE.BoxGeometry(0.8, 0.5, 0.55).translate(0, 0.25, 0);
  const RING = new THREE.TorusGeometry(1, 0.06, 6, 40).rotateX(Math.PI / 2);
  // rings show through awnings and roofs
  const flat = c => new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, opacity: 0.95 });
  function markersNow() {
    if (!ready) return;
    if (markers) {
      scene.remove(markers);
      markers.traverse(part => {
        if (part.isInstancedMesh) part.dispose?.();
        if (part.material && part.userData.own) part.material.dispose();
      });
    }
    const s = S();
    const group = new THREE.Group();
    const matrix = new THREE.Matrix4();
    const col = new THREE.Color();
    const many = (geo, pts, colOf, scale = 1) => {
      if (!pts.length) return;
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), pts.length);
      mesh.userData.own = true;
      pts.forEach((point, index) => {
        mesh.setMatrixAt(
          index,
          matrix
            .makeScale(scale * (point.s || 1), scale * (point.s || 1), scale * (point.s || 1))
            .setPosition(point.x, 0.02, point.z),
        );
        mesh.setColorAt(index, col.set(colOf(point)));
      });
      group.add(mesh);
    };
    if (s.mode === 'town') {
      if (s.layers.enemySpawns) many(CONE, s.map.enemySpawns, p => `hsl(${hue(p.kind)}, 65%, 52%)`);
      if (s.layers.chestSpots) {
        many(BOX, s.map.chestSpots, p => (p.kind === 'iron' ? '#9a9aa8' : '#c08a40'));
      }
    } else {
      const dungeon = s.dfile.dungeons.find(dungeon => dungeon.key === s.key);
      if (dungeon) {
        if (s.layers.packs !== false) {
          many(
            CONE,
            dungeon.packs.flatMap(pack => pack.pts.map(([x, z]) => ({ x, z, kind: pack.kind }))),
            p => `hsl(${hue(p.kind)}, 65%, 52%)`,
          );
        }
        many(BOX, dungeon.chests || [], () => '#9a9aa8');
        many(
          CONE,
          [
            { ...dungeon.start, c: '#7ad07a', s: 1.6 },
            { ...dungeon.exit, c: '#5ab0ff', s: 1.6 },
            { ...dungeon.boss, c: '#ff5a4a', s: 2.4 },
          ],
          p => p.c,
        );
        many(CONE, [...(dungeon.braziers || []), ...(dungeon.hallBraziers || [])], () => '#ff8a2a', 1.3);
        many(CONE, dungeon.minis || [], () => '#b890ff', 2);
      }
    }
    // the selection: a gold ring round each selected thing (a road or tunnel: at its middle)
    const at = item => {
      const o = item.o;
      if (item.pt != null && o.pts) return { x: o.pts[item.pt][0], z: o.pts[item.pt][1], r: 1.2 };
      if (o.pts && Array.isArray(o.pts[0])) {
        const point = o.pts[o.pts.length >> 1];
        return { x: point[0], z: point[1], r: Math.max(2, (o.w || 2) / 2 + 1) };
      }
      if ('cx' in o) return { x: o.cx, z: o.cz, r: Math.hypot(o.w, o.d) / 2 + 0.5 };
      if ('x1' in o) {
        return { x: (o.x1 + o.x2) / 2, z: (o.z1 + o.z2) / 2, r: Math.max(2, Math.hypot(o.x2 - o.x1, o.z2 - o.z1) / 2) };
      }
      return { x: o.x, z: o.z, r: Math.max(0.9, (o.r || (o.w ? Math.hypot(o.w, o.d) / 2 : 0.6)) + 0.4) };
    };
    for (const item of s.sel.slice(0, 200)) {
      const p = at(item);
      if (!isFinite(p.x)) continue;
      const mesh = new THREE.Mesh(RING, flat(0xffd86a));
      mesh.userData.own = true;
      mesh.renderOrder = 10;
      mesh.position.set(p.x, 0.15, p.z);
      mesh.scale.setScalar(p.r);
      group.add(mesh);
    }
    markers = group;
    scene.add(group);
    need = true;
  }

  // ---------------------------------------------------------------- the camera
  const CAM = THEME.camera;
  const gameDir = new THREE.Vector3(
    Math.sin(CAM.yaw) * Math.cos(CAM.pitch),
    Math.sin(CAM.pitch),
    Math.cos(CAM.yaw) * Math.cos(CAM.pitch),
  ).normalize();
  function place(x, z, dir, dist) {
    syncing = true;
    controls.target.set(x, 0, z);
    camera.position.copy(controls.target).addScaledVector(dir, dist);
    controls.update();
    syncing = false;
    need = true;
  }
  function gameCamera() {
    const target = controls.target;
    place(target.x, target.z, gameDir, CAM.type === 'persp' ? CAM.dist : 32);
  }
  function topCamera() {
    const target = controls.target;
    place(target.x, target.z, new THREE.Vector3(0, 1, 0.001).normalize(), camera.position.distanceTo(target));
  }

  // ---------------------------------------------------------------- picking: a click (not a drag) selects what's there
  let downAt = null;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  function down(event) {
    downAt = { x: event.clientX, y: event.clientY };
  }
  function up(event) {
    if (!downAt || Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) > 4 || event.button !== 0) {
      downAt = null;
      return;
    }
    downAt = null;
    const bounds = canvas.getBoundingClientRect();
    ndc.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
    );
    ray.setFromCamera(ndc, camera);
    // buildings: their boxes (a roof clicked is the building); otherwise where the ray meets the ground
    const s = S();
    let best = null;
    let nearestDistance = Infinity;
    if (s.mode === 'town') {
      for (const building of s.map.buildings) {
        const box = new THREE.Box3(
          new THREE.Vector3(building.cx - building.w / 2, 0, building.cz - building.d / 2),
          new THREE.Vector3(building.cx + building.w / 2, (building.floors || 2) * 3 + 3, building.cz + building.d / 2),
        );
        const p = ray.ray.intersectBox(box, new THREE.Vector3());
        if (p) {
          const distance = p.distanceTo(ray.ray.origin);
          if (distance < nearestDistance) {
            nearestDistance = distance;
            best = { x: building.cx, z: building.cz };
          }
        }
      }
    }
    if (!best && ray.ray.intersectPlane(ground, hit)) best = { x: hit.x, z: hit.z };
    if (best) onPick(best.x, best.z, event.shiftKey);
  }

  // ---------------------------------------------------------------- drawing: only when something changed, only while
  // visible
  function frame() {
    raf = 0;
    if (!visible || !ready) return;
    const clientWidth = element.clientWidth;
    const clientHeight = element.clientHeight;
    if (
      canvas.width !== Math.round(clientWidth * renderer.getPixelRatio()) ||
      canvas.height !== Math.round(clientHeight * renderer.getPixelRatio())
    ) {
      renderer.setSize(clientWidth, clientHeight, false);
      camera.aspect = clientWidth / Math.max(1, clientHeight);
      camera.updateProjectionMatrix();
      need = true;
    }
    if (need) {
      need = false;
      const target = controls.target;
      const off = new THREE.Vector3(...THEME.sunDir).normalize().multiplyScalar(80);
      const span = Math.min(120, Math.max(30, camera.position.distanceTo(target) * 0.9));
      Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 260 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.target.position.set(target.x, 0, target.z);
      sun.position.copy(sun.target.position).add(off);
      renderer.render(scene, camera);
    }
    raf = requestAnimationFrame(frame);
  }

  return {
    get ready() {
      return ready;
    },
    async show(on, x, z) {
      visible = on;
      element.style.display = on ? 'block' : 'none';
      if (!on) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        return;
      }
      await init();
      if (!camera.userData.placed) {
        camera.userData.placed = true;
        place(x, z, gameDir, 60);
      }
      if (stale || !built) await rebuild();
      need = true;
      if (!raf) raf = requestAnimationFrame(frame);
    },
    // an edit: the markers now, the world a moment after the last change (props, buildings, roads, shapes)
    changed(worldToo) {
      if (!ready) {
        stale = true;
        return;
      }
      markersNow();
      if (worldToo) {
        stale = true;
        clearTimeout(rebuildT);
        rebuildT = setTimeout(() => visible && rebuild(), 900);
      }
    },
    selection() {
      if (ready && visible) markersNow();
    },
    modeChanged(x, z) {
      stale = true;
      if (ready) {
        place(x, z, gameDir, 60);
        if (visible) rebuild();
      }
    },
    focus(x, z) {
      if (!ready) return;
      const distance = camera.position.distanceTo(controls.target);
      const dir = camera.position.clone().sub(controls.target).normalize();
      place(x, z, dir, distance);
    },
    target() {
      return ready ? { x: controls.target.x, z: controls.target.z } : null;
    },
    rebuild,
    get _dbg() {
      return { scene, camera, controls, renderer, built, markers, visible, ready, need };
    }, // for tests
  };
}
