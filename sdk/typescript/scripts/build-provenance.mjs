export function validateBuildArtifact(artifact, name) {
  const metadata =
    typeof artifact.metadata === 'string' ? JSON.parse(artifact.metadata) : artifact.metadata;
  const settings = metadata?.settings;
  const requireValue = (value, message) => {
    if (!value) throw Error(name + ': ' + message);
  };
  requireValue(metadata?.compiler?.version === '0.8.24+commit.e11b9ed9', 'Wrong Solidity compiler');
  requireValue(
    settings?.optimizer?.enabled === true && settings.optimizer.runs === 500,
    'Wrong optimizer',
  );
  requireValue(settings?.viaIR === true, 'viaIR required');
  requireValue(settings?.evmVersion === 'cancun', 'Wrong EVM version');
  requireValue(
    settings?.metadata?.bytecodeHash === 'ipfs' && settings.metadata.appendCBOR !== false,
    'Wrong metadata hashing',
  );
  requireValue(
    Object.values(settings?.compilationTarget ?? {}).includes(name),
    'Wrong compilation target',
  );
  for (const field of ['bytecode', 'deployedBytecode']) {
    requireValue(
      typeof artifact[field]?.object === 'string' &&
        /^0x(?:[a-fA-F0-9]{2})+$/.test(artifact[field].object),
      'Missing or unresolved bytecode',
    );
    requireValue(
      Object.keys(artifact[field]?.linkReferences ?? {}).length === 0,
      'Unexpected external library links',
    );
  }
  return metadata;
}
