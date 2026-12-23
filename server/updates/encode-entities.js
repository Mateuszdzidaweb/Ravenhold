// The world's entities as JSON text, each written once and shared by every player it goes to. A player who already has
// an entity gets a shorter text: only what may have changed.

// A creature's kind, name and zone never change; without them it takes about half the bytes.
export function encodeCreatures(entities) {
  return entities.map(entity => {
    const alwaysWhole = entity.k === 'player' || entity.k === 'escort';
    return {
      whole: JSON.stringify(entity),
      short: alwaysWhole ? null : JSON.stringify({ ...entity, k: undefined, n: undefined, zn: undefined }),
    };
  });
}

// Players as the others see them (null for anything else), in three layers: what changes every moment (position,
// health, state, target), what changes now and then, and their looks and gear. Experience, mana and cooldowns go to
// their owner only.
export function encodePlayers(entities) {
  return entities.map(entity => (entity.k === 'player' ? encodePlayer(entity) : null));
}

function encodePlayer(entity) {
  const { xp, xpn, mp, mmp, cd, ...shown } = entity;
  const { k, n, lk, cls, wp, sh, wq, wl, sq, ar, pvp, ...changing } = shown;
  const { zn, mhp, lv, bf, dt, ...momentary } = changing;
  const looks = { k, n, lk, cls, wp, sh, wq, wl: wl ?? null, sq, ar, pvp };
  const occasional = { zn, mhp, lv, bf, dt };
  const momentaryText = JSON.stringify(momentary);
  const occasionalText = JSON.stringify(occasional).slice(1, -1); // without its braces
  return {
    looks: JSON.stringify(looks),
    occasional: occasionalText,
    momentaryOnly: momentaryText,
    withOccasional: `${momentaryText.slice(0, -1)},${occasionalText}}`,
    whole: JSON.stringify({ ...momentary, ...occasional, ...looks }),
    // `f`: far away, a dot on the world map
    wholeFar: JSON.stringify({ ...momentary, ...occasional, ...looks, f: 1 }),
    dot: JSON.stringify({ id: entity.id, f: 1, zn, x: entity.x, z: entity.z, hp: entity.hp }),
  };
}
