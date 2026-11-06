import {
  mkdtempSync,
  cpSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import ts from 'typescript';

// These are reproducible feature-ablation checks, not reconstructed historical snapshots.
// The original chronological RED/GREEN runs remain in evidence/Cx-*.log.
const phases = [
  { id: 'C0', test: 'test/c0-abi.test.ts', edits: { 'src/generated.ts': ['$abis'] } },
  {
    id: 'C1',
    test: 'test/c1-hashing.test.ts',
    edits: {
      'src/hashing.ts': ['hashStruct', 'atomId', 'encodeAwardProof'],
      'src/fees.ts': ['quoteSettlement'],
    },
  },
  { id: 'C2', test: 'test/c2-read.test.ts', edits: { 'src/read.ts': ['verifyDeployment'] } },
  {
    id: 'C3',
    test: 'test/c3-transactions.test.ts',
    edits: { 'src/transactions.ts': ['prepareCall', 'approvalCall', 'timeoutResults'] },
  },
  {
    id: 'C4',
    test: 'test/c4-delegation.test.ts',
    edits: { 'src/delegation.ts': ['validateDelegation'] },
  },
  {
    id: 'C5',
    test: 'test/c5-disputes.test.ts',
    edits: { 'src/disputes.ts': ['caseCapabilities', 'consensusTypedData', 'awardTypedData'] },
  },
  {
    id: 'C6',
    test: 'test/c6-metadata.test.ts',
    edits: {
      'src/metadata.ts': ['canonicalMetadataBytes', 'metadataDigest', 'validateMetadataInput'],
    },
  },
  { id: 'C7', test: 'test/c7-client.test.ts', edits: { 'src/client.ts': ['createAtpClient'] } },
];
const root = resolve('.');
const workspace = mkdtempSync(join(tmpdir(), 'atp-tdd-replay-'));
mkdirSync('evidence/replay', { recursive: true });
const digest = (data) => createHash('sha256').update(data).digest('hex');
const records = [];
function disable(source, names) {
  const ast = ts.createSourceFile(
      'file.ts',
      source,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TS,
    ),
    edits = [];
  function visit(node) {
    if (
      ts.isFunctionDeclaration(node) &&
      node.name &&
      node.body &&
      names.includes(node.name.text)
    ) {
      edits.push([
        node.body.getStart(ast),
        node.body.getEnd(),
        "{ throw new Error('AtpFeatureDisabledForReplay'); }",
      ]);
    }
    if (
      ts.isVariableDeclaration(node) &&
      node.name.getText(ast) === 'abis' &&
      names.includes('$abis')
    ) {
      edits.push([node.initializer.getStart(ast), node.initializer.getEnd(), '{} as const']);
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  if (edits.length !== names.length) throw Error('Replay could not locate every target');
  for (const [start, end, replacement] of edits.sort((a, b) => b[0] - a[0]))
    source = source.slice(0, start) + replacement + source.slice(end);
  return source;
}
const run = (cwd, test) =>
  spawnSync(
    resolve('node_modules/.bin/vitest'),
    ['run', test, '--config', join(cwd, 'vitest.config.ts')],
    { cwd, encoding: 'utf8', timeout: 60000 },
  );
try {
  for (const path of [
    'package.json',
    'tsconfig.json',
    'vitest.config.ts',
    'src',
    'test',
    'reference',
  ])
    cpSync(path, join(workspace, path), { recursive: true });
  symlinkSync(resolve('node_modules'), join(workspace, 'node_modules'), 'dir');
  for (const phase of phases) {
    cpSync('src', join(workspace, 'src'), { recursive: true });
    const sources = {};
    for (const [file, names] of Object.entries(phase.edits)) {
      const original = readFileSync(file, 'utf8'),
        ablated = disable(original, names);
      writeFileSync(join(workspace, file), ablated);
      sources[file] = { greenSHA256: digest(original), ablatedSHA256: digest(ablated) };
    }
    const red = run(workspace, phase.test),
      redLog = (red.stdout ?? '') + (red.stderr ?? '');
    writeFileSync('evidence/replay/' + phase.id + '-ablated.log', redLog);
    if (
      red.error ||
      red.status !== 1 ||
      !redLog.includes('FAIL') ||
      (!redLog.includes('AtpFeatureDisabledForReplay') && phase.id !== 'C0')
    )
      throw Error('Replay did not fail at acceptance assertions: ' + phase.id);
    const green = run(root, phase.test),
      greenLog = (green.stdout ?? '') + (green.stderr ?? '');
    writeFileSync('evidence/replay/' + phase.id + '-current-green.log', greenLog);
    if (green.error || green.status !== 0) throw Error('Current acceptance failed: ' + phase.id);
    records.push({
      checkpoint: phase.id,
      test: phase.test,
      testSHA256: digest(readFileSync(phase.test)),
      sources,
      ablatedExit: red.status,
      currentExit: green.status,
    });
    console.log(phase.id + ': ablated RED, current GREEN');
  }
  writeFileSync(
    'evidence/replay/manifest.json',
    JSON.stringify(
      {
        kind: 'feature-ablation replay; chronological original logs are separate',
        records,
      },
      null,
      2,
    ) + '\n',
  );
} finally {
  rmSync(workspace, { recursive: true, force: true });
}
