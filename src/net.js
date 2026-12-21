// Network layer: WebSocket to the authoritative server, or an in-browser
// simulation when no server is reachable (same Sim code, same messages).
// Characters are identified by a secret key the browser keeps; the server stores
// the character under it. Offline, the character is saved in localStorage instead.
import { Sim, TICK } from '../shared/sim.js';

const LOCAL_SAVE = key => 'rh-save:' + key;

export function connect({ name, look, cls, key, token, char, create, onWelcome, onSnap, onMode, onMsg }) {
  let ws;
  let local = null;
  let sent = false;
  let refused = null;
  const startLocal = () => {
    if (local) return;
    local = new Sim();
    const id = 'p1';
    let save = null;
    try {
      save = JSON.parse(localStorage.getItem(LOCAL_SAVE(key)) || 'null');
    } catch {}
    const p = local.addPlayer(id, name, look, cls, save);
    let stash = null;
    try {
      stash = JSON.parse(localStorage.getItem('rh-stash') || 'null');
    } catch {}
    local.attachStash(p, 'local', stash); // offline: one stash for every character on this browser
    const persist = () => {
      try {
        localStorage.setItem(LOCAL_SAVE(key), JSON.stringify(local.serialize(p)));
        localStorage.setItem('rh-stash', JSON.stringify({ tabs: local.stashes.get('local').tabs }));
      } catch {}
    };
    if (!save) persist();
    onMode('offline');
    onWelcome(id, { loaded: !!save, name: p.name, cls: p.cls, level: p.level });
    setInterval(() => {
      local.tick(TICK);
      if (
        local.events.some(
          event => event.id === id && (event.e === 'lvl' || event.e === 'questdone' || event.e === 'stash'),
        )
      ) {
        persist();
      }
      let snap = { ...local.snapshot(), online: 1, me: local.privateFor(id) };
      // your private copy (a dungeon, your house) by its plain name, as the server does
      if (p.zone.includes('~')) {
        snap = JSON.parse(
          JSON.stringify(snap)
            .split(`"${p.zone}"`)
            .join(`"${p.zone.slice(0, p.zone.indexOf('~'))}"`),
        );
      }
      onSnap(snap);
    }, TICK * 1000);
    setInterval(persist, 10000);
    addEventListener('pagehide', persist);
  };
  try {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(`${proto}://${location.host}/ws`);
    const fallback = setTimeout(() => {
      if (!sent) {
        try {
          ws.close();
        } catch {}
        startLocal();
      }
    }, 2500);
    ws.onopen = () => {
      sent = true;
      clearTimeout(fallback);
      ws.send(JSON.stringify(token ? { t: 'hello', token, char, create } : { t: 'hello', name, look, cls, key }));
      onMode('online');
    };
    // onMsg: anything else (a channel change, server.js)
    ws.onmessage = event => {
      const m = JSON.parse(event.data);
      if (m.t === 'welcome') {
        onWelcome(m.id, m);
      } else if (m.t === 'snap') {
        onSnap(m);
      } else if (m.t === 'refused') {
        refused = m.msg;
      } else {
        onMsg?.(m);
      }
    };
    ws.onerror = () => {
      if (!sent) {
        clearTimeout(fallback);
        startLocal();
      }
    };
    ws.onclose = event => {
      if (sent) {
        onMode(event.code === 4001 ? 'elsewhere' : event.code === 4003 ? 'refused' : 'disconnected', refused);
      }
    };
  } catch {
    startLocal();
  }
  return {
    send(m) {
      if (local) {
        local.handle('p1', m);
      } else if (ws && ws.readyState === 1) ws.send(JSON.stringify(m));
    },
  };
}
