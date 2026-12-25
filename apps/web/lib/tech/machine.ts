import "server-only";
import type { Machine } from "@utilora/tech-engine";
import type { Pc } from "@/components/tech/pc-form";
import { chipIndex, makerOf } from "./chips";
import { rowsOf } from "./data";

/** The typed PC with measured results, and the video memory of a known chip. */
export async function machineOf(pc: Pc): Promise<Machine> {
  const { find } = await chipIndex();
  const [cpu, gpu] = [
    pc.cpu ? find("cpu", pc.cpu) : undefined,
    pc.gpu ? find("gpu", pc.gpu) : undefined,
  ];
  // Some chips are sold with two memory sizes. Then we ask instead of guessing.
  const chips = gpu
    ? (await rowsOf("gpus")).filter(
        (r) =>
          r.k === "chip" && (r.s === gpu.s || gpu.n.endsWith(String(r.v.chip))),
      )
    : [];
  const sizes = new Set(chips.map((r) => r.v.vram));
  const vram = pc.vram
    ? Number(pc.vram)
    : sizes.size === 1
      ? ([...sizes][0] as number)
      : undefined;
  return {
    ...(pc.cpu && {
      cpu: {
        name: cpu?.n ?? pc.cpu,
        ...(cpu && { bench: cpu.m }),
        maker: makerOf(pc.cpu),
      },
    }),
    ...(pc.gpu && {
      gpu: {
        name: gpu?.n ?? pc.gpu,
        ...(gpu && { bench: gpu.m }),
        ...(vram !== undefined && { vram }),
        maker: makerOf(gpu?.n ?? pc.gpu),
      },
    }),
    ...(!pc.gpu &&
      vram !== undefined && { gpu: { name: "Not entered", vram } }),
    ...(pc.ram && { ram: Number(pc.ram) }),
    ...(pc.disk && { disk: Number(pc.disk) }),
    ...(pc.os && { os: pc.os }),
  };
}
