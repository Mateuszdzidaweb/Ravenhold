// Builds the visible world, outdoors and in, from shared/world.js. The parts are in src/render/world/.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Batch, boxGeo, gableGeo } from './builder.js';
import { GLACIER, DUNGEONS } from '../../shared/dungeon.js';
import { textTexture } from './textures.js';
import { propInstance, MODELS, kitVariant, kitShader, KIT_WET } from './models.js';
import { THEME } from '../theme.js';
import { buildWaters } from './waters.js';
import { buildRidges } from './ridges.js';
import { makeGrass, makeTree, treeMaterials, phTreeMaterials, natureSeed, natureState, makeBushes } from './nature.js';
import {
  ZONES,
  BUILDINGS,
  PORTALS,
  WALLS,
  inWater,
  WALL_THICK,
  WALL_HEIGHT,
  TOWERS,
  QUAY_X,
  STREETS,
  DIRT_PATHS,
  PIER,
  PROPS,
  DECOR,
  REGIONS,
  ENEMY_SPAWNS,
  VENDORS,
} from '../../shared/world.js';
import { roadSegs, roadPath, segBox, straight, onRoad as nearRoad } from '../../shared/roads.js';
import { createSequence } from './random.js';
import { addBarrel, addCrate } from './world/barrels-and-crates.js';
import { CLOTH_TILE, createCloth, layClothFlat } from './world/cloth.js';
import { WILD_PROPS, createKeptClear } from './world/kept-clear.js';
import { MAP_MARKS, TRODDEN, clearMapMarks } from './world/map-marks.js';
import { createMaterials, relief } from './world/materials.js';
import { placeModel } from './world/prop-models.js';
import { buildExchange, buildFarmhouse } from './world/rooms/farmhouse-and-exchange.js';
import { buildPlayerHouse } from './world/rooms/player-house.js';
import { buildTavern } from './world/rooms/tavern.js';
import { addScan, tonedMaterial, tonedMaterialFor, untonedMaterial } from './world/scans.js';
import { BOULDER, PEBBLE, projectFromThreeSides } from './world/stones.js';
import { createSwayingLeaves } from './world/swaying-leaves.js';
import { createWindmillSails } from './world/windmill-sails.js';
import { keepSequence, random, randomBetween, restartSequence, withOwnSequence } from './world/world-random.js';

// roof and wall variants per building: kit material name -> variant (src/render/models.js kitVariant,
// tools/building_variants.py). The rest keep the kit's clay tiles (tinted per building), plaster and rubble stone
const KIT_VARIANT = {
  hall: { stone: 'ashlar' }, // the town hall: dressed stone blocks, not rubble
  tower: { slate: 'slate2' }, // a cooler slate than the hall's
  houseA: { plaster: 'cracked', wood: 'paint' }, // plaster fallen away to the brick; faded green shutters and door
  warehouse: { roof: 'roof2', stone: 'brick2' }, // mossy dark tiles, rough red brick
  smithy: { roof: 'roof3' }, // ochre tiles
  houseC: { roof: 'roof2', plaster: 'brick' }, // brick between the beams
  houseD: { roof: 'roof3', plaster: 'brick' }, // a brick house
  // the poor house: a wooden cottage, boards between the beams under thatch
  houseE: { roof: 'thatch', plaster: 'planks' },
  houseF: { roof: 'roof2', wood: 'paint', plaster: 'mossy' }, // grimy plaster stained with moss
  houseG: { roof: 'roof3', wood: 'paint', plaster: 'mossy' },
  // the farm and the woodcutter's hut outside the town: reed thatch, fieldstone footings and grey weathered timbers
  // (Poly Haven scans); clay daub on the farmhouse, rough boards on the barn, dark boards on the hut. The watch post in
  // rough fort stone
  farmhouse: { roof: 'reed', plaster: 'daub', stone: 'fieldst', timber: 'weath', wood: 'weath' },
  barn: { roof: 'reed', plaster: 'barnwood', stone: 'fieldst', timber: 'weath', wood: 'weath' },
  woodhut: { roof: 'reed', plaster: 'logs', stone: 'fieldst', timber: 'weath', wood: 'weath' },
  // the fisherman's hut by Stillmere
  fishhut: { roof: 'reed', plaster: 'barnwood', stone: 'fieldst', timber: 'weath', wood: 'weath' },
  watchpost: { stone: 'fort', slate: 'slate2' },
};

const PI = Math.PI;

const std = o => new THREE.MeshStandardMaterial(o);

export function buildWorld(T, shared) {
  clearMapMarks();
  const isKeptClear = createKeptClear();
  restartSequence();
  natureSeed();
  const town = new THREE.Group();
  const tavern = new THREE.Group();
  const home = new THREE.Group();
  const farm = new THREE.Group();
  const market = new THREE.Group();
  const out = {
    town,
    tavern,
    home,
    farm,
    market,
    spin: [],
    lamps: [],
    windowMats: [],
    emitters: [],
    fadeables: [],
    pickables: [],
    swing: [],
    fireLights: [],
    dayOnly: [],
    noAO: [],
  };
  const uTime = shared.uTime;

  const normalMaps = THEME.normalMaps;
  const M = createMaterials(T);
  out.lanternMats = [M.lanternGlass];
  const site = { textures: T, materials: M, world: out };
  const { foliage, leafCards: leafMat } = createSwayingLeaves(T, uTime);

  // =========================================================== GROUND
  // covers the town and the whole of the wilds (shared/world.js bounds)
  const G = { minX: -60, minZ: -100, sx: 216, sz: 200, res: 1024 };
  // Ground masks are drawn on CPU canvases (willReadFrequently: they're read back with getImageData) and blurred ONCE
  // at the end. Setting the blur filter before drawing made Chrome run a full 1024x1024 blur on the GPU for every
  // single shape: ~2,000 path blobs crashed the Mac's GPU process (20 GB, then WebGL switched off).
  const cpu2d = () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = G.res;
    return [canvas, canvas.getContext('2d', { willReadFrequently: true })];
  };
  const mask = (draw, blur = 3) => {
    // the shapes, sharp
    const [a, context] = cpu2d();
    context.fillStyle = '#000';
    context.fillRect(0, 0, G.res, G.res);
    context.fillStyle = '#fff';
    draw(context);
    // one blur for the lot
    const [, bx] = cpu2d();
    bx.fillStyle = '#000';
    bx.fillRect(0, 0, G.res, G.res);
    bx.filter = `blur(${blur}px)`;
    bx.drawImage(a, 0, 0);
    return bx.getImageData(0, 0, G.res, G.res).data;
  };
  const px = x => ((x - G.minX) / G.sx) * G.res;
  const pz = z => ((z - G.minZ) / G.sz) * G.res;
  const rectM = (ctx, r, grow = 0) =>
    ctx.fillRect(
      px(r.minX - grow),
      pz(r.minZ - grow),
      ((r.maxX - r.minX + 2 * grow) / G.sx) * G.res,
      ((r.maxZ - r.minZ + 2 * grow) / G.sz) * G.res,
    );
  const DARK = THEME.id === 'dark';
  // a road's ground (shared/roads.js). Straight north-south / east-west stretches are filled as rectangles, exactly as
  // before the roads became polylines (a filled path's edges come out a shade different); slanted ones and bends as
  // paths.
  const roadM = (ctx, r) => {
    const S = roadSegs(r);
    if (S.length === 1 && straight(S[0])) return rectM(ctx, segBox(S[0]));
    for (const s of S) {
      if (straight(s)) rectM(ctx, segBox(s));
    }
    ctx.beginPath();
    roadPath(
      ctx,
      r,
      (x, z) => [px(x), pz(z)],
      [G.res / G.sx, G.res / G.sz],
      s => !straight(s),
    );
    ctx.fill();
  };
  // Dark fantasy: streets get rounded corners where they meet (blur + threshold closes the inside corners)
  const rounded = (draw, r) => {
    const [c, x] = cpu2d();
    x.fillStyle = '#fff';
    draw(x);
    const [c2, y] = cpu2d();
    y.fillStyle = '#000';
    y.fillRect(0, 0, G.res, G.res);
    y.filter = `blur(${r}px)`;
    y.drawImage(c, 0, 0);
    const d = y.getImageData(0, 0, G.res, G.res);
    for (let index = 0; index < d.data.length; index += 4) {
      const v = d.data[index] > 127 ? 255 : 0;
      d.data[index] = d.data[index + 1] = d.data[index + 2] = v;
    }
    y.putImageData(d, 0, 0);
    return c2;
  };
  const cob = mask(ctx => {
    if (DARK) {
      ctx.drawImage(
        rounded(x => {
          for (const street of STREETS) {
            roadM(x, street);
          }
        }, 16),
        0,
        0,
      );
    } else {
      for (const street of STREETS) {
        roadM(ctx, street);
      }
    }
  });
  // Dark fantasy's dirt roads: they wander in long, gentle curves (the road data stays straight: only the painting
  // moves), straightening out towards each end so they still meet the roads they join; each is drawn from 3 m before
  // its start to 3 m past its end, so the joins overlap. The blobs, ruts, the cart tracks' grassy middle and the stones
  // all follow the same line.
  const wander = (s, t) => {
    let amp;
    if (s.h * 2 >= 4) {
      amp = 0.9;
    } else if (s.h * 2 >= 3) {
      amp = 1.35;
    } else {
      amp = 0.8;
    }
    const taper = Math.min(1, Math.max(0, t / 10), Math.max(0, (s.L - t) / 10));
    return (
      (Math.sin(t * 0.075 + s.phase * 0.37) +
        Math.sin(t * 0.19 + s.phase) * 0.45 +
        Math.sin(t * 0.61 + s.phase * 1.7) * 0.12) *
      amp *
      taper
    );
  };
  const walkRoad = (road, step, f) => {
    for (const s of roadSegs(road)) {
      for (let t = -3; t <= s.L + 3; t += step) {
        const o = wander(s, t);
        f(s.ax + s.dx * t + s.nx * o, s.az + s.dz * t + s.nz * o, t, s);
      }
    }
  };
  const cart = s => s.h * 2 >= 3 && s.h * 2 < 4; // the 3.5 m cart tracks: two ruts and grass down the middle
  // a dirt track drawn as a chain of overlapping blobs: ragged, slightly wandering edges
  // (its blobs take their sizes from a sequence of their own, and it draws from the world's exactly as often as it used
  // to, so the trees and decoration placed after it, from the world's sequence, stay where they were)
  let ts = 4049;
  const trnd = () => ((ts = (ts * 16807) % 2147483647) - 1) / 2147483646;
  const track = (ctx, road) => {
    for (const s of roadSegs(road)) {
      for (let t = 0; t <= s.L; t += 0.6) {
        random();
      }
    }
    walkRoad(road, 0.6, (cx, cz, t, s) => {
      const r = s.h * (0.8 + trnd() * 0.32);
      ctx.beginPath();
      ctx.ellipse(px(cx), pz(cz), (r / G.sx) * G.res, (r / G.sz) * G.res, 0, 0, 7);
      ctx.fill();
    });
  };
  // a line along a road's wandering middle, offset sideways by o metres
  const roadLine = (ctx, s, o) => {
    ctx.beginPath();
    for (let t = -3; t <= s.L + 3; t += 0.5) {
      const off = wander(s, t) + o;
      const cx = s.ax + s.dx * t + s.nx * off;
      const cz = s.az + s.dz * t + s.nz * off;
      if (t > -3) ctx.lineTo(px(cx), pz(cz));
      else ctx.moveTo(px(cx), pz(cz));
    }
    ctx.stroke();
  };
  // wheel ruts along the roads that carts use (not the 1.6 m footpaths)
  const ruts = mask(ctx => {
    if (!DARK) return;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = (0.6 / G.sx) * G.res;
    for (const road of DIRT_PATHS) {
      for (const s of roadSegs(road)) {
        if (s.h * 2 >= 3) {
          for (const o of [-0.78, 0.78]) {
            roadLine(ctx, s, o);
          }
        }
      }
    }
  }, 2);
  // the grassy hump between a cart track's ruts (the splat's alpha)
  const strip = mask(ctx => {
    if (!DARK) return;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = (0.75 / G.sx) * G.res;
    for (const road of DIRT_PATHS) {
      for (const s of roadSegs(road)) {
        if (cart(s)) roadLine(ctx, s, 0);
      }
    }
  }, 2);
  const dirt = mask(ctx => {
    for (const dirtPath of DIRT_PATHS) {
      if (DARK) track(ctx, dirtPath);
      else roadM(ctx, dirtPath);
    }
    ctx.beginPath();
    ctx.ellipse(px(52), pz(13), (9 / G.sx) * G.res, (8 / G.sz) * G.res, 0, 0, 7);
    ctx.fill();
    // trodden earth round the farm's buildings, the woodcutter's camp and the watch post, and under the fields
    for (const [x, z, rx, rz, a] of TRODDEN) {
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.ellipse(px(x), pz(z), (rx / G.sx) * G.res, (rz / G.sz) * G.res, 0, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const p of PROPS) {
      if (p.type === 'field') {
        rectM(ctx, { minX: p.x - p.w / 2, maxX: p.x + p.w / 2, minZ: p.z - p.d / 2, maxZ: p.z + p.d / 2 }, 0.6);
      }
    }
    for (const building of BUILDINGS) {
      rectM(
        ctx,
        {
          minX: building.cx - building.w / 2,
          maxX: building.cx + building.w / 2,
          minZ: building.cz - building.d / 2,
          maxZ: building.cz + building.d / 2,
        },
        0.9,
      );
    }
    for (const wall of WALLS) {
      rectM(
        ctx,
        {
          minX: Math.min(wall.x1, wall.x2),
          maxX: Math.max(wall.x1, wall.x2),
          minZ: Math.min(wall.z1, wall.z2),
          maxZ: Math.max(wall.z1, wall.z2),
        },
        1.6,
      );
    }
    for (let index = 0; index < 40; index++) {
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(px(randomBetween(-34, 60)), pz(randomBetween(-34, 34)), randomBetween(4, 14), 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
  const splatData = new Uint8Array(G.res * G.res * 4);
  for (let index = 0; index < G.res * G.res; index++) {
    splatData[index * 4] = cob[index * 4];
    splatData[index * 4 + 1] = dirt[index * 4];
    splatData[index * 4 + 2] = ruts[index * 4];
    splatData[index * 4 + 3] = DARK ? strip[index * 4] : 255;
  }
  const splat = new THREE.DataTexture(splatData, G.res, G.res);
  splat.magFilter = splat.minFilter = THREE.LinearFilter;
  splat.needsUpdate = true;
  // textures only a shader holds (onBeforeCompile): the map editor's 3D view frees them when it rebuilds
  out.ownTextures = [splat];
  const sampleMask = (arr, x, z) => {
    const i = Math.floor(pz(z)) * G.res + Math.floor(px(x));
    return i >= 0 && i < G.res * G.res ? arr[i * 4] / 255 : 0;
  };

  const groundMat = std({ map: T.grass.map, roughness: 0.95 });
  groundMat.onBeforeCompile = shader => {
    groundMat.userData.shader = shader;
    Object.assign(shader.uniforms, {
      tCob: { value: T.cobble.map },
      tDirt: { value: T.dirt.map },
      tSplat: { value: splat },
      tCobB: { value: T.cobble.bump },
      tCobN: { value: T.cobble.normal },
      tDirtN: { value: DARK && T.flagsP ? T.flagsP : T.dirt.normal },
      uNS: { value: normalMaps ? 1.0 : 0.0 },
      uCS: { value: THEME.cobbleScale || (normalMaps ? 4.6 : 3.2) },
      uMacro: { value: normalMaps ? 1.0 : 0.0 },
      uDark: { value: DARK ? 1.0 : 0.0 },
      uPhoto: { value: T.meadowP ? 1.0 : 0.0 },
      tMead: { value: T.meadowP?.map || T.grass.map },
      tMeadN: { value: T.meadowP?.normal || T.dirt.normal },
      tTrack: { value: T.trackP?.map || T.dirt.map },
      tTrackN: { value: T.trackP?.normal || T.dirt.normal },
      tMeadR: { value: T.meadowP?.arm || T.dirt.map },
      tTrackR: { value: T.trackP?.arm || T.dirt.map },
      tCobR: { value: T.cobble.arm || T.dirt.map },
      uArm: { value: T.meadowP?.arm && T.trackP?.arm && T.cobble.arm ? 1.0 : 0.0 },
      uPudT: { value: 0.81 },
      uFlag: { value: DARK && T.flagsP ? 1 : 0 },
      uWet: KIT_WET,
      uMin: { value: new THREE.Vector2(G.minX, G.minZ) },
      uSize: { value: new THREE.Vector2(G.sx, G.sz) },
    });
    shader.vertexShader =
      'varying vec3 vWP;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vWP = (modelMatrix * vec4(position,1.0)).xyz;',
      );
    shader.fragmentShader =
      'varying vec3 vWP; uniform sampler2D tCob, tDirt, tSplat, tCobB, tCobN, tDirtN, tMead, tMeadN, tTrack, tTrackN, tMeadR, tTrackR, tCobR; uniform vec2 uMin, uSize; uniform float uNS, uCS, uMacro, uDark, uPhoto, uArm, uPudT, uFlag, uWet; float gCw, gDw, gPud, gJt, gFl = 0.0; vec3 gFlN = vec3(0.0, 0.0, 1.0); vec2 gRutG;\nfloat gpH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\nfloat gpN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gpH(i), gpH(i + vec2(1, 0)), f.x), mix(gpH(i + vec2(0, 1)), gpH(i + vec2(1, 1)), f.x), f.y); }\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        vec2 wuv = vWP.xz;
        vec3 grass = texture2D(map, wuv / 7.0).rgb;
        grass = mix(grass, texture2D(map, wuv / 29.0 + 0.37).rgb, 0.4);
        vec3 cobC = texture2D(tCob, wuv / uCS).rgb;
        vec3 dirtC = texture2D(tDirt, wuv / 5.0).rgb;
        vec3 sp = texture2D(tSplat, (wuv - uMin) / uSize).rgb;
        float brk = texture2D(tDirt, wuv / 37.0).r;
        float h = texture2D(tCobB, wuv / uCS).r;
        float cw = smoothstep(0.3, 0.62, sp.r + (brk - 0.42) * 0.6);
        float dw = smoothstep(0.25, 0.7, sp.g + (brk - 0.42) * 0.8);
        float pud = 0.0, rut = 0.0; gRutG = vec2(0.0); gJt = 0.0;
        vec2 armG = vec2(1.0, 0.95), armT = vec2(1.0, 0.95), armC = vec2(1.0, 0.8);
        if (uDark > 0.5) {
          // ragged street edges: near the edge only the raised stones survive and the joints become dirt
          float cwr = smoothstep(0.32, 0.6, sp.r + (brk - 0.42) * 0.5 + (h - 0.35) * 0.9);
          float verge = smoothstep(0.03, 0.3, sp.r) * (1.0 - cwr);            // a muddy, trodden strip along the cobbles
          cw = cwr; dw = max(dw, verge * 0.85);
          if (uPhoto > 0.5 && cw < 0.999) {   // Dark fantasy's photo-scanned meadow and tracks (18 Nov 2026), only where the cobbles don't cover them; two scales, turned, so the repeat doesn't show
            vec2 r2 = vec2(wuv.x * 0.8 - wuv.y * 0.6, wuv.x * 0.6 + wuv.y * 0.8);
            float strip = texture2D(tSplat, (wuv - uMin) / uSize).a;   // the grassy middle of a cart track
            if (dw < 0.999 || strip > 0.01) grass = mix(texture2D(tMead, wuv / 3.2).rgb, texture2D(tMead, r2 / 7.7 + 0.31).rgb, 0.4);
            if (dw > 0.001) dirtC = mix(texture2D(tTrack, wuv / 3.0).rgb, texture2D(tTrack, r2 / 6.9 + 0.57).rgb, 0.35);
            // (3 Dec 2026) the track's fine grain: the same scan at a third of the size, turned, so the road keeps detail up close
            if (dw > 0.001) dirtC *= clamp(mix(1.0, dot(texture2D(tTrack, r2 / 0.95 + 0.13).rgb, vec3(0.3, 0.59, 0.11)) / 0.11, 0.38), 0.6, 1.45);
            if (uArm > 0.5) { armG = texture2D(tMeadR, wuv / 3.2).rg; armT = texture2D(tTrackR, wuv / 3.0).rg; }
            // where grass meets road, each one's texture decides: bright blades reach into the track, its stones into the grass
            float gl = dot(grass, vec3(0.3, 0.59, 0.11)) / 0.055 - 1.0, dl = dot(dirtC, vec3(0.3, 0.59, 0.11)) / 0.1 - 1.0, eb = dw * (1.0 - dw) * 4.0;
            dw = clamp(dw + (dl - gl) * 0.45 * eb, 0.0, 1.0);
            dw *= 1.0 - smoothstep(0.3, 0.7, strip + gl * 0.25 + (brk - 0.42) * 0.6) * 0.92;
          }
          // meadow: lush, dry and mossy patches at a large scale
          float m1 = texture2D(tDirt, wuv / 61.0 + 0.13).r, m2 = texture2D(tDirt, wuv / 23.0 + 0.71).r;
          grass *= mix(vec3(0.82, 0.9, 0.7), vec3(1.18, 1.08, 0.86), smoothstep(0.35, 0.65, m1));
          grass = mix(grass, grass * vec3(0.72, 0.86, 0.66), smoothstep(0.55, 0.75, m2) * 0.8);
          // the cobbles (3 Dec 2026, the user: better textures): stones not all alike (some darker, some paler, worn smooth on the main
          // ways), dirt packed in the joints and moss in the quiet corners, and near the street's edge the joints full of earth and grass
          if (cw > 0.001) {
            float jt = 1.0 - smoothstep(0.14, 0.42, h), mossN = texture2D(tDirt, wuv / 13.0 + 0.27).r, tone = texture2D(tDirt, wuv / 2.9 + 0.61).r;
            float edgeF = 1.0 - smoothstep(0.55, 0.98, cw);
            cobC *= mix(0.8, 1.14, tone) * mix(vec3(1.0), vec3(1.06, 1.0, 0.9), smoothstep(0.5, 0.8, m1));
            vec3 fill = mix(dirtC * vec3(0.62, 0.56, 0.48), vec3(0.03, 0.045, 0.018), smoothstep(0.48, 0.72, mossN) * 0.85);
            fill = mix(fill, grass * 0.8, edgeF * 0.7);
            gJt = jt * mix(0.55, 1.0, edgeF);
            cobC = mix(cobC, fill, gJt);
            if (uArm > 0.5) armC = texture2D(tCobR, wuv / uCS).rg;
            // (5 Dec 2026, the user: more with the textures) the market square paved in big flagstones instead of cobbles, the cobbles
            // creeping back in over its ragged edge; colour and a height (alpha) from one texture, the relief worked out from the height.
            // The shader had no texture unit left (16, all used), so the flagstones take tDirtN's: with the photo scans the painted dirt's
            // normals aren't used (the track scan's are)
            if (uFlag > 0.5) { vec2 q = abs(wuv); gFl = 1.0 - smoothstep(8.2, 10.4, max(q.x, q.y) + (brk - 0.42) * 4.0); }
            if (gFl > 0.001) { vec2 fu = wuv / 2.2; vec4 f = texture2D(tDirtN, fu); float e = 1.0 / 1024.0;
              float hx = texture2D(tDirtN, fu + vec2(e, 0.0)).a - f.a, hz = texture2D(tDirtN, fu + vec2(0.0, e)).a - f.a;
              gFlN = normalize(vec3(-hx * 18.0, -hz * 18.0, 1.0));
              cobC = mix(cobC, f.rgb * mix(0.55, 0.8, f.a), gFl); h = mix(h, clamp(0.1 + f.a * 0.5, 0.0, 1.0), gFl); gJt *= 1.0 - gFl;
              armC = mix(armC, vec2(mix(0.55, 1.0, f.a), 0.85), gFl); }
          }
          // wheel ruts and puddles that collect in them and in hollows of the road
          rut = sp.b * dw;
          vec2 suv = (wuv - uMin) / uSize, e = vec2(1.5 / 1024.0, 0.0);
          gRutG = vec2(texture2D(tSplat, suv + e.xy).b - texture2D(tSplat, suv - e.xy).b, texture2D(tSplat, suv + e.yx).b - texture2D(tSplat, suv - e.yx).b) * dw;
          float hol = texture2D(tDirt, wuv / 11.0 + 0.4).r * 0.6 + texture2D(tDirt, wuv / 4.3 + 0.2).r * 0.4;
          pud = smoothstep(0.55, 0.62, hol * 0.85 + rut * 0.32) * max(dw, cw * (1.0 - h) * 1.3);
          // (5 Dec 2026, the user: puddles on the cobbles) shallow puddles in dips of the paving: the water fills the joints first,
          // then covers the lower stones, the higher ones standing out of it; scattered patches a metre or two across
          if (cw > 0.001) { float hc = gpN(mat2(0.8, -0.6, 0.6, 0.8) * wuv / 2.4);   // smooth noise, one octave (two were about 0.6 ms of GPU time in town: 5 Dec 2026); the stones' own height breaks the edges
            pud = max(pud, smoothstep(0.0, 0.04, hc - uPudT + (0.45 - h) * 0.25) * cw * 0.92); }
          dirtC *= mix(vec3(1.08, 0.94, 0.78), vec3(0.85, 0.78, 0.68), smoothstep(0.3, 0.7, m2));   // brown, muddy track
        }
        vec3 col = mix(grass, dirtC * (1.0 - rut * 0.6), dw);
        col = mix(col, cobC * mix(0.75, 1.0, h), cw);
        col *= mix(1.0, mix(0.7, 1.15, texture2D(tDirt, wuv / 19.0 + 0.5).r) * mix(0.85, 1.1, brk), uMacro); // break up tiling
        col = mix(col, col * vec3(0.32, 0.33, 0.35), clamp(pud, 0.0, 1.0));      // standing water: dark and glossy
        diffuseColor.rgb *= col;
        float groundRough = mix(mix(0.95, 0.8, cw), 0.06, clamp(pud, 0.0, 1.0)); gCw = cw; gDw = dw; gPud = clamp(pud, 0.0, 1.0);
        if (uArm > 0.5 && uPhoto > 0.5) {   // the scans' own ambient occlusion and roughness (3 Dec 2026), blended like their colours
          vec2 a = mix(mix(armG, armT, dw), mix(armC, vec2(armC.r, 0.97), gJt), cw);
          float aoMean = mix(0.86, 0.76, cw * (1.0 - gJt));   // each map's average AO (tools/ground_textures_2k.py): divided out, so the creases darken and the tops brighten but the ground as a whole stays as bright as before
          diffuseColor.rgb *= clamp(mix(1.0, a.r / aoMean, 0.85), 0.55, 1.2);
          groundRough = mix(clamp(a.g * 1.05, 0.55, 1.0), 0.06, gPud);
        }
        groundRough *= 1.0 - uWet * 0.35 * cw; diffuseColor.rgb *= 1.0 - uWet * 0.12 * cw;   // (5 Dec 2026) dew on the paving from dusk to dawn (KIT_WET, src/render/models.js)`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = groundRough;')
        .replace(
          '#include <normal_fragment_maps>',
          `
        if (uNS > 0.0) {
          vec3 nc = texture2D(tCobN, vWP.xz / uCS).xyz * 2.0 - 1.0;
          if (gFl > 0.001) nc = mix(nc, gFlN, gFl);   // the flagstones' relief
          vec3 nd = uFlag > 0.5 ? vec3(0.0, 0.0, 1.0) : texture2D(tDirtN, vWP.xz / 5.0).xyz * 2.0 - 1.0;   // (with the flagstones, tDirtN holds them: the photo track's normals take the dirt's place)
          vec3 ng = vec3(0., 0., 1.);
          if (uPhoto > 0.5 && gCw < 0.999) { if (gDw > 0.001) { nd = texture2D(tTrackN, vWP.xz / 3.0).xyz * 2.0 - 1.0;
              vec2 r2n = vec2(vWP.x * 0.8 - vWP.z * 0.6, vWP.x * 0.6 + vWP.z * 0.8); nd.xy += (texture2D(tTrackN, r2n / 0.95 + 0.13).xy * 2.0 - 1.0) * 0.55; }   // (the fine grain's relief)
            if (gDw < 0.999) ng = texture2D(tMeadN, vWP.xz / 3.2).xyz * 2.0 - 1.0; }
          vec3 tn = normalize(mix(mix(mix(ng * vec3(0.8, 0.8, 1.), nd * vec3(0.6, 0.6, 1.), gDw), nc * vec3(1.6, 1.6, 1.), gCw), vec3(0., 0., 1.), gPud));
          // ground plane: tangent = +x, bitangent = +z (world uv = xz), normal = +y
          vec3 nw = normalize(vec3(tn.x + gRutG.x * 2.5, tn.z, tn.y + gRutG.y * 2.5));   // ruts: grooves catch the light
          normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz);
        }`,
        );
  };
  // Dark fantasy: the ground ends at the quay's edge; spread over the harbour (x -170 to 210) it hid the water under a
  // flat field
  const GX0 = DARK ? QUAY_X - 0.05 : -170;
  const GX1 = 210;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(GX1 - GX0, 340), groundMat);
  ground.rotation.x = -PI / 2;
  ground.position.set((GX0 + GX1) / 2, 0, 0);
  ground.receiveShadow = true;
  ground.name = 'ground';
  town.add(ground);

  // Pavements: Poly Haven's stone_pathway_02 setts, a path PP wide from every door to the nearest street, round the
  // other buildings (a search on a grid, below).
  // Built from cells of about a metre, so the bits over the streets' cobbles, inside a building or past the quay drop
  // out; one geometry, its UVs in world space so the setts run on across the cells. paveAt(x, z) for the grass. 5 cm
  // high, its top at 3 cm. (A first try also ran a band round every building: it looked wrong.)
  const PAVE = new Set();
  const paveKey = (x, z) => Math.floor(x * 2) + ',' + Math.floor(z * 2);
  const paveAt = (x, z) => PAVE.has(paveKey(x, z));
  if (DARK && M.pave) {
    const PP = 1.6;
    const PS = 3.2;
    const Y0 = -0.02;
    const Y1 = 0.03;
    const pos = [];
    const uv = [];
    const idx = [];
    const inBld = (x, z, m = 0) =>
      BUILDINGS.some(
        building => Math.abs(x - building.cx) < building.w / 2 + m && Math.abs(z - building.cz) < building.d / 2 + m,
      );
    const quad = (a, b, c, d, flip) => {
      const n = pos.length / 3;
      for (const [x, y, z, u, v] of [a, b, c, d]) {
        pos.push(x, y, z);
        uv.push(u / PS, v / PS);
      }
      if (flip) idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
      else idx.push(n, n + 2, n + 1, n, n + 3, n + 2);
    };
    const cell = (x0, z0, x1, z1) => {
      // a slab, if no corner of it is on a street (or its soft edge) and it isn't in a building or past the quay
      const mx = (x0 + x1) / 2;
      const mz = (z0 + z1) / 2;
      if (
        Math.max(
          sampleMask(cob, mx, mz),
          sampleMask(cob, x0, z0),
          sampleMask(cob, x1, z0),
          sampleMask(cob, x0, z1),
          sampleMask(cob, x1, z1),
        ) > 0.2 ||
        inBld(mx, mz) ||
        mx < QUAY_X + 0.3
      ) {
        return false;
      }
      quad([x0, Y1, z0, x0, z0], [x1, Y1, z0, x1, z0], [x1, Y1, z1, x1, z1], [x0, Y1, z1, x0, z1]); // top
      // the four 5 cm edges
      quad([x0, Y0, z1, x0, 0], [x1, Y0, z1, x1, 0], [x1, Y1, z1, x1, 0.05], [x0, Y1, z1, x0, 0.05], 1);
      quad([x1, Y0, z0, x1, 0], [x0, Y0, z0, x0, 0], [x0, Y1, z0, x0, 0.05], [x1, Y1, z0, x1, 0.05], 1);
      quad([x1, Y0, z1, z1, 0], [x1, Y0, z0, z0, 0], [x1, Y1, z0, z0, 0.05], [x1, Y1, z1, z1, 0.05], 1);
      quad([x0, Y0, z0, z0, 0], [x0, Y0, z1, z1, 0], [x0, Y1, z1, z1, 0.05], [x0, Y1, z0, z0, 0.05], 1);
      for (let x = x0; x < x1; x += 0.5) {
        for (let z = z0; z < z1; z += 0.5) {
          PAVE.add(paveKey(x + 0.01, z + 0.01));
        }
      }
      return true;
    };
    const leg = (ax, az, bx, bz) => {
      // an axis-aligned stretch of path from (ax, az) to (bx, bz), PP wide, in cells of about a metre
      const alongX = Math.abs(bx - ax) > Math.abs(bz - az);
      const a0 = alongX ? Math.min(ax, bx) : Math.min(az, bz);
      const a1 = alongX ? Math.max(ax, bx) : Math.max(az, bz);
      const n = Math.max(1, Math.round(a1 - a0));
      const st = (a1 - a0) / n;
      for (let index = 0; index < n; index++) {
        if (alongX) cell(a0 + index * st, az - PP / 2, a0 + (index + 1) * st, az + PP / 2);
        else cell(ax - PP / 2, a0 + index * st, ax + PP / 2, a0 + (index + 1) * st);
      }
    };
    // the route: the cheapest way over a grid a metre apart (lined up on the door) from the door to a street, round the
    // buildings, each step 1 and each turn 3 more, so the paths keep straight and turn as few times as they can; the
    // first step goes straight out of the door. Up to 40 m inside the walls; none if no street can be reached
    const DIRS = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ];
    const N = 81;
    const HALF = 40;
    for (const building of BUILDINGS) {
      if (!building.door) continue;
      const x0 = building.cx - building.w / 2;
      const x1 = building.cx + building.w / 2;
      const z0 = building.cz - building.d / 2;
      const z1 = building.cz + building.d / 2;
      const at = building.door.at;
      const [dx, dz, ox, oz] = {
        s: [0, 1, building.cx + at, z1],
        n: [0, -1, building.cx - at, z0],
        e: [1, 0, x1, building.cz - at],
        w: [-1, 0, x0, building.cz + at],
      }[building.door.side];
      // grid node (i, j) is the point (ox + i - HALF, oz + j - HALF)
      const free = new Uint8Array(N * N);
      const goal = new Uint8Array(N * N);
      for (let j = 0; j < N; j++) {
        for (let index = 0; index < N; index++) {
          const x = ox + index - HALF;
          const z = oz + j - HALF;
          const k = j * N + index;
          if (Math.abs(x) > 33.5 || Math.abs(z) > 33.5 || x < QUAY_X + 1 || inBld(x, z, 0.9)) continue;
          free[k] = 1;
          if (sampleMask(cob, x, z) > 0.6) goal[k] = 1;
        }
      }
      const cost = new Float32Array(N * N * 4).fill(Infinity);
      const from = new Int32Array(N * N * 4).fill(-1);
      const index = DIRS.findIndex(([a, c]) => a === dx && c === dz);
      const si = HALF + dx;
      const sj = HALF + dz;
      const s0 = (sj * N + si) * 4 + index;
      const open = free[sj * N + si] ? [s0] : [];
      cost[s0] = 1;
      let end = -1;
      while (open.length) {
        // (a few thousand nodes: a plain search for the cheapest is quick enough, once, at load)
        let bi = 0;
        for (let q = 1; q < open.length; q++) {
          if (cost[open[q]] < cost[open[bi]]) bi = q;
        }
        const st = open[bi];
        open[bi] = open[open.length - 1];
        open.pop();
        const k = st >> 2;
        const dir = st & 3;
        if (goal[k]) {
          end = st;
          break;
        }
        const i = k % N;
        const j = (k / N) | 0;
        for (let nd = 0; nd < 4; nd++) {
          if ((nd + 2) % 4 === dir) continue;
          const ni = i + DIRS[nd][0];
          const nj = j + DIRS[nd][1];
          if (ni < 0 || nj < 0 || ni >= N || nj >= N || !free[nj * N + ni]) continue;
          const ns = (nj * N + ni) * 4 + nd;
          const c = cost[st] + 1 + (nd === dir ? 0 : 3);
          if (c < cost[ns] && c < 60) {
            if (cost[ns] === Infinity) open.push(ns);
            cost[ns] = c;
            from[ns] = st;
          }
        }
      }
      if (end < 0) {
        // no route (the hall's door is hard by the clock tower): straight out to a street, if one is within 8 m
        for (let t = 0.5; t < 8; t += 0.5) {
          const x = ox + dx * t;
          const z = oz + dz * t;
          if (sampleMask(cob, x, z) > 0.5) {
            leg(ox, oz, x + dx * 0.5, z + dz * 0.5);
            break;
          }
          if (inBld(x, z, 0.1)) break;
        }
        continue;
      }
      const pts = [];
      for (let st = end; st >= 0; st = from[st]) {
        const k = st >> 2;
        pts.push([ox + (k % N) - HALF, oz + ((k / N) | 0) - HALF]);
      }
      pts.push([ox, oz]);
      pts.reverse();
      // straight runs, each a leg, run a little past their ends so the turns are filled
      for (let a = 0; a < pts.length - 1; ) {
        let c = a + 1;
        const sx = Math.sign(pts[c][0] - pts[a][0]);
        const sz = Math.sign(pts[c][1] - pts[a][1]);
        while (
          c + 1 < pts.length &&
          Math.sign(pts[c + 1][0] - pts[c][0]) === sx &&
          Math.sign(pts[c + 1][1] - pts[c][1]) === sz
        ) {
          c++;
        }
        const e0 = a ? PP / 2 : 0;
        const e1 = c === pts.length - 1 ? 0.5 : PP / 2;
        leg(pts[a][0] - sx * e0, pts[a][1] - sz * e0, pts[c][0] + sx * e1, pts[c][1] + sz * e1);
        a = c;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(idx);
    geometry.computeVertexNormals();
    const pave = new THREE.Mesh(geometry, M.pave);
    pave.receiveShadow = true;
    pave.name = 'pavements';
    town.add(pave);
  }

  // real 3D grass: instanced clumps of curved blades + wildflowers, patchy meadows
  let VEG;
  if (THEME.world.style === 'fantasy') {
    VEG = 'fae';
  } else if (THEME.tex.grim) {
    VEG = 'dry';
  } else {
    VEG = 'lush';
  }
  {
    const FIELDS = PROPS.filter(p => p.type === 'field');
    const WATERS = PROPS.filter(p => p.zone === 'town' && p.type === 'water');
    const inBuilding = (x, z) =>
      BUILDINGS.some(
        building =>
          Math.abs(x - building.cx) < building.w / 2 + 0.35 && Math.abs(z - building.cz) < building.d / 2 + 0.35,
      );
    const BARE = PROPS.filter(
      p => p.zone === 'town' && p.type === 'patch' && (p.kind === 'burnt' || p.kind === 'rocky'),
    );
    const accept = (x, z) => {
      if (x < QUAY_X + 1.5 || inBuilding(x, z)) return 0;
      // (the farm's fields: their own crops)
      if (
        x > 60 &&
        FIELDS.some(field => Math.abs(x - field.x) < field.w / 2 + 0.2 && Math.abs(z - field.z) < field.d / 2 + 0.2)
      ) {
        return 0;
      }
      // (the quay's boardwalk)
      if (M.quay && x < -33.2 && Math.abs(z) < 33.2) return 0;
      // (the pavements)
      if (paveAt(x, z)) return 0;
      // (the water, its mud thinly grassed)
      for (const water of WATERS) {
        if (Math.abs(x - water.x) < water.w && Math.abs(z - water.z) < water.d && inWater(water, x, z, 1.6)) {
          return inWater(water, x, z, 0.6) ? 0 : 0.35;
        }
      }
      {
        // the snow round the glacier's mouth
        const distance = Math.hypot(x - GLACIER.mouth.x - 0.5, z - GLACIER.mouth.z);
        if (distance < 7.5) return Math.max(0, (distance - 5.5) / 2);
      }
      // walls (only their foot since the forests past them are open and grassed)
      if (x < 34.8 && Math.abs(z) < 35.4 && (Math.abs(z) > 33.2 || x > 33.2) && !(x > 33 && Math.abs(z) < 3.5)) {
        return 0;
      }
      // (scorched and stony ground, sparse)
      for (const p of BARE) {
        if (Math.abs(x - p.x) < p.w / 2 && Math.abs(z - p.z) < p.d / 2) {
          const u = ((x - p.x) / p.w) * 2;
          const v = ((z - p.z) / p.d) * 2;
          if (u * u + v * v < 0.6) return p.kind === 'burnt' ? 0.12 : 0.45;
        }
      }
      const cb = sampleMask(cob, x, z);
      let dt = sampleMask(dirt, x, z);
      let verge = 0;
      // grass on a cart track's middle, and thicker along road edges
      if (DARK) {
        dt *= 1 - sampleMask(strip, x, z) * 0.85;
        verge = Math.max(0, 1 - Math.abs(dt - 0.32) / 0.22);
      }
      return Math.max(0, 1 - cb * 6) * Math.max(0, 1 - dt * 1.3) * (1 + verge * 0.9);
    };
    town.add(
      makeGrass({
        uTime,
        count: Math.round(64000 * THEME.world.grass),
        accept,
        area: { minX: -34, maxX: 154, minZ: -98, maxZ: 98 },
        palette: VEG,
        chunk: DARK ? 10 : 0,
        tufts: DARK ? T.grassTufts : null,
      }),
    );
    // stones on the dirt roads (Dark fantasy): mostly towards the edges and in the ruts, half sunk; instanced in 20 m
    // chunks so the ones off screen aren't drawn, no shadows of their own
    if (DARK && T.rockP) {
      const cells = new Map();
      const o = new THREE.Object3D();
      // their own sequence, so the world's (trees, decoration) stays as it was
      let ps = 911;
      const random = createSequence(ps);
      const randomBetween = (min, max) => min + random() * (max - min);
      for (const road of DIRT_PATHS) {
        walkRoad(road, 1.1, (cx, cz, t, s) => {
          if (random() > (s.h * 2 >= 3 ? 0.3 : 0.1)) return;
          const side = random() < 0.5 ? -1 : 1;
          const u = random();
          let across;
          if (u < 0.55) {
            across = side * s.h * randomBetween(0.6, 1.05);
          } else if (u < 0.8 && s.h * 2 >= 3) {
            across = side * randomBetween(0.6, 0.95);
          } else {
            across = randomBetween(-0.8, 0.8) * s.h;
          }
          const x = cx + s.nx * across + randomBetween(-0.3, 0.3);
          const z = cz + s.nz * across + randomBetween(-0.3, 0.3);
          const r = random() < 0.12 ? randomBetween(0.18, 0.32) : randomBetween(0.05, 0.16);
          const k = Math.floor(x / 20) + ':' + Math.floor(z / 20);
          (cells.get(k) || cells.set(k, []).get(k)).push([x, z, r]);
        });
      }
      const pm = projectFromThreeSides(std({ map: T.rockP.map, color: 0x9a948a, roughness: 0.92 }), 0.9);
      for (const list of cells.values()) {
        const mesh = new THREE.InstancedMesh(PEBBLE, pm, list.length);
        list.forEach(([x, z, r], index) => {
          o.position.set(x, -r * 0.25, z);
          o.rotation.set(randomBetween(-0.3, 0.3), randomBetween(0, 6.3), randomBetween(-0.3, 0.3));
          o.scale.set(r * randomBetween(0.8, 1.3), r, r * randomBetween(0.8, 1.3));
          o.updateMatrix();
          mesh.setMatrixAt(index, o.matrix);
        });
        mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        town.add(mesh);
      }
    }
  }

  // =========================================================== WATER + QUAY + PIER
  {
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 340),
      std({
        color: 0x1f4b55,
        roughness: 0.06,
        metalness: 0.15,
        normalMap: T.waterNormal,
        normalScale: new THREE.Vector2(0.35, 0.35),
        transparent: true,
        opacity: 0.93,
      }),
    );
    water.material.normalMap.repeat.set(14, 34);
    // (the water shows again; it was a bright cyan beside the dark grade)
    if (DARK) {
      water.material.envMapIntensity = 0.45;
      water.material.color.set(0x12292e);
    }
    // Dark fantasy: where the water meets the quay wall a pale line of foam that breathes and breaks, and broken scum
    // drifting a metre out, instead of a hard dark edge (worked out per pixel, no textures)
    if (DARK) {
      const material = water.material;
      material.onBeforeCompile = shader => {
        shader.uniforms.uTime = uTime;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vHw;')
          .replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n  vHw = (modelMatrix * vec4(transformed, 1.0)).xyz;',
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
uniform float uTime; varying vec3 vHw;
float hH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float hN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hH(i), hH(i + vec2(1, 0)), f.x), mix(hH(i + vec2(0, 1)), hH(i + vec2(1, 1)), f.x), f.y); }`,
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
  float qd = ${(QUAY_X - 1.2).toFixed(2)} - vHw.x;   // metres out from the quay wall's face (the wall is 1.2 m thick)
  if (qd < 2.2 && abs(vHw.z) < 60.0) { float t = uTime * 0.35, n = hN(vec2(vHw.z * 1.3 + t, t * 0.7)), n2 = hN(vec2(vHw.z * 6.0 - t * 1.7, qd * 5.0 + t));
    float line = 1.0 - smoothstep(0.02, 0.18 + 0.3 * n, qd);   // the foam against the wall, its width breathing
    float scum = smoothstep(0.72, 0.9, n2) * (1.0 - smoothstep(0.2, 1.4, qd));   // broken bits drifting out
    float f = clamp(line * (0.7 + 0.3 * n2) + scum * 0.45, 0.0, 1.0) * smoothstep(60.0, 57.0, abs(vHw.z));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.37, 0.37), f * 0.85); diffuseColor.a = mix(diffuseColor.a, 1.0, f); gHf = f; }`,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.5, gHf);',
          )
          .replace('void main() {', 'float gHf = 0.0;\nvoid main() {');
      };
      material.customProgramCacheKey = () => 'harbourWater';
    }
    water.rotation.x = -PI / 2;
    water.position.set(QUAY_X - 70, -0.7, 0);
    water.receiveShadow = true;
    town.add(water);
    out.water = water;
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(140, 340), std({ color: 0x0c2026, roughness: 1 }));
    bed.rotation.x = -PI / 2;
    bed.position.set(QUAY_X - 70, -2.4, 0);
    town.add(bed);
    const batch = new Batch();
    // Dark fantasy: wet and dark where the water laps it, green slime just above the waterline: the quay wall's face,
    // and the pier's poles, the ships' and rowboats' hulls. wetLine(m): a copy of m with that in its shader (one copy
    // per material)
    const WET = new Map();
    const wetLine = m => {
      if (!DARK) return m;
      if (WET.has(m)) return WET.get(m);
      const material = m.clone();
      material.onBeforeCompile = shader => {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vQw;')
          .replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n  vQw = (modelMatrix * vec4(transformed, 1.0)).xyz;',
          );
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vQw;')
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
  if (vQw.y < -0.44) { float h = vQw.x + vQw.z, wl = -0.7 + 0.12 * sin(h * 0.9) * sin(h * 0.37 + 1.3);   // the waterline, a little uneven
    float wet = 1.0 - smoothstep(wl + 0.05, wl + 0.45, vQw.y), slime = smoothstep(wl - 0.1, wl + 0.05, vQw.y) * (1.0 - smoothstep(wl + 0.12, wl + 0.4, vQw.y)), dry = 1.0 - smoothstep(-0.52, -0.44, vQw.y);   // (dry above -0.44 m: the pier's deck is at -0.38)
    wet *= dry; slime *= dry;
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.55, 0.55, 0.52), wet); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.75, 0.42), slime * 0.85); gQw = wet; }`,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.35, gQw);',
          )
          .replace('void main() {', 'float gQw = 0.0;\nvoid main() {');
      };
      material.customProgramCacheKey = () => 'wetLine';
      WET.set(m, material);
      return material;
    };
    const quayMat = wetLine(M.stone);
    batch.add(quayMat, boxGeo(1.2, 2.6, 120, 3), QUAY_X - 0.6, -1.25, 0);
    // a boardwalk of weathered planks along the quay's edge inside the town, from just over the wall's lip to the town
    // walls' ends (x -34): Poly Haven's weathered_brown_planks, the boards running across it
    if (M.quay) {
      batch.add(M.quay, boxGeo(-33.4 - (QUAY_X - 0.25), 0.07, 66, 2.4), (QUAY_X - 0.25 - 33.4) / 2, 0.04, 0);
    }
    // bollards
    for (let z = -28; z <= 28; z += 7) {
      batch.add(M.iron, new THREE.CylinderGeometry(0.16, 0.2, 0.6, 10), QUAY_X + 0.4, 0.3, z);
    }
    // pier deck + posts
    const pw = PIER.maxX - PIER.minX;
    const pd = PIER.maxZ - PIER.minZ;
    const pcx = (PIER.minX + PIER.maxX) / 2;
    const pcz = (PIER.minZ + PIER.maxZ) / 2;
    // (Dark fantasy, the scanned pier below replaces this one, which is still built, into a batch that's thrown away,
    // so the random sequence everything after it is placed from stays the same)
    const SCAN_PIER = DARK && MODELS.ph.modular_wooden_pier;
    const pb = SCAN_PIER ? new Batch() : batch;
    for (let index = 0; index < pw / 0.32; index++) {
      pb.add(
        M.wood,
        boxGeo(0.3, 0.12, pd + randomBetween(-0.1, 0.1), 2),
        PIER.minX + 0.16 + index * 0.32,
        0.08,
        pcz + randomBetween(-0.05, 0.05),
        0,
        randomBetween(-0.01, 0.01),
      );
    }
    for (let x = PIER.minX + 0.4; x < PIER.maxX; x += 2.2) {
      for (const z of [PIER.minZ + 0.2, PIER.maxZ - 0.2]) {
        pb.add(M.woodDark, new THREE.CylinderGeometry(0.15, 0.15, 3, 8), x, -1.2, z);
      }
    }
    pb.add(M.woodDark, boxGeo(pw, 0.2, 0.2, 2), pcx, -0.1, PIER.minZ + 0.1);
    pb.add(M.woodDark, boxGeo(pw, 0.2, 0.2, 2), pcx, -0.1, PIER.maxZ - 0.1);
    if (SCAN_PIER) {
      // Poly Haven's modular_wooden_pier (CC0): one section (planks on poles) repeated along the pier, turned to run
      // out from the quay
      // (overlapping a quarter: one section's planks stop short of its ends)
      const sec = SCAN_PIER;
      const L = sec[0].size.z;
      const n = Math.ceil(pw / (L * 0.75));
      const w = pd / sec[0].size.x;
      for (let index = 0; index < n; index++) {
        for (const p of sec) {
          batch.add(
            wetLine(tonedMaterial(p.mat)),
            p.geo,
            PIER.minX + L / 2 + (index * (pw - L)) / (n - 1),
            0.12 - p.size.y + index * 0.004,
            pcz,
            0,
            PI / 2 + (index % 2) * PI,
            0,
            w,
            1,
            1,
          );
        }
      }
    }
    // rowboats
    const hull = new THREE.SphereGeometry(1, 18, 8, 0, PI * 2, PI / 2, PI / 2);
    for (const [x, z, r] of [
      [-42, 4.6, 0.1],
      [-44.5, 11.2, -0.15],
      [-39, -6, 0.4],
    ]) {
      const lift = DARK ? 0.22 : 0; // (Dark fantasy, with the water showing, only the seats stood out of it)
      batch.add(wetLine(M.woodDark), hull, x, -0.45 + lift, z, 0, PI / 2 + r, 0, 0.75, 0.45, 2.2);
      batch.add(M.wood, boxGeo(1.3, 0.06, 0.25), x, -0.55 + lift, z, 0, r);
    }
    // the harbour's rocks: scanned coast rocks (CC0) breaking the water: clusters out in the harbour, rubble at the
    // foot of the quay wall, and a stretch of rocky shore past each end of the town wall; clear of the pier and the
    // rowboats; darker than the scans (wet rock); a random sequence of their own
    const P = MODELS.ph;
    // two Dutch sailing ships (Poly Haven, CC0) moored in the harbour, lying along the quay: the big one south of the
    // pier, a smaller one to the north; sunk to about a third of the hull's height; their sails cut out, not
    // see-through
    const SHIPS = [
      ['dutch_ship_large_01', -50, -11],
      ['dutch_ship_medium', -48, 29],
    ].filter(([id]) => DARK && P[id]);
    const sailMat = new Map();
    for (const [id, x, z] of SHIPS) {
      const parts = P[id];
      const hull = parts.find(part => /hull/.test(part.mat.name)) || parts[0];
      const y = -0.7 - hull.geo.boundingBox.max.y * 0.3;
      for (const part of parts) {
        let m = tonedMaterial(part.mat);
        if (/sails/.test(part.mat.name)) {
          if (!sailMat.has(m)) {
            const material = m.clone();
            material.transparent = false;
            material.alphaTest = 0.5;
            material.depthWrite = true;
            material.side = THREE.DoubleSide;
            sailMat.set(m, material);
          }
          m = sailMat.get(m);
        }
        batch.add(/sails/.test(part.mat.name) ? m : wetLine(m), part.geo, x, y, z, 0, PI / 2, 0, 1, 1, 1);
      }
    }
    // (length along z once turned, beam along x)
    const shipAt = SHIPS.map(([id, x, z]) => [x, z, P[id][0].size.x / 2 + 1, P[id][0].size.z / 2 + 1]);
    if (P.coast_rocks_05) {
      let hs = 9157;
      const hr = () => ((hs = (hs * 16807) % 2147483647) - 1) / 2147483646;
      const hrr = (a, b) => a + hr() * (b - a);
      const wet = new Map();
      const wetMat = m => {
        if (!wet.has(m)) {
          const c = tonedMaterial(m).clone();
          c.color.multiplyScalar(0.62);
          wet.set(m, c);
        }
        return wet.get(m);
      };
      const boats = [
        [-42, 4.6],
        [-44.5, 11.2],
        [-39, -6],
      ];
      const free = (x, z, r) =>
        !(z > PIER.minZ - 3 - r && z < PIER.maxZ + 3 + r && x > PIER.minX - 3 - r) &&
        boats.every(([bx, bz]) => Math.hypot(x - bx, z - bz) > 3.5 + r) &&
        shipAt.every(([sx, sz, hl, hb]) => Math.abs(z - sz) > hl + r || Math.abs(x - sx) > hb + r);
      const rock = (part, x, z, s, under) =>
        batch.add(
          wetMat(part.mat),
          part.geo,
          x,
          -0.7 - part.size.y * s * under,
          z,
          hrr(-0.06, 0.06),
          hrr(0, PI * 2),
          hrr(-0.06, 0.06),
          s,
          s,
          s,
        );
      const C = P.coast_rocks_05[0];
      const placed = [];
      for (let k = 0, n = 0; k < 200 && n < 9; k++) {
        const s = hrr(0.8, 1.5);
        const r = (Math.max(C.size.x, C.size.z) * s) / 2;
        const x = hrr(QUAY_X - 20, QUAY_X - 3 - r);
        const z = hrr(-36, 36);
        if (!free(x, z, r) || placed.some(([px, pz, pr]) => Math.hypot(x - px, z - pz) < r + pr + 3)) {
          continue;
        }
        rock(C, x, z, s, 0.4);
        placed.push([x, z, r]);
        MAP_MARKS.coast.push([x, z, r]);
        n++;
      }
      // rubble along the quay wall
      for (let z = -58; z < 58; z += hrr(4, 9)) {
        const x = QUAY_X - hrr(1.4, 2.4);
        if (free(x, z, 0.5)) rock(C, x, z, hrr(0.3, 0.55), 0.5);
      }
      // rocky shore past the ends of the town wall
      if (P.coast_rocks_03) {
        for (const sz of [-1, 1]) {
          rock(P.coast_rocks_03[0], QUAY_X - 9, sz * 47, 0.6, 0.55);
        }
      }
    }
    // crates & nets on quay are props; done
    town.add(batch.build());
    // the shore north and south of the quay wall (Dark fantasy, Poly Haven textures, harbour shore): there the grass
    // ran to a straight, sharp edge over the water. Now a strip of Poly Haven's "Coast Sand Rocks 02" (CC0, 15 m square
    // of coastal mud, stones and grass; tools/coast_textures.py) fades in over the last 3-4 m of grass and slopes from
    // the grass edge down under the water, along a waterline that wavers; darker as it gets wet. A mesh of its own (the
    // ground's shader is at the graphics card's texture limit), one draw for both ends; the water lies over its foot
    if (DARK && T.coastP) {
      let cs = 3301;
      const cr = () => ((cs = (cs * 16807) % 2147483647) - 1) / 2147483646;
      const COLS = [
        [4, 0.03, 0, 1],
        [2.2, 0.03, 0.85, 1],
        [0.8, 0.03, 1, 0.95],
        [0, 0.025, 1, 0.85],
        [-1.5, -0.3, 1, 0.7],
        [-3.2, -0.82, 1, 0.58],
      ];
      // [x from the quay line, height, alpha, wetness (colour)]; it stops just under the water (93% opaque: a shore
      // further down barely showed and cost as much as the rest)
      const pos = [];
      const col = [];
      const uv = [];
      const idx = [];
      const STEP = 1.5;
      for (const s of [-1, 1]) {
        const z0 = 59;
        const z1 = 132;
        const rows = Math.round((z1 - z0) / STEP);
        const base = pos.length / 3;
        const ph = cr() * 6;
        // how far the waterline reaches out past the quay line (from nothing at the quay wall's end, over 10 m)
        for (let r = 0; r <= rows; r++) {
          const z = s * (z0 + r * STEP);
          const grow = Math.min(1, (r * STEP) / 10);
          const out =
            (1.2 + 1.1 * Math.sin(z * 0.11 + ph) + 0.6 * Math.sin(z * 0.37 + ph * 2) + (cr() - 0.5) * 0.5) * grow;
          for (const [dx, y, a, w] of COLS) {
            const x = QUAY_X + (dx > 0 ? dx + (dx < 3 ? 0 : (cr() - 0.5) * 1.6) : dx - Math.max(0, out));
            pos.push(x, y, z);
            uv.push(x / 10, z / 10);
            col.push(w, w, w * 0.98, a);
          }
        }
        const C = COLS.length;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < C - 1; c++) {
            const a = base + r * C + c;
            const b2 = a + C;
            // (facing up: the rows run north at one end, south at the other)
            if (s > 0) idx.push(a, a + 1, b2, a + 1, b2 + 1, b2);
            else idx.push(a, b2, a + 1, a + 1, b2, b2 + 1);
          }
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
      geometry.setIndex(idx);
      geometry.computeVertexNormals();
      const material = std({
        map: T.coastP.map,
        normalMap: T.coastP.normal,
        vertexColors: true,
        alphaTest: 0.5,
        roughness: 0.9,
      });
      // solid, its inland edge cut out (see-through blending cost 0.8 ms where it filled the view; solid, it costs
      // less than the water it hides)
      material.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        diffuseColor.a = vColor.a + (dot(sampledDiffuseColor.rgb, vec3(0.3, 0.59, 0.11)) / 0.062 - 1.0) * 0.6 - 0.25;   // the scan's own pale stones reach further into the grass than its mud: a ragged cut (0.062: its mean brightness in linear light, as the shader sees it)`,
        );
      };
      material.customProgramCacheKey = () => 'harbourShore';
      const shore = new THREE.Mesh(geometry, material);
      shore.receiveShadow = true;
      shore.name = 'harbourShore';
      town.add(shore);
    }
  }

  // =========================================================== BUILDINGS
  // gothic pointed-arch outline (width w, height h), origin at bottom centre
  const archShape = (w, h) => {
    const shape = new THREE.Shape();
    const r = w * 0.9;
    const sp = h - w * 0.75;
    shape.moveTo(-w / 2, 0);
    shape.lineTo(-w / 2, sp);
    shape.absarc(-w / 2 + r, sp, r, PI, PI - Math.acos((r - w / 2) / r) + 0.0001, true);
    shape.absarc(w / 2 - r, sp, r, Math.acos((r - w / 2) / r), 0, true);
    shape.lineTo(w / 2, 0);
    shape.lineTo(-w / 2, 0);
    return shape;
  };
  const ARCH_GLASS = new THREE.ShapeGeometry(archShape(0.78, 1.45), 6);
  const ARCH_FRAME = new THREE.ShapeGeometry(archShape(1.06, 1.68), 6);
  const ARCH_DOOR = new THREE.ShapeGeometry(archShape(1.5, 2.9), 8);
  const ARCH_DOORF = new THREE.ShapeGeometry(archShape(2.0, 3.25), 8);
  const STAINED = [0x3ad0c0, 0x9a5aff, 0xffa040, 0xff4a6a].map(c =>
    std({ color: 0x101018, emissive: c, emissiveIntensity: 0.9, roughness: 0.2 }),
  );
  out.spin = [];
  out.pulse = [];
  const lampLight = (x, y, z, intensity = 0, dist = 14) => {
    const light = new THREE.PointLight(0xffa04a, intensity, dist, 1.8);
    light.position.set(x, y, z);
    return light;
  };

  function buildHouse(nearestDistance) {
    const FAN = THEME.world.style === 'fantasy';
    const grp = new THREE.Group();
    const batch = new Batch();
    // per-building material clones (needed for x-ray fading + tint)
    // copies of its own, because a house fades as a whole when it hides your hero
    // (src/game/picture/see-through-walls.js)
    const mats = {
      plaster: M.plaster.clone(),
      stone: M.stone.clone(),
      timber: M.timber.clone(),
      wood: M.woodDark.clone(),
      frame: M.wood.clone(),
      roof: (nearestDistance.style === 'tower' || nearestDistance.id === 'hall'
        ? M.slate
        : std({ map: T.roof.map, ...relief(T.roof, 1.5, 1.3), roughness: 0.8 })
      ).clone(),
      shutter: std({ map: T.wood.map, color: nearestDistance.shutter || 0x3a4a2a, roughness: 0.8 }),
      iron: M.iron.clone(),
      brass: M.brass.clone(),
      lanternGlass: M.lanternGlass.clone(),
      glassLit: std({ color: 0x15181a, roughness: 0.12, metalness: 0.4, emissive: 0xffa040, emissiveIntensity: 0 }),
      glass: std({ color: 0x14191c, roughness: 0.1, metalness: 0.5 }),
    };
    const roofs = THEME.world.roofs;
    if (nearestDistance.roof && nearestDistance.style !== 'tower' && nearestDistance.id !== 'hall') {
      mats.roof.color
        .set(roofs ? roofs[Math.floor(random() * roofs.length)] : nearestDistance.roof)
        .lerp(new THREE.Color(0xffffff), roofs ? 0.0 : 0.15);
    }
    mats.plaster.color.setHSL(0.09, THEME.world.plasterS, randomBetween(...THEME.world.plasterL));
    if (THEME.desat) {
      const hsl = {};
      mats.shutter.color.getHSL(hsl);
      mats.shutter.color.setHSL(hsl.h, hsl.s * (1 - THEME.desat), hsl.l * 0.8);
    }
    out.windowMats.push(mats.glassLit);
    out.lanternMats.push(mats.lanternGlass);
    const W = nearestDistance.w;
    const D = nearestDistance.d;
    const FH = 3;
    const H = nearestDistance.floors * FH;
    const jet = nearestDistance.style === 'timber' ? 0.25 : 0;

    const facades = j => ({
      s: {
        len: W + 2 * j,
        m: (a, y, o = 0) => new THREE.Matrix4().makeRotationY(0).setPosition(a, y, D / 2 + j + o),
        rot: 0,
      },
      n: {
        len: W + 2 * j,
        m: (a, y, o = 0) => new THREE.Matrix4().makeRotationY(PI).setPosition(-a, y, -D / 2 - j - o),
        rot: PI,
      },
      e: {
        len: D + 2 * j,
        m: (a, y, o = 0) => new THREE.Matrix4().makeRotationY(PI / 2).setPosition(W / 2 + j + o, y, -a),
        rot: PI / 2,
      },
      w: {
        len: D + 2 * j,
        m: (a, y, o = 0) => new THREE.Matrix4().makeRotationY(-PI / 2).setPosition(-W / 2 - j - o, y, a),
        rot: -PI / 2,
      },
    });
    const put = (mat, geo, base, lx, ly, lz, rx = 0, ry = 0, rz = 0) => {
      const local = new THREE.Matrix4().compose(
        new THREE.Vector3(lx, ly, lz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(1, 1, 1),
      );
      batch.addMatrix(mat, geo, base.clone().multiply(local));
    };
    const beam = (base, x1, y1, x2, y2, t = 0.16) => {
      const len = Math.hypot(x2 - x1, y2 - y1);
      put(
        mats.timber,
        boxGeo(len + t * 0.5, t, 0.07, 2),
        base,
        (x1 + x2) / 2,
        (y1 + y2) / 2,
        0.035,
        0,
        0,
        Math.atan2(y2 - y1, x2 - x1),
      );
    };

    // Dark fantasy: the Blender building kit (tools/blender_buildings.py) when it has loaded
    let kitNode = null;
    if (DARK && MODELS.buildings[nearestDistance.id]) {
      kitNode = MODELS.buildings[nearestDistance.id].clone(true);
      kitNode.position.set(0, 0, 0);
      const own = new Map(); // per-building material copies: fading, roof/plaster tints, lit windows
      // (x1.12 before an old, warm limewash now, not near-white in the sun)
      const roofTint = mats.roof.color.clone().multiplyScalar(1.55);
      const plasterTint = mats.plaster.color.clone().multiply(new THREE.Color(0.84, 0.8, 0.72));
      kitNode.traverse(part => {
        if (!part.isMesh) return;
        const src = part.material;
        if (!own.has(src)) {
          const vk = KIT_VARIANT[nearestDistance.id]?.[src.name];
          const material = (vk && kitVariant(src, vk)) || src.clone();
          // (the kit's shader, src/render/models.js)
          if (!vk) {
            material.onBeforeCompile = src.onBeforeCompile;
            material.customProgramCacheKey = src.customProgramCacheKey;
          }
          if (src.name === 'roof' && !vk) material.color.copy(roofTint);
          if (src.name === 'plaster' && !vk) material.color.copy(plasterTint);
          if (src.name === 'glassLit') {
            material.emissive = new THREE.Color(0xffa040);
            material.emissiveIntensity = 0;
            out.windowMats.push(material);
          }
          own.set(src, material);
        }
        part.material = own.get(src);
      });
      const objectByName = kitNode.getObjectByName('smoke_' + nearestDistance.id);
      if (objectByName) {
        out.emitters.push({
          type: 'smoke',
          zone: 'town',
          pos: new THREE.Vector3(
            nearestDistance.cx + objectByName.position.x,
            objectByName.position.y,
            nearestDistance.cz + objectByName.position.z,
          ),
          rate: nearestDistance.chimneySmoke ? 7 : random() < 0.5 ? 2.5 : 0,
        });
      }
    } else if (THEME.world.buildings === 'storybook' && nearestDistance.style !== 'tower') {
      storyBody(nearestDistance, batch, mats, W, D, FH);
    } else {
      // plinth
      batch.add(mats.stone, boxGeo(W + 0.3, 0.5, D + 0.3, 3), 0, 0.25, 0);

      if (nearestDistance.style === 'tower' && FAN) {
        // round mage tower with a floating crystal
        const R0 = 2.3;
        const TH = H - 3;
        const cyl = (r1, r2, h, y, mat, seg = 24, open = false) => {
          const geometry = new THREE.CylinderGeometry(r1, r2, h, seg, 1, open);
          const uv = geometry.attributes.uv;
          for (let index = 0; index < uv.count; index++) {
            uv.setXY(index, (uv.getX(index) * r1 * 6.28) / 3, (uv.getY(index) * h) / 3);
          }
          batch.add(mat, geometry, 0, y, 0);
        };
        cyl(R0 * 0.92, R0 * 1.05, TH, TH / 2, mats.stone);
        for (let y = 4; y < TH; y += 4.5) {
          cyl(R0 * 1.02, R0 * 1.06, 0.35, y, mats.stone);
        }
        const arc = std({ color: 0x0a0a14, emissive: 0x9a6aff, emissiveIntensity: 1.6 });
        out.windowMats.push(arc);
        for (let k = 0; k < 9; k++) {
          const ang = k * 1.9;
          const y = 3 + k * 1.5;
          const r = R0 * 1.0;
          const m4 = new THREE.Matrix4()
            .makeRotationY(-ang + PI / 2)
            .setPosition(Math.cos(ang) * r, y, Math.sin(ang) * r);
          batch.addMatrix(arc, ARCH_GLASS, m4.clone().multiply(new THREE.Matrix4().makeScale(0.45, 0.8, 1)));
          batch.addMatrix(
            mats.stone,
            ARCH_FRAME,
            m4
              .clone()
              .multiply(new THREE.Matrix4().makeTranslation(0, -0.08, -0.03).scale(new THREE.Vector3(0.5, 0.82, 1))),
          );
        }
        // corbels
        for (let k = 0; k < 12; k++) {
          const ang = (k / 12) * PI * 2;
          batch.add(
            mats.stone,
            new THREE.ConeGeometry(0.22, 0.7, 4),
            Math.cos(ang) * R0 * 1.15,
            TH - 0.4,
            Math.sin(ang) * R0 * 1.15,
            PI,
            -ang,
          );
        }
        cyl(R0 * 1.3, R0 * 1.25, 0.5, TH + 0.2, mats.stone);
        for (let k = 0; k < 14; k++) {
          const ang = (k / 14) * PI * 2;
          batch.add(
            mats.stone,
            boxGeo(0.5, 0.6, 0.35, 3),
            Math.cos(ang) * R0 * 1.25,
            TH + 0.75,
            Math.sin(ang) * R0 * 1.25,
            0,
            -ang,
          );
        }
        const roofC = new THREE.ConeGeometry(R0 * 1.15, 7, 24);
        batch.add(mats.roof, roofC, 0, TH + 4.0, 0);
        batch.add(mats.iron, new THREE.ConeGeometry(0.08, 1.4, 6), 0, TH + 8.1, 0);
        batch.addMatrix(mats.wood, ARCH_DOOR, new THREE.Matrix4().makeTranslation(0, 0.4, R0 * 1.05 + 0.02));
        batch.addMatrix(mats.stone, ARCH_DOORF, new THREE.Matrix4().makeTranslation(0, 0.3, R0 * 1.05 - 0.02));
        // floating crystal + rings (animated in main)
        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.9, 0),
          new THREE.MeshStandardMaterial({
            color: 0x2a1a5a,
            emissive: 0xa07aff,
            emissiveIntensity: 2.2,
            roughness: 0.1,
            metalness: 0.3,
            flatShading: true,
          }),
        );
        crystal.scale.set(0.7, 1.4, 0.7);
        crystal.position.set(0, TH + 9.6, 0);
        grp.add(crystal);
        out.spin.push({ obj: crystal, speed: 0.8, bob: 0.3, y: TH + 9.6 });
        for (const [rr2, sp] of [
          [1.6, 0.6],
          [2.1, -0.4],
        ]) {
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(rr2, 0.035, 6, 48),
            new THREE.MeshBasicMaterial({ color: new THREE.Color(0xb08aff).multiplyScalar(2) }),
          );
          ring.position.copy(crystal.position);
          ring.rotation.x = PI / 2 + (sp > 0 ? 0.3 : -0.25);
          grp.add(ring);
          out.spin.push({ obj: ring, speed: sp, axis: 'z' });
        }
        const light = new THREE.PointLight(0xa07aff, 18, 26, 1.6);
        light.position.copy(crystal.position);
        grp.add(light);
      } else if (nearestDistance.style === 'tower') {
        batch.add(mats.stone, boxGeo(W, H, D, 3), 0, H / 2, 0);
        batch.add(mats.stone, boxGeo(W + 0.4, 0.4, D + 0.4, 3), 0, H - 0.2, 0);
        batch.add(mats.stone, boxGeo(W + 0.3, 0.25, D + 0.3, 3), 0, FH * 2, 0);
        const roofG = new THREE.ConeGeometry(W * 0.78, W * 1.5, 4, 1);
        roofG.rotateY(PI / 4);
        batch.add(mats.roof, roofG, 0, H + W * 0.75, 0);
        batch.add(mats.iron, new THREE.CylinderGeometry(0.04, 0.04, 1.6, 6), 0, H + W * 1.5 + 0.6, 0);
        batch.add(mats.brass, new THREE.SphereGeometry(0.16, 12, 8), 0, H + W * 1.5 + 0.3, 0);
        const F = facades(0);
        for (const side of ['s', 'e', 'n', 'w']) {
          for (let f = 1; f < nearestDistance.floors - 1; f++) {
            put(mats.glass, boxGeo(0.35, 1.1, 0.1), F[side].m(0, f * FH + 1.6), 0, 0, 0.03);
          }
          put(mats.stone, boxGeo(0.7, 1.9, 0.5), F[side].m(0, H - 1.5), 0, 0, 0.0);
          put(mats.glassLit, boxGeo(0.6, 1.5, 0.52), F[side].m(0, H - 1.6), 0, 0, 0.0);
        }
        // clock faces
        const clockTex = textTexture(
          (context, w, h) => {
            context.fillStyle = '#e9e0c8';
            context.beginPath();
            context.arc(w / 2, h / 2, w / 2 - 6, 0, 7);
            context.fill();
            context.lineWidth = 10;
            context.strokeStyle = '#2a2420';
            context.stroke();
            context.fillStyle = '#2a2420';
            context.font = 'bold 34px serif';
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            const R = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
            R.forEach((t, index) => {
              const a = (index / 12) * PI * 2;
              context.fillText(t, w / 2 + Math.sin(a) * w * 0.36, h / 2 - Math.cos(a) * w * 0.36);
            });
            context.lineCap = 'round';
            context.lineWidth = 12;
            context.beginPath();
            context.moveTo(w / 2, h / 2);
            context.lineTo(w / 2 + 50, h / 2 - 70);
            context.stroke();
            context.lineWidth = 8;
            context.beginPath();
            context.moveTo(w / 2, h / 2);
            context.lineTo(w / 2 - 20, h / 2 + 150);
            context.stroke();
          },
          512,
          512,
        );
        const clockMat = std({ map: clockTex, roughness: 0.7 });
        if (nearestDistance.clock !== false) {
          for (const side of ['s', 'e']) {
            put(clockMat, new THREE.CircleGeometry(1.1, 32), F[side].m(0, FH * 3 + 1.4), 0, 0, 0.02);
          }
        }
        for (const side of ['s', 'e']) {
          put(mats.brass, new THREE.TorusGeometry(1.12, 0.07, 6, 32), F[side].m(0, FH * 3 + 1.4), 0, 0, 0.03);
        }
        put(mats.wood, boxGeo(1.4, 2.6, 0.12), F.s.m(0, 1.3), 0, 0, 0.04);
        put(mats.stone, boxGeo(2, 0.4, 0.4), F.s.m(0, 2.8), 0, 0, 0.1);
      } else {
        for (let f = 0; f < nearestDistance.floors; f++) {
          const j = f > 0 ? jet : 0;
          const y0 = f * FH;
          const wallMat =
            nearestDistance.style === 'stone' || ((nearestDistance.style === 'timber' || FAN) && f === 0)
              ? mats.stone
              : mats.plaster;
          batch.add(wallMat, boxGeo(W + 2 * j, FH, D + 2 * j, 3), 0, y0 + FH / 2, 0);
          if (j) {
            batch.add(mats.timber, boxGeo(W + 2 * j + 0.12, 0.24, D + 2 * j + 0.12, 2), 0, y0 + 0.05, 0);
          }
          if (nearestDistance.style === 'stone' && f > 0) {
            batch.add(mats.stone, boxGeo(W + 0.14, 0.2, D + 0.14, 3), 0, y0, 0);
          }
          const F = facades(j);
          for (const side of ['s', 'n', 'e', 'w']) {
            const fc = F[side];
            const L = fc.len;
            const nWin = Math.max(1, Math.floor((L - 0.6) / 2.7));
            const wy = y0 + (f === 0 ? 1.55 : 1.7);
            const xs = [];
            for (let index = 0; index < nWin; index++) {
              xs.push(-L / 2 + (L * (index + 0.5)) / nWin);
            }
            const isDoorSide = nearestDistance.door?.side === side && f === 0;
            // half-timber framing on upper floors
            if (nearestDistance.style === 'timber' && f > 0) {
              const base = fc.m(0, y0, 0);
              beam(base, -L / 2, 0.12, L / 2, 0.12);
              beam(base, -L / 2, FH - 0.1, L / 2, FH - 0.1);
              beam(base, -L / 2, 0.95, L / 2, 0.95, 0.12);
              const posts = [-L / 2 + 0.08, L / 2 - 0.08];
              for (let index = 0; index < nWin - 1; index++) {
                posts.push((xs[index] + xs[index + 1]) / 2);
              }
              for (const post of posts) {
                beam(base, post, 0.1, post, FH - 0.1);
              }
              for (const x of xs) {
                beam(base, x - 0.7, 0.15, x + 0.7, 0.92, 0.1);
                beam(base, x - 0.7, 0.92, x + 0.7, 0.15, 0.1);
              }
              beam(base, -L / 2 + 0.1, 0.95, -L / 2 + 0.9, FH - 0.15, 0.12);
              beam(base, L / 2 - 0.1, 0.95, L / 2 - 0.9, FH - 0.15, 0.12);
            }
            if (nearestDistance.style === 'plaster' || nearestDistance.style === 'stone') {
              // corner quoins / plinth band
              const base = fc.m(0, y0, 0);
              for (let q = 0; q < 6; q++) {
                for (const sx of [-1, 1]) {
                  put(
                    mats.stone,
                    boxGeo(q % 2 ? 0.55 : 0.8, 0.45, 0.08, 3),
                    base,
                    sx * (L / 2 - (q % 2 ? 0.27 : 0.4)),
                    0.3 + q * 0.5,
                    0.03,
                  );
                }
              }
            }
            xs.forEach((x, index) => {
              if (isDoorSide && Math.abs(x - nearestDistance.door.at) < 1.5) return;
              const lit = random() < 0.6;
              const base = fc.m(x, wy, 0);
              if (FAN) {
                const ab = fc.m(x, wy - 0.72, 0);
                let glassM;
                if (random() < 0.25) {
                  glassM = STAINED[Math.floor(random() * STAINED.length)];
                } else if (lit) {
                  glassM = mats.glassLit;
                } else {
                  glassM = mats.glass;
                }
                batch.addMatrix(
                  mats.stone,
                  ARCH_FRAME,
                  ab.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.1, 0.04)),
                );
                batch.addMatrix(
                  glassM,
                  ARCH_GLASS,
                  ab.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.07)),
                );
                put(mats.iron, boxGeo(0.035, 1.3, 0.03), base, 0, 0.0, 0.08);
                put(mats.iron, boxGeo(0.78, 0.03, 0.03), base, 0, 0.05, 0.08);
                put(mats.stone, boxGeo(1.2, 0.12, 0.28, 3), base, 0, -0.8, 0.12);
                return;
              }
              put(lit ? mats.glassLit : mats.glass, boxGeo(0.82, 1.2, 0.06), base, 0, 0, 0.02);
              put(mats.frame, boxGeo(0.98, 0.09, 0.1), base, 0, 0.63, 0.05);
              put(mats.frame, boxGeo(0.98, 0.09, 0.1), base, 0, -0.63, 0.05);
              put(mats.frame, boxGeo(0.09, 1.3, 0.1), base, -0.46, 0, 0.05);
              put(mats.frame, boxGeo(0.09, 1.3, 0.1), base, 0.46, 0, 0.05);
              put(mats.frame, boxGeo(0.05, 1.2, 0.06), base, 0, 0, 0.05);
              put(mats.frame, boxGeo(0.82, 0.05, 0.06), base, 0, 0.12, 0.05);
              put(mats.stone, boxGeo(1.15, 0.1, 0.24, 3), base, 0, -0.72, 0.1);
              const open = random() < 0.75;
              if (open) {
                put(mats.shutter, boxGeo(0.46, 1.25, 0.05), base, -0.73, 0, 0.12, 0, 0.25);
                put(mats.shutter, boxGeo(0.46, 1.25, 0.05), base, 0.73, 0, 0.12, 0, -0.25);
              } else {
                put(mats.shutter, boxGeo(0.44, 1.22, 0.05), base, -0.22, 0, 0.09);
                put(mats.shutter, boxGeo(0.44, 1.22, 0.05), base, 0.22, 0, 0.09);
              }
              if (f > 0 && nearestDistance.id === 'tavern' && side === 's' && index === 1) {
                // small balcony
                put(mats.timber, boxGeo(1.8, 0.12, 0.8), base, 0, -0.75, 0.45);
                for (let k = 0; k < 7; k++) {
                  put(mats.timber, boxGeo(0.05, 0.75, 0.05), base, -0.85 + k * 0.28, -0.35, 0.82);
                }
                put(mats.timber, boxGeo(1.8, 0.08, 0.08), base, 0, 0.03, 0.82);
                put(mats.timber, boxGeo(0.1, 0.6, 0.1), base, -0.7, -1.05, 0.4, 0.6);
                put(mats.timber, boxGeo(0.1, 0.6, 0.1), base, 0.7, -1.05, 0.4, 0.6);
              }
              // flower boxes on some
              if (f > 0 && random() < 0.3) {
                put(mats.wood, boxGeo(0.9, 0.18, 0.2), base, 0, -0.8, 0.18);
                for (let k = 0; k < 4; k++) {
                  put(
                    std({ color: [0xc0392b, 0xe8c547, 0xd35f9a][k % 3], roughness: 0.8 }),
                    new THREE.IcosahedronGeometry(0.09, 0),
                    base,
                    -0.3 + k * 0.2,
                    -0.66,
                    0.2,
                  );
                }
              }
            });
            if (isDoorSide && FAN) {
              const base = fc.m(nearestDistance.door.at, 0, 0);
              batch.addMatrix(
                mats.stone,
                ARCH_DOORF,
                base.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.06)),
              );
              if (!nearestDistance.portal) {
                batch.addMatrix(
                  mats.wood,
                  ARCH_DOOR,
                  base.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.1)),
                );
              }
              put(mats.stone, boxGeo(2.2, 0.14, 0.7, 3), base, 0, 0.07, 0.35);
            } else if (isDoorSide) {
              const base = fc.m(nearestDistance.door.at, 0, 0);
              put(mats.stone, boxGeo(0.3, 2.75, 0.32, 3), base, -0.8, 1.38, 0.08);
              put(mats.stone, boxGeo(0.3, 2.75, 0.32, 3), base, 0.8, 1.38, 0.08);
              put(mats.stone, boxGeo(1.95, 0.36, 0.34, 3), base, 0, 2.82, 0.08);
              put(mats.stone, boxGeo(1.9, 0.12, 0.6, 3), base, 0, 0.06, 0.3);
              if (!nearestDistance.portal) {
                put(mats.wood, boxGeo(1.3, 2.55, 0.08), base, 0, 1.3, 0.02);
                put(mats.iron, new THREE.SphereGeometry(0.05, 8, 6), base, 0.45, 1.2, 0.08);
              }
            }
          }
        }
        // roof
        const along = W >= D;
        const L = (along ? W : D) + 2 * jet;
        const S = (along ? D : W) + 2 * jet;
        const rise = (S / 2) * (FAN ? 1.35 : 0.82);
        const o = FAN ? 0.4 : 0.5;
        const frame = new THREE.Matrix4().makeRotationY(along ? 0 : PI / 2);
        const angle = Math.atan2(rise, S / 2);
        const slope = Math.hypot(S / 2, rise) + o;
        for (const sgn of [1, -1]) {
          const cy = H + rise - (Math.sin(angle) * slope) / 2 + Math.cos(angle) * 0.08;
          const cz = sgn * ((Math.cos(angle) * slope) / 2 + Math.sin(angle) * 0.08);
          batch.addMatrix(
            mats.roof,
            boxGeo(L + 2 * o, 0.16, slope, 3.6),
            frame
              .clone()
              .multiply(
                new THREE.Matrix4().compose(
                  new THREE.Vector3(0, cy, cz),
                  new THREE.Quaternion().setFromEuler(new THREE.Euler(sgn * angle, 0, 0)),
                  new THREE.Vector3(1, 1, 1),
                ),
              ),
          );
          // fascia under eaves
          batch.addMatrix(
            mats.timber,
            boxGeo(L + 2 * o, 0.18, 0.12, 2),
            frame
              .clone()
              .multiply(
                new THREE.Matrix4().makeTranslation(
                  0,
                  H + rise - Math.sin(angle) * slope - 0.02,
                  sgn * Math.cos(angle) * slope,
                ),
              ),
          );
        }
        const ridge = new THREE.CylinderGeometry(0.13, 0.13, L + 2 * o, 8);
        ridge.rotateZ(PI / 2);
        batch.addMatrix(
          mats.roof,
          ridge,
          frame.clone().multiply(new THREE.Matrix4().makeTranslation(0, H + rise + 0.12, 0)),
        );
        for (const sgn of [1, -1]) {
          const gm = gableGeo(S, rise, 3);
          gm.rotateY((sgn * PI) / 2);
          batch.addMatrix(
            nearestDistance.style === 'stone' ? mats.stone : mats.plaster,
            gm,
            frame.clone().multiply(new THREE.Matrix4().makeTranslation((sgn * L) / 2, H, 0)),
          );
          if (nearestDistance.style === 'timber') {
            const gb = frame
              .clone()
              .multiply(new THREE.Matrix4().makeRotationY((sgn * PI) / 2).setPosition((sgn * L) / 2, H, 0));
            const bb = (x1, y1, x2, y2) => {
              const len = Math.hypot(x2 - x1, y2 - y1);
              batch.addMatrix(
                mats.timber,
                boxGeo(len, 0.15, 0.07, 2),
                gb
                  .clone()
                  .multiply(
                    new THREE.Matrix4().compose(
                      new THREE.Vector3((x1 + x2) / 2, (y1 + y2) / 2, 0.04),
                      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.atan2(y2 - y1, x2 - x1))),
                      new THREE.Vector3(1, 1, 1),
                    ),
                  ),
              );
            };
            bb(-S / 2, 0.1, S / 2, 0.1);
            bb(0, 0.1, 0, rise - 0.15);
            bb(-S / 4, 0.1, -S / 4, rise / 2);
            bb(S / 4, 0.1, S / 4, rise / 2);
            bb(-S / 4, rise / 2, 0, rise * 0.85);
            bb(S / 4, rise / 2, 0, rise * 0.85);
            batch.addMatrix(
              mats.glassLit,
              boxGeo(0.6, 0.8, 0.06),
              gb.clone().multiply(new THREE.Matrix4().makeTranslation(0, rise * 0.42, 0.02)),
            );
          }
        }
        // chimney
        const chH = rise + 1.4;
        const chx = L * 0.28;
        const chz = S * 0.18;
        batch.addMatrix(
          mats.stone,
          boxGeo(0.75, chH, 0.75, 3),
          frame.clone().multiply(new THREE.Matrix4().makeTranslation(chx, H + chH / 2, chz)),
        );
        batch.addMatrix(
          mats.stone,
          boxGeo(0.9, 0.16, 0.9, 3),
          frame.clone().multiply(new THREE.Matrix4().makeTranslation(chx, H + chH, chz)),
        );
        const chw = new THREE.Vector3(chx, H + chH + 0.2, chz)
          .applyMatrix4(frame)
          .add(new THREE.Vector3(nearestDistance.cx, 0, nearestDistance.cz));
        out.emitters.push({
          type: 'smoke',
          zone: 'town',
          pos: chw,
          rate: nearestDistance.chimneySmoke ? 7 : random() < 0.5 ? 2.5 : 0,
        });
        if (FAN) {
          // iron finials on the ridge ends
          for (const sgn of [1, -1]) {
            batch.addMatrix(
              mats.iron,
              new THREE.ConeGeometry(0.07, 1.0, 6),
              frame.clone().multiply(new THREE.Matrix4().makeTranslation(sgn * (L / 2 + o), H + rise + 0.6, 0)),
            );
          }
          // buttresses at the corners of the stone ground floor
          for (const [cx2, cz2] of [
            [1, 1],
            [-1, 1],
            [1, -1],
            [-1, -1],
          ]) {
            batch.add(
              mats.stone,
              boxGeo(0.5, FH * 0.85, 0.5, 3),
              cx2 * (W / 2 + 0.05),
              FH * 0.42,
              cz2 * (D / 2 + 0.05),
            );
            batch.add(
              mats.stone,
              boxGeo(0.5, 0.7, 0.5, 3),
              cx2 * (W / 2 + 0.05),
              FH * 0.85 + 0.1,
              cz2 * (D / 2 + 0.05),
              cz2 * 0.5,
              0,
              -cx2 * 0.5,
            );
          }
          // corbelled corner turret on larger houses (camera-facing corner)
          if ((W >= 8 || D >= 8) && nearestDistance.id !== 'hall' && random() < 0.8) {
            const tx = W / 2 - 0.2;
            const tz = D / 2 - 0.2;
            const r = 1.05;
            const y0 = FH * 0.75;
            const top = H + rise * 0.55;
            const geometry = new THREE.CylinderGeometry(r, r, top - y0, 16);
            const uv = geometry.attributes.uv;
            for (let index = 0; index < uv.count; index++) {
              uv.setXY(index, uv.getX(index) * 2.2, (uv.getY(index) * (top - y0)) / 3);
            }
            batch.add(nearestDistance.style === 'stone' ? mats.stone : mats.plaster, geometry, tx, (top + y0) / 2, tz);
            batch.add(mats.stone, new THREE.ConeGeometry(r, 1.2, 16), tx, y0 - 0.6, tz, PI);
            batch.add(mats.stone, new THREE.CylinderGeometry(r + 0.1, r + 0.1, 0.25, 16), tx, top, tz);
            batch.add(mats.roof, new THREE.ConeGeometry(r + 0.3, 3.4, 16), tx, top + 1.8, tz);
            batch.add(mats.iron, new THREE.ConeGeometry(0.05, 0.9, 6), tx, top + 3.8, tz);
            for (const ang of [PI / 4, PI / 4 + 1.2, PI / 4 - 1.2]) {
              const m4 = new THREE.Matrix4()
                .makeRotationY(-ang + PI / 2)
                .setPosition(tx + Math.cos(ang) * (r + 0.01), top - 2.2, tz + Math.sin(ang) * (r + 0.01));
              batch.addMatrix(
                random() < 0.5 ? mats.glassLit : STAINED[1],
                ARCH_GLASS,
                m4.clone().multiply(new THREE.Matrix4().makeScale(0.6, 0.75, 1)),
              );
            }
          }
        }
      }
    }
    const built = kitNode || batch.build();
    grp.add(built);

    // portal door (separately pickable) + lantern + sign
    if (nearestDistance.portal) {
      const side = nearestDistance.door.side;
      const fpos = {
        s: [nearestDistance.door.at, D / 2],
        n: [-nearestDistance.door.at, -D / 2],
        e: [W / 2, -nearestDistance.door.at],
        w: [-W / 2, nearestDistance.door.at],
      }[side];
      const rotY = { s: 0, n: PI, e: PI / 2, w: -PI / 2 }[side];
      const door = new THREE.Group();
      door.position.set(fpos[0], 0, fpos[1]);
      door.rotation.y = rotY;
      grp.add(door);
      const leaf = new THREE.Mesh(boxGeo(1.3, 2.55, 0.08), mats.wood);
      leaf.position.set(0, 1.3, 0.03);
      leaf.castShadow = true;
      door.add(leaf);
      for (const yy of [0.5, 1.3, 2.1]) {
        const strap = new THREE.Mesh(boxGeo(1.1, 0.06, 0.02), mats.iron);
        strap.position.set(-0.05, yy, 0.08);
        door.add(strap);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 6, 14), mats.brass);
      ring.position.set(0.42, 1.2, 0.09);
      door.add(ring);
      const pick = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 2.8, 1.4),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      pick.position.set(0, 1.4, 0.4);
      door.add(pick);
      const portal = PORTALS.find(portal => portal.zone === 'town' && portal.to === nearestDistance.portal);
      out.pickables.push({
        mesh: pick,
        kind: 'portal',
        id: portal.id,
        label: 'Enter ' + nearestDistance.name,
        glow: leaf,
      });
      // lantern
      const lan = new THREE.Group();
      lan.position.set(1.15, 2.7, 0.35);
      door.add(lan);
      const arm = new THREE.Mesh(boxGeo(0.05, 0.05, 0.4), mats.iron);
      arm.position.set(0, 0.25, -0.15);
      lan.add(arm);
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.3, 6), mats.lanternGlass);
      lan.add(glass);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.15, 6), mats.iron);
      cap.position.y = 0.22;
      lan.add(cap);
      // only the tavern's lantern lights the street: another light in town costs every frame
      if (nearestDistance.portal === 'tavern') {
        const L = lampLight(0, 0, 0.1, 2, 9);
        lan.add(L);
        out.lamps.push({ light: L, day: 1.2, night: 6 });
      }
      if (nearestDistance.sign) {
        const signTex = textTexture(
          (context, w, h) => {
            const linearGradient = context.createLinearGradient(0, 0, 0, h);
            linearGradient.addColorStop(0, '#5a3d24');
            linearGradient.addColorStop(1, '#3a2716');
            context.fillStyle = linearGradient;
            context.fillRect(0, 0, w, h);
            context.strokeStyle = '#c9a25a';
            context.lineWidth = 10;
            context.strokeRect(12, 12, w - 24, h - 24);
            context.fillStyle = '#e8cf8a';
            context.textAlign = 'center';
            context.font = 'italic bold 54px Georgia, serif';
            if (nearestDistance.portal === 'tavern') {
              context.fillText('The Drowned', w / 2, 98);
              context.fillText('Raven', w / 2, 170);
              context.fillStyle = '#111';
              context.beginPath();
              context.ellipse(w / 2, 214, 46, 16, 0, 0, 7);
              context.fill();
              context.beginPath();
              context.moveTo(w / 2 + 40, 210);
              context.lineTo(w / 2 + 70, 200);
              context.lineTo(w / 2 + 44, 220);
              context.fill();
            } else {
              const [a, ...r] = nearestDistance.name.split(' ');
              context.fillText(a, w / 2, 98);
              context.fillText(r.join(' '), w / 2, 170); // the Exchange: its name and a stack of coins
              for (let k = 0; k < 3; k++) {
                context.fillStyle = '#c9a25a';
                context.beginPath();
                context.ellipse(w / 2 - 40 + k * 40, 214 - (k === 1 ? 10 : 0), 22, 9, 0, 0, 7);
                context.fill();
                context.strokeStyle = '#6a4a1a';
                context.lineWidth = 3;
                context.stroke();
              }
            }
          },
          512,
          256,
        );
        const sign = new THREE.Group();
        sign.position.set(-1.6, 3.6, 0.95);
        door.add(sign);
        const bracket = new THREE.Mesh(boxGeo(0.06, 0.06, 1.1), mats.iron);
        bracket.position.set(0, 0.1, -0.45);
        sign.add(bracket);
        const board = new THREE.Group();
        sign.add(board);
        const bmesh = new THREE.Mesh(boxGeo(1.0, 0.5, 0.05), [
          mats.wood,
          mats.wood,
          mats.wood,
          mats.wood,
          std({ map: signTex, roughness: 0.7 }),
          mats.wood,
        ]);
        bmesh.rotation.y = PI / 2;
        bmesh.position.y = -0.3;
        bmesh.castShadow = true;
        board.add(bmesh);
        out.swing.push(board);
      }
    }
    // fade support
    const box = new THREE.Box3().setFromObject(built);
    const ms = new Set();
    grp.traverse(part => {
      if (part.isMesh && part.material && part.material.visible !== false) {
        [].concat(part.material).forEach(m => ms.add(m));
      }
    });
    out.fadeables.push({ group: grp, box: null, local: box, mats: [...ms], opacity: 1 });
    return grp;
  }

  // =========================================================== STORYBOOK BUILDING STYLE
  // crooked jettied timber houses on fieldstone bases, sagging shingle/thatch roofs, dormers, leaded windows
  const V2 = a => new THREE.Vector2(a, a);
  const M4 = () => new THREE.Matrix4();
  const hash2 = (x, z) => {
    const q = Math.sin(x * 91.7 + z * 47.3) * 9631.3;
    return q - Math.floor(q);
  };
  function sagSlab(Lx, Ty, Sz, scale, sag) {
    const geometry = new THREE.BoxGeometry(Lx, Ty, Sz, 12, 1, 5);
    const positions = geometry.attributes.position;
    const normal = geometry.attributes.normal;
    const uv = geometry.attributes.uv;
    for (let index = 0; index < positions.count; index++) {
      const x = positions.getX(index);
      const y = positions.getY(index);
      const z = positions.getZ(index);
      const xn = x / (Lx / 2);
      const zn = z / Sz + 0.5;
      positions.setY(index, y - sag * (1 - xn * xn) * Math.sin(PI * zn) + (hash2(x, z) - 0.5) * 0.05);
      const nx = Math.abs(normal.getX(index));
      const ny = Math.abs(normal.getY(index));
      if (ny > 0.5) {
        uv.setXY(index, x / scale, z / scale);
      } else if (nx > 0.5) uv.setXY(index, z / scale, y / scale);
      else uv.setXY(index, x / scale, y / scale);
    }
    geometry.computeVertexNormals();
    return geometry;
  }
  const archDoor = (w, h) => {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(-w / 2, h - w / 2);
    shape.absarc(0, h - w / 2, w / 2, PI, 0, true);
    shape.lineTo(w / 2, 0);
    shape.lineTo(-w / 2, 0);
    return new THREE.ShapeGeometry(shape, 10);
  };
  const DOORG = archDoor(1.2, 2.3);
  const DOORF = archDoor(1.7, 2.6);
  const FLOWERS = [0xd8384a, 0xf0c040, 0xf4f0e8, 0xb06ad8, 0xff8a3a].map(c => std({ color: c, roughness: 0.7 }));
  const SIGNS = ['#c9a24a', '#8ab0c8', '#c86a4a'];

  function storyBody(nearestDistance, b, mats, W, D, FH) {
    const tints = [0xeadfc4, 0xdcb97c, 0xbcc8a4, 0xdcb4a6, 0xb8c6d2, 0xe8d2a2];
    mats.plaster.color.set(tints[Math.floor(random() * tints.length)]);
    mats.shutter.color.set([0x2f5a3a, 0x7a2a22, 0x2b4a7a, 0x5a4a2a, 0x3a6a6a][Math.floor(random() * 5)]);
    const field = std({ map: T.fieldstone.map, normalMap: T.fieldstone.normal, normalScale: V2(1.2), roughness: 0.92 });
    const thatch = random() < 0.45;
    const roofMat = thatch
      ? std({ map: T.thatch.map, normalMap: T.thatch.normal, normalScale: V2(1.6), roughness: 1, color: 0xd8c8a8 })
      : std({
          map: T.shingle.map,
          normalMap: T.shingle.normal,
          normalScale: V2(1.3),
          roughness: 0.85,
          color: [0x9a8a7a, 0x7a6a5e, 0x8a5a44, 0x6a6a70, 0x7a5a4a][Math.floor(random() * 5)],
        });
    const leaded = std({
      map: T.leaded,
      color: 0xb0b0a8,
      roughness: 0.2,
      metalness: 0.3,
      emissive: 0xffb060,
      emissiveMap: T.leaded,
      emissiveIntensity: 0,
    });
    out.windowMats.push(leaded);
    const put = (mat, geo, base, lx, ly, lz, rx = 0, ry = 0, rz = 0) =>
      b.addMatrix(
        mat,
        geo,
        base
          .clone()
          .multiply(
            new THREE.Matrix4().compose(
              new THREE.Vector3(lx, ly, lz),
              new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
              new THREE.Vector3(1, 1, 1),
            ),
          ),
      );
    const beam = (base, x1, y1, x2, y2, t = 0.16) => {
      const len = Math.hypot(x2 - x1, y2 - y1);
      put(
        mats.timber,
        boxGeo(len + t * 0.4, t, 0.08, 2),
        base,
        (x1 + x2) / 2,
        (y1 + y2) / 2,
        0.04,
        0,
        0,
        Math.atan2(y2 - y1, x2 - x1),
      );
    };
    const fac = (w, d) => ({
      s: { len: w, m: (a, y) => M4().setPosition(a, y, d / 2) },
      n: {
        len: w,
        m: (a, y) =>
          M4()
            .makeRotationY(PI)
            .setPosition(-a, y, -d / 2),
      },
      e: {
        len: d,
        m: (a, y) =>
          M4()
            .makeRotationY(PI / 2)
            .setPosition(w / 2, y, -a),
      },
      w: {
        len: d,
        m: (a, y) =>
          M4()
            .makeRotationY(-PI / 2)
            .setPosition(-w / 2, y, a),
      },
    });
    const windowAt = (base, ground) => {
      put(leaded, new THREE.PlaneGeometry(0.72, 0.98), base, 0, 0, 0.03);
      put(mats.timber, boxGeo(0.92, 0.12, 0.16, 2), base, 0, 0.55, 0.07);
      put(mats.timber, boxGeo(0.92, 0.12, 0.2, 2), base, 0, -0.55, 0.09);
      put(mats.timber, boxGeo(0.11, 1.2, 0.16, 2), base, -0.42, 0, 0.07);
      put(mats.timber, boxGeo(0.11, 1.2, 0.16, 2), base, 0.42, 0, 0.07);
      put(mats.timber, boxGeo(0.05, 1.0, 0.08), base, 0, 0, 0.05);
      if (ground) put(field, boxGeo(1.1, 0.2, 0.25, 2), base, 0, 0.7, 0.08);
      if (random() < 0.55) {
        put(mats.shutter, boxGeo(0.42, 1.08, 0.05), base, -0.68, 0, 0.16, 0, 0.35);
        put(mats.shutter, boxGeo(0.42, 1.08, 0.05), base, 0.68, 0, 0.16, 0, -0.35);
      }
      if (random() < 0.45) {
        put(mats.wood, boxGeo(0.95, 0.2, 0.24), base, 0, -0.72, 0.18);
        for (let k = 0; k < 7; k++) {
          put(
            FLOWERS[Math.floor(random() * FLOWERS.length)],
            new THREE.IcosahedronGeometry(randomBetween(0.06, 0.1), 0),
            base,
            -0.38 + k * 0.125,
            -0.56 + randomBetween(0, 0.08),
            0.2 + randomBetween(-0.05, 0.05),
          );
        }
        for (let k = 0; k < 3; k++) {
          put(
            std({ color: 0x3a6a2a, roughness: 0.9 }),
            new THREE.IcosahedronGeometry(0.09, 0),
            base,
            -0.3 + k * 0.3,
            -0.66,
            0.26,
            0,
            0,
            0,
          );
        }
      }
    };

    // fieldstone plinth
    b.add(field, boxGeo(W + 0.35, 0.55, D + 0.35, 2.5), 0, 0.27, 0);
    let ox = 0;
    let oz = 0;
    let rot = 0;
    let jet = 0;
    let FM = M4();
    for (let f = 0; f < nearestDistance.floors; f++) {
      if (f > 0) {
        jet += 0.3;
        rot += randomBetween(-0.035, 0.035);
        ox += randomBetween(-0.07, 0.07);
        oz += randomBetween(-0.07, 0.07);
      }
      FM = M4()
        .makeRotationY(rot)
        .setPosition(ox, f * FH, oz);
      const w = W + 2 * jet;
      const d = D + 2 * jet;
      b.addMatrix(
        f === 0 ? field : mats.plaster,
        boxGeo(w, FH, d, f === 0 ? 2.5 : 3),
        FM.clone().multiply(M4().makeTranslation(0, FH / 2, 0)),
      );
      if (f > 0) {
        b.addMatrix(
          mats.timber,
          boxGeo(w + 0.16, 0.3, d + 0.16, 2),
          FM.clone().multiply(M4().makeTranslation(0, 0.05, 0)),
        );
        for (let k = -w / 2 + 0.3; k < w / 2; k += 0.65) {
          b.addMatrix(
            mats.timber,
            boxGeo(0.14, 0.14, 0.4),
            FM.clone().multiply(M4().makeTranslation(k, -0.16, d / 2 - 0.12)),
          );
        }
      }
      const F = fac(w, d);
      for (const side of ['s', 'n', 'e', 'w']) {
        const fc = F[side];
        const L = fc.len;
        const nWin = Math.max(1, Math.floor((L - 0.8) / 2.4));
        const xs = [];
        for (let index = 0; index < nWin; index++) {
          xs.push(-L / 2 + (L * (index + 0.5)) / nWin + randomBetween(-0.15, 0.15));
        }
        const isDoor = nearestDistance.door?.side === side && f === 0;
        if (f > 0) {
          // timber framing with curved-looking braces
          const base = FM.clone().multiply(fc.m(0, 0));
          beam(base, -L / 2, 0.14, L / 2, 0.14);
          beam(base, -L / 2, FH - 0.12, L / 2, FH - 0.12);
          beam(base, -L / 2, 0.9, L / 2, 0.9, 0.12);
          const posts = [-L / 2 + 0.09, L / 2 - 0.09];
          for (let index = 0; index < nWin - 1; index++) {
            posts.push((xs[index] + xs[index + 1]) / 2);
          }
          for (const px of posts) {
            beam(base, px, 0.12, px, FH - 0.12);
            beam(base, px, 0.95, px + (px < 0 ? 0.55 : -0.55), FH - 0.15, 0.11);
          }
        }
        xs.forEach(x => {
          if (isDoor && Math.abs(x - nearestDistance.door.at) < 1.4) return;
          windowAt(FM.clone().multiply(fc.m(x, f === 0 ? 1.55 : 1.65)), f === 0);
        });
        if (isDoor) {
          const base = FM.clone().multiply(fc.m(nearestDistance.door.at, 0));
          b.addMatrix(field, DOORF, base.clone().multiply(M4().makeTranslation(0, 0, 0.04)));
          if (!nearestDistance.portal) {
            b.addMatrix(mats.wood, DOORG, base.clone().multiply(M4().makeTranslation(0, 0, 0.08)));
            for (const yy of [0.5, 1.6]) {
              put(mats.iron, boxGeo(0.9, 0.05, 0.02), base, -0.1, yy, 0.1);
            }
            put(mats.brass, new THREE.SphereGeometry(0.05, 8, 6), base, 0.4, 1.1, 0.12);
          }
          put(field, boxGeo(1.9, 0.18, 0.7, 2), base, 0, 0.09, 0.35);
          // your house still draws the random numbers it did as the merchant's (so the rest of the town keeps its
          // look), but hangs no sign
          if (
            (!nearestDistance.portal || nearestDistance.portal === 'home' || nearestDistance.portal === 'market') &&
            side === 's' &&
            random() < 0.6
          ) {
            // a hanging shop sign (the Exchange draws its numbers too:)
            const sign = SIGNS[Math.floor(random() * SIGNS.length)];
            if (!nearestDistance.portal) {
              put(mats.iron, boxGeo(0.05, 0.05, 0.9), base, -1.2, 2.9, 0.45);
              const st = textTexture(
                (context, w2, h2) => {
                  context.fillStyle = '#4a3020';
                  context.fillRect(0, 0, w2, h2);
                  context.strokeStyle = sign;
                  context.lineWidth = 12;
                  context.strokeRect(10, 10, w2 - 20, h2 - 20);
                  context.fillStyle = sign;
                  context.beginPath();
                  context.arc(w2 / 2, h2 / 2, h2 * 0.28, 0, 7);
                  context.fill();
                },
                256,
                160,
              );
              put(std({ map: st, roughness: 0.7 }), boxGeo(0.06, 0.5, 0.8), base, -1.2, 2.5, 0.75);
            }
          }
        }
      }
    }
    // ---- roof on the top floor frame
    const topW = W + 2 * jet;
    const topD = D + 2 * jet;
    const H = FH;
    const along = topW >= topD;
    const L = along ? topW : topD;
    const S = along ? topD : topW;
    const rise = (S / 2) * 1.15;
    const o = 0.75;
    const TM = FM.clone().multiply(M4().makeRotationY(along ? 0 : PI / 2));
    const angle = Math.atan2(rise, S / 2);
    const slope = Math.hypot(S / 2, rise) + o;
    const th = thatch ? 0.5 : 0.18;
    for (const sgn of [1, -1]) {
      const cy = H + rise - (Math.sin(angle) * slope) / 2 + (Math.cos(angle) * th) / 2;
      const cz = sgn * ((Math.cos(angle) * slope) / 2 + (Math.sin(angle) * th) / 2);
      b.addMatrix(
        roofMat,
        sagSlab(L + 2 * o, th, slope, thatch ? 2.5 : 3, thatch ? 0.18 : 0.12),
        TM.clone().multiply(
          M4().compose(
            new THREE.Vector3(0, cy, cz),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(sgn * angle, 0, 0)),
            new THREE.Vector3(1, 1, 1),
          ),
        ),
      );
    }
    const ridge = new THREE.CylinderGeometry(thatch ? 0.36 : 0.13, thatch ? 0.36 : 0.13, L + 2 * o, 10);
    ridge.rotateZ(PI / 2);
    b.addMatrix(
      thatch ? roofMat : mats.timber,
      ridge,
      TM.clone().multiply(M4().makeTranslation(0, H + rise + (thatch ? 0.22 : 0.14), 0)),
    );
    for (const sgn of [1, -1]) {
      const gm = gableGeo(S, rise, 3);
      gm.rotateY((sgn * PI) / 2);
      b.addMatrix(mats.plaster, gm, TM.clone().multiply(M4().makeTranslation((sgn * L) / 2, H, 0)));
      const gb = TM.clone().multiply(
        M4()
          .makeRotationY((sgn * PI) / 2)
          .setPosition((sgn * L) / 2, H, 0),
      );
      beam(gb, -S / 2, 0.12, S / 2, 0.12);
      beam(gb, 0, 0.12, 0, rise - 0.2);
      beam(gb, -S / 4, 0.12, -S / 4, rise / 2);
      beam(gb, S / 4, 0.12, S / 4, rise / 2);
      // barge boards following the roof edge
      beam(gb.clone().multiply(M4().makeTranslation(0, 0, 0.35)), -S / 2 - 0.5, -0.35, 0, rise + 0.1, 0.2);
      beam(gb.clone().multiply(M4().makeTranslation(0, 0, 0.35)), S / 2 + 0.5, -0.35, 0, rise + 0.1, 0.2);
      windowAt(gb.clone().multiply(M4().makeTranslation(0, rise * 0.45, 0)), false);
    }
    // dormers on the camera-facing slope
    let nd;
    if (L >= 10) {
      nd = 2;
    } else if (L >= 7) {
      nd = 1;
    } else {
      nd = 0;
    }
    for (let k = 0; k < nd; k++) {
      const xk = -L / 2 + (L * (k + 0.5)) / nd;
      const zf = (S / 2) * 0.62;
      const ys = H + rise - Math.tan(angle) * zf;
      const DB = TM.clone().multiply(M4().makeTranslation(xk, ys, zf));
      b.addMatrix(mats.plaster, boxGeo(1.5, 1.6, 2.0, 3), DB.clone().multiply(M4().makeTranslation(0, 0.5, -0.9)));
      windowAt(DB.clone().multiply(M4().makeTranslation(0, 0.65, 0.12)), false);
      for (const sg of [1, -1]) {
        b.addMatrix(
          roofMat,
          boxGeo(1.15, thatch ? 0.3 : 0.12, 2.3, 2.5),
          DB.clone().multiply(
            M4().compose(
              new THREE.Vector3(sg * 0.42, 1.55, -0.85),
              new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -sg * 0.72)),
              new THREE.Vector3(1, 1, 1),
            ),
          ),
        );
      }
    }
    // leaning fieldstone chimney with clay pots
    const chH = rise + 1.6;
    const chx = L * 0.3 * (random() < 0.5 ? 1 : -1);
    const chz = -S * 0.18;
    const CM = TM.clone().multiply(
      M4().compose(
        new THREE.Vector3(chx, H + chH / 2, chz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(randomBetween(-0.04, 0.04), 0, randomBetween(-0.05, 0.05))),
        new THREE.Vector3(1, 1, 1),
      ),
    );
    b.addMatrix(field, boxGeo(0.85, chH, 0.85, 2.5), CM);
    b.addMatrix(field, boxGeo(1.0, 0.18, 1.0, 2.5), CM.clone().multiply(M4().makeTranslation(0, chH / 2, 0)));
    for (const px of [-0.2, 0.2]) {
      b.addMatrix(
        std({ color: 0x9a5a3a, roughness: 0.8 }),
        new THREE.CylinderGeometry(0.11, 0.14, 0.4, 8),
        CM.clone().multiply(M4().makeTranslation(px, chH / 2 + 0.28, 0)),
      );
    }
    const chw = new THREE.Vector3(0, chH / 2 + 0.6, 0)
      .applyMatrix4(CM)
      .add(new THREE.Vector3(nearestDistance.cx, 0, nearestDistance.cz));
    out.emitters.push({ type: 'smoke', zone: 'town', pos: chw, rate: random() < 0.6 ? 2.5 : 0 });
  }

  for (const building of BUILDINGS) {
    // (the buildings outside the walls, a sequence of their own, so the world's stays as it was)
    const own = building.cx > 36;
    const seed = 1 + [...building.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483000, 7);
    const house = own ? withOwnSequence(seed, () => buildHouse(building)) : buildHouse(building);
    house.position.set(building.cx, 0, building.cz);
    town.add(house);
    if (building.model === 'windmill' && DARK && MODELS.buildings[building.id]) {
      house.add(createWindmillSails(site));
    }
  }

  // =========================================================== WALLS, TOWERS, GATE
  {
    // (Dark fantasy: larger fortress stones than the houses' rubble)
    const batch = new Batch();
    const t = WALL_THICK;
    const H = WALL_HEIGHT;
    const fort = M.fort || M.stone;
    // damp, moss and dew at their foot like the houses
    if (M.fort && !M.fort.userData.kit) {
      kitShader(M.fort, 'stone');
      M.fort.userData.kit = 1;
    }
    const segFade = [];
    for (const wall of WALLS) {
      const lenX = Math.abs(wall.x2 - wall.x1);
      const lenZ = Math.abs(wall.z2 - wall.z1);
      const cx = (wall.x1 + wall.x2) / 2;
      const cz = (wall.z1 + wall.z2) / 2;
      const along = lenX > lenZ;
      const L = along ? lenX : lenZ;
      const batch = new Batch();
      batch.add(fort, boxGeo(along ? L : t, H, along ? t : L, 3), cx, H / 2, cz);
      batch.add(M.stoneDark, boxGeo(along ? L : t + 0.3, 0.6, along ? t + 0.3 : L, 3), cx, 0.3, cz);
      for (let k = 0; k < L / 1.2; k++) {
        const p = -L / 2 + 0.4 + k * 1.2;
        batch.add(
          fort,
          boxGeo(along ? 0.6 : t * 0.4, 0.7, along ? t * 0.4 : 0.6, 3),
          along ? cx + p : cx + (wall.x1 > 0 ? 0.4 : -0.4) * 0,
          H + 0.35,
          along ? cz + (cz > 0 ? 0.4 : -0.4) : cz + p,
        );
      }
      const object = batch.build();
      town.add(object);
      const ms = new Set();
      object.traverse(part => {
        if (part.isMesh) {
          part.material = part.material.clone();
          ms.add(part.material);
        }
      });
      out.fadeables.push({
        group: object,
        box: new THREE.Box3().setFromObject(object),
        mats: [...ms],
        opacity: 1,
        wall: true,
      });
    }
    // the corner towers' cone roofs: the cone's own UVs stretched one roof tile round the whole cone. Now in metres,
    // and in Dark fantasy the town tower's slate scan (slate2: the same textures, so no more memory), sized as on the
    // tower: one tile is 3 m
    // (Classic and High fantasy keep their painted slate as it was)
    let towerRoof = M.slate;
    let tile = 3;
    const kitSlate =
      DARK &&
      MODELS.buildings.tower &&
      (() => {
        let f = null;
        MODELS.buildings.tower.traverse(part => {
          if (!f && part.material?.name === 'slate') f = part.material;
        });
        return f;
      })();
    if (kitSlate) {
      const m = kitVariant(kitSlate, 'slate2');
      if (m) {
        towerRoof = m;
        tile = 3.0 * m.map.repeat.x;
      }
    }
    const coneUV = (geometry, r, h) => {
      const uv = geometry.attributes.uv;
      const distance = Math.hypot(r, h);
      for (let index = 0; index < uv.count; index++) {
        uv.setXY(index, (uv.getX(index) * r * 6.28) / tile, (uv.getY(index) * distance) / tile);
      }
      geometry.setAttribute('uv1', uv.clone());
    };
    const tower = (x, z, r, hgt, roof) => {
      const cyl = new THREE.CylinderGeometry(r, r * 1.08, hgt, 20, 1, false);
      const uv = cyl.attributes.uv;
      for (let index = 0; index < uv.count; index++) {
        uv.setXY(index, (uv.getX(index) * r * 6.28) / 3, (uv.getY(index) * hgt) / 3);
      }
      batch.add(fort, cyl, x, hgt / 2, z);
      batch.add(fort, new THREE.CylinderGeometry(r + 0.25, r + 0.2, 0.4, 20), x, hgt, z);
      if (roof) {
        const geometry = new THREE.ConeGeometry(r + 0.45, r * 1.9, 20);
        if (towerRoof !== M.slate) coneUV(geometry, r + 0.45, r * 1.9);
        batch.add(towerRoof, geometry, x, hgt + r * 0.95 + 0.2, z);
      } else {
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * PI * 2;
          batch.add(
            fort,
            boxGeo(0.6, 0.7, 0.45, 3),
            x + Math.cos(a) * (r + 0.05),
            hgt + 0.55,
            z + Math.sin(a) * (r + 0.05),
            0,
            -a,
          );
        }
      }
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + 0.5;
        batch.add(M.iron, boxGeo(0.12, 0.7, 0.12), x + Math.cos(a) * r, hgt * 0.6, z + Math.sin(a) * r, 0, -a);
      }
    };
    for (const tw of TOWERS) {
      tower(tw.x, tw.z, tw.r, tw.r > 2.4 ? 7.5 : 6.2, tw.r > 2.4);
    }
    // gatehouse arch
    batch.add(fort, boxGeo(t + 0.4, 1.6, 8.4, 3), 34, H + 0.0, 0);
    for (let k = 0; k < 7; k++) {
      batch.add(fort, boxGeo(t * 0.5, 0.7, 0.6, 3), 34 + 0.3, H + 1.15, -3.6 + k * 1.2);
    }
    const arch = new THREE.TorusGeometry(3.4, 0.35, 8, 20, PI);
    batch.add(M.stoneDark, arch, 34.8, 3.4 - 3.4 + 3.1, 0, 0, PI / 2, 0, 1, 0.22, 1);
    // open gate leaves
    const DOOR = THEME.id === 'dark' && MODELS.ph.large_castle_door;
    if (!DOOR) {
      for (const s of [-1, 1]) {
        batch.add(M.woodDark, boxGeo(0.12, 3.2, 3.2, 2), 33.2 - 1.4, 1.6, s * 3.45 + s * -0.2, 0, s * 1.2);
      }
    } else {
      // the scanned castle door's two leaves (Poly Haven, CC0), hinged on the gate towers' inner faces and swung open
      // into the town, stretched to fill the 6 m between the towers (3 m wide, 4.6 m high each)
      const leaves = DOOR.filter(p => /left|right/.test(p.name));
      leaves.forEach((leave, index) => {
        const boundingBox = leave.geo.boundingBox;
        const c = (boundingBox.min.x + boundingBox.max.x) / 2;
        const s = index ? 1 : -1;
        // the hinge edge at the origin, the leaf along +x (or -x: turned round below)
        if (!leave.hinged) {
          leave.hinged = leave.geo.clone();
          leave.hinged.translate(
            -(c < 0 ? boundingBox.min.x : boundingBox.max.x),
            0,
            -(boundingBox.min.z + boundingBox.max.z) / 2,
          );
          leave.flip = c > 0;
        }
        const w = boundingBox.max.x - boundingBox.min.x;
        const h = boundingBox.max.y - boundingBox.min.y;
        batch.add(
          tonedMaterial(leave.mat),
          leave.hinged,
          33.35,
          0,
          s * 3.0,
          0,
          s * (PI / 2 + 1.2) + (leave.flip ? PI : 0),
          0,
          3.0 / w,
          4.6 / h,
          1.8,
        );
      });
    }
    // banners on gate towers
    const banner = T.clothP
      ? createCloth(T, new THREE.Color(0x7a1d1d).multiplyScalar(1.15))
      : std({ color: 0x7a1d1d, roughness: 0.9, side: THREE.DoubleSide }); // (Dark: the linen)
    for (const s of [-1, 1]) {
      batch.add(banner, layClothFlat(new THREE.PlaneGeometry(1.0, 2.4), 1.0, 2.4), 36.25, 3.6, s * 5.2, 0, PI / 2);
      batch.add(M.brass, new THREE.CircleGeometry(0.28, 16), 36.27, 3.9, s * 5.2, 0, PI / 2);
    }
    // two weathered gothic statues outside, either side of the road, looking out at the wilds (Poly Haven, CC0; Dark
    // fantasy only)
    // on a stone plinth (the knee-high grass hid its foot), the scan's pale sheen dulled to old stone
    if (THEME.id === 'dark' && MODELS.ph.gothic_statue) {
      for (const s of [-1, 1]) {
        batch.add(M.stoneDark, boxGeo(1.9, 0.7, 1.9, 2), 38.6, 0.35, s * 6.6);
        batch.add(M.stone, boxGeo(2.1, 0.12, 2.1, 2), 38.6, 0.76, s * 6.6);
        for (const p of MODELS.ph.gothic_statue) {
          const m = (p.statueMat ??= Object.assign(tonedMaterial(p.mat).clone(), {
            metalness: 0,
            roughness: 1,
            envMapIntensity: 0.35,
          }));
          m.color.setScalar(0.55);
          batch.add(m, p.geo, 38.6, 0.82, s * 6.6, 0, PI / 2, 0, 1.3, 1.3, 1.3);
        }
      }
    }
    town.add(batch.build());
  }

  // =========================================================== PROPS
  const batch = new Batch();
  batch.group = town;
  const FANT = THEME.world.style === 'fantasy';
  const bannerMat = T.clothP
    ? createCloth(T, new THREE.Color(0x7a1e1e).multiplyScalar(1.15))
    : std({ color: FANT ? 0x2a2a6a : 0x7a1e1e, roughness: 0.9, side: THREE.DoubleSide }); // (Dark: the linen)
  const runeTex = col =>
    textTexture(
      (context, w, h) => {
        context.clearRect(0, 0, w, h);
        context.strokeStyle = col;
        context.fillStyle = col;
        context.shadowColor = col;
        context.shadowBlur = 14;
        context.lineWidth = 6;
        const R = w / 2;
        context.beginPath();
        context.arc(R, R, R * 0.92, 0, 7);
        context.stroke();
        context.lineWidth = 3;
        context.beginPath();
        context.arc(R, R, R * 0.78, 0, 7);
        context.stroke();
        context.beginPath();
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * PI * 2 * 3;
          context.lineTo(R + Math.cos(a) * R * 0.76, R + Math.sin(a) * R * 0.76);
        }
        context.closePath();
        context.stroke();
        context.font = 'bold 34px serif';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        const g = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * PI * 2;
          context.save();
          context.translate(R + Math.cos(a) * R * 0.85, R + Math.sin(a) * R * 0.85);
          context.rotate(a + PI / 2);
          context.fillText(g[k % g.length], 0, 0);
          context.restore();
        }
      },
      512,
      512,
    );
  const glowM = (hex, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
  const crystalCluster = (bt, x, z, col, sc = 1) => {
    const m = std({ color: 0x0a1418, emissive: col, emissiveIntensity: 1.8, roughness: 0.1, flatShading: true });
    for (let k = 0; k < 5; k++) {
      const a = randomBetween(0, 6.28);
      const d = k ? randomBetween(0.15, 0.45) : 0;
      bt.add(
        m,
        new THREE.OctahedronGeometry(randomBetween(0.15, 0.3) * sc, 0),
        x + Math.cos(a) * d * sc,
        randomBetween(0.2, 0.5) * sc,
        z + Math.sin(a) * d * sc,
        randomBetween(-0.4, 0.4),
        randomBetween(0, 6),
        randomBetween(-0.4, 0.4),
        0.6,
        randomBetween(1.6, 2.6),
        0.6,
      );
    }
  };
  const mushrooms = (bt, x, z) => {
    const cap = std({ color: 0x1a2a3a, emissive: 0x3ac8ff, emissiveIntensity: 1.2, roughness: 0.5 });
    const stem = std({ color: 0xc8c0b0, roughness: 0.8 });
    for (let k = 0; k < 6; k++) {
      const a = randomBetween(0, 6.28);
      const d = randomBetween(0.1, 0.6);
      const h = randomBetween(0.06, 0.18);
      bt.add(stem, new THREE.CylinderGeometry(0.012, 0.018, h, 5), x + Math.cos(a) * d, h / 2, z + Math.sin(a) * d);
      bt.add(
        cap,
        new THREE.SphereGeometry(randomBetween(0.03, 0.06), 8, 4, 0, PI * 2, 0, PI / 2),
        x + Math.cos(a) * d,
        h,
        z + Math.sin(a) * d,
      );
    }
  };
  const deadTree = (x, z, sc = 1) => {
    const t = ownBatch();
    const bark = TM.bark;
    const h = 3.6 * sc;
    t.add(
      bark,
      new THREE.CylinderGeometry(0.1 * sc, 0.32 * sc, h, 7),
      x,
      h / 2,
      z,
      randomBetween(-0.08, 0.08),
      0,
      randomBetween(-0.08, 0.08),
    );
    const branch = (bx, by, bz, len, ang, tilt, depth) => {
      const dx = Math.cos(ang) * Math.sin(tilt) * len;
      const dy = Math.cos(tilt) * len;
      const dz = Math.sin(ang) * Math.sin(tilt) * len;
      const geometry = new THREE.CylinderGeometry(0.02 * sc * (depth + 1), 0.05 * sc * (depth + 1), len, 5);
      geometry.translate(0, len / 2, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(dx, dy, dz).normalize(),
      );
      t.addMatrix(
        bark,
        geometry,
        new THREE.Matrix4().compose(new THREE.Vector3(bx, by, bz), q, new THREE.Vector3(1, 1, 1)),
      );
      if (depth > 0) {
        for (let k = 0; k < 2; k++) {
          branch(bx + dx, by + dy, bz + dz, len * 0.65, ang + randomBetween(-1, 1), tilt + randomBetween(-0.3, 0.4), depth - 1);
        }
      }
    };
    for (let k = 0; k < 4; k++) {
      branch(x, h * randomBetween(0.6, 0.95), z, 1.5 * sc, randomBetween(0, 6.28), randomBetween(0.6, 1.1), 2);
    }
    finishOwn(t);
  };
  // Meshy prop models replace the code-built ones in the Dark fantasy theme only (Classic and High fantasy keep their
  // look) the tents' cloth weathered (Dark fantasy): the model's cream canvas was clean and bright. The shared material
  // gets the stall canvas's grime (T.canvas) projected in world space (from above on the roof, from the side on the
  // walls, so its rain streaks run down), mud splashed up its foot, and a duller, darker cream
  if (DARK && MODELS.props.tent && T.canvas) {
    MODELS.props.tent.gltf.scene.traverse(part => {
      if (!part.isMesh || part.material.userData.weathered) return;
      const material = part.material;
      material.userData.weathered = true;
      material.color.multiply(new THREE.Color(0.8, 0.76, 0.68));
      material.onBeforeCompile = shader => {
        shader.uniforms.uGrime = { value: T.canvas.map };
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vTw; varying vec3 vTn;')
          .replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n  vTw = (modelMatrix * vec4(transformed, 1.0)).xyz; vTn = normalize(mat3(modelMatrix) * objectNormal);',
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            '#include <common>\nuniform sampler2D uGrime; varying vec3 vTw; varying vec3 vTn;',
          )
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
  { vec3 q = vTw / 3.4; float up = smoothstep(0.35, 0.8, abs(normalize(vTn).y));
    vec3 g = mix(texture2D(uGrime, vec2(q.x + q.z, q.y)).rgb, texture2D(uGrime, q.xz).rgb, up);
    diffuseColor.rgb *= g * 1.08 * mix(vec3(0.5, 0.43, 0.35), vec3(1.0), smoothstep(0.05, 0.75, vTw.y)); }   // grime; mud up the foot`,
          );
      };
      material.customProgramCacheKey = () => 'tentWeathered';
      material.needsUpdate = true;
    });
  }
  // a market stall's canvas: stripes of its colour and of faded cream, each a strip that sags between the four posts,
  // tilted down to the front like the old sheet, with a pointed valance hanging off the front edge. The woven canvas
  // texture (T.canvas) runs in metres, a tile the size of a stall (CANVAS_TILE); one material per colour, shared by
  // every stall of it
  const CANVAS_TILE = CLOTH_TILE;
  const canvasMats = new Map();
  // (Dark: the linen; x1.15 for its own colour, about 0.86)
  const canvasMat = (hex, dim) => {
    const k = hex + ':' + dim;
    if (!canvasMats.has(k)) {
      canvasMats.set(
        k,
        T.clothP
          ? createCloth(T, new THREE.Color(hex).multiplyScalar(dim * 1.15))
          : std({
              map: T.canvas.map,
              ...relief(T.canvas, 0.6, 0.5),
              color: new THREE.Color(hex).multiplyScalar(dim),
              roughness: 0.97,
              side: THREE.DoubleSide,
            }),
      );
    }
    return canvasMats.get(k);
  };
  const LANTERN_RIB = new THREE.BoxGeometry(0.022, 0.44, 0.022);
  const LANTERN_BAND = new THREE.CylinderGeometry(0.19, 0.19, 0.035, 6, 1, true);
  const canvasRoof = (bt, hex, dim, W, D, x, z) => {
    // (each stall a different part of the weathered canvas)
    const n = Math.max(5, Math.round(W / 0.36));
    const sw = W / n;
    const SAG = 0.11;
    const VAL = 0.2;
    const ox = x * 0.37 + z * 0.61;
    const oz = z * 0.53 - x * 0.29;
    // (in sRGB: the linear lightness of a cream is about 0.5) // a pale stall's stripes alternate with a faded moss
    // green, a coloured one's with cream
    const light = new THREE.Color(hex).getHSL({}, THREE.SRGBColorSpace).l > 0.6;
    const mats = [canvasMat(hex, dim), canvasMat(light ? 0x56603f : 0xd9cdae, dim * 0.92)];
    for (let k = 0; k < n; k++) {
      const x0 = -W / 2 + k * sw;
      const geometry = new THREE.PlaneGeometry(sw, D, 2, 8);
      geometry.rotateX(-PI / 2);
      const pos = geometry.attributes.position;
      const uv = geometry.attributes.uv;
      for (let index = 0; index < pos.count; index++) {
        const lx = pos.getX(index) + x0 + sw / 2;
        const lz = pos.getZ(index);
        pos.setXYZ(index, lx, -SAG * Math.sin(PI * (lx / W + 0.5)) * Math.sin(PI * (lz / D + 0.5)), lz);
        uv.setXY(index, (lx + ox) / CANVAS_TILE, (lz + oz) / CANVAS_TILE);
      }
      // (5 cm above the old sheet: the post tops stay under the sag)
      geometry.computeVertexNormals();
      bt.add(mats[k & 1], geometry, x, 2.47, z, 0.2);
      // the valance: its bottom edge dips to a point in each stripe
      const v = new THREE.PlaneGeometry(sw, VAL, 2, 1);
      const positions = v.attributes.position;
      const vu = v.attributes.uv;
      for (let index = 0; index < positions.count; index++) {
        const lx = positions.getX(index) + x0 + sw / 2;
        const ly =
          positions.getY(index) -
          VAL / 2 -
          (positions.getY(index) < 0 && Math.abs(positions.getX(index)) < 1e-4 ? 0.06 : 0);
        positions.setXYZ(index, lx, ly, D / 2);
        vu.setXY(index, (lx + ox) / CANVAS_TILE, (ly + oz) / CANVAS_TILE);
      }
      v.computeVertexNormals();
      bt.add(mats[k & 1], v, x, 2.47, z, 0.2);
    }
  };
  // smooth organic blob (merged vertices + deterministic noise => no cracks), vertex-coloured for fake AO
  const blob = (r, detail, colA, colB, squash = 1, noise = 0.18) => {
    let geometry = new THREE.IcosahedronGeometry(r, detail);
    geometry.deleteAttribute('uv');
    geometry.deleteAttribute('normal');
    geometry = mergeVertices(geometry);
    const positions = geometry.attributes.position;
    const colors = [];
    const colour = new THREE.Color(colA);
    const cb = new THREE.Color(colB);
    const c = new THREE.Color();
    const ph = randomBetween(0, 10);
    for (let index = 0; index < positions.count; index++) {
      const v = new THREE.Vector3().fromBufferAttribute(positions, index);
      const u = v.clone().normalize();
      const n = 1 + Math.sin(u.x * 4.1 + u.z * 3.3 + ph) * Math.cos(u.y * 3.7 + u.x * 2.1 - ph) * noise;
      v.multiplyScalar(n);
      v.y *= squash;
      positions.setXYZ(index, v.x, v.y, v.z);
      const h = (u.y + 1) / 2;
      c.copy(colour).lerp(cb, Math.min(1, Math.max(0, h * 1.15 - 0.05)));
      colors.push(c.r, c.g, c.b);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(positions.count * 2), 2));
    geometry.computeVertexNormals();
    return geometry;
  };
  // leaf cards: alpha-tested quads scattered over the canopy with spherical normals (soft, painterly shading)
  const leafCards = (cx, cy, cz, rx, ry, rz, count, size, hue) => {
    const pos = [];
    const nor = [];
    const uv = [];
    const col = [];
    const idx = [];
    const colour = new THREE.Color();
    for (let k = 0; k < count; k++) {
      const u = new THREE.Vector3(randomBetween(-1, 1), randomBetween(-0.6, 1), randomBetween(-1, 1)).normalize();
      const rad = randomBetween(0.75, 1.05);
      const ctr = new THREE.Vector3(u.x * rx * rad, u.y * ry * rad, u.z * rz * rad);
      const t1 = new THREE.Vector3(randomBetween(-1, 1), randomBetween(-1, 1), randomBetween(-1, 1)).normalize();
      const t2 = new THREE.Vector3().crossVectors(u, t1).normalize();
      t1.crossVectors(t2, u).normalize();
      const s = size * randomBetween(0.75, 1.25);
      const base = pos.length / 3;
      for (const [a, b, tu, tv] of [
        [-1, -1, 0, 0],
        [1, -1, 1, 0],
        [1, 1, 1, 1],
        [-1, 1, 0, 1],
      ]) {
        const v = ctr
          .clone()
          .addScaledVector(t1, (a * s) / 2)
          .addScaledVector(t2, (b * s) / 2);
        pos.push(cx + v.x, cy + v.y, cz + v.z);
        const nn = v.clone().normalize().lerp(new THREE.Vector3(0, 1, 0), 0.25).normalize();
        nor.push(nn.x, nn.y, nn.z);
        uv.push(tu, tv);
        const shade = 0.55 + 0.45 * ((u.y + 0.6) / 1.6);
        colour.setHSL(0.25 + hue + randomBetween(-0.015, 0.015), 0.5, 0.42 * shade);
        colour.convertSRGBToLinear();
        col.push(colour.r, colour.g, colour.b);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geometry.setIndex(idx);
    return geometry;
  };
  // each tree gets its own mesh group + material copies so it can fade when it hides the hero
  const TM = treeMaterials(T, uTime, VEG);
  // Poly Haven trees, baked
  if (DARK && Object.keys(MODELS.phTree || {}).length) {
    TM.ph = phTreeMaterials(MODELS.phTree, uTime);
  }
  const ownBatch = () => new Batch();
  const finishOwn = b => {
    b.groups = new Map(
      [...b.groups].map(([material, l]) => {
        const c = material.clone();
        c.onBeforeCompile = material.onBeforeCompile;
        c.customProgramCacheKey = material.customProgramCacheKey;
        return [c, l];
      }),
    );
    const object = b.build();
    town.add(object);
    object.updateMatrixWorld(true);
    // baked leaf cards: big, mostly clear squares, which the ambient-occlusion pass (no cut-outs) drew solid and black
    object.traverse(part => {
      if (part.isMesh && part.material.userData.phLeaf) out.noAO.push(part);
    });
    out.fadeables.push({
      group: object,
      box: new THREE.Box3().setFromObject(object),
      mats: [...b.groups.keys()],
      opacity: 1,
      tree: true,
    });
  };
  // Dark fantasy: bushes are photographed card bushes, built together at the end (src/render/nature.js makeBushes),
  // with ferns round the wild trees. makeTree('bush') still runs, unused, so the random sequence the trees' shapes come
  // from stays the same.
  const CARD_BUSH = DARK && !!T.bushCards;
  const bushList = [];
  const treeSpots = [];
  // Dark fantasy: every wild tree smaller, the birches (the tallest trunks) most
  const TREE_K = DARK ? { birch: 0.55, pine: 0.65, oak: 0.7 } : {};
  const EXTRA_TREES = 35;
  const FOREST_TREES = 16;
  // (on the farm: see FARM_OFF)
  const tree = (x, z, s = 1, species) => {
    if (isKeptClear(x, z)) {
      if (!species && (x <= 34 || !(random() < 0.35))) random();
      return null;
    }
    if (CARD_BUSH && (x > 36 || Math.abs(z) > 36)) treeSpots.push([x, z]);
    const sp =
      species || (x > 34 ? (random() < 0.35 ? 'pine' : random() < 0.3 ? 'birch' : 'oak') : random() < 0.3 ? 'birch' : 'oak');
    MAP_MARKS.trees.push([x, z, sp, s]);
    return finishOwn(makeTree(sp, x, z, s * (TREE_K[sp] ?? 1), TM));
  };
  const cypress = (x, z) => {
    MAP_MARKS.trees.push([x, z, 'cypress', 1]);
    return finishOwn(makeTree('cypress', x, z, 1, TM));
  };
  const bush = (bt, x, z, s) => {
    if (isKeptClear(x, z)) return;
    MAP_MARKS.bushes.push([x, z, s]);
    const tree = makeTree('bush', x, z, s, TM);
    if (CARD_BUSH) {
      bushList.push([x, z, s]);
      return;
    }
    for (const [m, l] of tree.groups) {
      if (!bt.groups.has(m)) bt.groups.set(m, []);
      bt.groups.get(m).push(...l);
    }
  };

  for (const p of PROPS) {
    const grp = p.zone === 'town' ? null : 'tavern';
    // interior props handled below
    if (grp) continue;
    // (the farm block below)
    if (WILD_PROPS.has(p.type)) continue;
    const { x, z } = p;
    if (
      ['well', 'stall', 'cart', 'tent'].includes(p.type) &&
      placeModel(batch.group, p.type, x, z, p.type === 'stall' ? 0 : p.type === 'tent' ? 0 : randomBetween(0, 6))
    ) {
      continue;
    }
    if (p.type === 'lamp' && FANT) {
      // iron brazier: tripod, fire bowl, real flame + light (lit day and night)
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * PI * 2;
        batch.add(
          M.iron,
          new THREE.CylinderGeometry(0.03, 0.04, 1.25, 5),
          x + Math.cos(a) * 0.22,
          0.6,
          z + Math.sin(a) * 0.22,
          Math.sin(a) * 0.3,
          0,
          -Math.cos(a) * 0.3,
        );
      }
      batch.add(M.iron, new THREE.CylinderGeometry(0.4, 0.22, 0.3, 12, 1, true), x, 1.25, z);
      batch.add(M.iron, new THREE.TorusGeometry(0.4, 0.03, 4, 16), x, 1.4, z, PI / 2);
      batch.add(
        std({ color: 0x1a0800, emissive: 0xff5a10, emissiveIntensity: 3 }),
        new THREE.CircleGeometry(0.36, 12),
        x,
        1.3,
        z,
        -PI / 2,
      );
      out.emitters.push({ type: 'fire', zone: 'town', pos: new THREE.Vector3(x, 1.35, z), rate: 28, scale: 0.7 });
      const L = lampLight(x, 2.0, z, 0, 14);
      L.color.set(0xff8a3a);
      town.add(L);
      out.lamps.push({ light: L, day: 2.5, night: 7 });
      continue;
    }
    if (FANT && p.type === 'tent') {
      // ring of rune stones (the barrow circle)
      const st = std({ color: 0x4a4a52, roughness: 0.95, flatShading: true });
      const rune = glowM(0x5aff8a, 2.4);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * PI * 2 + randomBetween(0, 1);
        const sx2 = x + Math.cos(a) * 1.0;
        const sz2 = z + Math.sin(a) * 0.9;
        const h = randomBetween(2.0, 2.8);
        batch.add(
          st,
          new THREE.CylinderGeometry(0.28, 0.42, h, 5),
          sx2,
          h / 2,
          sz2,
          randomBetween(-0.1, 0.1),
          randomBetween(0, 3),
          randomBetween(-0.1, 0.1),
          1,
          1,
          0.6,
        );
        for (let q = 0; q < 3; q++) {
          batch.add(
            rune,
            new THREE.PlaneGeometry(0.12, 0.2),
            sx2 + Math.cos(a) * 0.01,
            0.6 + q * 0.45,
            sz2 + Math.sin(a) * 0.01,
            0,
            -a + PI / 2 + PI,
            0,
          );
        }
      }
      batch.add(st, boxGeo(2.4, 0.4, 0.6, 2), x, 2.4, z, 0, randomBetween(0, 3), 0.05);
      continue;
    }
    if (FANT && p.type === 'campfire') {
      // green witch-fire on a stone altar, bones and gravestones around it
      const st = std({ color: 0x3e3e46, roughness: 0.95, flatShading: true });
      const boneM = std({ color: 0xd6ccb4, roughness: 0.85 });
      batch.add(st, new THREE.CylinderGeometry(0.75, 0.9, 0.5, 8), x, 0.25, z);
      const circle = new THREE.Mesh(
        new THREE.CircleGeometry(3.2, 48),
        new THREE.MeshBasicMaterial({
          map: runeTex('#4aff7a'),
          transparent: true,
          opacity: 0.8,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      circle.rotation.x = -PI / 2;
      circle.position.set(x, 0.04, z);
      town.add(circle);
      out.pulse.push({ mat: circle.material, base: 0.55, amp: 0.3, speed: 1.3 });
      circle.material.userData.noShadow = true;
      out.emitters.push({
        type: 'fire',
        zone: 'town',
        pos: new THREE.Vector3(x, 0.55, z),
        rate: 50,
        scale: 1.1,
        color: 'green',
      });
      const light = new THREE.PointLight(0x4aff7a, 12, 16, 1.5);
      light.position.set(x, 1.6, z);
      town.add(light);
      out.fireLights.push({ light: light, base: 12 });
      for (let k = 0; k < 14; k++) {
        const a = randomBetween(0, 6.28);
        const d = randomBetween(2, 9);
        const gx = x + Math.cos(a) * d;
        const gz = z + Math.sin(a) * d * 0.8;
        if (k < 8) {
          batch.add(
            st,
            boxGeo(0.5, 0.75, 0.14, 1),
            gx,
            0.36,
            gz,
            randomBetween(-0.15, 0.15),
            randomBetween(-0.4, 0.4) - 0.6,
            randomBetween(-0.15, 0.15),
          );
          batch.add(
            st,
            new THREE.CylinderGeometry(0.25, 0.25, 0.14, 10, 1, false, 0, PI),
            gx,
            0.74,
            gz,
            PI / 2,
            randomBetween(-0.4, 0.4) - 0.6,
            PI / 2,
          );
        } else {
          for (let q = 0; q < 4; q++) {
            batch.add(
              boneM,
              new THREE.CylinderGeometry(0.02, 0.025, randomBetween(0.2, 0.4), 5),
              gx + randomBetween(-0.2, 0.2),
              0.03,
              gz + randomBetween(-0.2, 0.2),
              PI / 2,
              randomBetween(0, 6),
              0,
            );
          }
        }
      }
      batch.add(boneM, new THREE.SphereGeometry(0.1, 10, 8), x + 1.2, 0.08, z + 0.6);
      batch.add(boneM, new THREE.SphereGeometry(0.1, 10, 8), x - 0.9, 0.08, z - 1.1);
      crystalCluster(batch, x + 3.5, z - 2.5, 0x4aff8a);
      crystalCluster(batch, x - 4, z + 3, 0x4aff8a, 0.8);
      continue;
    }
    if (FANT && p.type === 'tree' && x > 34) {
      deadTree(x, z, p.s || 1);
      continue;
    }
    if (p.type === 'lamp' && THEME.id === 'dark' && propInstance('lamp', 0, 0)) {
      placeModel(batch.group, 'lamp', x, z, 0);
      if (p.light) {
        const L = lampLight(x, 3.3, z, 0, 13);
        town.add(L);
        out.lamps.push({ light: L, day: 0, night: 9 });
      }
      continue;
    }
    switch (p.type) {
      case 'well': {
        if (placeModel(batch.group, 'well', x, z, PI / 4)) break;
        const ring = new THREE.CylinderGeometry(1.15, 1.25, 0.9, 20, 1, true);
        const uv = ring.attributes.uv;
        for (let index = 0; index < uv.count; index++) {
          uv.setXY(index, uv.getX(index) * 2.5, uv.getY(index) * 0.3);
        }
        batch.add(M.stone, ring, x, 0.45, z);
        batch.add(M.stone, new THREE.TorusGeometry(1.15, 0.14, 6, 24), x, 0.92, z, PI / 2);
        batch.add(
          std({ color: 0x0a1416, roughness: 0.1, metalness: 0.4 }),
          new THREE.CircleGeometry(1.05, 20),
          x,
          0.3,
          z,
          -PI / 2,
        );
        for (const s of [-1, 1]) {
          batch.add(M.woodDark, boxGeo(0.14, 2.4, 0.14), x + s * 1.0, 1.2, z);
        }
        batch.add(M.woodDark, new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8), x, 1.95, z, 0, 0, PI / 2);
        const roofG = new THREE.ConeGeometry(1.6, 0.9, 4);
        roofG.rotateY(PI / 4);
        // Dark fantasy: the houses' own weathered clay tiles (the building kit's roof scan, already loaded), laid out
        // in metres down each slope, a muted weathered red-brown instead of the drawn tiles in bright terracotta
        let kitRoof = null;
        if (DARK) {
          for (const building of Object.values(MODELS.buildings)) {
            building.traverse?.(part => {
              if (!kitRoof && part.isMesh && part.material.name === 'roof') kitRoof = part.material;
            });
            if (kitRoof) break;
          }
        }
        if (kitRoof) {
          // (its own material: the scan's pale tiles, weathered red-brown)
          const geometry = roofG.toNonIndexed().scale(1, 1, 0.7);
          const positions = geometry.attributes.position;
          const U = geometry.attributes.uv;
          const TILE = 1.4;
          for (let index = 0; index < positions.count; index += 3) {
            let cx = 0;
            let cz = 0;
            let d = 0;
            for (let k = 0; k < 3; k++) {
              cx += positions.getX(index + k);
              cz += positions.getZ(index + k);
            }
            // the face's outward direction
            const distance = Math.hypot(cx, cz) || 1;
            const nx = cx / distance;
            const nz = cz / distance;
            for (let k = 0; k < 3; k++) {
              d = Math.max(d, positions.getX(index + k) * nx + positions.getZ(index + k) * nz);
            }
            const slant = Math.hypot(d, 0.9); // down the slope, eaves to ridge
            for (let k = 0; k < 3; k++) {
              U.setXY(
                index + k,
                (positions.getX(index + k) * -nz + positions.getZ(index + k) * nx) / TILE,
                (slant * (0.45 - positions.getY(index + k))) / 0.9 / TILE,
              );
            }
          }
          geometry.computeVertexNormals();
          batch.add(
            std({
              map: kitRoof.map,
              normalMap: kitRoof.normalMap,
              normalScale: V2(1.5),
              roughnessMap: kitRoof.roughnessMap,
              roughness: 1,
              color: 0x9a6c5c,
            }),
            geometry,
            x,
            2.75,
            z,
          );
        } else {
          batch.add(std({ map: T.roof.map, color: 0x9c4a2e }), roofG, x, 2.75, z, 0, 0, 0, 1, 1, 0.7);
        }
        batch.add(M.wood, new THREE.CylinderGeometry(0.16, 0.13, 0.28, 10), x + 0.2, 1.3, z);
        break;
      }
      case 'stall': {
        const sw = p.w;
        const sd = p.d;
        if (placeModel(batch.group, 'stall', x, z, 0)) {
          addCrate(M, batch, x + sw / 2 + 0.3, z - 0.4, 0.6);
          break;
        }
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            batch.add(
              M.woodDark,
              boxGeo(0.1, sz < 0 ? 2.6 : 2.2, 0.1),
              x + sx * (sw / 2 - 0.1),
              sz < 0 ? 1.3 : 1.1,
              z + sz * (sd / 2 - 0.1),
            );
          }
        }
        batch.add(M.wood, boxGeo(sw, 0.1, sd * 0.7), x, 0.9, z + sd * 0.1);
        batch.add(M.woodDark, boxGeo(sw, 0.8, 0.06), x, 0.45, z + sd * 0.42);
        const dim = THEME.desat ? 0.55 : 1;
        // a woven, stained canvas that sags between the posts, with a pointed valance
        if (DARK) {
          canvasRoof(batch, p.color, dim, sw + 0.3, sd + 0.4, x, z);
        } else {
          const cloth = std({
            color: new THREE.Color(p.color).multiplyScalar(dim),
            roughness: 0.95,
            side: THREE.DoubleSide,
          });
          batch.add(cloth, boxGeo(sw + 0.3, 0.05, sd + 0.4), x, 2.42, z, 0.2);
          const stripe = std({ color: new THREE.Color(0xece2c6).multiplyScalar(dim * 0.9), roughness: 0.95 });
          for (let k = 0; k < 4; k++) {
            batch.add(stripe, boxGeo(0.3, 0.055, sd + 0.42), x - sw / 2 + 0.35 + k * (sw / 3.6), 2.425, z, 0.2);
          }
        }
        const goods = [0xb5382a, 0xd9a23a, 0x6e8b3d, 0x8a5a2b];
        for (let k = 0; k < 14; k++) {
          batch.add(
            std({ color: goods[k % 4], roughness: 0.6 }),
            new THREE.SphereGeometry(randomBetween(0.07, 0.1), 8, 6),
            x + randomBetween(-sw / 2 + 0.3, sw / 2 - 0.3),
            1.0,
            z + randomBetween(-0.1, 0.4),
          );
        }
        addCrate(M, batch, x + sw / 2 + 0.3, z - 0.4, 0.6);
        break;
      }
      case 'lamp': {
        batch.add(M.iron, new THREE.CylinderGeometry(0.05, 0.08, 3.2, 8), x, 1.6, z);
        batch.add(M.iron, new THREE.CylinderGeometry(0.16, 0.2, 0.25, 8), x, 0.12, z);
        if (THEME.world.banners) {
          batch.add(M.iron, boxGeo(1.1, 0.05, 0.05), x, 2.75, z, 0, PI / 4);
          for (let k = 0; k < 3; k++) {
            const off = -0.4 + k * 0.4;
            const len = randomBetween(0.6, 1.1);
            batch.add(
              bannerMat,
              layClothFlat(new THREE.PlaneGeometry(0.12, len), 0.12, len),
              x + Math.cos(PI / 4) * off,
              2.72 - len / 2,
              z - Math.sin(PI / 4) * off,
              0,
              PI / 4 + randomBetween(-0.2, 0.2),
              randomBetween(-0.08, 0.08),
            );
          }
        }
        batch.add(M.lanternGlass, new THREE.CylinderGeometry(0.17, 0.12, 0.42, 6), x, 3.4, z);
        batch.add(M.iron, new THREE.ConeGeometry(0.24, 0.24, 6), x, 3.73, z);
        if (DARK) {
          // the lantern's iron cage: six ribs down its corners, a band at top and bottom, a finial and a collar on the
          // post
          for (let k = 0; k < 6; k++) {
            const a = (k * PI) / 3;
            const r = 0.158;
            batch.add(M.iron, LANTERN_RIB, x + Math.cos(a) * r, 3.4, z + Math.sin(a) * r, 0, -a, -0.06);
          }
          batch.add(M.iron, LANTERN_BAND, x, 3.6, z);
          batch.add(M.iron, LANTERN_BAND, x, 3.2, z, 0, 0, 0, 0.75, 1, 0.75);
          batch.add(M.iron, new THREE.SphereGeometry(0.05, 8, 6), x, 3.88, z);
          batch.add(M.iron, new THREE.CylinderGeometry(0.075, 0.075, 0.12, 8), x, 3.06, z);
        }
        if (p.light) {
          const L = lampLight(x, 3.3, z, 0, 13);
          town.add(L);
          out.lamps.push({ light: L, day: 0, night: 9 });
        }
        break;
      }
      case 'barrel':
        addBarrel(M, batch, x, z);
        break;
      case 'crate': {
        const top = addCrate(M, batch, x, z, p.w || 1);
        if (random() < 0.5) addCrate(M, batch, x + 0.05, z, 0.6, top);
        break;
      }
      case 'anvil': {
        if (!placeModel(batch.group, 'anvil', x, z, PI / 2)) {
          batch.add(M.woodDark, new THREE.CylinderGeometry(0.3, 0.35, 0.55, 10), x, 0.27, z);
          batch.add(M.iron, boxGeo(0.8, 0.2, 0.3), x, 0.65, z);
          batch.add(M.iron, new THREE.ConeGeometry(0.15, 0.35, 8), x + 0.5, 0.67, z, 0, 0, -PI / 2);
        }
        // forge with glowing coals
        batch.add(M.stone, boxGeo(1.6, 0.9, 1.2, 3), x + 2.2, 0.45, z - 0.8);
        batch.add(
          std({ color: 0x220800, emissive: 0xff5a10, emissiveIntensity: 2.5 }),
          boxGeo(1.2, 0.08, 0.8),
          x + 2.2,
          0.92,
          z - 0.8,
        );
        const light = new THREE.PointLight(0xff6a20, 4, 7, 2);
        light.position.set(x + 2.2, 1.4, z - 0.8);
        town.add(light);
        out.fireLights.push({ light: light, base: 4 });
        out.emitters.push({ type: 'ember', zone: 'town', pos: new THREE.Vector3(x + 2.2, 1, z - 0.8), rate: 6 });
        break;
      }
      case 'cart': {
        if (placeModel(batch.group, 'cart', x, z, 0)) break;
        batch.add(M.wood, boxGeo(2.4, 0.12, 1.4), x, 0.85, z);
        for (const s of [-1, 1]) {
          batch.add(M.wood, boxGeo(2.4, 0.4, 0.06), x, 1.1, z + s * 0.68);
        }
        for (const s of [-1, 1]) {
          batch.add(M.woodDark, new THREE.TorusGeometry(0.5, 0.06, 6, 16), x - 0.3, 0.55, z + s * 0.8);
          batch.add(
            M.woodDark,
            new THREE.CylinderGeometry(0.03, 0.03, 0.95, 4),
            x - 0.3,
            0.55,
            z + s * 0.8,
            PI / 2,
            0,
            0,
          );
          batch.add(
            M.woodDark,
            new THREE.CylinderGeometry(0.03, 0.03, 0.95, 4),
            x - 0.3,
            0.55,
            z + s * 0.8,
            PI / 2,
            0,
            PI / 2,
          );
        }
        for (const s of [-1, 1]) {
          batch.add(M.woodDark, boxGeo(1.8, 0.07, 0.07), x + 2.0, 0.6, z + s * 0.4, 0, 0, -0.25);
        }
        for (let k = 0; k < 5; k++) {
          batch.add(
            std({ color: 0xc9b07a, roughness: 1 }),
            new THREE.SphereGeometry(0.25, 8, 6),
            x + randomBetween(-0.9, 0.9),
            1.1,
            z + randomBetween(-0.4, 0.4),
            0,
            0,
            0,
            1.4,
            0.8,
            1,
          );
        }
        break;
      }
      case 'bench':
        if (placeModel(batch.group, 'bench', x, z, 0)) break;
        batch.add(M.wood, boxGeo(p.w, 0.08, 0.45), x, 0.46, z);
        for (const s of [-1, 1]) {
          batch.add(M.woodDark, boxGeo(0.08, 0.44, 0.4), x + s * (p.w / 2 - 0.2), 0.22, z);
        }
        break;
      case 'tree':
        tree(x, z, p.s || 1);
        break;
      case 'cypress':
        cypress(x, z);
        break;
      case 'rock':
        if (MODELS.ph.boulder_01) {
          // (two draws, as the old rock made)   // the scanned boulder
          const b = MODELS.ph.boulder_01[0];
          const k = (p.r * 2.1) / Math.max(b.size.x, b.size.z);
          const ry = randomBetween(0, 3);
          randomBetween(0, 3);
          batch.add(tonedMaterial(b.mat), b.geo, x, -b.size.y * k * 0.12, z, 0, ry, 0, k, k * 0.8, k);
          break;
        }
        if (T.rockP) {
          batch.add(M.rock, BOULDER, x, p.r * 0.3, z, randomBetween(0, 3), randomBetween(0, 3), 0, p.r, p.r * 0.6, p.r * 1.2);
        } else {
          batch.add(
            M.rock,
            new THREE.DodecahedronGeometry(p.r, 1),
            x,
            p.r * 0.3,
            z,
            randomBetween(0, 3),
            randomBetween(0, 3),
            0,
            1,
            0.6,
            1.2,
          );
        }
        break;
      case 'tent': {
        if (placeModel(batch.group, 'tent', x, z, 0)) break;
        const prism = new THREE.CylinderGeometry(p.d / 1.6, p.d / 1.6, p.w, 3, 1, true);
        prism.rotateZ(PI / 2);
        prism.rotateX(PI / 6 + PI);
        batch.add(M.canvas, prism, x, p.d / 3.5, z, 0, 0, 0, 1, 1.25, 1);
        batch.add(M.woodDark, new THREE.CylinderGeometry(0.05, 0.05, 2.1, 5), x - p.w / 2, 1.05, z);
        batch.add(M.woodDark, new THREE.CylinderGeometry(0.05, 0.05, 2.1, 5), x + p.w / 2, 1.05, z);
        break;
      }
      case 'campfire': {
        if (!placeModel(batch.group, 'campfire', x, z)) {
          for (let k = 0; k < 9; k++) {
            const a = (k / 9) * PI * 2;
            batch.add(
              M.rock,
              new THREE.DodecahedronGeometry(0.18, 0),
              x + Math.cos(a) * 0.65,
              0.1,
              z + Math.sin(a) * 0.65,
            );
          }
          for (let k = 0; k < 4; k++) {
            batch.add(M.bark, new THREE.CylinderGeometry(0.07, 0.07, 1, 6), x, 0.2, z, PI / 2 - 0.3, (k * PI) / 4, 0);
          }
        }
        const light = new THREE.PointLight(0xff7a2a, 8, 14, 1.6);
        light.position.set(x, 1.1, z);
        town.add(light);
        out.fireLights.push({ light: light, base: 8 });
        out.emitters.push({ type: 'fire', zone: 'town', pos: new THREE.Vector3(x, 0.25, z), rate: 40, scale: 1 });
        out.emitters.push({ type: 'smoke', zone: 'town', pos: new THREE.Vector3(x, 1.6, z), rate: 4 });
        // log seats
        for (const [dx, dz, r] of [
          [1.8, 0.4, 0.3],
          [-1.6, 1.0, -0.6],
          [0.2, -1.8, 1.4],
        ]) {
          batch.add(M.bark, new THREE.CylinderGeometry(0.22, 0.22, 1.5, 8), x + dx, 0.22, z + dz, 0, r, PI / 2);
        }
        break;
      }
    }
  }
  // the farm, the woodcutter's camp, the watch post's barricade, the big rocks and the stone circle outside the town.
  // Drawn from a random sequence of their own, so the world's (the wild trees and decoration placed after) stays as it
  // was, and merged per material in 30 m cells, so the cells off screen aren't drawn. Shared geometry; the scanned
  // pieces are Poly Haven's (MODELS.ph).
  {
    let fs = 9122;
    const fr = () => ((fs = (fs * 16807) % 2147483647) - 1) / 2147483646;
    const frr = (a, b) => a + fr() * (b - a);
    const cells = new Map();
    const cell = (x, z) => {
      const k = Math.floor(x / 30) + ':' + Math.floor(z / 30);
      return cells.get(k) || cells.set(k, new Batch()).get(k);
    };
    const soil = T.soilP
      ? std({
          map: T.soilP.map,
          normalMap: T.soilP.normal,
          normalScale: new THREE.Vector2(1.4, 1.4),
          aoMap: T.soilP.arm,
          aoMapIntensity: 0.8,
          roughnessMap: T.soilP.arm,
          roughness: 1,
          color: 0xb8a690,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      : std({ color: 0x5a4632, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    // the fields' flat ground: ploughed furrows in beds (Poly Haven farm_furrows, a 2.1 m scan). The cabbage field's
    // ridges keep the finer soil above
    const furrow = T.furrowP
      ? std({
          map: T.furrowP.map,
          normalMap: T.furrowP.normal,
          normalScale: new THREE.Vector2(1.5, 1.5),
          aoMap: T.furrowP.arm,
          aoMapIntensity: 0.9,
          roughnessMap: T.furrowP.arm,
          roughness: 1,
          color: 0xc8b8a4,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      : soil;
    // wheat: the meadow's dry tufts (the atlas's lower row), two crossed cards a clump, tinted to ripe straw; no wind
    // (no extra shader)
    const wheatM = T.grassTufts
      ? std({ map: T.grassTufts, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.9, color: 0xf0d8a0 })
      : std({ color: 0xc8a860, roughness: 1, side: THREE.DoubleSide });
    const card = (cellU, h, w) => {
      const geometry = new THREE.BufferGeometry();
      const pos = [];
      const uv = [];
      const idx = [];
      for (let k = 0; k < 2; k++) {
        const a = (k * PI) / 2 + 0.4;
        const cx = Math.cos(a);
        const cz = Math.sin(a);
        const b = pos.length / 3;
        for (const [u, v] of [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ]) {
          pos.push((u - 0.5) * w * cx, v * h, (u - 0.5) * w * cz);
          uv.push((cellU + u) / 5, v * 0.498);
        }
        idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geometry.setIndex(idx);
      geometry.computeVertexNormals();
      // (lit from above like the meadow's cards)
      const normal = geometry.attributes.normal;
      for (let index = 0; index < normal.count; index++) {
        normal.setXYZ(index, 0, 1, 0);
      }
      return geometry;
    };
    const WHEAT = [card(0, 1.0, 0.95), card(1, 0.95, 0.95)];
    const STRAW = card(3, 0.4, 0.45);
    const leafM = std({ color: 0x3e5230, roughness: 0.85, flatShading: true, side: THREE.DoubleSide });
    const leafM2 = std({ color: 0x5c6e3c, roughness: 0.8, flatShading: true });
    // four leaves cupped round the head
    const CABBAGE = new THREE.IcosahedronGeometry(0.13, 0);
    const LEAVES = (() => {
      const parts = [];
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * PI * 2;
        const geometry = new THREE.CircleGeometry(0.15, 5);
        geometry.scale(1, 1.3, 1);
        geometry.translate(0, 0.13, 0);
        geometry.rotateX(-1.05);
        geometry.rotateY(a);
        parts.push(geometry);
      }
      const pos = [];
      const idx = [];
      for (const part of parts) {
        const b = pos.length / 3;
        const positions = part.attributes.position;
        for (let index = 0; index < positions.count; index++) {
          pos.push(positions.getX(index), positions.getY(index), positions.getZ(index));
        }
        for (const i of part.index.array) {
          idx.push(b + i);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geometry.setIndex(idx);
      geometry.computeVertexNormals();
      return geometry;
    })();
    const RIDGE = new THREE.CylinderGeometry(0.3, 0.3, 1, 7, 1, false, -PI / 2, PI);
    {
      // (the soil along the ridge, about 2.5 m a tile)
      const uv = RIDGE.attributes.uv;
      for (let index = 0; index < uv.count; index++) {
        uv.setXY(index, uv.getX(index) * 0.4, uv.getY(index) * 6);
      }
    }
    const POST = boxGeo(0.12, 1.15, 0.12, DARK ? 1.6 : 1);
    const LOG = new THREE.CylinderGeometry(0.17, 0.17, 1, 9);
    const LOG_END = new THREE.CircleGeometry(0.16, 9);
    const endM = std({ color: 0xb08a5c, roughness: 0.9 });
    // the haystacks in the farm buildings' reed thatch, and the fences, trough, sawhorse and posts in their weathered
    // planks: the kit's own variants (kitVariant), so the textures are the buildings' (loaded once); without the kit's
    // damp-foot shader. The boxes' UVs run a unit per 1.6 m like the kit's timber, so the planks are the same size as
    // on the buildings
    let hayK = null;
    let plankK = null;
    let stoneK = null;
    if (DARK) {
      for (const building of Object.values(MODELS.buildings)) {
        building.traverse?.(part => {
          if (!part.isMesh) return;
          if (!hayK && part.material.name === 'roof') hayK = kitVariant(part.material, 'reed');
          if (!plankK && part.material.name === 'timber') plankK = kitVariant(part.material, 'weath');
          if (!stoneK && part.material.name === 'stone') stoneK = kitVariant(part.material, 'fieldst');
        });
      }
    }
    for (const [material, key] of [
      [hayK, 'hay'],
      [plankK, 'farmplank'],
      [stoneK, 'ruinstone'],
    ]) {
      if (material) {
        material.onBeforeCompile = () => {};
        material.customProgramCacheKey = () => key;
      }
    }
    // the ruined shrine's stone: the farm's fieldstone (already loaded for the farmhouse's footings), its UVs a unit
    // per 2.5 m like the kit's
    const ruinM = stoneK || M.stone;
    const RS = stoneK ? 2.5 : 2;
    const DRUM = new THREE.CylinderGeometry(0.36, 0.38, 1, 10);
    const GRAVE_TOP = new THREE.CylinderGeometry(1, 1, 0.18, 10, 1, false, -PI / 2, PI);
    const BOAT = new THREE.SphereGeometry(1, 18, 8, 0, PI * 2, PI / 2, PI / 2);
    const BOAT_FLOOR = new THREE.CircleGeometry(1, 18).rotateX(-PI / 2);
    const hayM = hayK || std({ map: T.thatch?.map, color: 0xc8a868, roughness: 1 });
    // (Classic and High fantasy: as before)
    const plank = plankK || M.wood;
    const plankD = plankK || M.woodDark;
    const PS = plankK ? 1.6 : 1;
    const HAY = new THREE.SphereGeometry(1, 14, 8, 0, PI * 2, 0, PI / 2);
    // the mill, the battlefield, the burned hamlet, the graveyard and the roadside: shared shapes and a few materials
    // (the charred timber is the farm's planks darkened; the candles' flames glow, no lights). bake: a shape put by a
    // parent transform and its own (signposts' arms, the gibbet's cage...)
    const mtx = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(sx, sy, sz),
      );
    const bake = (b, mat, geo, parent, local) => b.add(mat, geo.clone().applyMatrix4(parent.clone().multiply(local)));
    const std0x = (color, roughness) => std({ color, roughness });
    const charM = (plankK || M.woodDark).clone();
    charM.color.set(0x564c44);
    charM.roughness = 1;
    charM.customProgramCacheKey = () => 'charred';
    const ironM = M.iron;
    const doorM = std0x(0x1c1a18, 0.9);
    const waxM = std0x(0xcfc2a2, 0.8);
    const boneM2 = std0x(0xb4aa94, 0.8);
    const flameM = new THREE.MeshBasicMaterial({ color: 0xffb45a });
    const cloths = new Map();
    const clothFor = c => {
      if (!cloths.has(c)) {
        cloths.set(
          c,
          T.clothP ? createCloth(T, new THREE.Color(c)) : std({ color: c, roughness: 1, side: THREE.DoubleSide }),
        );
      }
      return cloths.get(c);
    };
    const MILL = new THREE.CylinderGeometry(0.75, 0.75, 0.26, 16);
    const ROCK = new THREE.DodecahedronGeometry(1, 0);
    const SHAFT = new THREE.CylinderGeometry(0.025, 0.025, 1, 5);
    const TIP = new THREE.ConeGeometry(0.045, 0.24, 4);
    const CANDLE = new THREE.CylinderGeometry(0.025, 0.025, 1, 6);
    const FLAME = new THREE.ConeGeometry(0.018, 0.06, 5);
    const CHAIN = new THREE.CylinderGeometry(0.02, 0.02, 1, 4);
    const CAGE_RING = new THREE.TorusGeometry(0.34, 0.02, 4, 16);
    const CAGE_BAR = new THREE.CylinderGeometry(0.015, 0.015, 1, 4);
    const SKULL = new THREE.SphereGeometry(0.1, 8, 6);
    const ROOT = new THREE.CylinderGeometry(0.12, 0.3, 1, 6).rotateZ(PI / 2).translate(0.5, 0, 0);
    const NOOSE = new THREE.TorusGeometry(0.13, 0.018, 4, 12);
    const ropeM = std0x(0x6a5a40, 1);
    const ARM_TIP = boxGeo(0.155, 0.155, 0.05, PS).rotateZ(PI / 4);
    const SIGN_FACE = new THREE.PlaneGeometry(1.15, 0.17);
    // the signposts' boards: one sheet (32 boards of 512 x 64) painted as they're needed, each name burnt into
    // weathered wood
    let signCv = null;
    let signM = null;
    const signSlots = new Map();
    const signSlot = text => {
      if (signSlots.has(text)) return signSlots.get(text);
      if (!signCv) {
        signCv = document.createElement('canvas');
        signCv.width = 1024;
        signCv.height = 1024;
        const texture = new THREE.CanvasTexture(signCv);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        signM = std({ map: texture, roughness: 0.95 });
      }
      const size = signSlots.size;
      const context = signCv.getContext('2d');
      const X = (size % 2) * 512;
      const Y = Math.floor(size / 2) * 64;
      let sd = 17 + size * 31;
      const r = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
      context.fillStyle = '#6a5440';
      context.fillRect(X, Y, 512, 64);
      // the grain
      for (let k = 0; k < 26; k++) {
        context.fillStyle = `rgba(${r() < 0.5 ? '30,20,12' : '150,128,100'},${0.08 + r() * 0.12})`;
        context.fillRect(X, Y + r() * 64, 512, 1 + r() * 2);
      }
      context.fillStyle = 'rgba(20,12,6,0.9)';
      context.font = 'bold 38px Georgia, serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(text, X + 256, Y + 34, 480);
      signSlots.set(text, size);
      return size;
    };
    const phStand = new Map(); // a scan stood on its long (z) axis: a standing stone
    const phParts = (id, stand) => {
      const P = MODELS.ph[id];
      if (!P || !stand) return P;
      if (!phStand.has(id)) {
        phStand.set(
          id,
          P.map(q => {
            const geometry = q.size.x > q.size.z ? q.geo.clone().rotateZ(PI / 2) : q.geo.clone().rotateX(-PI / 2);
            geometry.computeBoundingBox();
            geometry.translate(0, -geometry.boundingBox.min.y, 0);
            const s = new THREE.Vector3();
            geometry.boundingBox.getSize(s);
            return { ...q, geo: geometry, size: s };
          }),
        );
      }
      return phStand.get(id);
    };
    const CROWS = PROPS.filter(p => p.type === 'scarecrow');
    const coat = T.clothP ? createCloth(T, new THREE.Color(0x4a4236)) : std({ color: 0x4a4236, roughness: 1 });
    const sack = T.clothP ? createCloth(T, new THREE.Color(0xa89a78)) : std({ color: 0xa89a78, roughness: 1 });
    for (const p of PROPS) {
      // (the water: waters.js; the big trees, ground patches and mist: below)
      if (
        p.zone !== 'town' ||
        !WILD_PROPS.has(p.type) ||
        p.type === 'water' ||
        p.type === 'bigtree' ||
        p.type === 'patch' ||
        p.type === 'mist'
      ) {
        continue;
      }
      const { x, z } = p;
      const b = cell(x, z);
      if (p.type === 'field') {
        const W = p.w;
        const D = p.d;
        const geometry = new THREE.PlaneGeometry(W, D);
        const t = T.furrowP ? 2.1 : 2.5;
        geometry.rotateX(-PI / 2);
        const uv = geometry.attributes.uv;
        for (let index = 0; index < uv.count; index++) {
          uv.setXY(index, (uv.getX(index) * W) / t, (uv.getY(index) * D) / t);
        }
        b.add(furrow, geometry, x, 0.02, z);
        if (p.crop === 'wheat') {
          for (let gx = -W / 2 + 0.45; gx < W / 2 - 0.3; gx += 0.75) {
            for (let gz = -D / 2 + 0.4; gz < D / 2 - 0.3; gz += 0.62) {
              // (room round the scarecrow)
              if (CROWS.some(crow => Math.hypot(x + gx - crow.x, z + gz - crow.z) < 0.9)) continue;
              const s = frr(0.85, 1.15);
              b.add(
                wheatM,
                WHEAT[fr() < 0.5 ? 0 : 1],
                x + gx + frr(-0.15, 0.15),
                0,
                z + gz + frr(-0.15, 0.15),
                0,
                frr(0, PI),
                0,
                s,
                frr(0.85, 1.1),
                s,
              );
            }
          }
        } else {
          for (let gx = -W / 2 + 0.7; gx < W / 2 - 0.4; gx += 1.1) {
            // ridges of soil along the field, cabbages and leeks on them
            b.add(soil, RIDGE, x + gx, 0.0, z, PI / 2, 0, 0, 1, D - 1.2, 0.5);
            for (let gz = -D / 2 + 0.9; gz < D / 2 - 0.7; gz += 0.55) {
              if (fr() < 0.12) continue;
              const s = frr(0.8, 1.2);
              const cx = x + gx + frr(-0.06, 0.06);
              b.add(leafM, LEAVES, cx, 0.12, z + gz, 0, frr(0, 3), 0, s, s, s);
              b.add(leafM2, CABBAGE, cx, 0.14 + 0.08 * s, z + gz, frr(0, 3), frr(0, 3), 0, s, s * 0.8, s);
            }
          }
        }
      } else if (p.type === 'fence') {
        // posts every ~2.2 m, two rails a little crooked
        const along = p.w > p.d;
        const L = along ? p.w : p.d;
        const n = Math.max(1, Math.round(L / 2.2));
        for (let k = 0; k <= n; k++) {
          const t = -L / 2 + (k * L) / n;
          if (p.broken && fr() < 0.3) continue;
          b.add(
            plankD,
            POST,
            x + (along ? t : 0),
            0.55,
            z + (along ? 0 : t),
            frr(-0.05, 0.05),
            frr(0, 1),
            frr(-0.05, 0.05),
          );
        }
        for (const [h, th] of [
          [0.45, 0.07],
          [0.9, 0.08],
        ]) {
          for (let k = 0; k < n; k++) {
            const t = -L / 2 + ((k + 0.5) * L) / n;
            const len = L / n + 0.15;
            const dy = frr(-0.04, 0.04);
            if (p.broken && fr() < 0.45) continue;
            b.add(
              plank,
              boxGeo(along ? len : th, th, along ? th : len, PS),
              x + (along ? t : 0.07),
              h + dy,
              z + (along ? 0.07 : t),
              along ? 0 : frr(-0.03, 0.03),
              0,
              along ? frr(-0.03, 0.03) : 0,
            );
          }
        }
      } else if (p.type === 'scarecrow') {
        b.add(plankD, boxGeo(0.12, 2.3, 0.12, PS), x, 1.15, z);
        b.add(plankD, boxGeo(1.7, 0.1, 0.1, PS), x, 1.7, z, 0, 0, 0.06);
        // coat, sleeves
        b.add(coat, boxGeo(0.62, 0.85, 0.32, 1), x, 1.38, z, 0, 0.1, 0.05);
        b.add(coat, boxGeo(1.25, 0.22, 0.24, 1), x, 1.68, z, 0, 0, 0.06);
        b.add(sack, new THREE.IcosahedronGeometry(0.22, 1), x, 2.15, z, 0, 0, 0, 1, 1.12, 1); // a sack for a head
        // a sagging hat
        b.add(coat, new THREE.CylinderGeometry(0.36, 0.38, 0.03, 12), x, 2.33, z, 0.12, 0, 0.08);
        b.add(coat, new THREE.ConeGeometry(0.2, 0.34, 10), x + 0.02, 2.5, z, 0.14, 0, 0.1);
        // straw out of the sleeves
        for (const sx of [-1, 1]) {
          b.add(wheatM, STRAW, x + sx * 0.72, 1.48, z, 0, 0, sx * 1.9);
        }
        b.add(wheatM, STRAW, x, 0.82, z, 0, 0.5, PI);
      } else if (p.type === 'logpile') {
        // split logs stacked along the pile, end grain out
        const along = p.w > p.d;
        const L = along ? p.w : p.d;
        const W = along ? p.d : p.w;
        const n = Math.max(2, Math.round(W / 0.34));
        for (let row = 0; row < 3; row++) {
          for (let k = 0; k < n - row; k++) {
            const off = -W / 2 + 0.17 + ((k + row / 2) * (W - 0.34)) / Math.max(1, n - 1);
            const y = 0.17 + row * 0.29;
            const len = L * frr(0.92, 1.0);
            const sh = frr(-0.1, 0.1);
            const lx = along ? x + sh : x + off;
            const lz = along ? z + off : z + sh;
            b.add(M.bark, LOG, lx, y, lz, along ? 0 : PI / 2, 0, along ? PI / 2 : 0, 1, len, 1);
            for (const e of [-1, 1]) {
              b.add(
                endM,
                LOG_END,
                along ? lx + (e * len) / 2 : lx,
                y,
                along ? lz : lz + (e * len) / 2,
                0,
                along ? (e * PI) / 2 : e > 0 ? 0 : PI,
                0,
              );
            }
          }
        }
        b.add(plankD, POST, x + (along ? -L / 2 - 0.1 : -W / 2 - 0.1), 0.55, z + (along ? -W / 2 - 0.1 : -L / 2 - 0.1));
        b.add(plankD, POST, x + (along ? L / 2 + 0.1 : W / 2 + 0.1), 0.55, z + (along ? W / 2 + 0.1 : L / 2 + 0.1));
      } else if (p.type === 'trough') {
        const W = p.w;
        const D = p.d;
        b.add(plank, boxGeo(W, 0.08, D, PS), x, 0.12, z);
        for (const s of [-1, 1]) {
          b.add(plank, boxGeo(W, 0.5, 0.07, PS), x, 0.33, z + s * (D / 2 - 0.035));
          b.add(plank, boxGeo(0.07, 0.5, D, PS), x + s * (W / 2 - 0.035), 0.33, z);
        }
        b.add(std({ color: 0x1a2224, roughness: 0.08, metalness: 0.3 }), boxGeo(W - 0.14, 0.02, D - 0.14), x, 0.48, z);
        for (const s of [-1, 1]) {
          b.add(plankD, boxGeo(0.1, 0.12, D + 0.2, PS), x + s * (W / 2 - 0.25), 0.06, z);
        }
      } else if (p.type === 'hay') {
        // a haystack: a dome of thatch with a pole through it
        const r = p.r * (p.s || 1);
        b.add(hayM, HAY, x, 0, z, 0, frr(0, PI * 2), 0, r, r * 1.5, r);
        b.add(plankD, new THREE.CylinderGeometry(0.05, 0.06, 0.7, 6), x + 0.05, r * 1.5 + 0.2, z, 0.1, 0, 0.06);
      } else if (p.type === 'sawhorse') {
        // two crossed trestles and a log across them
        for (const s of [-0.6, 0.6]) {
          for (const t of [-1, 1]) {
            b.add(plankD, boxGeo(0.09, 1.0, 0.09, PS), x + s, 0.45, z, t * 0.45, 0, 0);
          }
        }
        b.add(plankD, boxGeo(1.35, 0.08, 0.08, PS), x, 0.62, z);
        b.add(M.bark, LOG, x, 0.86, z, 0, 0, PI / 2, 1.05, 1.8, 1.05);
        for (const e of [-1, 1]) {
          b.add(endM, LOG_END, x + e * 0.9, 0.86, z, 0, (e * PI) / 2, 0, 1.05, 1.05, 1.05);
        }
      } else if (p.type === 'jetty') {
        // a jetty into the lake, a plank landing at the pond: the harbour pier's scanned section, repeated
        const sec = MODELS.ph.modular_wooden_pier;
        const along = p.d >= p.w;
        const len = along ? p.d : p.w;
        const wid = along ? p.w : p.d;
        if (sec) {
          const L = sec[0].size.z;
          const n = Math.max(1, Math.ceil(len / (L * 0.75)));
          const k = n === 1 ? len / L : 1;
          for (let index = 0; index < n; index++) {
            const t = n === 1 ? 0 : -len / 2 + L / 2 + (index * (len - L)) / (n - 1);
            for (const q of sec) {
              b.add(
                tonedMaterial(q.mat),
                q.geo,
                x + (along ? 0 : t),
                (p.small ? 0.61 : 0.6) - q.size.y + index * 0.004,
                z + (along ? t : 0),
                0,
                (along ? 0 : PI / 2) + (index % 2) * PI,
                0,
                wid / sec[0].size.x,
                1,
                k,
              );
            }
          }
        } else {
          for (let t = -len / 2 + 0.15; t < len / 2; t += 0.3) {
            b.add(
              plank,
              boxGeo(along ? wid : 0.28, 0.08, along ? 0.28 : wid, PS),
              x + (along ? 0 : t),
              0.3,
              z + (along ? t : 0),
            );
          }
          for (let t = -len / 2 + 0.3; t < len / 2; t += 2) {
            for (const e of [-1, 1]) {
              b.add(
                plankD,
                POST,
                x + (along ? (e * wid) / 2 : t),
                0.1,
                z + (along ? t : (e * wid) / 2),
                0,
                0,
                0,
                1,
                0.5,
                1,
              );
            }
          }
        }
      } else if (p.type === 'boat') {
        // a rowboat tied up at the jetty: the harbour's hull shape, a seat, two oars shipped
        const r = p.rot || 0;
        b.add(plankD, BOAT, x, 0.3, z, 0, r, 0, 0.75, 0.45, 2.1);
        b.add(plankD, BOAT_FLOOR, x, 0.16, z, 0, r, 0, 0.62, 1, 1.85); // (its boards: the lake doesn't show inside it)
        b.add(plank, boxGeo(1.3, 0.06, 0.26, PS), x, 0.28, z, 0, r);
        b.add(plank, boxGeo(1.1, 0.06, 0.3, PS), x + Math.sin(r) * 1.25, 0.26, z + Math.cos(r) * 1.25, 0, r);
        // the oars, shipped inside
        for (const e of [-1, 1]) {
          b.add(
            plank,
            boxGeo(0.05, 0.04, 1.9, PS),
            x + Math.cos(r) * e * 0.2,
            0.33,
            z - Math.sin(r) * e * 0.2,
            0,
            r + e * 0.12,
            0,
          );
        }
      } else if (p.type === 'ruin') {
        // the ruined shrine in the Northern Hills: broken walls, pillars, an altar, graves. Its own random sequence per
        // piece
        let rsd = 977 + (p.seed || 1) * 7919;
        const q = () => ((rsd = (rsd * 16807) % 2147483647) - 1) / 2147483646;
        const qr = (a, c) => a + q() * (c - a);
        if (p.kind === 'wall') {
          // courses of blocks; its top broken (higher in places, down to the footing at the ends); fallen blocks at its
          // foot
          const along = p.w >= p.d;
          const len = along ? p.w : p.d;
          const th = along ? p.d : p.w;
          const ph1 = q() * 6;
          const ph2 = q() * 6;
          const top = t =>
            p.h *
            Math.max(
              0.12,
              Math.min(1, 0.55 + 0.35 * Math.sin(t * 1.3 + ph1) + 0.25 * Math.sin(t * 3.1 + ph2)) *
                Math.min(1, (len / 2 - Math.abs(t)) / 0.9 + 0.25),
            );
          for (let y = 0, c = 0; y < p.h; y += 0.34, c++) {
            for (let t = -len / 2 + (c % 2) * 0.3; t < len / 2 - 0.1; ) {
              const bl = Math.min(qr(0.45, 0.85), len / 2 - t);
              if (y + 0.17 < top(t + bl / 2) && bl > 0.15) {
                const cx = t + bl / 2;
                const ox = along ? cx : qr(-0.03, 0.03);
                const oz = along ? qr(-0.03, 0.03) : cx;
                const j = qr(-0.03, 0.03);
                b.add(
                  ruinM,
                  boxGeo(along ? bl - 0.03 : th + j, 0.32, along ? th + j : bl - 0.03, RS),
                  x + ox,
                  y + 0.16,
                  z + oz,
                  qr(-0.02, 0.02),
                  qr(-0.04, 0.04),
                  qr(-0.02, 0.02),
                );
              }
              t += bl;
            }
          }
          for (let index = 0; index < 2 + len / 1.5; index++) {
            const t = qr(-len / 2, len / 2);
            const side = q() < 0.5 ? -1 : 1;
            const off = side * (th / 2 + qr(0.2, 1.1));
            const sz = qr(0.25, 0.5);
            b.add(
              ruinM,
              boxGeo(sz * 1.5, sz * 0.7, sz, RS),
              x + (along ? t : off),
              sz * 0.25,
              z + (along ? off : t),
              qr(-0.4, 0.4),
              qr(0, PI),
              qr(-0.4, 0.4),
            );
          }
        } else if (p.kind === 'pillar') {
          // a plinth, drums up to a broken top (the last one cut short and tipped)
          b.add(ruinM, boxGeo(1.0, 0.3, 1.0, RS), x, 0.15, z);
          for (let y = 0.3; y < p.h - 0.05; ) {
            const hh = Math.min(qr(0.5, 0.7), p.h - y);
            const last = y + hh >= p.h - 0.05;
            b.add(
              ruinM,
              DRUM,
              x + (last ? qr(-0.04, 0.04) : 0),
              y + hh / 2,
              z,
              last ? qr(-0.12, 0.12) : 0,
              qr(0, PI),
              last ? qr(-0.12, 0.12) : 0,
              1,
              hh,
              1,
            );
            y += hh;
          }
          // (a gate pillar: capped)
          if (p.whole) {
            b.add(ruinM, boxGeo(0.95, 0.22, 0.95, RS), x, p.h + 0.08, z);
          } else if (p.h > 1.5) {
            // a drum fallen off it
            b.add(ruinM, DRUM, x + qr(-1.6, 1.6), 0.36, z + qr(-1.6, 1.6), PI / 2, qr(0, PI), 0, 1, qr(0.4, 0.6), 1);
          }
        } else if (p.kind === 'fallen') {
          // a toppled column: drums lying in a row, a gap here and there
          const r = p.rot || 0;
          for (let t = -p.w / 2 + 0.3; t < p.w / 2; t += qr(0.62, 0.8)) {
            b.add(
              ruinM,
              DRUM,
              x + Math.cos(r) * t,
              0.36,
              z - Math.sin(r) * t,
              0,
              r,
              PI / 2 + qr(-0.05, 0.05),
              1,
              0.58,
              1,
            );
          }
          b.add(
            ruinM,
            boxGeo(1.0, 0.3, 1.0, RS),
            x - Math.cos(r) * (p.w / 2 + 0.4),
            0.15,
            z + Math.sin(r) * (p.w / 2 + 0.4),
            0,
            r + 0.3,
          );
        } else if (p.kind === 'altar') {
          // a block with a slab on it, a step before it
          b.add(ruinM, boxGeo(p.w - 0.2, p.h - 0.15, p.d - 0.2, RS), x, (p.h - 0.15) / 2, z);
          b.add(ruinM, boxGeo(p.w, 0.15, p.d, RS), x, p.h - 0.075, z, 0, 0, 0.03);
          b.add(ruinM, boxGeo(p.w + 0.6, 0.16, 0.6, RS), x, 0.08, z + p.d / 2 + 0.3);
        } else if (p.kind === 'grave' && DARK && MODELS.props.gravestone_skull && (p.seed || 0) % 2 === 0) {
          // every other
          // headstone the Meshy community's skull gravestone (CC0, tools/blender_prep.py), as tall as the stone it
          // stands for, leaning a little
          const o = propInstance('gravestone_skull', x, z, p.rot || 0, (p.h / 1.25) * 1.15);
          o.rotation.x = qr(-0.12, 0.12);
          batch.group.add(o);
        } else if (p.kind === 'tower') {
          // a ruined watchtower over the graveyard: the Meshy community's "Overgrown Watchtower" (CC0)
          // (s: 0.65, 11 m was too tall)
          const o = propInstance('watchtower_ruin', x, z, p.rot || 0, p.s || 1);
          if (o) batch.group.add(o);
        } else if (p.kind === 'grave') {
          // a headstone with a rounded top, leaning back or forward a little
          const r = p.rot || 0;
          const lean = qr(-0.18, 0.18);
          const hh = p.h - p.w / 2;
          const group = new THREE.Group();
          const stone = new THREE.Group();
          // (built as a little tree, then baked: the slab and its rounded top lean together)
          const mesh = new THREE.Mesh(boxGeo(p.w, hh, 0.18, RS));
          mesh.position.y = hh / 2;
          const cap = new THREE.Mesh(GRAVE_TOP);
          cap.scale.set(p.w / 2, 1, p.w / 2);
          cap.rotation.x = PI / 2;
          cap.position.y = hh;
          stone.add(mesh, cap);
          stone.rotation.x = lean;
          group.add(stone);
          group.rotation.y = r;
          group.position.set(x, -0.06, z);
          group.updateMatrixWorld(true);
          for (const object of [mesh, cap]) {
            const geo = object.geometry.clone().applyMatrix4(object.matrixWorld);
            b.add(ruinM, geo);
          }
        } else if (p.kind === 'well') {
          // the burned hamlet's well: its ring broken down on one side, the winch posts burnt, one fallen
          for (let k = 0; k < 14; k++) {
            const a = (k / 14) * PI * 2;
            const hh = 0.25 + 0.6 * Math.max(0, Math.sin(a + 1.2)) + q() * 0.15;
            for (let y = 0; y < hh; y += 0.3) {
              b.add(
                ruinM,
                boxGeo(0.5, 0.28, 0.32, RS),
                x + Math.cos(a) * 1.05,
                y + 0.14,
                z + Math.sin(a) * 1.05,
                qr(-0.03, 0.03),
                -a + PI / 2,
                qr(-0.03, 0.03),
              );
            }
          }
          b.add(std0x(0x0a0c0c, 0.2), new THREE.CircleGeometry(0.9, 16), x, 0.08, z, -PI / 2);
          b.add(charM, boxGeo(0.16, 1.9, 0.16, PS), x + 1.0, 0.95, z, 0, 0, 0.06);
          b.add(charM, boxGeo(0.16, 2.2, 0.16, PS), x - 2.0, 0.09, z + 0.7, 0, 0.5, PI / 2);
          for (let k = 0; k < 6; k++) {
            const a = qr(2.2, 4.0);
            const d = qr(1.4, 2.2);
            b.add(
              ruinM,
              boxGeo(0.45, 0.26, 0.3, RS),
              x + Math.cos(a) * d,
              0.1,
              z + Math.sin(a) * d,
              qr(-0.3, 0.3),
              qr(0, PI),
              qr(-0.3, 0.3),
            );
          }
        } else if (p.kind === 'wheel') {
          // the watermill's wheel, still in the beck: two rims, spokes, paddles (some gone), tilted on its broken axle
          const base = M4()
            .makeRotationY(p.rot || 0)
            .setPosition(x, 0.85, z)
            .multiply(M4().makeRotationZ(0.1));
          for (const sd of [-0.32, 0.32]) {
            bake(b, plankD, new THREE.TorusGeometry(p.r, 0.06, 5, 28), base, mtx(0, 0, sd));
            for (let k = 0; k < 8; k++) {
              bake(b, plankD, boxGeo(0.08, p.r * 2 - 0.1, 0.08, PS), base, mtx(0, 0, sd, 0, 0, (k / 8) * PI));
            }
          }
          for (let k = 0; k < 16; k++) {
            if (k === 3 || k === 4 || k === 11) continue;
            const a = (k / 16) * PI * 2;
            bake(
              b,
              plank,
              boxGeo(0.32, 0.05, 0.72, PS),
              base,
              mtx(Math.cos(a) * (p.r - 0.12), Math.sin(a) * (p.r - 0.12), 0, 0, 0, a),
            );
          }
          bake(b, plankD, new THREE.CylinderGeometry(0.12, 0.12, 2.4, 8), base, mtx(0, 0, -0.9, PI / 2));
        } else if (p.kind === 'millstone') {
          // fallen out of the mill, half sunk in the grass
          b.add(ruinM, MILL, x, 0.2, z, 0.32, p.rot || 0, 0.12);
        } else if (p.kind === 'cairn') {
          // a burial cairn: stones heaped in a low cone
          for (let L = 0, rad = p.r; rad > 0.15; L++, rad *= 0.68) {
            const n = Math.max(1, Math.round(rad * 9));
            for (let k = 0; k < n; k++) {
              const a = (k / n) * PI * 2 + qr(0, 0.6);
              const sz = qr(0.22, 0.34);
              b.add(
                ruinM,
                ROCK,
                x + Math.cos(a) * rad * 0.85,
                0.12 + L * 0.24,
                z + Math.sin(a) * rad * 0.85,
                qr(0, PI),
                qr(0, PI),
                0,
                sz * 1.2,
                sz * 0.8,
                sz,
              );
            }
          }
          // a marker stone on top
          b.add(ruinM, boxGeo(0.28, 0.6, 0.12, RS), x, (p.h || 1) + 0.05, z, qr(-0.15, 0.15), qr(0, PI), 0);
        } else if (p.kind === 'spears') {
          // spears and pikes stuck in the ground where they fell
          const n = 2 + Math.floor(q() * 3);
          for (let k = 0; k < n; k++) {
            const L = qr(1.6, 2.4);
            const m = mtx(x + qr(-0.35, 0.35), -0.25, z + qr(-0.35, 0.35), qr(-0.45, 0.45), qr(0, PI), qr(-0.45, 0.45));
            bake(b, plankD, SHAFT, m, mtx(0, L / 2, 0, 0, 0, 0, 1, L, 1));
            bake(b, ironM, TIP, m, mtx(0, L + 0.1, 0));
            if (q() < 0.35) {
              bake(
                b,
                plankD,
                SHAFT,
                mtx(x + qr(-1, 1), 0.04, z + qr(-1, 1), PI / 2, qr(0, PI), 0),
                mtx(0, 0, 0, 0, 0, 0, 1, qr(0.6, 1.2), 1),
              );
            }
          }
        } else if (p.kind === 'banner') {
          // a war banner on a leaning pole, torn ragged
          const m = mtx(x, -0.2, z, qr(-0.12, 0.12), qr(0, PI), qr(-0.12, 0.12));
          bake(b, plankD, SHAFT, m, mtx(0, p.h / 2, 0, 0, 0, 0, 1.6, p.h, 1.6));
          bake(b, plankD, SHAFT, m, mtx(0, p.h - 0.25, 0, 0, 0, PI / 2, 1.3, 0.95, 1.3));
          const geometry = new THREE.PlaneGeometry(0.85, 1.4, 5, 7);
          const positions = geometry.attributes.position;
          for (let index = 0; index < positions.count; index++) {
            const gx = positions.getX(index);
            const gy = positions.getY(index);
            positions.setZ(index, Math.sin(gy * 3 + gx * 2 + q()) * 0.05);
            if (gy < -0.65) {
              positions.setY(index, gy + q() * 0.55);
            } else if (Math.abs(gx) > 0.4 && gy < 0) positions.setX(index, gx * (0.8 + q() * 0.2));
          }
          geometry.computeVertexNormals();
          bake(b, clothFor(p.color || 0x5a1a14), geometry, m, mtx(0, p.h - 0.98, 0.03));
        } else if (p.kind === 'charred') {
          // a burned cottage: a stone footing, blackened posts (some snapped), wall stubs, the roof fallen in, the
          // chimney standing
          const W2 = p.w / 2;
          const D2 = p.d / 2;
          const door = q() < 0.5 ? 1 : -1;
          for (const [ax, az, len, along] of [
            [0, -D2, p.w, 1],
            [0, D2, p.w, 1],
            [-W2, 0, p.d, 0],
            [W2, 0, p.d, 0],
          ]) {
            for (let t = -len / 2; t < len / 2 - 0.1; t += 0.62) {
              // (the door's gap)
              if (along && az * door > 0 && Math.abs(t + 0.31) < 0.6) continue;
              b.add(
                ruinM,
                boxGeo(along ? 0.6 : 0.4, 0.3, along ? 0.4 : 0.6, RS),
                x + (along ? t + 0.31 : ax),
                0.15,
                z + (along ? az : t + 0.31),
                0,
                qr(-0.05, 0.05),
                0,
              );
            }
          }
          for (const [px, pz] of [
            [-W2, -D2],
            [W2, -D2],
            [-W2, D2],
            [W2, D2],
            [0, -D2],
            [0, D2],
          ]) {
            const hh = q() < 0.35 ? qr(0.6, 1.3) : qr(1.8, p.h);
            b.add(charM, boxGeo(0.2, hh, 0.2, PS), x + px, 0.3 + hh / 2, z + pz, qr(-0.06, 0.06), 0, qr(-0.06, 0.06));
          }
          for (const [ax, az, len, along] of [
            [0, -D2, p.w, 1],
            [-W2, 0, p.d, 0],
            [W2, 0, p.d, 0],
          ]) {
            for (let t = -len / 2 + 0.2; t < len / 2 - 0.2; t += 0.3) {
              if (q() < 0.4) continue;
              const hh = qr(0.2, 1.1);
              b.add(
                charM,
                boxGeo(along ? 0.28 : 0.06, hh, along ? 0.06 : 0.28, PS),
                x + (along ? t : ax),
                0.3 + hh / 2,
                z + (along ? az : t),
                0,
                0,
                qr(-0.08, 0.08),
              );
            }
          }
          const cs = q() < 0.5 ? -1 : 1;
          for (let y = 0; y < 3.4; y += 0.4) {
            b.add(
              ruinM,
              boxGeo(0.85 - y * 0.05, 0.4, 0.7 - y * 0.03, RS),
              x + cs * (W2 - 0.2),
              y + 0.2,
              z + qr(-0.02, 0.02),
              0,
              qr(-0.04, 0.04),
              0,
            );
          }
          // the roof's rafters, fallen in: one end on the ground, the other on the wall
          for (let k = 0; k < 4; k++) {
            const t = qr(-W2 + 0.4, W2 - 0.4);
            const L = Math.hypot(D2, p.h) + 0.6;
            b.add(
              charM,
              boxGeo(0.16, 0.16, L, PS),
              x + t,
              p.h * 0.42,
              z - D2 * 0.15 * (k % 2 ? 1 : -1),
              Math.atan2(p.h * 0.85, D2 * 2) * (k % 2 ? 1 : -1),
              qr(-0.15, 0.15),
              0,
            );
          }
          b.add(
            charM,
            boxGeo(p.w * 0.45, 0.06, p.d * 0.32, PS),
            x + qr(-0.3, 0.3),
            0.55,
            z + qr(-0.3, 0.3),
            qr(-0.35, 0.35),
            qr(-0.2, 0.2),
            qr(-0.25, 0.25),
          ); // a slab of the roof's boards
          for (let k = 0; k < 7; k++) {
            b.add(charM, boxGeo(0.14, 0.12, qr(0.8, 2.2), PS), x + qr(-W2, W2), 0.36, z + qr(-D2, D2), 0, qr(0, PI), 0);
          }
        } else if (p.kind === 'tomb') {
          // the graveyard's mausoleum: a plinth, a stone house with a gabled stone roof, two columns, its door sealed
          // with iron bars
          const H = p.h - 1.1;
          const rise = 0.95;
          b.add(ruinM, boxGeo(p.w + 0.7, 0.32, p.d + 0.9, RS), x, 0.16, z + 0.1);
          b.add(ruinM, boxGeo(p.w, H, p.d, RS), x, 0.32 + H / 2, z);
          b.add(ruinM, boxGeo(p.w + 0.3, 0.2, p.d + 0.4, RS), x, 0.42 + H, z);
          for (const sd of [-1, 1]) {
            b.add(
              ruinM,
              boxGeo(p.w / 2 + 0.45, 0.2, p.d + 0.6, RS),
              x + (sd * p.w) / 4,
              0.52 + H + rise / 2,
              z,
              0,
              0,
              -sd * Math.atan2(rise, p.w / 2),
            );
          }
          for (const [zz, ry] of [
            [p.d / 2 + 0.2, 0],
            [-p.d / 2 - 0.2, PI],
          ]) {
            b.add(ruinM, gableGeo(p.w + 0.1, rise, RS), x, 0.52 + H, z + zz, 0, ry, 0);
          }
          for (const sd of [-1, 1]) {
            b.add(ruinM, DRUM, x + sd * (p.w / 2 - 0.25), 0.32 + H / 2, z + p.d / 2 + 0.22, 0, 0, 0, 0.6, H, 0.6);
          }
          b.add(doorM, boxGeo(1.15, 2.0, 0.12, 1), x, 1.32, z + p.d / 2 + 0.02);
          for (const sd of [-1, 1]) {
            b.add(ironM, boxGeo(1.4, 0.07, 0.05, 1), x, 1.3, z + p.d / 2 + 0.11, 0, 0, sd * 0.95);
          }
          for (let k = 0; k < 2; k++) {
            b.add(ruinM, boxGeo(1.8 - k * 0.3, 0.16, 0.45, RS), x, 0.08 + k * 0.16, z + p.d / 2 + 0.75 - k * 0.3);
          }
        }
      } else if (p.type === 'ford') {
        // the ford: flat stepping stones across the beck, pebbles round them
        for (let k = 0; k < 6; k++) {
          const t = -p.d / 2 + 0.35 + (k * (p.d - 0.7)) / 5;
          b.add(
            ruinM,
            boxGeo(frr(0.55, 0.75), 0.2, frr(0.45, 0.6), RS),
            x + frr(-0.25, 0.25),
            0.04,
            z + t,
            frr(-0.05, 0.05),
            frr(0, PI),
            frr(-0.05, 0.05),
          );
        }
        for (let k = 0; k < 16; k++) {
          b.add(
            ruinM,
            ROCK,
            x + frr(-p.w / 2, p.w / 2),
            0.02,
            z + frr(-p.d / 2, p.d / 2),
            frr(0, 3),
            frr(0, 3),
            0,
            frr(0.06, 0.14),
            0.05,
            frr(0.06, 0.14),
          );
        }
      } else if (p.type === 'bridge') {
        // a low stone bridge where the track crosses the beck: a deck of slabs, parapets of blocks, big end stones
        const L = p.w;
        const Wd = p.d - 0.5;
        b.add(ruinM, boxGeo(L, 0.34, Wd, RS), x, -0.05, z);
        for (let t = -L / 2 + 0.3; t < L / 2 - 0.2; t += 0.6) {
          b.add(
            ruinM,
            boxGeo(0.58, 0.05, Wd - 0.1, RS),
            x + t,
            0.13,
            z + frr(-0.02, 0.02),
            0,
            frr(-0.02, 0.02),
            frr(-0.01, 0.01),
          );
        }
        for (const sd of [-1, 1]) {
          for (let y = 0.12, c = 0; y < 0.75; y += 0.3, c++) {
            for (let t = -L / 2 + (c % 2) * 0.3; t < L / 2 - 0.1; ) {
              const bl = Math.min(frr(0.5, 0.8), L / 2 - t);
              if (bl > 0.15) {
                b.add(
                  ruinM,
                  boxGeo(bl - 0.03, 0.28, 0.36, RS),
                  x + t + bl / 2,
                  y + 0.14,
                  z + sd * (Wd / 2 + 0.05),
                  0,
                  frr(-0.02, 0.02),
                  0,
                );
              }
              t += bl;
            }
          }
          for (const e of [-1, 1]) {
            b.add(
              ruinM,
              boxGeo(0.6, 1.05, 0.6, RS),
              x + e * (L / 2 - 0.1),
              0.5,
              z + sd * (Wd / 2 + 0.1),
              0,
              frr(-0.08, 0.08),
              0,
            );
          }
        }
      } else if (p.type === 'sign') {
        // a signpost at a junction: an arm for each road, its place's name burnt into the board
        b.add(plankD, boxGeo(0.14, 2.5, 0.14, PS), x, 1.25, z);
        b.add(plankD, boxGeo(0.22, 0.12, 0.22, PS), x, 2.52, z);
        (p.arms || []).forEach(([text, ax, az], index) => {
          const m = mtx(x, 2.15 - index * 0.3, z, 0, Math.atan2(-az, ax), frr(-0.04, 0.04));
          const slot = signSlot(text);
          bake(b, plank, boxGeo(1.25, 0.22, 0.05, PS), m, mtx(0.68, 0, 0));
          bake(b, plank, ARM_TIP, m, mtx(1.3, 0, 0));
          for (const [zz, ry] of [
            [0.027, 0],
            [-0.027, PI],
          ]) {
            const geometry = SIGN_FACE.clone();
            const U = geometry.attributes.uv;
            for (let k = 0; k < U.count; k++) {
              U.setXY(
                k,
                ((slot % 2) + (ry ? 1 - U.getX(k) : U.getX(k))) / 2,
                1 - (Math.floor(slot / 2) + 1 - U.getY(k)) / 16,
              );
            }
            bake(b, signM, geometry, m, mtx(0.68, 0, zz, 0, ry, 0));
          }
        });
      } else if (p.type === 'milestone') {
        // a worn milestone by the road
        b.add(ruinM, boxGeo(0.42, 0.55, 0.26, RS), x, 0.27, z, 0, 0, frr(-0.06, 0.06));
        b.add(ruinM, GRAVE_TOP, x, 0.55, z, PI / 2, 0, 0, 0.21, 1.4, 0.21);
      } else if (p.type === 'wayshrine') {
        // a wayside shrine: a stone post, a little roofed niche, candles burning in it and at its foot (no light: their
        // flames glow)
        const m = mtx(x, 0, z, 0, p.rot || 0, 0);
        bake(b, ruinM, boxGeo(0.42, 1.15, 0.38, RS), m, mtx(0, 0.57, 0));
        bake(b, ruinM, boxGeo(0.62, 0.62, 0.5, RS), m, mtx(0, 1.45, 0));
        bake(b, doorM, boxGeo(0.42, 0.42, 0.06, 1), m, mtx(0, 1.45, 0.23));
        for (const sd of [-1, 1]) {
          bake(b, plankD, boxGeo(0.5, 0.05, 0.7, PS), m, mtx(sd * 0.2, 1.88, 0, 0, 0, -sd * 0.6));
        }
        for (const [cx, cy, cz, h] of [
          [-0.1, 1.24, 0.25, 0.12],
          [0.08, 1.24, 0.27, 0.08],
          [0.25, 0.02, 0.45, 0.14],
          [-0.2, 0.02, 0.5, 0.1],
          [0.02, 0.02, 0.58, 0.07],
        ]) {
          bake(b, waxM, CANDLE, m, mtx(cx, cy + h / 2, cz, 0, 0, 0, 1, h, 1));
          bake(b, flameM, FLAME, m, mtx(cx, cy + h + 0.03, cz));
        }
      } else if (p.type === 'gibbet') {
        // the gibbet at the crossroads: a post, an arm and a brace, a chain, an iron cage with bones in it
        const m = mtx(x, 0, z, 0, p.rot || 0, 0);
        const C = mtx(1.35, 1.75, 0);
        bake(b, plankD, boxGeo(0.22, 3.6, 0.22, PS), m, mtx(0, 1.8, 0));
        bake(b, plankD, boxGeo(1.7, 0.18, 0.18, PS), m, mtx(0.7, 3.4, 0));
        bake(b, plankD, boxGeo(0.12, 1.1, 0.12, PS), m, mtx(0.38, 3.0, 0, 0, 0, -0.75));
        bake(b, ironM, CHAIN, m, mtx(1.35, 2.95, 0, 0, 0, 0, 1, 0.9, 1));
        for (const y of [0, 0.95]) {
          bake(b, ironM, CAGE_RING, m.clone().multiply(C), mtx(0, y, 0, PI / 2));
        }
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * PI * 2;
          bake(b, ironM, CAGE_BAR, m.clone().multiply(C), mtx(Math.cos(a) * 0.34, 0.5, Math.sin(a) * 0.34));
          bake(
            b,
            ironM,
            CAGE_BAR,
            m.clone().multiply(C),
            mtx(Math.cos(a) * 0.17, 1.15, Math.sin(a) * 0.17, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9, 1, 0.42, 1),
          );
        }
        bake(b, boneM2, SKULL, m.clone().multiply(C), mtx(0.05, 0.12, 0.02));
        for (let k = 0; k < 4; k++) {
          bake(
            b,
            boneM2,
            SHAFT,
            m.clone().multiply(C),
            mtx(frr(-0.15, 0.15), 0.06, frr(-0.15, 0.15), PI / 2, frr(0, 3), 0, 1.2, frr(0.2, 0.35), 1.2),
          );
        }
      } else if (p.type === 'model') {
        // a model of its own from public/models/index.json "props" (m), e.g. the Meshy community's wooden house and
        // spice stall; Dark fantasy only (the other themes have no models: its footprint stays solid there)
        const o = propInstance(p.m, x, z, p.rot || 0, p.s || 1);
        if (o) batch.group.add(o);
      } else if (p.type === 'ph') {
        const P = phParts(p.m, p.stand);
        const rock = /rock|boulder/.test(p.m);
        // (Classic and High fantasy: no scans)
        if (!P) {
          if (rock) {
            b.add(
              M.rock,
              BOULDER,
              x,
              p.h * 0.3,
              z,
              0,
              p.rot || 0,
              0,
              p.r,
              p.h * 0.6,
              p.r,
            );
          }
          continue;
        }
        const q = P.length > 1 ? P[Math.abs(Math.round(x * 10 + z * 7)) % P.length] : P[0];
        const k = p.h / q.size.y;
        b.add(
          tonedMaterialFor(p.m, q.mat),
          q.geo,
          x,
          rock ? -p.h * (p.stand ? 0.06 : 0.12) : p.y || 0,
          z,
          p.stand ? 0 : p.rx || 0,
          p.rot || 0,
          0,
          k,
          k,
          k,
        );
      }
    }
    // ---- the landmark trees: the Old Oak (a giant), a tree split by lightning, the hanging tree
    for (const p of PROPS) {
      if (p.zone !== 'town' || p.type !== 'bigtree') continue;
      const { x, z } = p;
      const b = cell(x, z);
      if (p.kind === 'oak') {
        MAP_MARKS.trees.push([x, z, 'oak', p.s || 2.6]);
        const keepN = natureState();
        natureState(8111);
        finishOwn(makeTree('oak', x, z, p.s || 2.6, TM));
        natureState(keepN);
        // its roots, thick on the ground
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * PI * 2 + frr(-0.2, 0.2);
          b.add(M.bark, ROOT, x + Math.cos(a) * 0.9, 0.08, z + Math.sin(a) * 0.9, 0, -a, 0.35, frr(1.3, 2.0), 1, 1);
        }
        continue;
      }
      const P = phParts(p.kind === 'split' ? 'dead_tree_trunk_02' : 'dead_quiver_trunk');
      if (!P) continue;
      const q = P[0];
      // two halves, burnt black, leaning apart
      if (p.kind === 'split') {
        const k = 4.6 / q.size.y;
        for (const sd of [-1, 1]) {
          b.add(charM, q.geo, x + sd * 0.25, -0.1, z, 0, sd > 0 ? 0.4 : 3.5, sd * 0.32, k, k, k);
        }
        b.add(charM, boxGeo(0.3, 0.3, 3.2, PS), x + 1.9, 0.15, z + 1.0, 0, 0.7, 0);
      } else {
        const k = 5.2 / q.size.y;
        b.add(tonedMaterialFor('dead_quiver_trunk', q.mat), q.geo, x, 0, z, 0, 1.1, 0, k, k, k);
        // a bough reaching out, a rope from it, the noose empty
        const m = mtx(x, 3.7, z, 0, 0.3, 0);
        bake(b, M.bark, SHAFT, m, mtx(1.0, 0.1, 0, 0, 0, PI / 2 - 0.25, 5.5, 2.2, 5.5));
        bake(b, ropeM, SHAFT, m, mtx(1.75, -0.55, 0, 0, 0, 0, 0.6, 1.0, 0.6));
        bake(b, ropeM, NOOSE, m, mtx(1.75, -1.2, 0, 0, 0.3, 0));
      }
    }
    // ---- ground patches: leaf litter, stony ground and scorched earth (Poly Haven forest_leaves_02,
    // aerial_grass_rock, burned_ground_01) as
    // soft-edged decals, one draw per kind; heather, foxgloves and mushroom rings, instanced (one draw each); moss on
    // the stony patches
    {
      const PATCH = PROPS.filter(p => p.zone === 'town' && p.type === 'patch');
      let ps = 5531;
      const pr = () => ((ps = (ps * 16807) % 2147483647) - 1) / 2147483646;
      const prr = (a, c) => a + pr() * (c - a);
      for (const [kind, tex] of [
        ['leaves', T.leavesP],
        ['rocky', T.rockyP],
        ['burnt', T.burntP],
      ]) {
        const L = PATCH.filter(p => p.kind === kind);
        if (!L.length || !tex) continue;
        const pos = [];
        const col = [];
        const uv = [];
        const idx = [];
        const N = 22;
        const RINGS = [
          [0, 1],
          [0.45, 1],
          [0.75, 0.85],
          [1, 0],
        ];
        L.forEach((p, index) => {
          const base = pos.length / 3;
          const a0 = p.a ?? 1;
          const ph = index * 1.7;
          pos.push(p.x, 0.025, p.z);
          uv.push(p.x / 3, -p.z / 3);
          col.push(1, 1, 1, a0);
          for (const [f, al] of RINGS.slice(1)) {
            for (let index = 0; index < N; index++) {
              const an = (index / N) * PI * 2;
              const w = 1 + 0.2 * Math.sin(an * 3 + ph) + 0.12 * Math.sin(an * 5 + ph * 2);
              const X = p.x + ((Math.cos(an) * p.w) / 2) * f * w;
              const Z = p.z + ((Math.sin(an) * p.d) / 2) * f * w;
              pos.push(X, 0.025, Z);
              uv.push(X / 3, -Z / 3);
              col.push(1, 1, 1, al * a0);
            }
          }
          for (let index = 0; index < N; index++) {
            idx.push(base, base + 1 + ((index + 1) % N), base + 1 + index);
          }
          for (let r = 0; r < RINGS.length - 2; r++) {
            for (let index = 0; index < N; index++) {
              const a = base + 1 + r * N;
              const c = a + N;
              const j = (index + 1) % N;
              idx.push(a + index, a + j, c + index, a + j, c + j, c + index);
            }
          }
        });
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geometry.setIndex(idx);
        const nn = new Float32Array(pos.length);
        for (let index = 1; index < nn.length; index += 3) {
          nn[index] = 1;
        }
        geometry.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
        const m = std({
          map: tex.map,
          normalMap: tex.normal,
          roughnessMap: tex.arm,
          aoMap: tex.arm,
          aoMapIntensity: 0.6,
          roughness: 1,
          color: kind === 'burnt' ? 0xb4aea6 : 0xb8b0a4,
          vertexColors: true,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        });
        const mesh = new THREE.Mesh(geometry, m);
        mesh.renderOrder = 1;
        mesh.receiveShadow = true;
        town.add(mesh);
      }
      for (const p of PATCH.filter(p => p.kind === 'rocky')) {
        for (let k = 0, n = Math.round((p.w * p.d) / 14); k < n; k++) {
          const P = phParts('moss_01');
          if (!P) break;
          const q = P[0];
          const s = (prr(0.5, 0.9) / q.size.y) * 0.35;
          const a = pr() * PI * 2;
          const f = Math.sqrt(pr()) * 0.4;
          cell(p.x, p.z).add(
            tonedMaterialFor('moss_01', q.mat),
            q.geo,
            p.x + Math.cos(a) * p.w * f,
            0,
            p.z + Math.sin(a) * p.d * f,
            0,
            pr() * PI * 2,
            0,
            s * 2.2,
            s * 2.2,
            s * 2.2,
          );
        }
      }
      // the plants: built once as small vertex-coloured shapes, then instanced
      const plant = parts => {
        const gs = parts.map(([geo, c0, c1]) => {
          const geometry = geo.toNonIndexed();
          const positions = geometry.attributes.position;
          const col = [];
          geometry.computeBoundingBox();
          const y0 = geometry.boundingBox.min.y;
          const y1 = geometry.boundingBox.max.y;
          for (let index = 0; index < positions.count; index++) {
            const t = (positions.getY(index) - y0) / (y1 - y0 || 1);
            col.push(c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t);
          }
          geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
          for (const key of Object.keys(geometry.attributes)) {
            if (!['position', 'normal', 'color'].includes(key)) geometry.deleteAttribute(key);
          }
          return geometry;
        });
        const n = gs.reduce((a, geometry) => a + geometry.attributes.position.count, 0);
        const pos = new Float32Array(n * 3);
        const nor = new Float32Array(n * 3);
        const col = new Float32Array(n * 3);
        let o = 0;
        for (const geometry of gs) {
          pos.set(geometry.attributes.position.array, o * 3);
          nor.set(geometry.attributes.normal.array, o * 3);
          col.set(geometry.attributes.color.array, o * 3);
          o += geometry.attributes.position.count;
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
        return geometry;
      };
      const at = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => geo.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z);
      const HEATH = [];
      const FOX = [];
      const SHROOM = [];
      {
        let q = 77;
        const qr = (a, c) => a + (((q = (q * 16807) % 2147483647) - 1) / 2147483646) * (c - a);
        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * PI * 2;
          HEATH.push([
            at(
              new THREE.ConeGeometry(0.035, qr(0.28, 0.42), 3),
              Math.cos(a) * 0.08,
              0.16,
              Math.sin(a) * 0.08,
              Math.sin(a) * 0.4,
              0,
              -Math.cos(a) * 0.4,
            ),
            [0.1, 0.09, 0.05],
            [0.42, 0.18, 0.36],
          ]);
        }
        FOX.push([
          at(new THREE.CylinderGeometry(0.012, 0.018, 1.0, 4), 0, 0.5, 0),
          [0.08, 0.12, 0.05],
          [0.12, 0.16, 0.06],
        ]);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * PI * 2 + 0.4;
          FOX.push([
            at(new THREE.SphereGeometry(0.16, 5, 3), Math.cos(a) * 0.13, 0.04, Math.sin(a) * 0.13).scale(1, 0.25, 1),
            [0.05, 0.09, 0.03],
            [0.09, 0.14, 0.05],
          ]);
        }
        for (let k = 0; k < 9; k++) {
          const y = 0.5 + k * 0.055;
          const a = k * 2.1;
          FOX.push([
            at(new THREE.ConeGeometry(0.03, 0.07, 5, 1, true), Math.cos(a) * 0.03, y, Math.sin(a) * 0.03, PI, 0, 0),
            [0.5, 0.18, 0.4],
            [0.62, 0.3, 0.5],
          ]);
        }
        SHROOM.push(
          [at(new THREE.CylinderGeometry(0.018, 0.024, 0.09, 5), 0, 0.045, 0), [0.6, 0.55, 0.45], [0.7, 0.65, 0.55]],
          [
            at(new THREE.SphereGeometry(0.055, 7, 3, 0, PI * 2, 0, PI / 2), 0, 0.085, 0).scale(1, 0.7, 1),
            [0.42, 0.28, 0.16],
            [0.3, 0.18, 0.1],
          ],
        );
      }
      const spots = { heather: [], foxglove: [], mushrooms: [] };
      for (const p of PATCH) {
        const spot = spots[p.kind];
        if (!spot) continue;
        if (p.kind === 'mushrooms') {
          const n = 9 + Math.floor(pr() * 7);
          for (let k = 0; k < n; k++) {
            const a = (k / n) * PI * 2 + prr(-0.15, 0.15);
            const r = (p.w / 2) * prr(0.85, 1.1);
            spot.push([p.x + Math.cos(a) * r, p.z + (Math.sin(a) * r * p.d) / p.w, prr(0.7, 1.4)]);
          }
          continue;
        }
        const n = Math.round(p.w * p.d * (p.kind === 'heather' ? 1.6 : 0.9));
        for (let k = 0; k < n; k++) {
          const a = pr() * PI * 2;
          const f = Math.sqrt(pr()) * 0.5;
          spot.push([
            p.x + Math.cos(a) * p.w * f,
            p.z + Math.sin(a) * p.d * f,
            p.kind === 'heather' ? prr(0.7, 1.4) : prr(0.75, 1.25),
          ]);
        }
      }
      const o = new THREE.Object3D();
      for (const [kind, parts] of [
        ['heather', HEATH],
        ['foxglove', FOX],
        ['mushrooms', SHROOM],
      ]) {
        const spot = spots[kind];
        if (!spot.length) continue;
        const mesh = new THREE.InstancedMesh(
          plant(parts),
          std({ vertexColors: true, roughness: 0.9, side: kind === 'foxglove' ? THREE.DoubleSide : THREE.FrontSide }),
          spot.length,
        );
        spot.forEach(([x, z, sc], index) => {
          o.position.set(x, 0, z);
          o.rotation.set(0, pr() * PI * 2, 0);
          o.scale.setScalar(sc);
          o.updateMatrix();
          mesh.setMatrixAt(index, o.matrix);
        });
        mesh.computeBoundingSphere();
        mesh.receiveShadow = true;
        town.add(mesh);
      }
    }
    // ---- the graveyard's ground mist: three sheets of drifting haze just above the ground, soft at the edges (one
    // draw)
    for (const p of PROPS) {
      if (p.zone !== 'town' || p.type !== 'mist') continue;
      const pos = [];
      const col = [];
      const uv = [];
      const idx = [];
      const N = 10;
      for (const [y, sc] of [
        [0.25, 1],
        [0.5, 0.85],
        [0.8, 0.7],
      ]) {
        const base = pos.length / 3;
        for (let j = 0; j <= N; j++) {
          for (let index = 0; index <= N; index++) {
            const u = index / N - 0.5;
            const v = j / N - 0.5;
            const X = p.x + u * p.w * sc;
            const Z = p.z + v * p.d * sc;
            const e = Math.max(0, 1 - Math.pow(Math.max(Math.abs(u), Math.abs(v)) * 2, 2.5));
            pos.push(X, y, Z);
            uv.push(X / 9 + y, Z / 9);
            col.push(1, 1, 1, e * (1.15 - y));
          }
        }
        for (let j = 0; j < N; j++) {
          for (let index = 0; index < N; index++) {
            const a = base + j * (N + 1) + index;
            idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2);
          }
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geometry.setIndex(idx);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 128;
      const cx = canvas.getContext('2d');
      let ms = 41;
      const mr = () => ((ms = (ms * 16807) % 2147483647) - 1) / 2147483646;
      for (let k = 0; k < 60; k++) {
        const X = mr() * 128;
        const Y = mr() * 128;
        const R = 10 + mr() * 26;
        for (const [dx, dy] of [
          [0, 0],
          [128, 0],
          [-128, 0],
          [0, 128],
          [0, -128],
        ]) {
          const radialGradient = cx.createRadialGradient(X + dx, Y + dy, 0, X + dx, Y + dy, R);
          radialGradient.addColorStop(0, 'rgba(255,255,255,0.22)');
          radialGradient.addColorStop(1, 'rgba(255,255,255,0)');
          cx.fillStyle = radialGradient;
          cx.fillRect(X + dx - R, Y + dy - R, R * 2, R * 2);
        }
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      const material = new THREE.MeshBasicMaterial({
        map: tex,
        color: 0x7e878c,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        opacity: 0.3,
      });
      material.onBeforeCompile = shader => {
        shader.uniforms.uTime = uTime;
        shader.fragmentShader =
          'uniform float uTime;\n' +
          shader.fragmentShader.replace(
            '#include <map_fragment>',
            `
        vec4 m1 = texture2D(map, vMapUv + vec2(uTime * 0.012, uTime * 0.004)), m2 = texture2D(map, vMapUv * 1.7 - vec2(uTime * 0.007, -uTime * 0.009));
        diffuseColor.a *= clamp((m1.a + m2.a) * 1.6, 0.0, 1.0);`,
          );
      };
      material.customProgramCacheKey = () => 'mist';
      // (left out of the ambient-occlusion pass, which drew it solid black)
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = 3;
      town.add(mesh);
      out.noAO.push(mesh);
    }
    for (const cell of cells.values()) {
      town.add(cell.build());
    }
  }
  // the lake, the pond and the bog: waters.js; no reeds on the jetties
  {
    const J = PROPS.filter(p => p.zone === 'town' && (p.type === 'jetty' || p.type === 'boat'));
    town.add(
      buildWaters({
        props: PROPS.filter(p => p.zone === 'town'),
        T,
        uTime,
        onReedsAt: (x, z) =>
          !J.some(
            p => Math.abs(x - p.x) < (p.w || 2 * p.r) / 2 + 1.0 && Math.abs(z - p.z) < (p.d || 2 * p.r) / 2 + 1.0,
          ),
      }).group,
    );
  }

  // scanned clutter (Poly Haven, CC0): wicker baskets and a clay pot on the ground in front of the market stalls, a
  // kite shield leaning on the smithy's forge. Their own random sequence.
  if (MODELS.ph.wicker_basket_01) {
    let cs = 4243;
    const cr = () => ((cs = (cs * 16807) % 2147483647) - 1) / 2147483646;
    PROPS.filter(p => p.zone === 'town' && p.type === 'stall').forEach((p, index) => {
      const fz = p.z + p.d / 2 + 0.45; // in front of the counter, towards the camera (under the roof's edge they hid)
      addScan(batch, 'wicker_basket_01', p.x - p.w / 2 + 0.45, 0, fz, cr() * PI * 2, 1.3);
      addScan(
        batch,
        index === 2 ? 'ceramic_pot' : 'wicker_basket_02',
        p.x - p.w / 2 - 0.1,
        0,
        fz - 0.15,
        cr() * PI * 2,
        index === 2 ? 0.8 : 1.4,
      );
    });
    // against the forge's front, its face to the street
    for (const p of PROPS.filter(p => p.zone === 'town' && p.type === 'anvil')) {
      addScan(batch, 'kite_shield', p.x + 2.75, 0, p.z - 0.05, -0.2, 0.75, -0.28);
    }
  }
  // wild-area models (dens, logs, clawed trees, berry bushes, deer remains): Dark fantasy only, decoration without
  // collision
  if (THEME.id === 'dark') {
    for (const d of DECOR) {
      const o = propInstance(d.type, d.x, d.z, d.rot ?? randomBetween(0, PI * 2), d.s || 1);
      if (o) batch.group.add(o);
    }
  }
  // scanned camp clutter (Poly Haven, CC0): by every campfire a water bucket, a barrel and a chopping stump with a
  // hatchet in it; beside every tent a stack of crates, a lantern on top. Decoration without collision, their own
  // random sequence (nothing else moves)
  const crateSide = new Map(); // wild tent -> the side its crates went (the weapon racks below keep off it)
  if (MODELS.ph.wooden_crate_02) {
    let cs = 7717;
    const cr = (a, b) => a + (((cs = (cs * 16807) % 2147483647) - 1) / 2147483646) * (b - a);
    const camp = [...DECOR, ...PROPS.filter(p => p.zone === 'town')];
    // d metres out from (x, z), a radians round from the thing's own turn r
    const at = (x, z, r, d, a) => [x + Math.cos(r + a) * d, z - Math.sin(r + a) * d];
    const SK = 0.85;
    const stumpH = MODELS.ph.tree_stump_01?.[0]?.size.y * SK;
    const HS = 2.3;
    const hatH = (MODELS.ph.hatchet?.[0]?.size.y ?? 0) * HS;
    for (const f of camp.filter(p => p.type === 'campfire')) {
      const r = cr(0, PI * 2);
      let [x, z] = at(f.x, f.z, r, 1.7, 0);
      addScan(batch, 'wooden_bucket_01', x, 0, z, cr(0, PI * 2), 1.25);
      [x, z] = at(f.x, f.z, r, 2.3, 1.3);
      addScan(batch, 'wine_barrel_01', x, 0, z, cr(0, PI * 2), 1.15);
      if (stumpH) {
        // blade down, bitten into the top
        [x, z] = at(f.x, f.z, r, 2.6, -1.5);
        for (const p of MODELS.ph.tree_stump_01) {
          batch.add(tonedMaterial(p.mat), p.geo, x, -0.05, z, 0, cr(0, PI * 2), 0, SK, SK, SK);
        }
        addScan(batch, 'hatchet', x + 0.08, stumpH - 0.12 + hatH * 0.9, z, cr(0, PI * 2), HS, PI - 0.45);
      }
    }
    for (const t of camp.filter(p => p.type === 'tent')) {
      const r = t.rot ?? 0;
      const side = cr(0, 1) < 0.5 ? 1 : -1;
      const s = 1.35;
      crateSide.set(t, side);
      const [x, z] = at(t.x, t.z, r, 2.4, (side * PI) / 2);
      const ry = r + cr(-0.3, 0.3);
      addScan(batch, 'wooden_crate_02', x, 0, z, ry, s);
      const top = MODELS.ph.wooden_crate_02[0].size.y * s;
      addScan(batch, 'wooden_crate_01', x + cr(-0.1, 0.1), top, z + cr(-0.1, 0.1), ry + cr(-0.4, 0.4), s);
      if (cr(0, 1) < 0.6) {
        const [lx, lz] = at(x, z, ry, 0.95, PI / 2);
        addScan(batch, 'wooden_lantern_01', lx, 0, lz, cr(0, PI * 2), 2.1);
      }
    }
  }
  // weapon racks (Poly Haven's ornate mace, war hammer and dagger, CC0): a plain wooden rack, two posts and two rails,
  // with three to five weapons standing in it leaning on the top rail. By the town smithy, by every wild anvil, and
  // beside about half the wild tents (on the side nearest the camera that's free of crates and campfire clutter). Their
  // own random sequence (nothing else moves)
  if (MODELS.ph.ornate_war_hammer && MODELS.ph.ornate_medieval_mace) {
    let rs = 9151;
    const rq = (a, b) => a + (((rs = (rs * 16807) % 2147483647) - 1) / 2147483646) * (b - a);
    const WS = { ornate_medieval_mace: 2.4, ornate_war_hammer: 2.2 };
    const LONG = Object.keys(WS).filter(id => MODELS.ph[id]);
    const DS = 2.6;
    const FOOT = 0.6;
    const RAIL = 1.0;
    const post = boxGeo(0.1, 1.1, 0.1, 1);
    const rail = boxGeo(1, 0.07, 0.08, 1);
    const rotation = new THREE.Quaternion();
    const qa = new THREE.Quaternion();
    const e = new THREE.Euler();
    const Y = new THREE.Vector3(0, 1, 0);
    const X = new THREE.Vector3(1, 0, 0);
    const put = (id, k, px, py, pz, rx, ry, spin) => {
      rotation.setFromAxisAngle(Y, ry);
      rotation.multiply(qa.setFromAxisAngle(X, rx));
      rotation.multiply(qa.setFromAxisAngle(Y, spin));
      e.setFromQuaternion(rotation, 'XYZ');
      for (const p of MODELS.ph[id]) {
        batch.add(untonedMaterial(p.mat), p.geo, px, py, pz, e.x, e.y, e.z, k, k, k);
      }
    };
    const rack = (x, z, ry) => {
      // front towards local +z: long weapons stand with their foot on the ground bar 0.6 m out and lean back on the top
      // rail (31°, so their length shows from above); a dagger hangs on the rail
      const n = 3 + Math.floor(rq(0, 1.99));
      const w = n * 0.36 + 0.3;
      const cosine = Math.cos(ry);
      const sine = Math.sin(ry);
      const P = (lx, lz) => [x + lx * cosine + lz * sine, z - lx * sine + lz * cosine];
      for (const sx of [-1, 1]) {
        const [px, pz] = P((sx * w) / 2, 0);
        batch.add(M.woodDark, post, px, 0.55, pz, 0, ry, 0);
      }
      let [px, pz] = P(0, 0);
      batch.add(M.woodDark, rail, px, RAIL, pz, 0, ry, 0, w, 1, 1);
      [px, pz] = P(0, FOOT);
      batch.add(M.woodDark, rail, px, 0.05, pz, 0, ry, 0, w, 1, 1.4);
      // the feet joining the posts to the ground bar
      for (const sx of [-1, 1]) {
        [px, pz] = P((sx * w) / 2, FOOT / 2);
        batch.add(M.woodDark, rail, px, 0.05, pz, 0, ry + PI / 2, 0, FOOT + 0.1, 1, 1);
      }
      for (let index = 0; index < n; index++) {
        const lx = -w / 2 + 0.33 + index * 0.36;
        if (MODELS.ph.ornate_medieval_dagger && index === n - 1 && rq(0, 1) < 0.5) {
          const h = MODELS.ph.ornate_medieval_dagger[0].size.y * DS;
          [px, pz] = P(lx, 0.07);
          put('ornate_medieval_dagger', DS, px, RAIL + 0.05 - h * 0.75, pz, 0, ry, 0);
          continue;
        }
        const id = LONG[Math.floor(rq(0, LONG.length - 0.01))];
        [px, pz] = P(lx, FOOT);
        put(id, WS[id], px, 0.06, pz, -Math.atan(FOOT / RAIL), ry, rq(-0.4, 0.4));
      }
    };
    // beside the smithy's anvil, on the street side (behind it the roof hid it)
    for (const a of PROPS.filter(p => p.zone === 'town' && p.type === 'anvil')) {
      rack(a.x - 2.4, a.z + 1.6, 0.35);
    }
    for (const a of DECOR.filter(p => p.type === 'anvil')) {
      rack(a.x - 2.2, a.z + 0.8, rq(-0.3, 0.3));
    }
    const fires = DECOR.filter(p => p.type === 'campfire');
    for (const t of DECOR.filter(p => p.type === 'tent')) {
      if (rq(0, 1) > 0.5) continue;
      const r = t.rot ?? 0;
      const side = crateSide.get(t) ?? 1;
      let best = null;
      let bs = -9;
      // the tent's two ends and the side without the crates: the one most towards the camera, off the campfire's
      // clutter and the map's other decoration
      for (const a of [r, r + PI, r - (side * PI) / 2]) {
        const x = t.x + Math.cos(a) * 2.8;
        const z = t.z - Math.sin(a) * 2.8;
        const sc =
          -Math.sin(a) -
          (fires.some(fire => Math.hypot(fire.x - x, fire.z - z) < 4) ? 3 : 0) -
          (DECOR.some(d => d !== t && d.type !== 'campfire' && Math.hypot(d.x - x, d.z - z) < 2.5) ? 3 : 0);
        // its front away from the tent
        if (sc > bs) {
          bs = sc;
          best = [x, z, Math.atan2(Math.cos(a), -Math.sin(a))];
        }
      }
      rack(...best);
    }
  }
  // bushes around buildings & walls
  for (const building of BUILDINGS) {
    for (let k = 0; k < 3; k++) {
      const side = Math.floor(random() * 4);
      let x = building.cx;
      let z = building.cz;
      if (side === 0) {
        x += randomBetween(-building.w / 2, building.w / 2);
        z -= building.d / 2 + 0.5;
      } else if (side === 1) {
        x -= building.w / 2 + 0.5;
        z += randomBetween(-building.d / 2, building.d / 2);
      } else if (side === 2) {
        x += building.w / 2 + 0.5;
        z += randomBetween(-building.d / 2, building.d / 2);
      } else {
        continue;
      }
      if (Math.abs(z) < 3.5 || Math.abs(x) < 3.5) continue;
      bush(batch, x, z, randomBetween(0.8, 1.3));
    }
  }
  for (let k = 0; k < 40; k++) {
    const x = randomBetween(36, 64);
    const z = randomBetween(-36, 36);
    if (Math.abs(z) < 3 || (x > 44 && x < 58 && z > 4 && z < 22)) continue;
    bush(batch, x, z, randomBetween(0.8, 1.4));
  }
  for (let k = 0; k < (FANT ? 6 : 14); k++) {
    const x = randomBetween(36, 64);
    const z = randomBetween(-36, 36);
    if (Math.abs(z) < 4 || (x > 44 && x < 58 && z > 4 && z < 22)) continue;
    tree(x, z, randomBetween(0.9, 1.5));
  }
  // the wilds: trees and bushes everywhere outside the walls, keeping the roads, the region centres (camps, dens,
  // fields) and every enemy's spawn point clear (shared/world.js REGIONS and ENEMY_SPAWNS); denser in Wolfwood and the
  // hills
  const bounds = ZONES.town.bounds;
  const onRoad = (x, z) => DIRT_PATHS.some(dirtPath => nearRoad(dirtPath, x, z, 2));
  const clear = (x, z) =>
    onRoad(x, z) ||
    Object.values(DUNGEONS).some(dungeon => Math.hypot(x - dungeon.mouth.x, z - dungeon.mouth.z) < 9) ||
    REGIONS.some(region => Math.hypot(x - region.x, z - region.z) < region.r * 0.5) ||
    ENEMY_SPAWNS.some(enemySpawn => Math.hypot(x - enemySpawn.x, z - enemySpawn.z) < 3) ||
    (x < 36 && Math.abs(z) < 37) ||
    Math.hypot(x - 2, z - 4) < 4;
  const wild = () => [randomBetween(36, bounds.maxX - 1), randomBetween(bounds.minZ + 1, bounds.maxZ - 1)];
  for (let k = 0; k < 220; k++) {
    const [x, z] = wild();
    if (!clear(x, z)) bush(batch, x, z, randomBetween(0.8, 1.5));
  }
  for (let k = 0; k < (FANT ? 30 : 110); k++) {
    const [x, z] = wild();
    if (!clear(x, z)) tree(x, z, randomBetween(1.0, 1.7));
  }
  for (const region of REGIONS) {
    if (region.id === 'wolfwood' || region.id === 'hills') {
      for (let k = 0; k < (FANT ? 4 : 14); k++) {
        const a = randomBetween(0, PI * 2);
        const d = randomBetween(region.r * 0.55, region.r * 1.3);
        const x = region.x + Math.cos(a) * d;
        const z = region.z + Math.sin(a) * d;
        if (!clear(x, z)) tree(x, z, randomBetween(1.1, 1.8), 'pine');
      }
    }
  }
  // forest north and south of the town walls (walkable since kept off its roads, camps and spawn points like the wilds)
  for (let k = 0; k < (FANT ? 12 : 44); k++) {
    const x = randomBetween(QUAY_X + 3, 36);
    const z = (random() < 0.5 ? -1 : 1) * randomBetween(38, bounds.maxZ + 2);
    const s = randomBetween(1.1, 1.8);
    const sp = random() < 0.6 ? 'pine' : undefined;
    if (!clear(x, z)) tree(x, z, s, sp);
  }
  for (let k = 0; k < 90; k++) {
    const x = randomBetween(QUAY_X + 2, 36);
    const z = (random() < 0.5 ? -1 : 1) * randomBetween(36.5, bounds.maxZ);
    const s = randomBetween(0.8, 1.5);
    if (!clear(x, z)) bush(batch, x, z, s);
  }
  // a tree line just past the edge of the map, so the wilds end in forest rather than bare ground
  for (let x = 36; x < bounds.maxX + 8; x += randomBetween(6, 9)) {
    for (const z of [bounds.minZ - randomBetween(1.5, 4), bounds.maxZ + randomBetween(1.5, 4)]) {
      tree(x, z, randomBetween(1.3, 1.9), 'pine');
    }
  }
  for (let z = bounds.minZ; z < bounds.maxZ; z += randomBetween(6, 9)) {
    if (Math.abs(z) > 4) tree(bounds.maxX + randomBetween(1.5, 4), z, randomBetween(1.3, 1.9), 'pine');
  }
  for (let x = 36; x < bounds.maxX + 8; x += 2.5) {
    for (const z of [bounds.minZ - 1, bounds.maxZ + 1]) {
      bush(batch, x + randomBetween(-1, 1), z + randomBetween(-0.8, 0.8), randomBetween(1, 1.6));
    }
  }
  for (let z = bounds.minZ; z < bounds.maxZ; z += 2.5) {
    bush(batch, bounds.maxX + 1 + randomBetween(-0.8, 0.8), z, randomBetween(1, 1.6));
  }
  // rocky ridges past the north, south and east edges, out into the sea as headlands (src/render/ridges.js)
  if (DARK) town.add(buildRidges({ T, bounds: bounds }));
  if (FANT) {
    const circle = new THREE.Mesh(
      new THREE.CircleGeometry(3.6, 48),
      new THREE.MeshBasicMaterial({
        map: runeTex('#ffcf7a'),
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    circle.rotation.x = -PI / 2;
    circle.position.set(0, 0.035, 0);
    town.add(circle);
    out.pulse.push({ mat: circle.material, base: 0.4, amp: 0.25, speed: 0.8, rot: circle });
    crystalCluster(batch, 3.4, -18.6, 0xa07aff);
    crystalCluster(batch, -3.6, -19.2, 0xa07aff, 0.8);
    for (const [mx2, mz2] of [
      [-13.5, -29],
      [12, -28],
      [-27, 9],
      [27, 15],
      [-5, 31],
    ]) {
      mushrooms(batch, mx2, mz2);
    }
    for (let k = 0; k < 10; k++) {
      const x = randomBetween(38, 62);
      const z = randomBetween(-30, 30);
      if (Math.abs(z) < 4 || (x > 44 && x < 58 && z > 4 && z < 22)) continue;
      deadTree(x, z, randomBetween(0.9, 1.4));
    }
  }
  if (THEME.world.clutter) clutter();
  // =========================================================== THE BOUNTY BOARD (shared/bounty.js, VENDORS kind
  // board): on the open ground just inside the east gate, facing south towards the camera and the town; solid through
  // its prop in town.json
  {
    const vendor = VENDORS.find(vendor => vendor.kind === 'board');
    if (vendor) {
      const paper = std({ color: 0xd9ceaa, roughness: 0.95, side: THREE.DoubleSide });
      const x = vendor.x;
      const z = vendor.z;
      // the posts
      for (const dx of [-1.05, 1.05]) {
        batch.add(M.timber, new THREE.BoxGeometry(0.16, 2.7, 0.16), x + dx, 1.35, z - 0.1);
      }
      batch.add(M.woodDark, new THREE.BoxGeometry(2.2, 1.3, 0.08), x, 1.75, z); // the board
      // its rails
      for (const dy of [-0.62, 0.62]) {
        batch.add(M.timber, new THREE.BoxGeometry(2.3, 0.07, 0.12), x, 1.75 + dy, z + 0.02);
      }
      // a little pitched roof
      batch.add(M.slate, new THREE.BoxGeometry(2.5, 0.05, 0.45), x, 2.62, z + 0.15, 0.55);
      batch.add(M.slate, new THREE.BoxGeometry(2.5, 0.05, 0.45), x, 2.62, z - 0.35, -0.55);
      // the notices, nailed on
      for (let k = 0; k < 5; k++) {
        const py = 1.42 + randomBetween(0, 0.55);
        const px = x - 0.84 + k * 0.42 + randomBetween(0, 0.08);
        batch.add(paper, new THREE.PlaneGeometry(0.3, 0.4), px, py, z + 0.06, 0, 0, randomBetween(-0.12, 0.12));
        batch.add(M.iron, new THREE.SphereGeometry(0.02, 6, 4), px, py + 0.19, z + 0.07);
      }
    }
  }

  // more wild trees: places from a sequence of their own, at least 3.5 m from other trees and off the roads, camps and
  // spawn points; the world's and nature.js's sequences are put back after, so nothing built later (ferns, rocks,
  // clutter) moves
  if (DARK) {
    const putSequenceBack = keepSequence();
    const keepN = natureState();
    let es = 6203;
    const er = () => ((es = (es * 16807) % 2147483647) - 1) / 2147483646;
    for (let k = 0, n = 0; k < 600 && n < EXTRA_TREES; k++) {
      const x = 37 + er() * (bounds.maxX - 38);
      const z = bounds.minZ + 1 + er() * (bounds.maxZ - bounds.minZ - 2);
      if (clear(x, z) || treeSpots.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 3.5)) continue;
      tree(x, z, 1 + er() * 0.7);
      n++;
    }
    // and in the forests north and south of the walls, open (their own count, after the wilds', so those stay put)
    for (let k = 0, n = 0; k < 300 && n < FOREST_TREES; k++) {
      const x = QUAY_X + 3 + er() * (34 - QUAY_X - 3);
      const z = (er() < 0.5 ? -1 : 1) * (38 + er() * (bounds.maxZ - 39));
      if (clear(x, z) || treeSpots.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 3.5)) continue;
      tree(x, z, 1 + er() * 0.7);
      n++;
    }
    // groves of the town's "Ancient Guardian" tree (the Meshy community's, 18,400 triangles) round the woods: each
    // grove one instanced mesh, so one draw (and one shadow draw) for its trees, skipped whole when it's off screen;
    // off the roads, camps and spawn points like the wilds
    const ancient_tree = MODELS.props.ancient_tree;
    let atMesh = null;
    ancient_tree?.gltf.scene.updateMatrixWorld(true);
    ancient_tree?.gltf.scene.traverse(part => {
      if (part.isMesh && !atMesh) atMesh = part;
    });
    if (atMesh) {
      for (const [id, n0] of [
        ['wolfwood', 9],
        ['copse', 7],
        ['rookwood', 8],
        ['thornwood', 7],
        ['poachers', 8],
        ['hills', 6],
      ]) {
        const region = REGIONS.find(region => region.id === id);
        if (!region) continue;
        const spots = [];
        for (let k = 0; k < 400 && spots.length < n0; k++) {
          const a = er() * PI * 2;
          const d = region.r * (0.6 + er() * 0.8);
          const x = region.x + Math.cos(a) * d;
          const z = region.z + Math.sin(a) * d;
          if (
            x < bounds.minX + 2 ||
            x > bounds.maxX - 2 ||
            z < bounds.minZ + 2 ||
            z > bounds.maxZ - 2 ||
            clear(x, z) ||
            isKeptClear(x, z) ||
            spots.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 5.5) ||
            treeSpots.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 3)
          ) {
            continue;
          }
          spots.push([x, z, 0.8 + er() * 0.4, er() * PI * 2]);
        }
        if (!spots.length) continue;
        const mesh = new THREE.InstancedMesh(atMesh.geometry, atMesh.material, spots.length);
        const matrix = new THREE.Matrix4();
        const rotation = new THREE.Quaternion();
        const up = new THREE.Vector3(0, 1, 0);
        for (const [x, z, k] of spots) {
          MAP_MARKS.groves.push([x, z, k]);
        }
        spots.forEach(([x, z, k, ry], index) => {
          const s = ancient_tree.scale * k;
          matrix.compose(
            new THREE.Vector3(x, -ancient_tree.minY * s, z),
            rotation.setFromAxisAngle(up, ry + (ancient_tree.yaw || 0)),
            new THREE.Vector3(s, s, s),
          );
          mesh.setMatrixAt(index, matrix.multiply(atMesh.matrixWorld));
          treeSpots.push([x, z]);
        });
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        town.add(mesh);
      }
    }
    putSequenceBack();
    natureState(keepN);
  }
  town.add(batch.build());
  if (CARD_BUSH) {
    // the card bushes, and ferns in the shade round about half the wild trees (their own random sequence; not on roads)
    let fs = 5051;
    const fr = () => ((fs = (fs * 16807) % 2147483647) - 1) / 2147483646;
    const ferns = [];
    for (const [x, z] of treeSpots) {
      if (fr() > 0.5) continue;
      for (let index = 0, n = 1 + Math.floor(fr() * 3); index < n; index++) {
        const a = fr() * PI * 2;
        const d = 1.1 + fr() * 2.6;
        const fx = x + Math.cos(a) * d;
        const fz = z + Math.sin(a) * d;
        if (!onRoad(fx, fz)) ferns.push([fx, fz, 0.75 + fr() * 0.55]);
      }
    }
    town.add(makeBushes({ uTime, bushes: bushList, ferns, T }));
  }
  // leaf litter under the wild trees (Dark fantasy): Poly Haven's "Forest Leaves 02" (CC0; tools/litter_textures.py) on
  // a ragged pool a little above the ground round each tree, 4-6 m across its middle (wider than the crown: the crown
  // hides its own foot from the camera). Not in the
  // ground's shader: that one already reads as many textures as a graphics card allows (16 with the shadow map; three
  // more turned the ground grey). All the pools are one mesh and one draw; solid, cut out at the edges (vertex alpha,
  // and the scan's own pale leaves reach further than its dark earth), off the tracks and camps (the dirt mask); the
  // grass tufts stand in it
  if (CARD_BUSH && T.litterP && treeSpots.length) {
    let ls = 4409;
    const lr = () => ((ls = (ls * 16807) % 2147483647) - 1) / 2147483646;
    const N = 20;
    const pos = [];
    const col = [];
    const uv = [];
    const idx = [];
    const vert = (x, z, a) => {
      pos.push(x, 0.025, z);
      uv.push(x / 3, z / 3);
      col.push(1, 1, 1, a * Math.max(0, 1 - 1.6 * sampleMask(dirt, x, z)));
      return pos.length / 3 - 1;
    };
    for (const [tx, tz] of treeSpots) {
      const R0 = 4.2 + lr() * 1.8;
      const ox = (lr() - 0.5) * 1.2;
      const oz = (lr() - 0.5) * 1.2;
      const ph = lr() * 6.3;
      const c = vert(tx + ox, tz + oz, 0.95);
      const ring1 = [];
      const ring2 = [];
      for (let k = 0; k < N; k++) {
        const a = (k / N) * PI * 2;
        const w = 1 + 0.22 * Math.sin(a * 3 + ph) + 0.14 * Math.sin(a * 5 + ph * 2.1) + (lr() - 0.5) * 0.18;
        ring1.push(vert(tx + ox + Math.cos(a) * R0 * w * 0.55, tz + oz + Math.sin(a) * R0 * w * 0.55, 0.8));
        ring2.push(vert(tx + ox + Math.cos(a) * R0 * w, tz + oz + Math.sin(a) * R0 * w, 0));
      }
      for (let k = 0; k < N; k++) {
        const n = (k + 1) % N;
        idx.push(c, ring1[n], ring1[k], ring1[k], ring1[n], ring2[n], ring1[k], ring2[n], ring2[k]);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    geometry.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(
        pos.map((_, index) => (index % 3 === 1 ? 1 : 0)),
        3,
      ),
    );
    geometry.setIndex(idx);
    const material = std({
      map: T.litterP.map,
      normalMap: T.litterP.normal,
      vertexColors: true,
      alphaTest: 0.5,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    // solid, the edge cut out (blended, it cost 0.15-0.5 ms where it filled the view; the harbour shore, made the same
    // way, went from 0.8 ms to under 0.1)
    material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      diffuseColor.rgb = sampledDiffuseColor.rgb * diffuse;   // (the vertex colour is only its alpha)
      diffuseColor.a = vColor.a + (dot(sampledDiffuseColor.rgb, vec3(0.3, 0.59, 0.11)) / 0.069 - 1.0) * 0.6 - 0.2;   // the pale leaves reach out further than the dark earth: a ragged cut (0.069: the scan's mean brightness in linear light, as the shader sees it)`,
      );
    };
    material.customProgramCacheKey = () => 'leafLitter';
    const litter = new THREE.Mesh(geometry, material);
    litter.receiveShadow = true;
    litter.renderOrder = -1;
    litter.name = 'leafLitter';
    town.add(litter);
  }
  // the wilds' scanned rocks, stumps and fallen trunks (Poly Haven, CC0): clusters of mossy rocks, lone boulders,
  // stumps and dead trunks off the roads, camps and spawn points; their own random sequence, so everything placed
  // before and after stays where it was. Merged per material in 30 m cells, so cells off screen aren't drawn.
  // Decoration only, no collision (kept low: the tallest is about 1 m).
  if (MODELS.ph.rock_moss_set_01) {
    let ws = 7331;
    const wr = () => ((ws = (ws * 16807) % 2147483647) - 1) / 2147483646;
    const wrr = (a, b) => a + wr() * (b - a);
    const P = MODELS.ph;
    const rocks = [...(P.rock_moss_set_01 || []), ...(P.rock_moss_set_02 || [])];
    const cells = new Map();
    let tag = 'rock'; // (what's being put, for the world map's MAP_MARKS.stones)
    const put = (part, x, z, s, sink = 0.08, lie = 0) => {
      if (isKeptClear(x, z)) return;
      MAP_MARKS.stones.push([x, z, tag, s]);
      const k = Math.floor(x / 30) + ':' + Math.floor(z / 30);
      const cell = cells.get(k) || cells.set(k, new Batch()).get(k);
      cell.add(
        tonedMaterial(part.mat),
        part.geo,
        x,
        -part.size.y * s * sink,
        z,
        lie ? 0 : wrr(-0.08, 0.08),
        wrr(0, PI * 2),
        lie ? 0 : wrr(-0.08, 0.08),
        s,
        s,
        s,
      );
    };
    // (in the grass, not on camps' and dens' bare ground)
    const spot = () => {
      for (let t = 0; t < 8; t++) {
        const x = wrr(36, bounds.maxX - 1);
        const z = wrr(bounds.minZ + 1, bounds.maxZ - 1);
        if (!clear(x, z) && sampleMask(dirt, x, z) < 0.1) return [x, z];
      }
      return null;
    };
    // clusters of 1-4 mossy rocks, the biggest in the middle
    for (let k = 0; k < 46; k++) {
      const c = spot();
      if (!c) continue;
      const n = 1 + Math.floor(wr() * 4);
      for (let index = 0; index < n; index++) {
        const part = rocks[Math.floor(wr() * rocks.length)];
        const a = wrr(0, PI * 2);
        const d = index ? wrr(0.6, 1.6) : 0;
        const x = c[0] + Math.cos(a) * d;
        const z = c[1] + Math.sin(a) * d;
        if (index && onRoad(x, z)) continue;
        put(part, x, z, (index ? wrr(0.5, 0.9) : wrr(0.9, 1.5)) * Math.min(1, 0.9 / Math.max(part.size.y, 0.1)));
      }
    }
    tag = 'boulder';
    if (P.boulder_01) {
      for (let k = 0; k < 10; k++) {
        const c = spot();
        if (c) {
          put(P.boulder_01[0], c[0], c[1], wrr(0.45, 0.7) * Math.min(1, 1.6 / P.boulder_01[0].size.y), 0.15);
        }
      }
    }
    tag = 'stump';
    for (const id of ['tree_stump_01', 'tree_stump_02']) {
      if (P[id]) {
        for (let k = 0; k < 13; k++) {
          const c = spot();
          if (c) put(P[id][0], c[0], c[1], wrr(0.8, 1.15), 0.05);
        }
      }
    }
    tag = 'trunk';
    if (P.dead_tree_trunk) {
      for (let k = 0; k < 9; k++) {
        const c = spot();
        const t = P.dead_tree_trunk[0];
        if (c && !onRoad(c[0] + 2, c[1]) && !onRoad(c[0] - 2, c[1])) {
          put(t, c[0], c[1], wrr(0.8, 1.1), 0.1, 1);
        }
      }
    }
    for (const cell of cells.values()) {
      town.add(cell.build());
    }
  }

  // street clutter hugging the walls: sacks, crates, barrels, firewood, debris (visual only)
  function clutter() {
    // (Dark fantasy: the jute sacking scan, T.sackP, two shades of it; the sacks. It was two plain browns)
    const sackM = c =>
      std({
        map: T.sackP.map,
        normalMap: T.sackP.normal,
        normalScale: new THREE.Vector2(1.5, 1.5),
        aoMap: T.sackP.arm,
        aoMapIntensity: 0.8,
        roughnessMap: T.sackP.arm,
        roughness: 1,
        color: c,
      });
    const burlap = T.sackP ? sackM(0xffffff) : std({ color: 0x8a7656, roughness: 1 });
    const burlap2 = T.sackP ? sackM(0xc4b8a6) : std({ color: 0x6e6048, roughness: 1 });
    const sack = new THREE.SphereGeometry(0.32, 10, 8);
    const debris = std({ color: 0x55504a, roughness: 1, flatShading: true });
    for (const building of BUILDINGS) {
      const sides = [
        ['s', building.d / 2, building.w],
        ['e', building.w / 2, building.d],
      ];
      for (const [side, off, len] of sides) {
        const n = Math.floor(len / 3);
        for (let k = 0; k < n; k++) {
          if (random() < 0.35) continue;
          const a = -len / 2 + ((k + 0.5) * len) / n + randomBetween(-0.6, 0.6);
          if (building.door && building.door.side === side && Math.abs(a - building.door.at) < 1.6) {
            continue;
          }
          const x = side === 's' ? building.cx + a : building.cx + off + 0.45;
          const z = side === 's' ? building.cz + off + 0.45 : building.cz - a;
          if (Math.abs(z) < 3.2 && Math.abs(x) < 36) {
            if (side === 's' && building.cz + off > -3.5 && building.cz + off < 3.5) continue;
          }
          const pick = random();
          if (pick < 0.35) {
            for (let q = 0; q < 1 + Math.floor(random() * 3); q++) {
              batch.add(
                q % 2 ? burlap : burlap2,
                sack,
                x + randomBetween(-0.35, 0.35),
                0.22,
                z + randomBetween(-0.15, 0.15),
                randomBetween(-0.3, 0.3),
                randomBetween(0, 6),
                0,
                1,
                0.7,
                1.3,
              );
            }
          } else if (pick < 0.6) {
            addCrate(M, batch, x, z, 0.8);
          } else if (pick < 0.8) {
            addBarrel(M, batch, x, z);
          } else {
            for (let q = 0; q < 6; q++) {
              batch.add(
                M.bark,
                new THREE.CylinderGeometry(0.08, 0.08, 0.9, 6),
                x + randomBetween(-0.1, 0.1),
                0.09 + Math.floor(q / 3) * 0.16,
                z + (q % 3) * 0.17 - 0.17,
                0,
                0,
                PI / 2,
              );
            }
          }
        }
      }
    }
    // loose stones and debris on the cobbles
    for (let k = 0; k < 160; k++) {
      const x = randomBetween(-34, 34);
      const z = randomBetween(-33, 33);
      if (
        BUILDINGS.some(
          building =>
            Math.abs(x - building.cx) < building.w / 2 + 0.2 && Math.abs(z - building.cz) < building.d / 2 + 0.2,
        )
      ) {
        continue;
      }
      batch.add(
        debris,
        new THREE.DodecahedronGeometry(randomBetween(0.04, 0.12), 0),
        x,
        0.03,
        z,
        randomBetween(0, 3),
        randomBetween(0, 3),
        0,
        1,
        0.6,
        1,
      );
    }
  }

  buildTavern(site);
  buildPlayerHouse(site);
  buildFarmhouse(site);
  buildExchange(site);

  // bounding boxes for fading (after positions are set)
  town.updateMatrixWorld(true);
  for (const fadeable of out.fadeables) {
    if (!fadeable.box) {
      fadeable.box = fadeable.local.clone().applyMatrix4(fadeable.group.matrixWorld);
    }
  }
  return out;
}
