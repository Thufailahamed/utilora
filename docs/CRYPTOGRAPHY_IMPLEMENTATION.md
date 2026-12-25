# Cryptography Implementation

The toolkit uses established implementations only.

| Capability         | Implementation                                                                      |
| ------------------ | ----------------------------------------------------------------------------------- |
| MD5, SHA-1         | Noble `legacy` — labelled unsuitable for security                                   |
| SHA-256/384/512    | Noble `sha2`                                                                        |
| SHA-3              | Noble `sha3_256`                                                                    |
| BLAKE2             | Noble `blake2b`, 32-byte output                                                     |
| HMAC               | Noble `hmac` with SHA-1/256/512                                                     |
| AES encryption     | WebCrypto AES-256-GCM; PBKDF2-SHA-256, 210,000 iterations, 16-byte salt, 12-byte IV |
| RSA key pair       | WebCrypto RSA-OAEP-256, 2048/3072/4096 bits                                         |
| RSA encryption     | WebCrypto RSA-OAEP-256                                                              |
| Digital signatures | WebCrypto ECDSA P-256 with SHA-256                                                  |
| Secure tokens      | `crypto.getRandomValues`, 16–256 bytes, hex/base64/base64url                        |

AES output is self-describing: `v1.<salt>.<iv>.<ciphertext>`. The passphrase is never stored. Keys and passphrases are marked sensitive. Signature verification reports only the cryptographic result; callers must still decide whether the signer is trusted.

The public demo keys and the demo RSA ciphertext/ECDSA signature exist only for deterministic documentation and tests. They are not secrets and must not be used to protect real data. MD5 and SHA-1 are checksums, not secure digests.
