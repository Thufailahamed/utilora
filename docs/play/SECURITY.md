# Security

- Games run on a separate origin in `sandbox="allow-scripts allow-same-origin
allow-pointer-lock"`. `allow-same-origin` is safe only while the games origin differs
  from the site origin. Never serve games from the site's origin.
- Games-origin CSP: `connect-src 'self'`, no plugins, no forms, framing limited to the site.
  It allows inline script and `eval` for older libraries.
- All games share one origin, so a malicious game could read another's saves. Only
  reviewed code is published. Use one subdomain per source if untrusted uploads are
  ever accepted.
- Advertising and analytics code found in sources is removed, and CSP blocks what remains.
- `scripts/scan.mjs` flags licences, trackers, adverts, remote requests, dynamic code and
  miner markers. It is pattern matching, not a malware or dependency audit, and only a
  person can approve a source.

## Profiles and scores

- No email or password. A random 256-bit key is shown once; D1 stores only its hash. The
  session is an HttpOnly, SameSite=Strict cookie, reached same-origin through `/play-api`.
- A lost key cannot be recovered.
- Scores come from the browser and can be forged. They are labelled unverified, need a
  server-issued run, are rate limited and can be removed or approved by an operator.
- Online two-player is WebRTC with a public STUN server; peers can see each other's IP
  address. The pages say so.
