import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
const provenance = JSON.parse(readFileSync('provenance.json', 'utf8'));
it.each(Object.keys(provenance.artifacts))(
  'F03 %s provenance hashes bytecode bytes, not its hex text',
  (name) => {
    const artifact = JSON.parse(
      readFileSync('../../out/' + name + '.sol/' + name + '.json', 'utf8'),
    );
    const sha = (hex: string) =>
      createHash('sha256')
        .update(Buffer.from(hex.replace(/^0x/, ''), 'hex'))
        .digest('hex');
    expect(provenance.artifacts[name].creationBytecodeSHA256).toBe(sha(artifact.bytecode.object));
    expect(provenance.artifacts[name].templateRuntimeSHA256).toBe(
      sha(artifact.deployedBytecode.object),
    );
  },
);
