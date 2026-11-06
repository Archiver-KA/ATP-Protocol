# F03 review/fix preview

Artifact provenance labels SHA-256 as bytecode hashes, so they must hash decoded bytes rather than the ASCII hex representation. Add independent Node crypto checks over all 16 actual compiled artifacts before correcting generation and regenerating provenance. These remain template runtime hashes, never substituted for full deployed runtimes with patched immutables.
