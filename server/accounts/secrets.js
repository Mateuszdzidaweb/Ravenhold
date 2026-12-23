// Passwords and recovery codes. Only a slow hash (scrypt) with its own random salt is ever kept, never the secret.
import crypto from 'node:crypto';

const HASH_BYTES = 64;
const COST = { N: 16384, r: 8, p: 1 };
const NO_SALT = 'x'.repeat(32);
const LONGEST_PASSWORD = 200;
const SHORTEST_PASSWORD = 8;

// 20 characters, from letters and digits that don't look alike, shown as 4 groups of 5
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 20;

function hash(secret, salt) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(secret, salt, HASH_BYTES, COST, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

// { salt, hash }
async function hashSecret(secret) {
  const salt = crypto.randomBytes(16).toString('hex');
  return { salt, hash: (await hash(secret, salt)).toString('hex') };
}

// Without a kept hash it still does the work, so the time an answer takes doesn't tell which usernames exist.
async function isSecret(secret, salt, keptHash) {
  const key = await hash(secret, salt || NO_SALT);
  return !!keptHash && crypto.timingSafeEqual(key, Buffer.from(keptHash, 'hex'));
}

export function isGoodPassword(password) {
  if (typeof password !== 'string') return false;
  return password.length >= SHORTEST_PASSWORD && password.length <= LONGEST_PASSWORD;
}

// { salt, hash }, to keep in the account.
export const hashPassword = password => hashSecret(password);

export function isPassword(password, account) {
  const text = typeof password === 'string' ? password.slice(0, LONGEST_PASSWORD) : '';
  return isSecret(text, account?.salt, account?.hash);
}

// { code, secrets }: the code is shown once, the secrets are kept in the account.
export async function createRecoveryCode() {
  const letters = Array.from(crypto.randomBytes(CODE_LENGTH), byte => CODE_LETTERS[byte % CODE_LETTERS.length]);
  const code = letters.join('').match(/.{5}/g).join('-');
  const { salt, hash: codeHash } = await hashSecret(normaliseCode(code));
  return { code, secrets: { rcSalt: salt, rcHash: codeHash } };
}

export async function isRecoveryCode(code, account) {
  const text = normaliseCode(code);
  const isRight = await isSecret(text, account?.rcSalt, account?.rcHash);
  return isRight && text.length === CODE_LENGTH;
}

// As it was made, however it is typed: in small letters, with spaces or without the dashes.
function normaliseCode(code) {
  if (typeof code !== 'string') return '';
  return code
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 40);
}
