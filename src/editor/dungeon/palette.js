// The palette while a dungeon is open: everything that can be placed in it.
import { createCreatureTiles, createGrid, createTile, isPlacing } from '../panels/tiles.js';
import { createSwatch } from '../panels/pictures.js';
import { getChestColour } from '../town/lists.js';
import { MARKERS, SHAPES } from './lists.js';

const PACK_FIELDS = { 'dpk-n': 'size', 'dpk-up': 'up' };

export function buildDungeonPalette(palette, { dungeons, known, creatures, refresh }) {
  const { newPack } = dungeons.placer;
  palette.innerHTML = `
    <p>Click a shape or thing, then click the map (an area or chasm: click its points, then Enter). Drag to move;
      handles reshape what's selected.</p>
    <h4>Shapes</h4>${createShapes()}
    <h4>Things</h4>${createThings(known.chests)}
    <h4>Creature packs</h4><div class="pack">
      <span>Pack size</span><input id="dpk-n" type="number" min="1" max="14" value="${newPack.size}">
      <span>Levels above</span><input id="dpk-up" type="number" min="0" max="5" value="${newPack.up}"></div>
    ${createGrid(createCreatureTiles('pack', known.kinds, creatures))}`;

  for (const [id, field] of Object.entries(PACK_FIELDS)) {
    palette.querySelector(`#${id}`).onchange = event => {
      newPack[field] = Number(event.target.value);
    };
  }
  for (const tile of palette.querySelectorAll('.it')) {
    tile.onclick = () => {
      const { cat: group, t: type } = tile.dataset;
      const isOn = isPlacing(dungeons.placing, group, type);
      const isDrawn = group === 'shape' && !!SHAPES[type].corners;
      dungeons.placing = isOn ? null : { group, type, ...(isDrawn && { points: [] }) };
      refresh();
    };
  }
}

const createShapes = () =>
  createGrid(
    Object.entries(SHAPES).map(([shape, { name, colour }]) => createTile('shape', shape, name, createSwatch(colour))),
  );

function createThings(chestKinds) {
  const markers = Object.entries(MARKERS).map(([marker, { name, colour }]) =>
    createTile('marker', marker, name.replace(/ \(.*\)/, ''), createSwatch(colour)),
  );
  const chests = chestKinds.map(kind =>
    createTile('chest', kind, `${kind} chest`, createSwatch(getChestColour(kind))),
  );
  return createGrid([...markers, ...chests]);
}
