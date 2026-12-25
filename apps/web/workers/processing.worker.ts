import { createWorkerTaskHandler } from "@utilora/worker-runtime";

type WorkerScope = {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  addEventListener(
    type: "message",
    listener: (event: { data: unknown }) => void,
  ): void;
};

const scope = globalThis as unknown as WorkerScope;

// Start loading the runtime and registry as soon as a warmed worker spawns.
const runtime = Promise.all([
  import("@utilora/tool-runtime"),
  import("@utilora/tool-registry"),
]);

createWorkerTaskHandler(scope, async (payload, context) => {
  const [{ execute }, { getTool }] = await runtime;
  const { toolId, input } = payload as {
    toolId: string;
    input: Record<string, unknown>;
  };
  if (!getTool(toolId))
    throw Object.assign(new Error("Tool unavailable in worker."), {
      code: "UNAVAILABLE",
    });
  const result = await execute(toolId, input, {
    environment: "browser",
    randomUUID: () => crypto.randomUUID(),
    signal: context.signal,
    onProgress: (value) => context.progress({ value }),
  });
  return result;
});
