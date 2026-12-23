// When characters and stashes are written to the database: every 15 s, at what a player would hate to lose (a new
// level, a finished quest, a trade), when they leave, and before the server stops.
const AUTOSAVE_MS = 15000;
const SAVED_AT_ONCE = new Set(['lvl', 'questdone', 'stash', 'traded']); // the simulation's events

// `playing`: save key -> connection.
export function createSaving({ db, saves, stashes, playing }) {
  function savePlayer(ws) {
    const sim = ws.ch?.sim;
    const player = ws.saveKey && sim?.ents.get(ws.playerId);
    if (player) saves.save(ws.saveKey, sim.serialize(player));
  }

  function saveEveryone() {
    db.tx(() => {
      for (const ws of playing.values()) {
        savePlayer(ws);
      }
      stashes.saveAll();
    });
  }

  // In one transaction: both sides of a trade, and a character with its stash, land together or not at all, so a crash
  // can't lose an item or leave it in two places.
  function saveAfterEvents(sim) {
    const events = sim.events.filter(event => SAVED_AT_ONCE.has(event.e));
    if (!events.length) return;
    db.tx(() => {
      for (const { id } of events) {
        for (const ws of playing.values()) {
          if (ws.playerId === id) savePlayer(ws);
        }
      }
      for (const { e: kind, id } of events) {
        const owner = kind === 'stash' && sim.ents.get(id)?.stashOwner;
        if (owner) stashes.save(owner);
      }
    });
  }

  return {
    savePlayer,
    saveEveryone,
    saveAfterEvents,
    startAutosave: () => setInterval(saveEveryone, AUTOSAVE_MS),
  };
}
