// Other roofs and walls for the building kit: a copy of one of its materials that wears another Poly Haven scan at
// about the scan's real size (tools/building_variants.py).
import * as THREE from 'three';
import { pictureOf, prepareTexture } from './kit-textures.js';
import { addWeather } from './kit-weather.js';

// How many metres of its surface one picture covers in the kit.
const KIT_SIZES = { roof: 3.0, plaster: 2.0, stone: 2.5, wood: 1.6, timber: 1.6, slate: 2.4 };

// `surface`: the kit's surface it takes the place of. `size`: how many metres the scan covers. `shade`, `relief`: as in
// kit-surfaces.js.
const VARIANTS = {
  roof2: { surface: 'roof', size: 3.2, shade: 0.5, relief: 1.6 },
  roof3: { surface: 'roof', size: 3.2, shade: 0.45, relief: 1.6 },
  thatch: { surface: 'roof', size: 2.2, shade: 0.8, relief: 2.0 },
  brick: { surface: 'plaster', size: 2.0, shade: 0.6, relief: 1.2 },
  brick2: { surface: 'stone', size: 1.5, shade: 0.35, relief: 1.2 },
  planks: { surface: 'plaster', size: 1.8, shade: 0.7, relief: 1.5 },
  ashlar: { surface: 'stone', size: 2.2, shade: 0.6, relief: 1.3 },
  paint: { surface: 'wood', size: 1.5, shade: 0.6, relief: 1.2 },
  cracked: { surface: 'plaster', size: 1.85, shade: 0.6, relief: 1.3 },
  slate2: { surface: 'slate', size: 3.0, shade: 0.45, relief: 1.3 },
  mossy: { surface: 'plaster', size: 2.2, shade: 0.6, relief: 1.2 },
  // the town walls' and the watch post's
  fort: { surface: 'stone', size: 2.0, shade: 0.5, relief: 1.2 },
  // the farm and the woodcutter's hut
  daub: { surface: 'plaster', size: 2.0, shade: 0.7, relief: 1.3 },
  reed: { surface: 'roof', size: 2.2, shade: 0.8, relief: 1.8 },
  barnwood: { surface: 'plaster', size: 1.9, shade: 0.7, relief: 1.4 },
  fieldst: { surface: 'stone', size: 1.5, shade: 0.6, relief: 1.3 },
  logs: { surface: 'plaster', size: 1.4, shade: 0.7, relief: 1.4 },
  weath: { surface: 'timber', size: 2.0, shade: 0.6, relief: 1.3 },
};

const loadedPictures = new Map(); // variant → its pictures, loaded when a building first asks for them

// Returns null if there is no such variant.
export function createKitVariant(source, name) {
  const variant = VARIANTS[name];
  if (!variant) return null;
  if (!loadedPictures.has(name)) loadedPictures.set(name, loadPictures(name, variant, source.map));
  const { color, normal, shadeAndRoughness } = loadedPictures.get(name);
  const { surface, shade, relief } = variant;
  const material = source.clone();
  material.name = `${source.name}:${name}`;
  material.color.set(0xffffff); // the scan's own colours
  material.map = color;
  material.normalMap = normal;
  material.normalScale.set(signOf(source.normalScale.x) * relief, signOf(source.normalScale.y) * relief);
  material.aoMap = shadeAndRoughness;
  material.aoMapIntensity = shade;
  material.roughnessMap = shadeAndRoughness;
  material.roughness = 1;
  const isRoof = surface === 'roof' || surface === 'slate';
  addWeather(material, isRoof ? surface : 'stone'); // no limewash to stain
  return material;
}

function loadPictures(name, { surface, size }, kitPicture) {
  const repeat = KIT_SIZES[surface] / size;
  const load = (kind, isColor) => {
    const texture = prepareTexture(new THREE.TextureLoader().load(pictureOf(name, kind)), isColor);
    texture.channel = kitPicture?.channel ?? 0;
    texture.repeat.set(repeat * (kitPicture?.repeat.x ?? 1), repeat * (kitPicture?.repeat.y ?? 1));
    return texture;
  };
  return { color: load('c', true), normal: load('n'), shadeAndRoughness: load('arm') };
}

const signOf = number => Math.sign(number || 1);
