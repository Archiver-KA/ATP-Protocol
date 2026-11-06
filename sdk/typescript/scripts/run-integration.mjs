import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';

const run = (cmd, args) => {
  const result = spawnSync(cmd, args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(cmd + ' failed');
};
run('node', ['scripts/compile-test-wallet.mjs']);
const server = createServer();
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
await new Promise((resolve) => server.close(resolve));
const anvil = spawn(
  process.env.ATP_ANVIL_BIN ?? 'anvil',
  ['--port', String(port), '--chain-id', '31337', '--silent'],
  { stdio: ['ignore', 'ignore', 'pipe'] },
);
let startupError;
anvil.on('error', (error) => {
  startupError = error;
});
const url = 'http://127.0.0.1:' + port;
try {
  let ready = false;
  for (let n = 0; n < 100; n++) {
    if (startupError) throw startupError;
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] }),
      });
      if ((await response.json()).result === '0x7a69') {
        ready = true;
        break;
      }
    } catch {
      /* Wait briefly for this local process only. */
    }
    await delay(50);
  }
  if (!ready) throw Error('Local Anvil failed to start');
  const code = await new Promise((resolve, reject) => {
    const test = spawn('npm', ['test', '--', 'test/integration/stack.test.ts'], {
      stdio: 'inherit',
      env: { ...process.env, ATP_INTEGRATION: '1', ATP_ANVIL_URL: url },
    });
    test.on('error', reject);
    test.on('exit', resolve);
  });
  process.exitCode = code ?? 1;
} finally {
  anvil.kill('SIGTERM');
}
