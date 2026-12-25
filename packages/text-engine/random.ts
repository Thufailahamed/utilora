/** Deterministic xorshift32 PRNG for reproducible examples and shuffles. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0 || 0x9e3779b9;
  return () => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 0xffffffff;
  };
}

export function pick<T>(values: readonly T[], random: () => number): T {
  if (values.length === 0) throw new Error("Cannot pick from an empty list.");
  return values[Math.floor(random() * values.length)] as T;
}
