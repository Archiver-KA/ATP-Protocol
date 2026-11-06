# F04 review/fix preview

Build provenance must verify actual artifact metadata before publishing pinned compiler labels. Test real compiler settings and mutations first, then reject compiler/optimizer/viaIR/EVM/bytecode mismatches in generation. Expand source hash pins to Solidity sources, all vendored files and Foundry/remapping configuration so dependency or compiler-config drift cannot silently inherit the old source commit label.
