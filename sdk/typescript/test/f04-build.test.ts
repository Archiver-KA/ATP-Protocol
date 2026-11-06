import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { validateBuildArtifact } from '../scripts/build-provenance.mjs';
const artifact = JSON.parse(readFileSync('../../out/AtomCore.sol/AtomCore.json', 'utf8'));
it('F04 derives provenance from actual compiler settings instead of trusting labels', () => {
  expect(validateBuildArtifact(artifact, 'AtomCore')).toMatchObject({
    compiler: { version: '0.8.24+commit.e11b9ed9' },
  });
});
it.each(['compiler', 'optimizer', 'viaIR', 'evmVersion', 'bytecode'])(
  'F04 rejects changed %s metadata',
  (field) => {
    const copy = structuredClone(artifact);
    if (field === 'compiler') copy.metadata.compiler.version = '0.8.25+commit.fake';
    if (field === 'optimizer') copy.metadata.settings.optimizer.runs = 200;
    if (field === 'viaIR') copy.metadata.settings.viaIR = false;
    if (field === 'evmVersion') copy.metadata.settings.evmVersion = 'paris';
    if (field === 'bytecode') copy.bytecode.object = '0xnot-bytecode';
    expect(() => validateBuildArtifact(copy, 'AtomCore')).toThrow();
  },
);
