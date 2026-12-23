// Stone and plaster, painted in code.
import { cells, hash2, layeredNoise, smooth, softNoise, wrap } from '../noise.js';
import { blend, paintSurface } from '../painting.js';

// Rounded stones with moss between them.
export function paintCobbles() {
  return paintSurface(512, (u, v) => {
    const { edge, id } = cells(u, v, 14, 0.75);
    const stone = smooth(0.04, 0.16, edge);
    const dome = smooth(0, 0.5, edge);
    const noise = layeredNoise(u, v, 16);
    const moss = smooth(0.55, 0.75, layeredNoise(u + 0.3, v, 8, 3)) * (1 - stone);
    const light = 0.42 + ((id % 97) / 97) * 0.22 + (noise - 0.5) * 0.25;
    const shade = 0.65 + 0.35 * dome;
    const joint = [0.13, 0.12, 0.09];
    const colour = blend(joint, [light * 1.02 * shade, light * 0.95 * shade, light * 0.85 * shade], stone);
    return [...blend(colour, [0.18, 0.24, 0.1], moss), stone * (0.5 + dome * 0.5) + (noise - 0.5) * 0.1];
  });
}

// High fantasy's: domed setts, each tilted its own way, with grit packed in the joints.
export function paintWornCobbles() {
  const count = 12;
  const colourAt = (u, v) => {
    const { nearest, edge, id } = cells(u, v, count, 0.85);
    const cutCorners = 1 - smooth(0.42, 0.62, nearest);
    const stone = smooth(0.015, 0.07, edge) * cutCorners;
    const crown = 1 - Math.pow(Math.min(1, nearest / 0.62), 2) * 0.6;
    const dome = Math.sqrt(Math.max(0, Math.min(1, edge / 0.34))) * crown;
    const turn = (id % 360) * 0.01745;
    const steepness = (((id * 31) % 100) / 100) * 0.25;
    const tilt = (Math.cos(turn) * ((u * count) % 1) + Math.sin(turn) * ((v * count) % 1)) * steepness;
    const grain = layeredNoise(u, v, 64);
    const fine = softNoise(u * 400, v * 400, 400);
    const wear = smooth(0.5, 0.8, layeredNoise(u + 0.7, v + 0.3, 8));
    const warmth = ((id * 7) % 31) / 31;
    const isDark = ((id * 13) % 17) / 17 < 0.15;
    let light = 0.3 + ((id % 97) / 97) * 0.17 - (isDark ? 0.1 : 0) + (grain - 0.5) * 0.12 + (fine - 0.5) * 0.06;
    light *= 0.72 + 0.36 * dome;
    light *= 0.85 + 0.2 * (1 - wear);
    const sand = 0.13 + grain * 0.07;
    const colour = blend(
      [sand * 1.3, sand * 1.1, sand * 0.8],
      [light * (1.12 + warmth * 0.1), light, light * (0.84 - warmth * 0.08)],
      stone,
    );
    const height = stone * (0.2 + dome * 0.6 + tilt) + (1 - stone) * 0.05;
    return [...colour, height + (grain - 0.5) * 0.06 + (fine - 0.5) * 0.03];
  };
  return paintSurface(1024, colourAt, 3.5);
}

const PLASTER = {
  clean: { light: 0.86, mottled: 0.12, stained: 0.08, dripping: 0.3, fallenOff: [0.6, 0.66] },
  grim: { light: 0.72, mottled: 0.2, stained: 0.18, dripping: 0.6, fallenOff: [0.5, 0.56] },
};

// Lime plaster, fallen off in patches that show the rubble stone behind it.
export function paintPlaster({ isGrim }) {
  const look = isGrim ? PLASTER.grim : PLASTER.clean;
  return paintSurface(512, (u, v) => {
    const noise = layeredNoise(u, v, 4, 5);
    const stain = layeredNoise(u + 0.5, v, 8);
    const drip = layeredNoise(u, v * 0.25, 16, 3);
    const bare = smooth(...look.fallenOff, layeredNoise(u + 0.17, v + 0.4, 4, 5));
    const { edge, id } = cells(u, v, 20, 0.6, 1.6);
    const stone = smooth(0.03, 0.12, edge);
    const dripped = drip > 0.6 ? (drip - 0.6) * look.dripping : 0;
    const plaster = look.light + (noise - 0.5) * look.mottled - stain * look.stained - dripped;
    const rubble = (0.45 + ((id % 53) / 53) * 0.2) * stone + 0.2 * (1 - stone);
    return [
      ...blend([plaster, plaster * 0.96, plaster * 0.88], [rubble, rubble * 0.96, rubble * 0.9], bare),
      0.6 + noise * 0.1 - bare * (0.3 - stone * 0.25),
    ];
  });
}

const BLOCKS = {
  clean: { light: 0.5, varied: 0.18, mottled: 0.2, mortar: 0.28 },
  grim: { light: 0.4, varied: 0.22, mottled: 0.3, mortar: 0.16 },
};

export function paintStoneBlocks({ isGrim }) {
  const look = isGrim ? BLOCKS.grim : BLOCKS.clean;
  const rows = 10;
  const columns = 5;
  return paintSurface(512, (u, v) => {
    const row = Math.floor(v * rows);
    const down = v * rows - row;
    const place = u * columns + (row % 2) * 0.5;
    const column = Math.floor(place);
    const across = place - column;
    const block = Math.min(
      smooth(0, 0.05, across),
      smooth(0, 0.05, 1 - across),
      smooth(0, 0.08, down),
      smooth(0, 0.08, 1 - down),
    );
    const chance = hash2(wrap(column, columns), row) / 255;
    const noise = layeredNoise(u, v, 16);
    const light = look.light + chance * look.varied + (noise - 0.5) * look.mottled;
    const { mortar } = look;
    return [
      ...blend([mortar, mortar * 0.95, mortar * 0.88], [light, light * 0.95, light * 0.86], block),
      block * 0.8 + noise * 0.2,
    ];
  });
}

// Rounded river stones of many colours in lime mortar.
export function paintFieldstone() {
  const colourAt = (u, v) => {
    const { edge, id } = cells(u, v, 7, 0.9, 1.4);
    const stone = smooth(0.03, 0.1, edge);
    const dome = Math.sqrt(Math.min(1, edge / 0.35));
    const noise = layeredNoise(u, v, 32);
    const warmth = ((id * 11) % 23) / 23;
    const light = (0.42 + ((id % 89) / 89) * 0.25 + (noise - 0.5) * 0.15) * (0.7 + 0.35 * dome);
    const mortar = 0.62 + (noise - 0.5) * 0.1;
    const colour = [light * (1.05 + warmth * 0.12), light * (0.98 + warmth * 0.02), light * (0.86 - warmth * 0.1)];
    return [...blend([mortar, mortar * 0.97, mortar * 0.9], colour, stone), stone * (0.3 + dome * 0.7)];
  };
  return paintSurface(512, colourAt, 5);
}
