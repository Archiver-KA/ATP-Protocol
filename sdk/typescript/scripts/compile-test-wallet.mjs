import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
mkdirSync('test/artifacts', { recursive: true });
const candidates = [
  process.env.ATP_SOLC,
  'solc',
  join(homedir(), '.svm/0.8.24/solc-0.8.24'),
  join(homedir(), '.local/share/svm/0.8.24/solc-0.8.24'),
].filter(Boolean);
const compiler = candidates.find((path) => {
  const version = spawnSync(path, ['--version'], { encoding: 'utf8' });
  return !version.error && version.status === 0 && version.stdout.includes('Version: 0.8.24');
});
if (!compiler)
  throw Error('Solc 0.8.24 required; run forge build or set ATP_SOLC to that compiler.');
const child = spawnSync(
  compiler,
  [
    '--base-path',
    '../..',
    '--optimize',
    '--bin',
    '--abi',
    '--overwrite',
    '-o',
    'test/artifacts',
    'openzeppelin-contracts/=lib/openzeppelin-contracts/contracts/',
    '../../test/settlement/mocks/MockTokens.sol',
    'test/solidity/TestAuthority.sol',
  ],
  { stdio: 'inherit' },
);
if (child.error) throw child.error;
process.exit(child.status ?? 1);
