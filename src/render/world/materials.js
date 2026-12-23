// The materials the town, the rooms and the props share. Dark fantasy's come from scans; the other themes' textures are
// painted in code (src/render/textures/painted/).
import * as THREE from 'three';
import { THEME } from '../../theme.js';
import { projectFromThreeSides } from './stones.js';

const isDark = THEME.id === 'dark';

const standard = options => new THREE.MeshStandardMaterial(options);

export function createMaterials(textures) {
  const { wood, iron, bark } = textures;
  const materials = {
    plaster: standard({ map: textures.plaster.map, ...relief(textures.plaster, 1.2, 0.9), roughness: 0.95 }),
    // darker than the buildings' stone, as the wall tops face the sun
    stone: textures.stoneP
      ? scanned(textures.stoneP, { relief: 1.2, shade: 0.27, colour: [0.6, 0.56, 0.5] })
      : standard({
          map: textures.stone.map,
          ...relief(textures.stone, 1.5, 1.2),
          roughness: 0.9,
          ...(THEME.world.stoneTint ? { color: THEME.world.stoneTint } : {}),
        }),
    stoneDark: textures.stoneP
      ? scanned(textures.stoneP, { relief: 1.2, shade: 0.27, colour: [0.45, 0.42, 0.38] })
      : standard({ map: textures.stone.map, ...relief(textures.stone, 1.5, 1.2), roughness: 0.92, color: 0x9a948a }),
    ...createDarkOnlyStones(textures),
    timber: standard({ map: wood.map, color: 0x4b3424, roughness: 0.9, ...woodScan(wood) }),
    wood: standard({ map: wood.map, ...relief(wood, 0.8, 0.8), color: 0xb08a60, roughness: 0.8, ...woodScan(wood) }),
    woodDark: standard({ map: wood.map, color: 0x6b4c34, roughness: 0.85, ...woodScan(wood) }),
    iron: createIron(iron),
    brass: createBrass(iron),
    slate: standard({ map: textures.roof.map, ...relief(textures.roof, 1.5, 1.2), color: 0x6a737c, roughness: 0.75 }),
    canvas: standard({ color: 0xcfc3a0, roughness: 1, side: THREE.DoubleSide }),
    flame: new THREE.MeshBasicMaterial({ color: 0xffb04a }),
    // smoky glass in Dark fantasy, unlit by day
    lanternGlass: standard({
      color: isDark ? 0x1e1610 : 0x332211,
      emissive: 0xffa040,
      emissiveIntensity: 0.2,
      roughness: isDark ? 0.12 : 0.3,
    }),
    bark: textures.barkP
      ? standard({ map: textures.barkP.map, normalMap: textures.barkP.normal, color: 0xb8ac9c, roughness: 0.95 })
      : standard({ map: bark.map, color: 0x8a7a68, roughness: 0.95 }),
    rock: textures.rockP
      ? projectFromThreeSides(standard({ map: textures.rockP.map, color: 0xb8b2a8, roughness: 0.95 }), 2.2)
      : standard({ color: 0x8b877e, roughness: 0.95, flatShading: true }),
  };
  materials.lanternGlass.userData.noShadow = true;
  materials.flame.userData.noShadow = true;
  return materials;
}

// The pavements round the buildings, the quay's boardwalk and the town walls' fortress stones (null in the other
// themes).
const createDarkOnlyStones = ({ paveP, quayP, fortP }) => ({
  pave: paveP ? scanned(paveP, { relief: 1.3, shade: 0.7, colour: [0.68, 0.66, 0.63] }) : null,
  quay: quayP ? scanned(quayP, { relief: 1.4, shade: 0.8, colour: [0.74, 0.76, 0.76] }) : null,
  fort: fortP ? scanned(fortP, { relief: 1.3, shade: 0.6, colour: [0.6, 0.56, 0.5] }) : null,
});

function createIron(iron) {
  if (iron.photo) {
    return standard({
      map: iron.map,
      normalMap: iron.normal,
      roughnessMap: iron.arm,
      metalnessMap: iron.arm,
      color: 0x8a847c,
      metalness: 1,
      roughness: 1,
    });
  }
  if (isDark) {
    return standard({ map: iron.map, ...relief(iron, 0.7, 0.6), color: 0x3a3734, metalness: 0.7, roughness: 0.55 });
  }
  return standard({ color: 0x2b2a2a, metalness: 0.75, roughness: 0.45 });
}

// With the iron scan's pits and wear on it in Dark fantasy.
function createBrass(iron) {
  if (!iron.photo) return standard({ color: 0xb08a3a, metalness: 0.9, roughness: 0.3 });
  return standard({
    color: 0x9a7634,
    metalness: 0.9,
    roughness: 1,
    normalMap: iron.normal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: iron.arm,
  });
}

// The rooms' inside walls, a new material each time so a room can tint its own.
export function createRoomWall(textures, materials, colour) {
  const wall = textures.clayP
    ? scanned(textures.clayP, { relief: 1.2, shade: 0.6, colour: [1, 1, 1] })
    : materials.plaster.clone();
  wall.color.set(colour);
  return wall;
}

// A material from a scan's maps: `relief` is how strong its bumps are, `shade` how dark its crevices.
export function scanned(scan, { relief: strength, shade, colour, ...others }) {
  return standard({
    map: scan.map,
    normalMap: scan.normal,
    normalScale: new THREE.Vector2(strength, strength),
    aoMap: scan.arm,
    aoMapIntensity: shade,
    roughnessMap: scan.arm,
    roughness: 1,
    color: Array.isArray(colour) ? new THREE.Color(...colour) : colour,
    ...others,
  });
}

// The bumps of a texture painted in code: a normal map in the themes that use them, else a bump map.
export function relief(texture, bumpScale, normalScale) {
  if (!THEME.normalMaps) return { bumpMap: texture.bump, bumpScale };
  return { normalMap: texture.normal, normalScale: new THREE.Vector2(normalScale, normalScale) };
}

const woodScan = wood =>
  wood.photo ? { normalMap: wood.normal, bumpMap: null, roughnessMap: wood.arm, roughness: 1 } : {};
