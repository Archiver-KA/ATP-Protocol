# F02 review/fix preview

Normative enum inventory revealed the public CaseTraceKind enum missing from SDK constants. Wire serializer also accepted unsafe numeric values or silently dropped undefined/function members. Add exact ordinal conformance against independently extracted spec and unsafe-serialization regressions before fixing. Capture RED/GREEN; no source contract changes.
