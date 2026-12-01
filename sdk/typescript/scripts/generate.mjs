import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { validateBuildArtifact } from './build-provenance.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = resolve(root, '../..');
const check = process.argv.includes('--check');
const hash = (x) => createHash('sha256').update(x).digest('hex');
const expectedSources = JSON.parse(readFileSync(resolve(root, 'reference/source-sha256.json')));
for (const [path, digest] of Object.entries(expectedSources)) {
  if (hash(readFileSync(resolve(repo, path))) !== digest)
    throw new Error('Pinned source changed: ' + path);
}
// The last commit that changes a pinned source. Check mode proves its tree reproduces the
// manifest, so provenance never names a commit whose sources differ from what is pinned.
const sourceCommit = '424a97e18e146fd27ad56f07ad31c57e6601d057';
function checkSourceCommit() {
  const present = spawnSync('git', ['-C', repo, 'cat-file', '-e', sourceCommit + '^{commit}']);
  if (present.error || present.status !== 0) {
    console.log(
      'Source commit check skipped: ' +
        sourceCommit +
        ' is not available here (no git, or a shallow clone).',
    );
    return;
  }
  const paths = Object.keys(expectedSources);
  const batch = spawnSync('git', ['-C', repo, 'cat-file', '--batch'], {
    input: paths.map((path) => sourceCommit + ':' + path).join('\n') + '\n',
    maxBuffer: 1 << 28,
  });
  if (batch.error || batch.status !== 0) throw new Error('git cat-file failed');
  const out = batch.stdout;
  let offset = 0;
  for (const path of paths) {
    const end = out.indexOf(10, offset);
    const [, type, size] = out.subarray(offset, end).toString('utf8').split(' ');
    if (type !== 'blob') throw new Error('Source commit lacks pinned source: ' + path);
    const body = out.subarray(end + 1, end + 1 + Number(size));
    if (hash(body) !== expectedSources[path])
      throw new Error('Source commit does not reproduce pinned source: ' + path);
    offset = end + 1 + Number(size) + 1;
  }
  console.log(
    'Source commit ' +
      sourceCommit.slice(0, 12) +
      ' reproduces all ' +
      paths.length +
      ' pinned sources.',
  );
}
if (check) checkSourceCommit();
const normative = JSON.parse(readFileSync(resolve(root, 'reference/normative-type-strings.json')));
const names = [
  'AtomCore',
  'IntentValidator',
  'ProtocolConfigRegistry',
  'AssetRegistry',
  'EscrowVault',
  'SettlementFeePolicy',
  'SettlementEngine',
  'DelegationManager',
  'SessionExecutor',
  'SessionExecutorFactory',
  'ArbitrationCaseManager',
  'ArbitrationAwardAuthority',
  'TimeExecutor',
  'ATPReceipt',
  'ATPMetadataRegistry',
  'SIN',
];
const abi = {},
  artifacts = {};
for (const name of names) {
  const path = resolve(repo, 'out', name + '.sol', name + '.json');
  if (!existsSync(path)) throw new Error('Run forge build first: ' + path);
  const raw = readFileSync(path);
  const artifact = JSON.parse(raw);
  validateBuildArtifact(artifact, name);
  abi[name] = artifact.abi;
  artifacts[name] = {
    abiSHA256: hash(JSON.stringify(artifact.abi)),
    creationBytecodeSHA256: hash(Buffer.from(artifact.bytecode.object.replace(/^0x/, ''), 'hex')),
    templateRuntimeSHA256: hash(
      Buffer.from(artifact.deployedBytecode.object.replace(/^0x/, ''), 'hex'),
    ),
  };
}
const source = [
  'src/libraries/ATPHashing.sol',
  'src/resolution/ArbitrationCaseManager.sol',
  'src/resolution/ArbitrationAwardAuthority.sol',
]
  .map((p) => readFileSync(resolve(repo, p), 'utf8'))
  .join('\n');
const strings = {};
for (const match of source.matchAll(/"([A-Za-z]\w*\((?:[A-Za-z0-9]+ \w+,?)*\))"/g)) {
  const name = match[1].slice(0, match[1].indexOf('('));
  if (name in normative) strings[name] = match[1];
}
for (const [name, literal] of Object.entries(normative)) {
  if (strings[name] !== literal) throw new Error('Normative/source mismatch: ' + name);
}
const schemas = {};
for (const [name, literal] of Object.entries(strings)) {
  schemas[name] = literal
    .slice(literal.indexOf('(') + 1, -1)
    .split(',')
    .map((field) => {
      const [type, name] = field.split(' ');
      return { name, type };
    });
}
const typesSource = readFileSync(resolve(repo, 'src/types/ATPTypes.sol'), 'utf8');
const delegationBody = typesSource.match(/struct DelegationTerms \{([\s\S]*?)\n    \}/)[1];
const delegationFields = [...delegationBody.matchAll(/^\s*(\w+)\s+(\w+);/gm)].map((m) => ({
  type: m[1] === 'DelegationLifetime' ? 'uint8' : m[1],
  name: m[2],
}));
const generated =
  '// Generated from pinned Solidity artifacts; npm run generate. Do not edit.\n' +
  'export const abis = ' +
  JSON.stringify(abi, null, 2) +
  ' as const;\n' +
  'export const typeStrings = ' +
  JSON.stringify(strings, null, 2) +
  ' as const;\n' +
  'export const schemas = ' +
  JSON.stringify(schemas, null, 2) +
  ' as const;\n' +
  'export const delegationFields = ' +
  JSON.stringify(delegationFields, null, 2) +
  ' as const;\n';
const tsType = (type) =>
  type === 'address'
    ? 'Address'
    : type.startsWith('bytes')
      ? 'Hex'
      : type.startsWith('uint') && Number(type.slice(4)) > 48
        ? 'bigint'
        : 'number';
const types =
  "import type { Address, Hex } from 'viem';\n\n" +
  Object.entries({ ...schemas, DelegationTerms: delegationFields })
    .map(
      ([name, fields]) =>
        'export type ' +
        name +
        ' = {\n' +
        fields.map((f) => '  readonly ' + f.name + ': ' + tsType(f.type) + ';').join('\n') +
        '\n};\n',
    )
    .join('\n') +
  '\nexport type StructModels = {\n' +
  Object.keys(schemas)
    .map((name) => '  ' + name + ': ' + name + ';')
    .join('\n') +
  '\n};\n';
const provenance =
  JSON.stringify(
    {
      protocolVersion: '2.5.0',
      sourceRepository: 'Archiver-KA/ATP-Protocol',
      sourceCommit,
      sourceCommitNote:
        'Last commit that changes a pinned source; check mode verifies that its tree reproduces the source manifest.',
      documentationRepository: 'Archiver-KA/ATP-Protocol-Docs',
      documentationCommit: '96103c0da36fd27225a9aaa57913718ec4d676d9',
      documentationCommitNote: 'Historical documentation pin for the signed schemas and enums.',
      pinnedSourceFileCount: Object.keys(expectedSources).length,
      sourceManifestSHA256: hash(readFileSync(resolve(root, 'reference/source-sha256.json'))),
      documentationManifestSHA256: hash(
        readFileSync(resolve(root, 'reference/documentation-sha256.json')),
      ),
      normativeTypeStringsSHA256: hash(
        readFileSync(resolve(root, 'reference/normative-type-strings.json')),
      ),
      normativeEnumsSHA256: hash(readFileSync(resolve(root, 'reference/normative-enums.json'))),
      releaseVerdict: 'IMPLEMENTATION_CANDIDATE / PRODUCTION_PROMOTION_BLOCKED',
      compiler: '0.8.24',
      compilerFullVersion: '0.8.24+commit.e11b9ed9',
      optimizerRuns: 500,
      viaIR: true,
      evmVersion: 'cancun',
      note: 'Template runtimes are not deployment identity hashes; immutables require exact deployment evidence.',
      artifacts,
    },
    null,
    2,
  ) + '\n';
for (const [name, content] of [
  ['src/generated.ts', generated],
  ['src/model.ts', types],
  ['provenance.json', provenance],
]) {
  const path = resolve(root, name);
  if (check) {
    if (readFileSync(path, 'utf8') !== content) throw new Error('Generated file differs: ' + name);
  } else writeFileSync(path, content);
}
console.log(
  check
    ? 'Generated artifacts match pinned sources/spec.'
    : 'Generated concrete ABI, model and hashing schemas.',
);
