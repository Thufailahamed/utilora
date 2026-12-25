import { z } from "zod";

// Disable Zod JIT eval compilation before any schema is constructed so strict
// CSP (`script-src 'self'`) needs no 'unsafe-eval' and Firefox never logs eval
// CSP violations. Importing this module first guarantees module-level schemas
// in pdf-tools.ts are created after jitless mode is enabled.
z.config({ jitless: true });

export { z };
