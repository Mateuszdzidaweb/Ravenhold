// The farm's workers and their rounds. The models are the townsfolk's, with work clips of their own.
import { findDoorstep } from '../crowd.js';
import { createFarmPlaces } from './places.js';

// Each: { model, home (null without its building), jobs, gone round in order }. A job: { findPlace(), which may give
// null; seconds: [least, most] there; clip: what they do there; hold: what they hold then; carry: what they carry on the
// way; isHeavy: which slows them down }.
export function createWorkers(isFree) {
  const places = createFarmPlaces(isFree);
  const barn = () => findDoorstep('barn');
  const farmhouse = () => findDoorstep('farmhouse');

  const farmhand = {
    model: 'labourer',
    home: barn(),
    jobs: [
      { findPlace: places.pickCabbageRow, clip: 'pickup', seconds: [9, 16] },
      { findPlace: barn, carry: 'crate', isHeavy: true, seconds: [2, 4] },
    ],
  };
  const woodcutter = {
    model: 'labourer',
    home: findDoorstep('woodhut'),
    jobs: [
      { findPlace: places.findSawhorse, clip: 'chop', hold: 'axe', seconds: [12, 22] },
      { findPlace: places.pickByLogPile, carry: 'logs', isHeavy: true, seconds: [2, 4] },
    ],
  };
  // She draws water and takes it to the trough: the bucket hangs from her hand, and she walks as usual.
  const farmersWife = {
    model: 'townswoman',
    home: farmhouse(),
    jobs: [
      { findPlace: places.pickByWell, seconds: [3, 5] },
      { findPlace: places.pickByTrough, carry: 'bucket', seconds: [2, 4] },
      { findPlace: places.pickCabbageRow, clip: 'pick', seconds: [10, 18] },
    ],
  };
  const gleaner = {
    model: 'townswoman',
    home: farmhouse(),
    jobs: [
      { findPlace: places.pickInWheat, clip: 'pick', seconds: [8, 14] },
      { findPlace: places.pickInWheat, clip: 'pick', seconds: [8, 14] },
      { findPlace: places.pickByHaystack, seconds: [4, 8] },
    ],
  };
  // Haldane himself, who walks round his fields and calls at the barn and the windmill.
  const farmer = {
    model: 'townsman',
    home: farmhouse(),
    jobs: [
      { findPlace: places.pickByFence, seconds: [6, 12] },
      { findPlace: barn, seconds: [3, 6] },
      { findPlace: places.pickByFence, seconds: [6, 12] },
      { findPlace: () => findDoorstep('windmill'), seconds: [4, 8] },
      { findPlace: farmhouse, seconds: [3, 6] },
    ],
  };
  return [farmhand, woodcutter, farmersWife, gleaner, farmer];
}
