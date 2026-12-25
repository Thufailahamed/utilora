# File Checksums

Checksums are implemented in `file-core/checksums.ts` with `@noble/hashes`
(MIT) and a shared CRC32 table.

## Algorithms

| Algorithm | Output  | Use                            |
| --------- | ------- | ------------------------------ |
| SHA-256   | 64 hex  | Default integrity and security |
| SHA-384   | 96 hex  | Higher security margin         |
| SHA-512   | 128 hex | Higher security margin         |
| SHA-1     | 40 hex  | Legacy compatibility only      |
| MD5       | 32 hex  | Legacy compatibility only      |
| CRC32     | 8 hex   | Error detection only           |

MD5, SHA-1 and CRC32 are explicitly labelled legacy/unsuitable for modern
security in tool output and documentation.

## Implementation

- `createChecksum()` is incremental: callers `update(chunk)` repeatedly and
  `digest()` once. The registry reads files through the runtime and hashes
  without making another full copy.
- CRC32 uses a lazily built IEEE table (`0xedb88320`), shared with the archive
  engine.
- Verification normalizes expected values: labels (`SHA256 (file) = …`),
  `0x` prefixes, whitespace, dashes and case are ignored.
- The algorithm is auto-detected from the digest length (8/32/40/64/96/128)
  unless specified.
- A manifest line format is `<checksum>  <filename>`.

## Verification semantics

A match proves that the file's bytes match the expected digest. It does not
prove the file is trustworthy: if the expected checksum came from the same
untrusted source, it proves nothing about safety. The verifier reports this
boundary in its UI.

## Known test vectors

- SHA-256("abc") = `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`
- MD5("abc") = `900150983cd24fb0d6963f7d28e17f72`
- CRC32("123456789") = `cbf43926`

These are asserted in `tests/phase5-file-tools.test.ts` and the engine test
suite.
