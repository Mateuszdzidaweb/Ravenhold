// npm run check:requests — no web request can stop the server (server/http/): addresses that can't be decoded, files
// outside the built game, endpoints that throw. An error nothing catches would end this check too.
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { Readable } from 'node:stream';
import { findBuiltFile } from '../server/http/built-files.js';
import { readBody } from '../server/http/json.js';
import { isPrivateFile } from '../server/http/private-files.js';
import { createRequestHandler } from '../server/http/requests.js';

let failedCount = 0;

function check(passed, what, details = '') {
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${what}${details !== '' && !passed ? `  (${details})` : ''}`);
  if (!passed) failedCount++;
}

// The address goes out as it is written here: fetch() would tidy it first. Resolves to the answer's status.
function ask(port, address) {
  return new Promise(resolve => {
    const socket = net.connect(port, '127.0.0.1');
    let answer = '';
    socket.on('data', chunk => (answer += chunk));
    socket.on('close', () => resolve(+answer.split(' ')[1] || 'no answer'));
    socket.on('error', () => resolve('no answer'));
    socket.write(`GET ${address} HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n`);
  });
}

async function checkAddresses() {
  const handleRequest = createRequestHandler({
    handleAccountApi: async () => {
      throw new Error('a test of an endpoint that throws');
    },
    handleEditorApi: async () => {},
    vite: null,
  });
  const server = http.createServer(handleRequest);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  for (const address of ['/%ff', '/%', '/%E0%A4%A', '/a%00b', '/../../etc/hosts', '//', '/%2e%2e%2fpackage.json']) {
    const status = await ask(port, address);
    // 500 where the game hasn't been built: there is no page to show
    check([200, 404, 500].includes(status), `${address} is answered`, status);
  }
  check((await ask(port, '/api/ping')) === 500, 'an endpoint that throws answers 500');
  server.close();
}

function checkFilesOutside() {
  const outside = ['/../package.json', '/..%2fpackage.json', '/../dist-other/a.txt', '/%2e%2e/server.js', '/%ff'];
  for (const address of outside) {
    check(findBuiltFile(address) === null, `${address} is not one of the game's files`, findBuiltFile(address));
  }
}

async function checkSplitText() {
  const text = JSON.stringify({ name: 'Łódź, the old quay — é' });
  const bytes = Buffer.from(text);
  const oneByOne = Array.from(bytes, byte => Buffer.from([byte]));
  const body = await readBody(Readable.from(oneByOne, { objectMode: false }), 1000, () => {});
  check(body === text, 'letters cut in two by the network arrive whole', body);
}

// What the dev server keeps to itself, whichever way it is asked for.
function checkPrivateFiles() {
  const root = path.dirname(import.meta.dirname).toLowerCase();
  const hidden = ['/data/ravenhold.db', '/.env', '/.git/config', '/server/db.js', '/server.js', '/data'];
  const outside = ['/@fs/etc/hosts', '/@fs/', `/@fs${root}/data/ravenhold.db`, `/@id${root}/data/x`, `${root}/.env`];
  for (const address of [...hidden, ...outside]) {
    check(isPrivateFile(address, address), `the dev server keeps ${address.replace(root, '<game>')} to itself`);
  }
  check(isPrivateFile('/data/x', '/src/../data/x'), 'also by a way round');
  for (const address of ['/', '/src/main.js', '/shared/items.js', '/node_modules/.vite/deps/three.js', '/@vite/client']) {
    check(!isPrivateFile(address, address), `${address} is served`);
  }
}

await checkAddresses();
checkPrivateFiles();
checkFilesOutside();
await checkSplitText();
console.log(failedCount ? `${failedCount} failed` : 'all good');
process.exit(failedCount ? 1 : 0);
