// Channels (docs/design/tech.md): copies of the world, each with its own creatures, chests, loot and dungeon copies,
// all run by this one process. A channel holds CHANNEL.cap players; a party (or a friend joining one) may take it past
// that, up to CHANNEL.hard. A new player goes to the fullest channel with room, so the world feels busy; when every
// open channel is full a new one opens, and one left empty for CHANNEL.idle seconds closes (channel 1 always stays).
// What isn't per channel: the stashes (one Map shared by every Sim, so an account's characters in two channels can't
// each hold a copy), player ids (server/players/connections.js) and the time of day (a new channel starts at channel 1's).
// (the idle time is shorter in tests)
export const CHANNEL = { cap: 32, hard: 40, idle: +process.env.RAVENHOLD_CHANNEL_IDLE || 300, switchCd: 10 };

export function createChannels(Sim, setup = () => {}) {
  const list = [];
  const stashes = new Map();
  const make = () => {
    // the lowest free number
    let n = 1;
    while (list.some(c => c.n === n)) {
      n++;
    }
    const sim = new Sim();
    sim.stashes = stashes;
    if (list[0]) sim.time = list[0].sim.time;
    const ch = { n, sim, clients: new Set(), emptyFor: 0 };
    setup(sim);
    list.push(ch);
    list.sort((a, b) => a.n - b.n);
    console.log(`channel ${n} opened (${list.length} open)`);
    return ch;
  };
  make();
  const size = ch => ch.clients.size;
  return {
    list,
    stashes,
    get: n => list.find(c => c.n === n) || null,
    // where a new player goes: the fullest channel that still has room (the lowest number among equals)
    pick() {
      let best = null;
      for (const c of list) {
        if (size(c) < CHANNEL.cap && (!best || size(c) > size(best))) best = c;
      }
      return best || make();
    },
    // may `extra` more come into this channel? (a party member past the cap, never past the hard ceiling)
    room: (ch, over = false) => size(ch) < (over ? CHANNEL.hard : CHANNEL.cap),
    // once a second: close channels empty long enough (never channel 1)
    sweep(dt) {
      for (const c of [...list]) {
        c.emptyFor = size(c) ? 0 : c.emptyFor + dt;
        if (c.n !== 1 && c.emptyFor >= CHANNEL.idle) {
          list.splice(list.indexOf(c), 1);
          console.log(`channel ${c.n} closed (${list.length} open)`);
        }
      }
    },
    summary: () => list.map(c => [c.n, size(c)]),
  };
}
