import "server-only";
import { benchmarks, type Result } from "./data";

const plain = (s: string) =>
  s
    .toLowerCase()
    .replace(/\(r\)|\(tm\)|[®™]/g, "")
    .replace(/\d+(st|nd|rd|th) gen /, "")
    .replace(
      / (cpu )?@.*| \d+-core.*| (six|eight|quad|twelve|sixteen)-core.*| processor| with .*| graphics$/g,
      "",
    )
    .replace(/^(intel|amd|nvidia) /, "")
    .replace(/\s+/g, " ")
    .trim();
const index = new Map<string, Result>();
/** Measured results by chip name, however the maker or the test wrote it. */
export async function chipIndex() {
  const b = await benchmarks();
  if (!index.size)
    for (const kind of ["cpu", "gpu"] as const)
      for (const r of b[kind])
        if (!index.has(`${kind}:${plain(r.n)}`))
          index.set(`${kind}:${plain(r.n)}`, r);
  return {
    names: { cpu: b.cpu.map((r) => r.n), gpu: b.gpu.map((r) => r.n) },
    find: (kind: "cpu" | "gpu", name: string) =>
      index.get(`${kind}:${plain(name)}`),
  };
}
export const makerOf = (name: string) =>
  /\b(NVIDIA|GeForce|RTX|GTX|Quadro)\b/i.test(name)
    ? "NVIDIA"
    : /\b(AMD|Radeon|Ryzen|EPYC|Threadripper)\b/i.test(name)
      ? "AMD"
      : /\b(Intel|Arc|Core|Xeon)\b/i.test(name)
        ? "Intel"
        : /\bApple\b/.test(name)
          ? "Apple"
          : undefined;
