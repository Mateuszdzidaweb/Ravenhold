// npm run check:parties — inviting players to a party (server/parties.js): an invitation works once, and only while the
// one who sent it is still there to join.
import { createParties } from '../server/parties.js';

let failedCount = 0;

function check(passed, what, details = '') {
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${what}${details !== '' && !passed ? `  (${details})` : ''}`);
  if (!passed) failedCount++;
}

// A world of its own for each case, with these players online: { parties, <name>: connection, … }.
function start(...names) {
  const channel = { n: 1, clients: new Set(), sim: { ents: new Map() } };
  const channels = { list: [channel], room: () => true };
  const parties = createParties({ channels, moveToChannel() {}, canMove: () => true });
  const connections = names.map(name => {
    const ws = { playerId: name, saveKey: `key-of-${name}`, ch: channel, readyState: 1, notes: [] };
    ws.send = text => {
      const { t, msg } = JSON.parse(text);
      if (t === 'pnote') ws.notes.push(msg);
    };
    channel.clients.add(ws);
    channel.sim.ents.set(name, { name, cls: 'warrior', level: 1, zone: 'town' });
    return [name, ws];
  });
  return { parties, ...Object.fromEntries(connections) };
}

const tell = (parties, ws, op, details = {}) => parties.handle(ws, { t: 'party', op, ...details });
const invite = (parties, from, to) => tell(parties, from, 'invite', { id: to.playerId });

function join(parties, leader, ws) {
  invite(parties, leader, ws);
  tell(parties, ws, 'accept');
}

const listParty = (parties, ws) => (parties.partyOf(ws.playerId) || []).join(' ');

function checkParty(parties, ws, expected, what) {
  const members = listParty(parties, ws);
  check(members === expected, what, members || 'no party');
}

function checkInvitingTwo() {
  const { parties, ann, bo, cy } = start('ann', 'bo', 'cy');
  invite(parties, ann, bo);
  invite(parties, ann, cy);
  tell(parties, bo, 'accept');
  tell(parties, cy, 'accept');
  checkParty(parties, ann, 'ann bo cy', 'two invited at once both join');
  tell(parties, cy, 'leave');
  tell(parties, cy, 'accept');
  checkParty(parties, cy, '', 'an invitation works only once');
}

function checkSenderLeft() {
  const { parties, ann, bo, cy, di } = start('ann', 'bo', 'cy', 'di');
  join(parties, ann, bo);
  join(parties, ann, cy);
  invite(parties, ann, di);
  tell(parties, ann, 'leave');
  tell(parties, di, 'accept');
  checkParty(parties, di, '', 'after the sender leaves the party, their invitation is off');
  check(di.notes.at(-1) === 'That invitation has lapsed', 'and the player is told', di.notes.at(-1));
  join(parties, bo, di);
  checkParty(parties, di, 'bo cy di', 'the new leader can invite them at once');
}

function checkSenderRemoved() {
  const { parties, ann, bo, cy, di } = start('ann', 'bo', 'cy', 'di');
  join(parties, ann, bo);
  join(parties, ann, cy);
  invite(parties, ann, di);
  tell(parties, ann, 'lead', { id: 'bo' });
  tell(parties, bo, 'kick', { id: 'ann' });
  tell(parties, di, 'accept');
  checkParty(parties, di, '', 'after the sender is removed, their invitation is off');
}

function checkSenderJoinedAnother() {
  const { parties, ann, bo, cy } = start('ann', 'bo', 'cy');
  invite(parties, ann, cy);
  join(parties, bo, ann);
  tell(parties, cy, 'accept');
  checkParty(parties, bo, 'bo ann', "after the sender joins someone else's party, nobody follows them in");
}

function checkPartyBrokeUp() {
  const { parties, ann, bo, cy } = start('ann', 'bo', 'cy');
  join(parties, ann, bo);
  invite(parties, ann, cy);
  tell(parties, bo, 'leave');
  tell(parties, cy, 'accept');
  checkParty(parties, ann, 'ann cy', 'when the others leave, the sender’s invitation still works');
}

checkInvitingTwo();
checkSenderLeft();
checkSenderRemoved();
checkSenderJoinedAnother();
function checkDeclined() {
  const { parties, ann, bo, cy } = start('ann', 'bo', 'cy');
  invite(parties, ann, bo);
  tell(parties, bo, 'decline');
  invite(parties, ann, bo);
  tell(parties, bo, 'accept');
  checkParty(parties, bo, '', 'whoever declined is not asked again at once by the same player');
  join(parties, cy, bo);
  checkParty(parties, bo, 'cy bo', 'but others can ask them');
}

checkPartyBrokeUp();
checkDeclined();
console.log(failedCount ? `${failedCount} failed` : 'all good');
process.exit(failedCount ? 1 : 0);
