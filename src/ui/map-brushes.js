const cells = {
  oak: 0, autumn: 1, pine: 2, shrub: 3,
  cottage: 4, inn: 5, hall: 6, windmill: 7,
  tower: 8, rock: 9, cave: 10, glacier: 11,
  tent: 12, fire: 13, pillar: 14, fountain: 15,
};

export function makeTile(image, column, row) {
  const tile = document.createElement('canvas');
  const size = Math.floor(image.width / 2) - 8;
  tile.width = tile.height = size * 2;
  const surface = tile.getContext('2d');
  for (const horizontal of [1, -1]) {
    for (const vertical of [1, -1]) {
      surface.setTransform(horizontal, 0, 0, vertical, size, size);
      surface.drawImage(image, column * (size + 8) + 4, row * (size + 8) + 4, size, size, 0, 0, size, size);
    }
  }
  return tile;
}

export async function loadSheet(name) {
  const image = new Image();
  image.src = `/img/map/${name}.webp`;
  await image.decode();
  return image;
}

const buildings = {
  smithy: 0, merchant: 1, warehouse: 2,
  dormer: 3, ivy: 4, gable: 5,
  barn: 6, charred: 7, watchpost: 8,
};

const buildingKinds = {
  tavern: 'inn', tower: 'tower', hall: 'hall', warehouse: 'warehouse', watchpost: 'watchpost',
  smithy: 'smithy', merchant: 'merchant', barn: 'barn', windmill: 'windmill', farmhouse: 'gable',
};

export async function loadMapBrushes() {
  const [landmarks, terrain, houses] = await Promise.all([
    loadSheet('landmarks'), loadSheet('terrain'), loadSheet('buildings'),
  ]);
  const tiles = [makeTile(terrain, 0, 0), makeTile(terrain, 1, 0), makeTile(terrain, 0, 1), makeTile(terrain, 1, 1)];
  const shadow = document.createElement('canvas');
  shadow.width = 128; shadow.height = 64;
  const shade = shadow.getContext('2d');
  shade.scale(2, 1);
  const falloff = shade.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, '#100a02de');
  falloff.addColorStop(.55, '#160e0680');
  falloff.addColorStop(1, '#160e0600');
  shade.fillStyle = falloff;
  shade.fillRect(0, 0, 64, 64);
  return (context, unit) => {
    function pattern(index, metres) {
      const tile = tiles[index];
      const fill = context.createPattern(tile, 'repeat');
      fill.setTransform(new DOMMatrix().scale(metres * unit / tile.width));
      return fill;
    }

    function stamp(kind, left, top, width, height = width, anchor = .5) {
      const building = Object.hasOwn(buildings, kind);
      const index = building ? buildings[kind] : cells[kind];
      const sheet = building ? houses : landmarks;
      const columns = building ? 3 : 4;
      const cell = sheet.width / columns;
      const inset = 3;
      const size = cell - 2 * inset;
      context.drawImage(shadow, left - width * .56, top + height * (.61 - anchor), width * 1.3, height * .5);
      context.drawImage(sheet, (index % columns) * cell + inset, Math.floor(index / columns) * cell + inset,
        size, size, left - width / 2, top - height * anchor, width, height);
    }

    function building(data, left, top) {
      const variants = ['cottage', 'ivy', 'gable', 'dormer'];
      const seed = Math.abs(Math.round(data.cx * 17 + data.cz * 31));
      const kind = buildingKinds[data.id] ?? variants[seed % variants.length];
      const width = data.w * unit * (kind === 'cottage' || kind === 'tower' ? 1.25 : 1.1);
      const height = Math.min(data.d * unit * 1.2, width * 1.3);
      stamp(kind, left, top, width, height, .55);
    }

    return { stamp, building, grass: pattern(0, 48), sea: pattern(1, 54), dirt: pattern(2, 26), stone: pattern(3, 18) };
  };
}
