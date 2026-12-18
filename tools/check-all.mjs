// Runs every `check:*` script in package.json and fails if any of them fails.
// A new check is picked up as soon as it has its own script there.
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';

const MAX_RUNNING = 3; // enough to be quick without slowing the computer down

async function findChecks() {
  const packageFile = new URL('../package.json', import.meta.url);
  const { scripts } = JSON.parse(await readFile(packageFile, 'utf8'));
  return Object.keys(scripts).filter(name => name.startsWith('check:'));
}

function runCheck(name) {
  return new Promise(resolve => {
    const child = spawn('npm', ['run', '--silent', name]);
    let output = '';
    const collect = chunk => { output += chunk; };

    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    child.on('error', error => resolve({ name, passed: false, output: error.message }));
    child.on('close', exitCode => resolve({ name, passed: exitCode === 0, output }));
  });
}

function report({ name, passed, output }) {
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}`);
  if (!passed) console.log(output);
}

async function runAll(names) {
  const waiting = [...names];
  const results = [];

  async function runNext() {
    while (waiting.length > 0) {
      const result = await runCheck(waiting.shift());
      report(result);
      results.push(result);
    }
  }

  await Promise.all(Array.from({ length: MAX_RUNNING }, runNext));
  return results;
}

const results = await runAll(await findChecks());
const failedCount = results.filter(result => !result.passed).length;

console.log(`\n${results.length - failedCount} of ${results.length} checks passed`);
if (failedCount > 0 || results.length === 0) process.exitCode = 1;
