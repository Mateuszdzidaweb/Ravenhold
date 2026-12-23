// A player comes into the game (the client's 'hello') and leaves it.
import crypto from 'node:crypto';
import { whyNotName } from '../../shared/names.js';
import { refuse } from './refuse.js';

const OPENED_ELSEWHERE = 4001; // the closing code, which the client knows

// `playing`: save key -> connection. `countOnline`: how many are connected, for the log.
export function createJoining({
  accounts,
  saves,
  stashes,
  saving,
  channels,
  parties,
  friends,
  market,
  playing,
  countOnline,
}) {
  function join(ws, hello) {
    const chosen = chooseCharacter(hello);
    if (chosen.refusal) {
      refuse(ws, chosen.refusal);
      return;
    }
    const { account, key, charId, looks } = chosen;
    if (key) closeOlderWindow(key);
    const save = key ? saves.load(key) : null;
    ws.saveKey = key;
    ws.account = account ? account.user.toLowerCase() : null;
    const channel = parties.channelFor(ws) || channels.pick();
    ws.ch = channel;
    channel.clients.add(ws);
    const player = channel.sim.addPlayer(ws.playerId, looks.name, looks.look, looks.cls, save);
    const owner = stashes.ownerOf(account, key);
    if (owner) {
      stashes.attach(channel.sim, player, owner);
      ws.stashOwner = owner;
    }
    if (key) {
      playing.set(key, ws);
      if (!save) saving.savePlayer(ws);
    }
    welcome(ws, { player, charId, isLoaded: !!save });
    const kind = save ? `loaded (level ${player.level})` : 'new';
    console.log(`+ ${ws.playerId} "${player.name}" ${kind} in channel ${channel.n} (${countOnline()} online)`);
    parties.joined(ws); // back within two minutes: into their party again
    friends.joined(ws);
  }

  // Which character to play: one of an account's (or a new one), or a guest's, which only this browser knows. Without a
  // valid key the character isn't saved.
  function chooseCharacter(hello) {
    if (hello.token) return chooseFromAccount(hello);
    const refusal = !saves.load(hello.key) && whyNotName(hello.name);
    if (refusal) return { refusal };
    if (!saves.valid(hello.key)) return { key: null, looks: hello };
    if (accounts.isOwned(hello.key)) {
      return { refusal: 'This character now belongs to an account. Log in to play it.' };
    }
    return { key: hello.key, looks: hello };
  }

  function chooseFromAccount(hello) {
    const account = accounts.auth(hello.token);
    if (!account) return { refusal: 'Your login has expired. Please log in again.' };
    if (hello.create) {
      const refusal = whyNotName(hello.create.name);
      if (refusal) return { refusal };
      const key = crypto.randomBytes(20).toString('hex');
      const charId = accounts.addChar(account, key);
      if (!charId) return { refusal: `You already have ${accounts.MAX_CHARS} characters.` };
      return { account, key, charId, looks: { ...hello, ...hello.create } };
    }
    const character = account.chars.find(char => char.id === hello.char);
    if (!character) return { refusal: 'That character was not found on your account.' };
    return { account, key: character.key, charId: character.id, looks: hello };
  }

  // The same character opened twice: the newest window keeps it. The older one is out of the world at once, not when it
  // has closed: it may take its time, and there would be two of the character, with everything they carry.
  function closeOlderWindow(key) {
    const older = playing.get(key);
    if (!older) return;
    leave(older);
    older.close(OPENED_ELSEWHERE, 'opened elsewhere');
  }

  function leave(ws) {
    if (ws.hasLeft) return;
    ws.hasLeft = true;
    saving.savePlayer(ws);
    market.left(ws);
    if (ws.saveKey && playing.get(ws.saveKey) === ws) playing.delete(ws.saveKey);
    friends.left(ws); // while the character is still there: it's what friends see of them while away
    if (ws.ch) {
      ws.ch.sim.removePlayer(ws.playerId);
      ws.ch.clients.delete(ws);
    }
    parties.left(ws);
    if (ws.stashOwner) {
      stashes.save(ws.stashOwner);
      stashes.release(ws.stashOwner);
    }
    if (ws.ch) console.log(`- ${ws.playerId} left (${countOnline()} online)`);
  }

  return { join, leave };
}

function welcome(ws, { player, charId, isLoaded }) {
  ws.send(
    JSON.stringify({
      t: 'welcome',
      id: ws.playerId,
      loaded: isLoaded,
      name: player.name,
      cls: player.cls,
      level: player.level,
      charId,
      ch: ws.ch.n,
      ...(ws.ch.sim.dev && { dev: 1 }), // Mira's test stock is shown (shared/gems.js)
    }),
  );
}
