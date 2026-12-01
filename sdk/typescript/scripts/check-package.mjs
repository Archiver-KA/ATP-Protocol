import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';

const result = JSON.parse(
  execFileSync('npm', ['pack', '--json', '--ignore-scripts'], { encoding: 'utf8' }),
)[0];
const tarball = resolve(result.filename);
const consumer = mkdtempSync(join(tmpdir(), 'atp-sdk-consumer-'));
writeFileSync(
  join(consumer, 'package.json'),
  JSON.stringify({ name: 'atp-sdk-isolated-consumer', private: true, type: 'module' }),
);
execFileSync(
  'npm',
  ['install', '--no-audit', '--no-fund', '--ignore-scripts', tarball, 'viem@2.53.1'],
  { cwd: consumer, stdio: 'pipe' },
);
const smoke =
  "import { PROTOCOL_VERSION, metadataDigest, prepareCall, hashStruct } from '@sinera/atp-sdk';\n" +
  "if(PROTOCOL_VERSION!=='2.5.0')throw Error('version');\n" +
  "if(metadataDigest(new Uint8Array())!=='0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470')throw Error('keccak');\n" +
  "hashStruct('TimePolicy',{acceptanceWindow:1n,reacceptanceWindow:1n,executionDuration:0n,challengeWindow:1n});\n" +
  "console.log('Isolated ESM consumer passed.');\n";
writeFileSync(join(consumer, 'smoke.mjs'), smoke);
execFileSync(process.execPath, ['smoke.mjs'], { cwd: consumer, stdio: 'inherit' });
const browser = await build({
  stdin: { contents: smoke, resolveDir: consumer, sourcefile: 'smoke.mjs' },
  bundle: true,
  platform: 'browser',
  format: 'esm',
  write: false,
  minify: true,
});
if (!browser.outputFiles?.[0]?.text) throw Error('Empty browser bundle');
writeFileSync(
  'evidence/package-check.json',
  JSON.stringify(
    {
      tarball: result.filename,
      integrity: result.integrity,
      shasum: result.shasum,
      entryCount: result.entryCount,
      unpackedSize: result.unpackedSize,
      isolatedNodeConsumer: 'PASS',
      browserBundleBytes: browser.outputFiles[0].contents.length,
      browserBuild: 'PASS',
      productionPublished: false,
    },
    null,
    2,
  ) + '\n',
);
rmSync(consumer, { recursive: true, force: true });
console.log('Tarball, isolated consumer and browser bundle passed: ' + result.filename);
