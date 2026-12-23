// npm run check:accounts — accounts (server/accounts.js): two people can't get one name, nothing is lost when things
// happen at the same moment, guessing is slowed down, and a recovery code works once. Works in a temporary folder.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createAccounts } from '../server/accounts.js';
import { openDb } from '../server/db.js';
import { createSaveStore } from '../server/saves.js';

const PASSWORD = 'a-test-password';
const NEW_PASSWORD = 'another-test-password';
const KEY = 'k'.repeat(20);

let failedCount = 0;
let nextAddress = 1;

function check(passed, what, details = '') {
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${what}${details !== '' && !passed ? `  (${details})` : ''}`);
  if (!passed) failedCount++;
}

const newAddress = () => `address-${nextAddress++}`; // so that one check's failures don't block the next

async function checkNames(accounts) {
  const answers = await Promise.all([
    accounts.register('Twin', PASSWORD, newAddress()),
    accounts.register('twin', NEW_PASSWORD, newAddress()),
  ]);
  const winners = answers.filter(({ token }) => token);
  check(winners.length === 1, 'two people registering one name at once: only one gets it', winners.length);
  check(!!(await accounts.register('TWIN', PASSWORD, newAddress())).error, 'a name that is taken is refused');
}

async function checkSameMoment(accounts) {
  const { token } = await accounts.register('Busy', PASSWORD, newAddress());
  const change = accounts.changePassword(accounts.auth(token), PASSWORD, NEW_PASSWORD, newAddress());
  accounts.addChar(accounts.auth(token), KEY);
  const { token: newToken } = await change;
  const account = accounts.auth(newToken);
  check(account?.chars.length === 1, 'a character made while the password changes is kept', account?.chars.length);
  check(accounts.auth(token) === null, 'the new password logs out the other devices');

  const changes = ['first-new-password', 'second-new-password'].map(password =>
    accounts.changePassword(accounts.auth(newToken), NEW_PASSWORD, password, newAddress()),
  );
  const kept = (await Promise.all(changes)).filter(answer => answer.token);
  check(kept.length === 1, 'two new passwords at once: only one is kept, and the other is told', kept.length);
}

async function checkGuessing(accounts) {
  await accounts.register('Target', PASSWORD, newAddress());
  const address = newAddress();
  const guesses = Array.from({ length: 30 }, (_, index) => accounts.login('Target', `wrong-guess-${index}`, address));
  const tried = (await Promise.all(guesses)).filter(({ error }) => error === 'Wrong username or password.');
  check(tried.length === 8, 'of 30 guesses sent at once, 8 are tried', tried.length);
  const blocked = await accounts.login('Target', PASSWORD, address);
  check(/Too many/.test(blocked.error), 'then even the right password waits', blocked.error);
  const elsewhere = await accounts.login('Target', PASSWORD, newAddress());
  check(!!elsewhere.token, 'but not from another address');
  const several = await Promise.all([1, 2, 3].map(() => accounts.login('Target', PASSWORD, 'a-shared-home')));
  const again = await accounts.login('Target', PASSWORD, 'a-shared-home');
  check([...several, again].every(answer => answer.token), 'several people logging in from one home all can');
}

async function checkRecovery(accounts) {
  const { recovery } = await accounts.register('Forgetful', PASSWORD, newAddress());
  const typed = recovery.toLowerCase().replaceAll('-', ' ');
  const resets = await Promise.all(
    [1, 2].map(() => accounts.reset('forgetful', typed, NEW_PASSWORD, newAddress())),
  );
  const worked = resets.filter(({ token }) => token);
  check(worked.length === 1, 'a recovery code used twice at once works once', worked.length);
  check(!!(await accounts.login('Forgetful', NEW_PASSWORD, newAddress())).token, 'the new password logs in');
  const secondUse = await accounts.reset('Forgetful', recovery, PASSWORD, newAddress());
  check(!!secondUse.error, 'the old code no longer works');
}

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'ravenhold-accounts-'));
const db = openDb(folder);
const accounts = createAccounts(db, createSaveStore(db));
await checkNames(accounts);
await checkSameMoment(accounts);
await checkGuessing(accounts);
await checkRecovery(accounts);
db.close();
fs.rmSync(folder, { recursive: true });
console.log(failedCount ? `${failedCount} failed` : 'all good');
process.exit(failedCount ? 1 : 0);
