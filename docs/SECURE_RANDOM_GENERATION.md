# Secure Random Generation

Security-sensitive generators use `crypto.getRandomValues` through a small wrapper in `core.ts`. Integers use rejection sampling to avoid modulo bias.

| Capability      | Method                                                       | Notes                                                     |
| --------------- | ------------------------------------------------------------ | --------------------------------------------------------- |
| Secure Password | Secure characters, one from each enabled set, secure shuffle | 8–128 chars, 1–100 values, exclusions                     |
| Passphrase      | Secure word picks from a curated 256-word pool               | Entropy estimate reported; not the official Diceware list |
| PIN             | Secure digits                                                | 3–12 digits, leading zeros optional                       |
| UUID            | WebCrypto v4; timestamp + WebCrypto v7                       | Identifiers, not secrets                                  |
| ULID            | Millisecond timestamp + 80 secure bits, Crockford Base32     | Sortable identifier                                       |
| API Token       | 16–64 secure bytes, hex or base64url, optional prefix        | Treat as a secret                                         |
| Random Letter   | Secure picks                                                 | No seed                                                   |
| Random String   | Secure by default; seeded mode is reproducible               | Seeded mode is labelled not secure                        |
| Random Number   | Secure range by default; seeded mode reproducible            | Seed never used for secrets                               |
| Random Sequence | Seeded shuffle                                               | Reproducible by design                                    |

Seeds are only accepted by capabilities that are explicitly reproducible. Passwords, passphrases, PINs, tokens, UUIDs and ULIDs never accept a seed. Seeded output is always labelled as not secure.

Entropy estimates assume the attacker knows the generation settings. Passwords below 60 bits carry a warning.

Nothing is stored: generated secrets are not written to local storage, history, analytics or URLs. The workspace asks you to copy them into a password manager.
