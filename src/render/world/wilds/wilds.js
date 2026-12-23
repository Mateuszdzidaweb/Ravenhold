// The places outside the town, from the map's list (shared/maps/town.json): the farm, the woodcutter's camp, the lakes,
// the ruins, the roadside, the great rocks, and the patches of flowers and stony ground between them.
//
// Their small differences come from a sequence of their own, so changing them never moves the woods planted after them.
import { PROPS } from '../../../../shared/world.js';
import { propInstance } from '../../models.js';
import { createRandom } from '../../random.js';
import { createCellBatches } from '../cell-batches.js';
import { addFence, addHaystack, addLogPile, addSawhorse, addTrough } from './farmyard.js';
import { addField, addScarecrow } from './fields.js';
import { addGroundPatches } from './ground-patches.js';
import { addLandmarkTree } from './landmark-trees.js';
import { addMist } from './mist.js';
import { addBridge, addFord, addGibbet, addMilestone, addWayshrine } from './roadside.js';
import { addRuin } from './ruins/ruins.js';
import { createNameBoards } from './name-boards.js';
import { addSignpost } from './signpost.js';
import { addBoat, addJetty } from './waterside.js';
import { addWaters } from './waters.js';
import { addWildFlowers } from './wild-flowers.js';
import { createWildMaterials } from './wild-materials.js';
import { addWildScan } from './wild-scans.js';

// Each gets the tools below, with `batch` the one for its place, and the prop.
const BUILDERS = {
  field: addField,
  scarecrow: addScarecrow,
  fence: addFence,
  logpile: addLogPile,
  trough: addTrough,
  hay: addHaystack,
  sawhorse: addSawhorse,
  jetty: addJetty,
  boat: addBoat,
  ruin: addRuin,
  ford: addFord,
  bridge: addBridge,
  sign: addSignpost,
  milestone: addMilestone,
  wayshrine: addWayshrine,
  gibbet: addGibbet,
  model: addModel,
  ph: addWildScan,
};

export function addWilds({ textures, materials, world, time, plants }) {
  const cells = createCellBatches();
  const wildMaterials = createWildMaterials(textures, materials);
  const tools = {
    ...createRandom(9122),
    textures,
    materials: wildMaterials,
    nameBoards: createNameBoards(),
    world,
    time,
    plants,
  };
  const props = PROPS.filter(prop => prop.zone === 'town');
  const ofType = type => props.filter(prop => prop.type === type);
  const addEach = (list, build) => list.forEach(prop => build({ ...tools, batch: cells.at(prop.x, prop.z) }, prop));

  for (const prop of props) {
    if (BUILDERS[prop.type]) addEach([prop], BUILDERS[prop.type]);
  }
  addEach(ofType('bigtree'), addLandmarkTree);
  const patchRandom = createRandom(5531);
  addGroundPatches({ ...tools, ...patchRandom, cells }, ofType('patch'));
  addWildFlowers({ ...tools, ...patchRandom }, ofType('patch'));
  ofType('mist').forEach(mist => addMist(tools, mist));
  cells.addTo(world.town);
  addWaters(tools, props);
}

// A model of its own (Dark fantasy; public/models/index.json "props"). The other themes have none, but its place stays
// solid there.
function addModel({ world }, { m: type, x, z, rot: turn = 0, s: scale = 1 }) {
  const model = propInstance(type, x, z, turn, scale);
  if (model) world.town.add(model);
}
