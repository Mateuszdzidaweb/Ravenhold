// Builds the visible world, outdoors and in, from shared/world.js. The parts are in src/render/world/.
import * as THREE from 'three';
import { Batch, boxGeo, gableGeo } from './builder.js';
import { propInstance, MODELS, kitVariant } from './models.js';
import { THEME } from '../theme.js';
import { buildWaters } from './waters.js';
import { buildRidges } from './ridges.js';
import { natureSeed } from './nature.js';
import { ZONES, PROPS } from '../../shared/world.js';
import { createCloth } from './world/cloth.js';
import { WILD_PROPS, createKeptClear } from './world/kept-clear.js';
import { addGrass } from './world/ground/grass.js';
import { createGroundMasks } from './world/ground/ground-masks.js';
import { addGround } from './world/ground/ground.js';
import { addPavements } from './world/ground/pavements.js';
import { addRoadStones } from './world/ground/road-stones.js';
import { addHarbour } from './world/harbour/harbour.js';
import { addHouses } from './world/houses/houses.js';
import { createCellBatches } from './world/cell-batches.js';
import { addBountyBoard } from './world/clutter/bounty-board.js';
import { addFantasyDecoration } from './world/clutter/fantasy-decoration.js';
import { addCampClutter, addDecorModels, addMarketClutter } from './world/clutter/scanned-clutter.js';
import { addStreetClutter } from './world/clutter/street-clutter.js';
import { addWeaponRacks } from './world/clutter/weapon-racks.js';
import { addWildRocks } from './world/clutter/wild-rocks.js';
import { addExtraWoods } from './world/plants/extra-woods.js';
import { addLeafLitter } from './world/plants/leaf-litter.js';
import { createPlants } from './world/plants/plants.js';
import { addUndergrowth } from './world/plants/undergrowth.js';
import { addWoods } from './world/plants/woods.js';
import { addProps } from './world/props/props.js';
import { clearMapMarks } from './world/map-marks.js';
import { createMaterials } from './world/materials.js';
import { buildExchange, buildFarmhouse } from './world/rooms/farmhouse-and-exchange.js';
import { buildPlayerHouse } from './world/rooms/player-house.js';
import { buildTavern } from './world/rooms/tavern.js';
import { tonedMaterial, tonedMaterialFor } from './world/scans.js';
import { BOULDER } from './world/stones.js';
import { addTownWalls } from './world/town-walls.js';
import { restartSequence } from './world/world-random.js';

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
    pulse: [],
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

  const DARK = THEME.id === 'dark';
  const M = createMaterials(T);
  out.lanternMats = [M.lanternGlass];
  const site = { textures: T, materials: M, world: out, time: uTime };

  const masks = createGroundMasks();
  addGround(site, masks);
  const isPaved = addPavements(site, masks);
  addGrass(site, masks, isPaved);
  addRoadStones(site);
  addHarbour(site);
  addHouses(site);
  addTownWalls(site);

  const plants = createPlants(site, isKeptClear);
  const batch = new Batch();
  batch.group = town; // for the props with a model of their own
  const townSite = { ...site, batch, plants };
  addProps(townSite);
  // the farm, the woodcutter's camp, the watch post's barricade, the big rocks and the stone circle outside the town.
  // Drawn from a random sequence of their own, so the world's (the wild trees and decoration placed after) stays as it
  // was, and merged per material in 30 m cells, so the cells off screen aren't drawn. Shared geometry; the scanned
  // pieces are Poly Haven's (MODELS.ph).
  {
    let fs = 9122;
    const fr = () => ((fs = (fs * 16807) % 2147483647) - 1) / 2147483646;
    const frr = (a, b) => a + fr() * (b - a);
    const cells = createCellBatches();
    const cell = cells.at;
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
          town.add(o);
        } else if (p.kind === 'tower') {
          // a ruined watchtower over the graveyard: the Meshy community's "Overgrown Watchtower" (CC0)
          // (s: 0.65, 11 m was too tall)
          const o = propInstance('watchtower_ruin', x, z, p.rot || 0, p.s || 1);
          if (o) town.add(o);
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
          const base = new THREE.Matrix4()
            .makeRotationY(p.rot || 0)
            .setPosition(x, 0.85, z)
            .multiply(new THREE.Matrix4().makeRotationZ(0.1));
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
        if (o) town.add(o);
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
        plants.addGiantOak(x, z, p.s || 2.6);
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
    cells.addTo(town);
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

  if (DARK) addDarkClutter(townSite);
  addWoods(townSite);
  if (DARK) town.add(buildRidges({ T, bounds: ZONES.town.bounds }));
  if (THEME.world.style === 'fantasy') addFantasyDecoration(townSite);
  if (THEME.world.clutter) addStreetClutter(townSite);
  addBountyBoard(townSite);
  if (DARK) addExtraWoods(townSite, isKeptClear);
  town.add(batch.build());
  addUndergrowth(townSite);
  addLeafLitter(townSite, masks);
  addWildRocks(site, masks, isKeptClear);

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

function addDarkClutter(townSite) {
  addMarketClutter(townSite);
  addDecorModels(townSite);
  const crateSides = addCampClutter(townSite);
  addWeaponRacks(townSite, crateSides);
}
