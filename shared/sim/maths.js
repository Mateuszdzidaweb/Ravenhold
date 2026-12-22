// Small sums that every part of the simulation needs.
export const rnd = (least, most) => least + Math.random() * (most - least);

export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Where something is, as sent to the clients: to the centimetre.
export const spotOf = ({ x, z }) => ({ x: +x.toFixed(2), z: +z.toFixed(2) });
