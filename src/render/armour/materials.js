// What the drawn armour is made of.
import * as THREE from 'three';
import { THEME } from '../../theme.js';

const LEGENDARY = 3;

// By rarity: brass, gold, bronze, and a glowing red-gold.
const TRIMS = [
  { color: 0x7a5c32, metalness: 0.7, roughness: 0.45 },
  { color: 0xd8b040, metalness: 0.9, roughness: 0.3 },
  { color: 0xc06a28, metalness: 0.85, roughness: 0.35 },
  { color: 0xd84a20, metalness: 0.8, roughness: 0.3, emissive: 0x7a1a04, emissiveIntensity: 1.4 },
];

let mailTexture = null;

// Each figure has its own, as it flashes red when hit: they are added to `flashing`. The legendary trim is not, or the
// flash would put out its glow.
export function createArmourMaterials(flashing) {
  const materials = {
    cloth: create({ color: 0x6a5a42, roughness: 0.95 }),
    clothDark: create({ color: 0x3e3226, roughness: 0.95 }),
    leather: create({ color: 0x4e301c, roughness: 0.62 }),
    leatherDark: create({ color: 0x2a1a10, roughness: 0.55 }),
    mail: create({ color: 0x7e8084, map: getMailTexture(), metalness: 0.85, roughness: 0.42 }),
    steel: create({ color: 0x80848a, metalness: 0.95, roughness: 0.36 }),
    steelDark: create({ color: 0x3a3c42, metalness: 0.9, roughness: 0.35 }),
    slit: create({ color: 0x050404, roughness: 1 }),
  };
  const trims = TRIMS.map(create);
  flashing.push(...Object.values(materials), ...trims.slice(0, LEGENDARY));
  return { materials, trims };
}

function create(settings) {
  const material = new THREE.MeshStandardMaterial(settings);
  if (THEME.desat) {
    const { h: hue, s: saturation, l: lightness } = material.color.getHSL({});
    material.color.setHSL(hue, saturation * (1 - THEME.desat * 0.5), lightness);
  }
  return material;
}

function getMailTexture() {
  if (mailTexture) return mailTexture;
  mailTexture = new THREE.CanvasTexture(paintMail());
  mailTexture.wrapS = mailTexture.wrapT = THREE.RepeatWrapping;
  mailTexture.repeat.set(5, 4);
  mailTexture.colorSpace = THREE.SRGBColorSpace;
  return mailTexture;
}

// Rows of rings, every other row half a ring along, each with a light edge.
function paintMail() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  context.fillStyle = '#2a2a2c';
  context.fillRect(0, 0, 64, 64);
  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 9; column++) {
      const x = column * 8 + (row % 2 ? 4 : 0);
      const y = row * 8 + 4;
      strokeArc(context, { x, y, radius: 3.4, color: '#d8dadc', width: 2.2 });
      const edge = { from: Math.PI * 1.05, to: Math.PI * 1.6 };
      strokeArc(context, { x: x - 0.6, y: y - 0.6, radius: 3.2, color: '#ffffff88', width: 0.8, ...edge });
    }
  }
  return canvas;
}

function strokeArc(context, { x, y, radius, color, width, from = 0, to = Math.PI * 2 }) {
  context.strokeStyle = color;
  context.lineWidth = width;
  context.beginPath();
  context.arc(x, y, radius, from, to);
  context.stroke();
}
