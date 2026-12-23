// The places of an ice dungeon that more than one part of it needs to know about.

// The places with a floor of old blue ice, and how strongly it shows through the snow.
const ICE_HALLS = [
  { id: 'throne', strength: 1 },
  { id: 'frost_hall', strength: 0.7 },
  { id: 'shrine', strength: 0.6 },
];

export function getIceHalls({ rooms }) {
  return ICE_HALLS.flatMap(({ id, strength }) => {
    const room = rooms.find(candidate => candidate.id === id);
    return room ? [{ room, strength }] : [];
  });
}

// A room or an open area, by its id.
export const findPlace = ({ rooms, polys = [] }, id) => [...rooms, ...polys].find(place => place.id === id) ?? null;

export const getLake = ({ polys = [] }) => polys[0] ?? null;

// Holes are round (open water) or a polygon (the crevasse).
export const getOpenWater = ({ holes = [] }) => holes.filter(({ pts }) => !pts);

export const getCrevasse = ({ holes = [] }) => holes.find(({ pts }) => pts) ?? null;
