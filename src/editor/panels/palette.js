// The palette: everything that can be placed on the town map. A dungeon has its own: ../dungeon/palette.js.
import { buildDungeonPalette } from '../dungeon/palette.js';
import { isInTown, LAYERS, ROADS } from '../town/lists.js';
import { createPicture, createSwatch } from './pictures.js';
import { createCreatureTiles, createGrid, createTile, isPlacing } from './tiles.js';

// Offered even if the map has none.
const COMMON_PROPS = [
  'well',
  'lamp',
  'barrel',
  'crate',
  'bench',
  'cart',
  'anvil',
  'tree',
  'rock',
  'tent',
  'campfire',
  'stall',
];

const PACK_FIELDS = { 'pk-n': 'size', 'pk-lo': 'lowest', 'pk-hi': 'highest' };

function createSection(title, group, types) {
  const tiles = types.map(type => createTile(group, type, type.replace(/_/g, ' '), createPicture(group, type)));
  return `<h4>${title}</h4>${createGrid(tiles)}`;
}

function createRoadsAndRegions() {
  const roads = Object.entries(ROADS).map(([list, { name, colour }]) =>
    createTile('road', list, name, createSwatch(colour)),
  );
  const region = createTile('region', 'region', 'Region', createSwatch(LAYERS.regions.colour));
  return `<h4>Roads and regions</h4>${createGrid([...roads, region])}`;
}

function createCreaturePacks(kinds, creatures, { size, lowest, highest }) {
  return `<h4>Creature packs</h4><div class="pack">
    <span>Pack size</span><input id="pk-n" type="number" min="1" max="12" value="${size}">
    <span>Levels</span><span><input id="pk-lo" type="number" min="1" value="${lowest}"> –
      <input id="pk-hi" type="number" min="1" value="${highest}"></span></div>
    ${createGrid(createCreatureTiles('kinds', kinds, creatures))}`;
}

export function buildPalette(editor) {
  const palette = document.querySelector('#palette');
  if (editor.mode === 'dungeon') {
    buildDungeonPalette(palette, editor);
    return;
  }
  const { known, creatures, map, placer } = editor;
  const onMap = new Set(map.props.filter(isInTown).map(prop => prop.type));
  const props = known.props.filter(type => onMap.has(type) || COMMON_PROPS.includes(type));
  palette.innerHTML = [
    '<p>Click a type, then click the map to place it (Esc to stop). Buildings can be moved, not added.</p>',
    createSection('Props (they block movement)', 'props', props),
    createSection('Decoration (no collision)', 'decor', known.decor),
    createSection('Chest spots', 'chests', known.chests),
    createRoadsAndRegions(),
    createCreaturePacks(known.kinds, creatures, placer.newPack),
  ].join('');

  for (const [id, field] of Object.entries(PACK_FIELDS)) {
    document.getElementById(id).onchange = event => {
      placer.newPack[field] = Number(event.target.value);
    };
  }
  for (const tile of palette.querySelectorAll('.it')) {
    tile.onclick = () => {
      const { cat: group, t: type } = tile.dataset;
      const isOn = isPlacing(editor.placing, group, type);
      editor.placing = isOn ? null : { group, type, ...(group === 'road' && { points: [] }) };
      editor.refresh();
    };
  }
}

// Marks the tile that is being placed.
export function markPalette({ mode, placing, dungeons }) {
  const placed = mode === 'dungeon' ? dungeons.placing : placing;
  for (const tile of document.querySelectorAll('.pal .it')) {
    const { cat: group, t: type } = tile.dataset;
    tile.classList.toggle('on', isPlacing(placed, group, type));
  }
}
