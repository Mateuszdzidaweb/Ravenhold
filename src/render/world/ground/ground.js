// The ground itself: one flat sheet, its shader mixing grass, dirt and cobbles by the ground's masks.
import * as THREE from 'three';
import { QUAY_X } from '../../../../shared/world.js';
import { THEME } from '../../../theme.js';
import { KIT_WET } from '../../models.js';
import { GROUND_AREA, MASK_SIZE } from './ground-area.js';
import { addGroundShader } from './ground-shader.js';

const isDark = THEME.id === 'dark';

// Metres. In Dark fantasy it ends at the quay, or it would hide the harbour's water.
const WEST_EDGE = isDark ? QUAY_X - 0.05 : -170;
const EAST_EDGE = 210;
const DEPTH = 340;

export function addGround({ textures, world }, masks) {
  const shares = createSharesTexture(masks);
  // textures only a shader holds: the map editor's 3D view frees them when it rebuilds
  world.ownTextures = [shares];
  const material = new THREE.MeshStandardMaterial({ map: textures.grass.map, roughness: 0.95 });
  const uniforms = createUniforms(textures, shares);
  material.onBeforeCompile = shader => addGroundShader(shader, uniforms);
  material.customProgramCacheKey = () => 'ground';

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(EAST_EDGE - WEST_EDGE, DEPTH), material);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((WEST_EDGE + EAST_EDGE) / 2, 0, 0);
  ground.receiveShadow = true;
  ground.name = 'ground';
  world.town.add(ground);
}

// The four masks in one texture: red cobbles, green dirt, blue ruts, alpha the grass between the ruts.
function createSharesTexture({ cobbles, dirt, ruts, grassStrips }) {
  const data = new Uint8Array(MASK_SIZE * MASK_SIZE * 4);
  for (let index = 0; index < data.length; index += 4) {
    data[index] = cobbles[index];
    data[index + 1] = dirt[index];
    data[index + 2] = ruts[index];
    data[index + 3] = isDark ? grassStrips[index] : 255;
  }
  const texture = new THREE.DataTexture(data, MASK_SIZE, MASK_SIZE);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// "Arm" maps hold ambient occlusion, roughness and metalness in one. Without the photo scans the painted textures stand
// in for them, unread.
function createUniforms({ grass, dirt, cobble, meadowP: meadow, trackP: track, flagsP: flagstones }, shares) {
  const hasArm = Boolean(meadow?.arm && track?.arm && cobble.arm);
  const hasFlagstones = Boolean(isDark && flagstones);
  const values = {
    sharesMap: shares,
    dirtMap: dirt.map,
    cobbleMap: cobble.map,
    cobbleHeightMap: cobble.bump,
    cobbleNormalMap: cobble.normal,
    cobbleArmMap: cobble.arm || dirt.map,
    // the painted dirt's normals, when there are no flagstones
    flagstoneMap: hasFlagstones ? flagstones : dirt.normal,
    meadowMap: meadow?.map || grass.map,
    meadowNormalMap: meadow?.normal || dirt.normal,
    meadowArmMap: meadow?.arm || dirt.map,
    trackMap: track?.map || dirt.map,
    trackNormalMap: track?.normal || dirt.normal,
    trackArmMap: track?.arm || dirt.map,
    isDark: asSwitch(isDark),
    hasNormals: asSwitch(THEME.normalMaps),
    hasScans: asSwitch(meadow),
    hasArm: asSwitch(hasArm),
    hasFlagstones: asSwitch(hasFlagstones),
    hidesTiling: asSwitch(THEME.normalMaps),
    cobbleTile: THEME.cobbleScale || (THEME.normalMaps ? 4.6 : 3.2), // metres to one repeat
    puddleLevel: 0.81, // higher: fewer puddles on the cobbles
    areaCorner: new THREE.Vector2(GROUND_AREA.minX, GROUND_AREA.minZ),
    areaSize: new THREE.Vector2(GROUND_AREA.sizeX, GROUND_AREA.sizeZ),
  };
  const uniforms = { wetness: KIT_WET }; // shared: dew from dusk to dawn (src/render/models.js)
  for (const [name, value] of Object.entries(values)) {
    uniforms[name] = { value };
  }
  return uniforms;
}

const asSwitch = condition => (condition ? 1 : 0);
