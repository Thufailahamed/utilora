import {
  getTool,
  metadata,
  type Environment,
  type ExecutionFiles,
  type StoredFileHandle,
} from "@utilora/tool-registry";
import { execute, type Result } from "@utilora/tool-runtime";

export type InputBinding =
  | { kind: "literal"; value: unknown }
  | { kind: "input"; key: string }
  | { kind: "step"; stepId: string; path?: string };

export const literal = (value: unknown): InputBinding => ({
  kind: "literal",
  value,
});
export const fromInput = (key: string): InputBinding => ({
  kind: "input",
  key,
});
export const fromStep = (stepId: string, path = ""): InputBinding => ({
  kind: "step",
  stepId,
  path,
});

export type WorkflowCondition = {
  stepId: string;
  path?: string;
  equals?: unknown;
  notEquals?: unknown;
  exists?: boolean;
};

export type WorkflowStep = {
  id: string;
  toolId: string;
  inputs: Record<string, InputBinding>;
  when?: WorkflowCondition;
};

export type WorkflowInputDefinition = {
  required?: boolean;
  description?: string;
  defaultValue?: unknown;
};

export type WorkflowBudget = {
  maxSteps?: number;
  maxParallel?: number;
  maxDurationMs?: number;
  maxCredits?: number;
};

export type WorkflowPermissions = {
  allowedToolIds?: string[];
  allowedEnvironments?: Environment[];
  maxCreditCost?: number;
};

export type WorkflowDefinition = {
  id: string;
  name: string;
  description?: string;
  inputs?: Record<string, WorkflowInputDefinition>;
  steps: WorkflowStep[];
  outputs?: Record<string, InputBinding>;
  budget?: WorkflowBudget;
  permissions?: WorkflowPermissions;
};

export type StepState =
  "pending" | "running" | "completed" | "failed" | "skipped" | "cancelled";

export type StepResult = {
  stepId: string;
  toolId: string;
  state: StepState;
  executionId?: string;
  output?: unknown;
  error?: { code: string; message: string };
  durationMs: number;
  credits: number;
  attempts: number;
  skippedReason?: string;
};

export type WorkflowRunResult = {
  id: string;
  workflowId: string;
  state: "completed" | "failed" | "cancelled" | "timed-out";
  stepResults: Record<string, StepResult>;
  outputs: Record<string, unknown>;
  outputErrors: Record<string, string>;
  durationMs: number;
  completedSteps: number;
  failedSteps: number;
  skippedSteps: number;
  creditsUsed: number;
  partial: boolean;
  intermediateFileIds: string[];
  events: WorkflowEvent[];
};

export type WorkflowEvent =
  | { type: "workflow-start"; at: number }
  | { type: "step-state"; stepId: string; state: StepState; at: number }
  | { type: "step-progress"; stepId: string; value: number; at: number }
  | {
      type: "workflow-progress";
      completed: number;
      total: number;
      percent: number;
    }
  | { type: "workflow-end"; state: WorkflowRunResult["state"]; at: number };

export type WorkflowRunOptions = {
  environment: Environment;
  randomUUID: () => string;
  signal?: AbortSignal;
  inputs?: Record<string, unknown>;
  files?: ExecutionFiles & {
    cleanupExecutionFiles?: (fileIds: string[]) => Promise<void> | void;
  };
  permissions?: WorkflowPermissions;
  onStepState?: (stepId: string, state: StepState) => void;
  onStepProgress?: (stepId: string, value: number) => void;
  onProgress?: (progress: {
    completed: number;
    total: number;
    percent: number;
  }) => void;
  onEvent?: (event: WorkflowEvent) => void;
  runId?: string;
  maxParallel?: number;
  timeoutMs?: number;
};

const DEFAULT_MAX_STEPS = 32;
const DEFAULT_MAX_PARALLEL = 2;
const DEFAULT_MAX_DURATION_MS = 60_000;

function schemaProperties(schema: unknown): Set<string> {
  const properties = (schema as { properties?: Record<string, unknown> } | null)
    ?.properties;
  return new Set(properties ? Object.keys(properties) : []);
}

function outputPathExists(schema: unknown, path: string, depth = 0): boolean {
  if (!path || depth > 8) return true;
  const current = schema as {
    properties?: Record<string, unknown>;
    anyOf?: unknown[];
    oneOf?: unknown[];
    allOf?: unknown[];
  } | null;
  if (!current || typeof current !== "object") return true;
  for (const key of ["anyOf", "oneOf", "allOf"] as const) {
    const variants = current[key];
    if (Array.isArray(variants) && variants.length > 0)
      return variants.some((variant) =>
        outputPathExists(variant, path, depth + 1),
      );
  }
  const segments = path.split(".");
  let node: unknown = current;
  for (const segment of segments) {
    const props = (node as { properties?: Record<string, unknown> } | null)
      ?.properties;
    if (!props) return true; // Additional properties or opaque schema: allow at runtime.
    if (!(segment in props)) return false;
    node = props[segment];
  }
  return true;
}

export function stepDependencies(step: WorkflowStep): string[] {
  const deps = new Set<string>();
  for (const binding of Object.values(step.inputs)) {
    if (binding.kind === "step") deps.add(binding.stepId);
  }
  if (step.when) deps.add(step.when.stepId);
  deps.delete(step.id);
  return [...deps];
}

export type WorkflowValidation = {
  valid: boolean;
  errors: string[];
  order: string[];
  dependencies: Record<string, string[]>;
};

/**
 * Validate a workflow DAG: cycles, unknown tools, incompatible input/output
 * mappings, unknown bindings, permissions and budgets. No execution loops.
 */
export function validateWorkflow(
  definition: WorkflowDefinition,
  options: {
    environment?: Environment;
    permissions?: WorkflowPermissions;
    inputKeys?: string[];
  } = {},
): WorkflowValidation {
  const errors: string[] = [];
  const steps = definition.steps ?? [];
  const maxSteps = definition.budget?.maxSteps ?? DEFAULT_MAX_STEPS;
  if (!definition.id || !/^[a-z0-9][a-z0-9_-]{0,80}$/i.test(definition.id))
    errors.push("Workflow id is missing or invalid.");
  if (!definition.name?.trim()) errors.push("Workflow name is required.");
  if (steps.length === 0)
    errors.push("Workflow must contain at least one step.");
  if (steps.length > maxSteps)
    errors.push(`Workflow exceeds the ${maxSteps} step budget.`);
  if (
    definition.budget?.maxParallel !== undefined &&
    (definition.budget.maxParallel < 1 || definition.budget.maxParallel > 8)
  )
    errors.push("maxParallel must be between 1 and 8.");
  if (
    definition.budget?.maxDurationMs !== undefined &&
    definition.budget.maxDurationMs < 100
  )
    errors.push("maxDurationMs is too small.");
  if (
    definition.budget?.maxCredits !== undefined &&
    definition.budget.maxCredits < 0
  )
    errors.push("maxCredits must not be negative.");

  const stepMap = new Map<string, WorkflowStep>();
  for (const step of steps) {
    if (!step.id || !/^[a-zA-Z0-9_-]{1,64}$/.test(step.id))
      errors.push(`Invalid step id “${step.id}”.`);
    if (stepMap.has(step.id)) errors.push(`Duplicate step id “${step.id}”.`);
    stepMap.set(step.id, step);
  }

  const permissions: WorkflowPermissions = {
    ...definition.permissions,
    ...options.permissions,
  };
  const inputKeys = options.inputKeys ?? Object.keys(definition.inputs ?? {});
  const dependencies: Record<string, string[]> = {};

  for (const step of steps) {
    const tool = getTool(step.toolId);
    if (!tool) {
      errors.push(
        `Step “${step.id}” references unknown tool “${step.toolId}”.`,
      );
      dependencies[step.id] = stepDependencies(step);
      continue;
    }
    if (
      permissions.allowedToolIds &&
      !permissions.allowedToolIds.includes(tool.id)
    )
      errors.push(
        `Step “${step.id}” uses tool “${tool.id}” which is not permitted.`,
      );
    if (
      permissions.allowedEnvironments &&
      options.environment &&
      !permissions.allowedEnvironments.includes(options.environment)
    )
      errors.push(
        `Step “${step.id}” cannot run in the ${options.environment} environment.`,
      );
    if (!tool.environments.includes(options.environment ?? "browser"))
      errors.push(
        `Tool “${tool.id}” is unavailable in the ${options.environment ?? "browser"} environment.`,
      );
    if (
      permissions.maxCreditCost !== undefined &&
      tool.credits > permissions.maxCreditCost
    )
      errors.push(`Tool “${tool.id}” exceeds the permitted credit cost.`);
    const meta = metadata(tool);
    const inputProps = schemaProperties(meta.inputSchema);
    const outputSchema = meta.outputSchema;
    for (const [key, binding] of Object.entries(step.inputs)) {
      if (inputProps.size > 0 && !inputProps.has(key))
        errors.push(
          `Step “${step.id}” maps unknown input “${key}” for ${tool.id}.`,
        );
      if (
        binding.kind === "input" &&
        inputKeys.length > 0 &&
        !inputKeys.includes(binding.key)
      )
        errors.push(
          `Step “${step.id}” references undefined workflow input “${binding.key}”.`,
        );
      if (binding.kind === "step") {
        if (!stepMap.has(binding.stepId))
          errors.push(
            `Step “${step.id}” depends on unknown step “${binding.stepId}”.`,
          );
        else if (binding.stepId === step.id)
          errors.push(`Step “${step.id}” cannot depend on itself.`);
        else {
          const sourceTool = getTool(stepMap.get(binding.stepId)!.toolId);
          if (
            sourceTool &&
            binding.path &&
            !outputPathExists(metadata(sourceTool).outputSchema, binding.path)
          )
            errors.push(
              `Step “${step.id}” input “${key}” references missing output “${binding.path}” from “${binding.stepId}”.`,
            );
        }
      }
    }
    if (step.when) {
      if (!stepMap.has(step.when.stepId))
        errors.push(
          `Step “${step.id}” condition references unknown step “${step.when.stepId}”.`,
        );
      else if (step.when.stepId === step.id)
        errors.push(`Step “${step.id}” condition cannot reference itself.`);
      else {
        const sourceTool = getTool(stepMap.get(step.when.stepId)!.toolId);
        if (
          sourceTool &&
          step.when.path &&
          !outputPathExists(metadata(sourceTool).outputSchema, step.when.path)
        )
          errors.push(
            `Step “${step.id}” condition references missing output path.`,
          );
      }
    }
    void outputSchema;
    dependencies[step.id] = stepDependencies(step);
  }

  // Cycle detection + topological order (Kahn).
  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const step of steps) {
    inDegree.set(step.id, 0);
    dependents.set(step.id, []);
  }
  for (const step of steps) {
    for (const dep of dependencies[step.id] ?? []) {
      if (!stepMap.has(dep)) continue;
      inDegree.set(step.id, (inDegree.get(step.id) ?? 0) + 1);
      dependents.get(dep)!.push(step.id);
    }
  }
  const queue = [...inDegree.entries()]
    .filter(([, degree]) => degree === 0)
    .map(([id]) => id);
  const order: string[] = [];
  while (queue.length) {
    const id = queue.shift()!;
    order.push(id);
    for (const dependent of dependents.get(id) ?? []) {
      const next = (inDegree.get(dependent) ?? 0) - 1;
      inDegree.set(dependent, next);
      if (next === 0) queue.push(dependent);
    }
  }
  if (order.length !== steps.length)
    errors.push("Workflow contains a circular dependency.");

  for (const [name, binding] of Object.entries(definition.outputs ?? {})) {
    if (binding.kind === "step") {
      if (!stepMap.has(binding.stepId))
        errors.push(
          `Workflow output “${name}” references unknown step “${binding.stepId}”.`,
        );
      else {
        const sourceTool = getTool(stepMap.get(binding.stepId)!.toolId);
        if (
          sourceTool &&
          binding.path &&
          !outputPathExists(metadata(sourceTool).outputSchema, binding.path)
        )
          errors.push(
            `Workflow output “${name}” references missing path “${binding.path}”.`,
          );
      }
    } else if (
      binding.kind === "input" &&
      inputKeys.length > 0 &&
      !inputKeys.includes(binding.key)
    )
      errors.push(
        `Workflow output “${name}” references undefined input “${binding.key}”.`,
      );
  }
  return { valid: errors.length === 0, errors, order, dependencies };
}

function getPath(value: unknown, path?: string): unknown {
  if (!path) return value;
  let current: unknown = value;
  for (const segment of path.split(".")) {
    if (current === null || typeof current !== "object") return undefined;
    if (Array.isArray(current)) {
      const index = Number(segment);
      if (!Number.isInteger(index)) return undefined;
      current = current[index];
    } else {
      current = (current as Record<string, unknown>)[segment];
    }
  }
  return current;
}

function deepEqual(a: unknown, b: unknown) {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b) return false;
  if (typeof a !== "object" || a === null || b === null) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

function evaluateCondition(
  condition: WorkflowCondition,
  stepResults: Record<string, StepResult>,
): boolean {
  const source = stepResults[condition.stepId];
  if (!source || source.state !== "completed") return false;
  const value = getPath(source.output, condition.path);
  if (condition.exists !== undefined) {
    const exists = value !== undefined && value !== null;
    return condition.exists ? exists : !exists;
  }
  if ("equals" in condition) return deepEqual(value, condition.equals);
  if ("notEquals" in condition) return !deepEqual(value, condition.notEquals);
  return Boolean(value);
}

function resolveBinding(
  binding: InputBinding,
  runInputs: Record<string, unknown>,
  stepResults: Record<string, StepResult>,
): { ok: true; value: unknown } | { ok: false; code: string; message: string } {
  if (binding.kind === "literal") return { ok: true, value: binding.value };
  if (binding.kind === "input") {
    if (!(binding.key in runInputs))
      return {
        ok: false,
        code: "MISSING_INPUT",
        message: `Missing workflow input “${binding.key}”.`,
      };
    return { ok: true, value: runInputs[binding.key] };
  }
  const source = stepResults[binding.stepId];
  if (!source || source.state !== "completed")
    return {
      ok: false,
      code: "DEPENDENCY_FAILED",
      message: `Step “${binding.stepId}” did not complete.`,
    };
  const value = getPath(source.output, binding.path);
  if (value === undefined)
    return {
      ok: false,
      code: "INCOMPATIBLE_MAPPING",
      message: `Step “${binding.stepId}” has no output at “${binding.path ?? ""}”.`,
    };
  return { ok: true, value };
}

function collectFileIds(value: unknown, output: Set<string>, depth = 0) {
  if (depth > 12 || value === null || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) collectFileIds(item, output, depth + 1);
    return;
  }
  const record = value as Record<string, unknown>;
  for (const [key, item] of Object.entries(record)) {
    if (
      (key === "fileId" || key === "outputFileId") &&
      typeof item === "string"
    )
      output.add(item);
    else collectFileIds(item, output, depth + 1);
  }
}

/**
 * Execute a validated, acyclic workflow with dependency-aware controlled
 * parallelism, conditions, permissions, budget caps, partial results, real
 * progress events and cleanup of intermediate temporary files.
 */
export async function runWorkflow(
  definition: WorkflowDefinition,
  options: WorkflowRunOptions,
): Promise<WorkflowRunResult> {
  const start = performance.now();
  const runId = options.runId ?? options.randomUUID();
  const events: WorkflowEvent[] = [];
  const emit = (event: WorkflowEvent) => {
    events.push(event);
    options.onEvent?.(event);
  };
  const runInputs: Record<string, unknown> = {};
  for (const [key, input] of Object.entries(definition.inputs ?? {})) {
    if (key in (options.inputs ?? {})) runInputs[key] = options.inputs![key];
    else if ("defaultValue" in input) runInputs[key] = input.defaultValue;
    else if (input.required) runInputs[key] = undefined;
  }
  for (const [key, value] of Object.entries(options.inputs ?? {}))
    runInputs[key] = value;

  const inputKeys = Object.keys(definition.inputs ?? {});
  const validation = validateWorkflow(definition, {
    environment: options.environment,
    permissions: options.permissions,
    inputKeys: inputKeys.length ? inputKeys : undefined,
  });
  const stepResults: Record<string, StepResult> = {};
  for (const step of definition.steps ?? [])
    stepResults[step.id] = {
      stepId: step.id,
      toolId: step.toolId,
      state: "pending",
      durationMs: 0,
      credits: 0,
      attempts: 0,
    };
  const failWorkflow = (
    state: WorkflowRunResult["state"],
    errors: { code: string; message: string }[],
  ): WorkflowRunResult => {
    emit({ type: "workflow-end", state, at: Date.now() });
    return {
      id: runId,
      workflowId: definition.id,
      state,
      stepResults,
      outputs: {},
      outputErrors: Object.fromEntries(
        errors.map((error, index) => [
          `error_${index}`,
          `${error.code}: ${error.message}`,
        ]),
      ),
      durationMs: Math.max(0, Math.round(performance.now() - start)),
      completedSteps: 0,
      failedSteps: 0,
      skippedSteps: 0,
      creditsUsed: 0,
      partial: false,
      intermediateFileIds: [],
      events,
    };
  };
  if (!validation.valid)
    return failWorkflow(
      "failed",
      validation.errors.map((message) => ({
        code: "INVALID_WORKFLOW",
        message,
      })),
    );
  for (const [key, input] of Object.entries(definition.inputs ?? {})) {
    if (input.required && runInputs[key] === undefined)
      return failWorkflow("failed", [
        {
          code: "MISSING_INPUT",
          message: `Workflow input “${key}” is required.`,
        },
      ]);
  }
  emit({ type: "workflow-start", at: Date.now() });

  const dependencies = validation.dependencies;
  const stepMap = new Map(definition.steps.map((step) => [step.id, step]));
  const budget = definition.budget ?? {};
  const maxParallel = Math.max(
    1,
    Math.min(
      8,
      options.maxParallel ?? budget.maxParallel ?? DEFAULT_MAX_PARALLEL,
    ),
  );
  const maxDurationMs =
    options.timeoutMs ?? budget.maxDurationMs ?? DEFAULT_MAX_DURATION_MS;
  const maxCredits = budget.maxCredits ?? Number.POSITIVE_INFINITY;

  const controllers = new Map<string, AbortController>();
  let timedOut = false;
  let cancelled = options.signal?.aborted ?? false;
  const abortAll = () => {
    for (const controller of controllers.values())
      controller.abort("cancelled");
  };
  const onExternalAbort = () => {
    cancelled = true;
    abortAll();
  };
  options.signal?.addEventListener("abort", onExternalAbort, { once: true });
  const budgetTimer = setTimeout(() => {
    timedOut = true;
    abortAll();
  }, maxDurationMs);
  const unref = (budgetTimer as { unref?: () => void }).unref;
  if (typeof unref === "function") unref.call(budgetTimer);

  let creditsUsed = 0;
  const total = definition.steps.length;
  const completedCount = () =>
    Object.values(stepResults).filter((step) =>
      ["completed", "failed", "skipped", "cancelled"].includes(step.state),
    ).length;
  const emitProgress = () => {
    const completed = completedCount();
    const percent = total === 0 ? 100 : (completed / total) * 100;
    emit({ type: "workflow-progress", completed, total, percent });
    options.onProgress?.({ completed, total, percent });
  };
  const setStepState = (step: StepResult, state: StepState) => {
    step.state = state;
    options.onStepState?.(step.stepId, state);
    emit({ type: "step-state", stepId: step.stepId, state, at: Date.now() });
  };
  emitProgress();

  const inFlight = new Map<string, Promise<void>>();
  const pending = new Set(Object.keys(stepResults));

  const launchStep = (stepId: string) => {
    const step = stepMap.get(stepId)!;
    const result = stepResults[stepId]!;
    const tool = getTool(step.toolId)!;
    const controller = new AbortController();
    controllers.set(stepId, controller);
    const startedStep = performance.now();

    const executeStep = async () => {
      setStepState(result, "running");
      // Credits are reserved before execution and never reclaimed for attempts.
      if (creditsUsed + tool.credits > maxCredits) {
        result.state = "failed";
        result.error = {
          code: "BUDGET_EXCEEDED",
          message: "Workflow credit budget would be exceeded by this step.",
        };
        result.durationMs = Math.round(performance.now() - startedStep);
        options.onStepState?.(stepId, result.state);
        emit({
          type: "step-state",
          stepId,
          state: result.state,
          at: Date.now(),
        });
        controllers.delete(stepId);
        emitProgress();
        return;
      }
      creditsUsed += tool.credits;
      result.credits = tool.credits;
      const resolvedInputs: Record<string, unknown> = {};
      for (const [key, binding] of Object.entries(step.inputs)) {
        const resolved = resolveBinding(binding, runInputs, stepResults);
        if (!resolved.ok) {
          result.state = "failed";
          result.error = { code: resolved.code, message: resolved.message };
          result.durationMs = Math.round(performance.now() - startedStep);
          options.onStepState?.(stepId, result.state);
          emit({
            type: "step-state",
            stepId,
            state: result.state,
            at: Date.now(),
          });
          controllers.delete(stepId);
          emitProgress();
          return;
        }
        resolvedInputs[key] = resolved.value;
      }
      let outcome: Result;
      try {
        outcome = await execute(tool.id, resolvedInputs, {
          environment: options.environment,
          randomUUID: options.randomUUID,
          signal: controller.signal,
          files: options.files,
          onProgress: (value) => {
            options.onStepProgress?.(stepId, value);
            emit({ type: "step-progress", stepId, value, at: Date.now() });
          },
        });
      } catch {
        outcome = {
          id: options.randomUUID(),
          toolId: tool.id,
          state: "failed",
          error: {
            code: "EXECUTION_FAILED",
            message: "Step execution failed.",
          },
          durationMs: Math.round(performance.now() - startedStep),
          startedAt: Date.now(),
          finishedAt: Date.now(),
          attempts: 1,
          progressReported: false,
        };
      }
      result.executionId = outcome.id;
      result.attempts = outcome.attempts;
      result.durationMs = Math.max(
        0,
        Math.round(performance.now() - startedStep),
      );
      if (outcome.state === "completed") {
        result.state = "completed";
        result.output = outcome.output;
      } else {
        result.state =
          outcome.state === "cancelled" || outcome.state === "interrupted"
            ? "cancelled"
            : "failed";
        result.error = {
          code: outcome.error.code,
          message: outcome.error.message,
        };
      }
      options.onStepState?.(stepId, result.state);
      emit({ type: "step-state", stepId, state: result.state, at: Date.now() });
      controllers.delete(stepId);
      emitProgress();
    };
    const promise = executeStep().finally(() => {
      inFlight.delete(stepId);
    });
    inFlight.set(stepId, promise);
  };

  while (pending.size > 0 || inFlight.size > 0) {
    if (options.signal?.aborted) cancelled = true;
    let scheduled = false;
    if (!cancelled) {
      for (const stepId of [...pending]) {
        if (inFlight.size >= maxParallel) break;
        if (stepResults[stepId]!.state !== "pending") continue;
        const deps = dependencies[stepId] ?? [];
        if (!deps.every((dep) => !pending.has(dep) && !inFlight.has(dep)))
          continue;
        pending.delete(stepId);
        const step = stepMap.get(stepId)!;
        const result = stepResults[stepId]!;
        const blockedDep = deps.find(
          (dep) => stepResults[dep]!.state !== "completed",
        );
        if (blockedDep) {
          setStepState(result, "skipped");
          result.skippedReason = `Dependency “${blockedDep}” did not complete.`;
          emitProgress();
          scheduled = true;
          continue;
        }
        if (step.when && !evaluateCondition(step.when, stepResults)) {
          setStepState(result, "skipped");
          result.skippedReason = "Condition was not met.";
          emitProgress();
          scheduled = true;
          continue;
        }
        launchStep(stepId);
        scheduled = true;
      }
    } else {
      for (const stepId of [...pending]) {
        pending.delete(stepId);
        setStepState(stepResults[stepId]!, "cancelled");
        emitProgress();
      }
    }
    if (inFlight.size > 0) {
      await Promise.race([...inFlight.values()]);
      continue;
    }
    if (!scheduled) {
      // Any remaining pending steps are blocked by unresolved graph state.
      for (const stepId of [...pending]) {
        pending.delete(stepId);
        const result = stepResults[stepId]!;
        setStepState(result, "skipped");
        result.skippedReason = "Unresolved dependencies.";
        emitProgress();
      }
      break;
    }
    if (pending.size === 0) break;
  }

  clearTimeout(budgetTimer);
  options.signal?.removeEventListener("abort", onExternalAbort);

  const outputs: Record<string, unknown> = {};
  const outputErrors: Record<string, string> = {};
  for (const [name, binding] of Object.entries(definition.outputs ?? {})) {
    const resolved = resolveBinding(binding, runInputs, stepResults);
    if (resolved.ok) outputs[name] = resolved.value;
    else outputErrors[name] = `${resolved.code}: ${resolved.message}`;
  }

  const finalValues = Object.values(stepResults);
  const completedSteps = finalValues.filter(
    (step) => step.state === "completed",
  ).length;
  const failedSteps = finalValues.filter(
    (step) => step.state === "failed",
  ).length;
  const skippedSteps = finalValues.filter(
    (step) => step.state === "skipped",
  ).length;
  const cancelledSteps = finalValues.filter(
    (step) => step.state === "cancelled",
  ).length;
  let state: WorkflowRunResult["state"];
  if (cancelled) state = "cancelled";
  else if (timedOut) state = "timed-out";
  else if (
    failedSteps > 0 ||
    cancelledSteps > 0 ||
    Object.keys(outputErrors).length > 0
  )
    state = "failed";
  else state = "completed";

  // Release temporary files produced by intermediate steps that are not part
  // of the workflow's final outputs.
  const finalFileIds = new Set<string>();
  collectFileIds(outputs, finalFileIds);
  const allFileIds = new Set<string>();
  for (const step of finalValues) collectFileIds(step.output, allFileIds);
  const intermediateFileIds = [...allFileIds].filter(
    (id) => !finalFileIds.has(id),
  );
  if (intermediateFileIds.length && options.files?.cleanupExecutionFiles) {
    try {
      await options.files.cleanupExecutionFiles(intermediateFileIds);
    } catch {
      // Cleanup failure must not turn a completed workflow into a failure.
    }
  }

  emit({ type: "workflow-end", state, at: Date.now() });
  return {
    id: runId,
    workflowId: definition.id,
    state,
    stepResults,
    outputs,
    outputErrors,
    durationMs: Math.max(0, Math.round(performance.now() - start)),
    completedSteps,
    failedSteps,
    skippedSteps,
    creditsUsed,
    partial:
      completedSteps > 0 &&
      (failedSteps > 0 || cancelledSteps > 0 || skippedSteps > 0),
    intermediateFileIds,
    events,
  };
}

/* Backward-compatible reference helper (Phase 0/1 API). */

export async function formattedJsonChecksum(
  text: string,
  options: {
    environment: Environment;
    randomUUID: () => string;
    signal?: AbortSignal;
  },
) {
  const formatted = await execute(
    "json_formatter",
    { text, mode: "format" },
    options,
  );
  if (formatted.state !== "completed") return formatted;
  const result = (formatted.output as { result: string }).result;
  const hash = await execute("sha256_checksum", { text: result }, options);
  if (hash.state !== "completed") return hash;
  return {
    state: "completed" as const,
    formatted: result,
    checksum: (hash.output as { result: string }).result,
  };
}

/* Reference workflows using genuinely implemented operations. */

export const jsonChecksumWorkflow: WorkflowDefinition = {
  id: "json-checksum",
  name: "JSON format & SHA-256 checksum",
  description:
    "Validate and format JSON, then compute a SHA-256 checksum of the formatted text.",
  inputs: { text: { required: true, description: "JSON text" } },
  steps: [
    {
      id: "format",
      toolId: "json_formatter",
      inputs: {
        text: fromInput("text"),
        mode: literal("format"),
      },
    },
    {
      id: "checksum",
      toolId: "sha256_checksum",
      inputs: {
        text: fromStep("format", "result"),
      },
    },
  ],
  outputs: {
    formatted: fromStep("format", "result"),
    checksum: fromStep("checksum", "result"),
  },
  budget: { maxSteps: 2, maxParallel: 1, maxDurationMs: 10_000 },
  permissions: { allowedToolIds: ["json_formatter", "sha256_checksum"] },
};

export const textBase64ChecksumWorkflow: WorkflowDefinition = {
  id: "text-base64-checksum",
  name: "Text → Base64 → SHA-256",
  description:
    "Encode text as Base64, then compute a SHA-256 checksum of the encoded value.",
  inputs: {
    text: { required: true, description: "Text to encode and hash" },
  },
  steps: [
    {
      id: "encode",
      toolId: "base64_converter",
      inputs: { text: fromInput("text"), mode: literal("encode") },
    },
    {
      id: "hash",
      toolId: "sha256_checksum",
      inputs: { text: fromStep("encode", "result") },
    },
  ],
  outputs: {
    base64: fromStep("encode", "result"),
    sha256: fromStep("hash", "result"),
  },
  budget: { maxSteps: 2, maxParallel: 1, maxDurationMs: 10_000 },
  permissions: { allowedToolIds: ["base64_converter", "sha256_checksum"] },
};

export const mockJsonCsvWorkflow: WorkflowDefinition = {
  id: "mock-json-to-csv",
  name: "Mock dataset → JSON → CSV",
  description:
    "Generate a reproducible synthetic dataset, format the JSON, then convert it to CSV with formula protection.",
  inputs: {
    schema: {
      defaultValue: "id:integer(1,999), name:name, email:email, active:boolean",
      description: "Field schema as name:type pairs",
    },
    count: { defaultValue: 8, description: "Number of records" },
    seed: { defaultValue: "utilora", description: "Reproducibility seed" },
  },
  steps: [
    {
      id: "mock",
      toolId: "generator_data",
      inputs: {
        capability: literal("mock_json"),
        schema: fromInput("schema"),
        count: fromInput("count"),
        seed: fromInput("seed"),
      },
    },
    {
      id: "format",
      toolId: "json_formatter",
      inputs: { text: fromStep("mock", "output"), mode: literal("format") },
    },
    {
      id: "csv",
      toolId: "json_to_csv",
      inputs: { text: fromStep("format", "result") },
    },
  ],
  outputs: {
    json: fromStep("format", "result"),
    csv: fromStep("csv", "csv"),
    rows: fromStep("csv", "rowCount"),
  },
  budget: { maxSteps: 3, maxParallel: 1, maxDurationMs: 20_000 },
  permissions: {
    allowedToolIds: ["generator_data", "json_formatter", "json_to_csv"],
  },
};

export const GENERATOR_WORKFLOWS: WorkflowDefinition[] = [
  textBase64ChecksumWorkflow,
  mockJsonCsvWorkflow,
];

export const imageOptimizeWorkflow: WorkflowDefinition = {
  id: "image-optimize",
  name: "Image resize, compress & export",
  description:
    "Resize an image, compress it and export the result as a file reference.",
  inputs: {
    fileId: {
      required: true,
      description: "Temporary file reference for the source image",
    },
    width: { defaultValue: 1280, description: "Target width in pixels" },
    quality: { defaultValue: 78, description: "Output quality 1-100" },
    format: { defaultValue: "jpeg", description: "png, jpeg or webp" },
  },
  steps: [
    {
      id: "resize",
      toolId: "image_resizer",
      inputs: {
        fileId: fromInput("fileId"),
        width: fromInput("width"),
        height: literal(0),
        scale: literal(0),
        fit: literal("contain"),
      },
    },
    {
      id: "compress",
      toolId: "image_compressor",
      inputs: {
        fileId: fromStep("resize", "fileId"),
        format: fromInput("format"),
        quality: fromInput("quality"),
      },
    },
  ],
  outputs: {
    fileId: fromStep("compress", "fileId"),
    filename: fromStep("compress", "filename"),
    originalSize: fromStep("resize", "originalSize"),
    resultSize: fromStep("compress", "size"),
  },
  budget: { maxSteps: 2, maxParallel: 1, maxDurationMs: 30_000 },
  permissions: {
    allowedToolIds: ["image_resizer", "image_compressor"],
    allowedEnvironments: ["browser", "node", "worker"],
  },
};

export const pdfExtractRotateWorkflow: WorkflowDefinition = {
  id: "pdf-extract-rotate",
  name: "PDF page extract, rotate & export",
  description:
    "Extract selected pages from a PDF, rotate them and export the new document.",
  inputs: {
    fileId: {
      required: true,
      description: "Temporary file reference for the source PDF",
    },
    pages: {
      defaultValue: "1",
      description: "Pages to extract, for example 1,3-5",
    },
    degrees: { defaultValue: "90", description: "Rotation: 90, 180 or 270" },
  },
  steps: [
    {
      id: "extract",
      toolId: "pdf_page_extractor",
      inputs: {
        fileId: fromInput("fileId"),
        pages: fromInput("pages"),
      },
    },
    {
      id: "rotate",
      toolId: "pdf_page_rotator",
      inputs: {
        fileId: fromStep("extract", "fileId"),
        pages: literal("all"),
        degrees: fromInput("degrees"),
      },
    },
  ],
  outputs: {
    fileId: fromStep("rotate", "fileId"),
    filename: fromStep("rotate", "filename"),
    pageCount: fromStep("rotate", "pageCount"),
    originalSize: fromStep("extract", "originalSize"),
    resultSize: fromStep("rotate", "size"),
  },
  budget: { maxSteps: 2, maxParallel: 1, maxDurationMs: 30_000 },
  permissions: {
    allowedToolIds: ["pdf_page_extractor", "pdf_page_rotator"],
    allowedEnvironments: ["browser", "node", "worker"],
  },
};

/* -------------------------------------------------------------------------- */
/* Phase 3 PDF workflows                                                      */
/* -------------------------------------------------------------------------- */

export const pdfDocumentOptimizationWorkflow: WorkflowDefinition = {
  id: "pdf-document-optimization",
  name: "PDF document optimization",
  description:
    "Merge PDF files, compress the combined document with image optimization and export the final file reference.",
  inputs: {
    files: {
      required: true,
      description:
        "Array of PDF file entries [{ name, fileId }] to merge (at least two)",
    },
    preset: { defaultValue: "balanced", description: "Compression preset" },
  },
  steps: [
    {
      id: "merge",
      toolId: "pdf_merge",
      inputs: { files: fromInput("files") },
    },
    {
      id: "compress",
      toolId: "pdf_compress",
      inputs: {
        fileId: fromStep("merge", "fileId"),
        preset: fromInput("preset"),
        quality: literal(75),
        maxDimension: literal(2000),
        stripMetadata: literal("no"),
        rasterize: literal("no"),
        dpi: literal(120),
      },
    },
  ],
  outputs: {
    fileId: fromStep("compress", "fileId"),
    filename: fromStep("compress", "filename"),
    pageCount: fromStep("compress", "pageCount"),
    originalSize: fromStep("merge", "originalSize"),
    resultSize: fromStep("compress", "size"),
  },
  budget: { maxSteps: 2, maxParallel: 1, maxDurationMs: 60_000 },
  permissions: {
    allowedToolIds: ["pdf_merge", "pdf_compress"],
    allowedEnvironments: ["browser", "node", "worker"],
  },
};

export const pdfDocumentPreparationWorkflow: WorkflowDefinition = {
  id: "pdf-document-preparation",
  name: "PDF document preparation",
  description:
    "Organize pages with a plan, add page numbers and apply a text watermark before exporting.",
  inputs: {
    fileId: {
      required: true,
      description: "Temporary file reference for the PDF",
    },
    plan: {
      required: true,
      description:
        "Organizer page plan JSON array of { source?, page, rotation? }",
    },
    watermarkText: {
      defaultValue: "CONFIDENTIAL",
      description: "Watermark text",
    },
  },
  steps: [
    {
      id: "organize",
      toolId: "pdf_organize",
      inputs: {
        fileId: fromInput("fileId"),
        plan: fromInput("plan"),
      },
    },
    {
      id: "numbers",
      toolId: "pdf_add_page_numbers",
      inputs: {
        fileId: fromStep("organize", "fileId"),
        pages: literal("all"),
        start: literal(1),
        format: literal("number-of-total"),
        prefix: literal(""),
        suffix: literal(""),
        position: literal("bottom-center"),
        font: literal("helvetica"),
        fontSize: literal(11),
        color: literal("#374151"),
        margin: literal(28),
      },
    },
    {
      id: "watermark",
      toolId: "pdf_add_watermark",
      inputs: {
        fileId: fromStep("numbers", "fileId"),
        watermarkType: literal("text"),
        text: fromInput("watermarkText"),
        imageDataUrl: literal(""),
        opacity: literal(0.18),
        rotation: literal(45),
        fontSize: literal(52),
        font: literal("helvetica-bold"),
        color: literal("#6b7280"),
        position: literal("center"),
        scale: literal(0.35),
        pages: literal("all"),
        placement: literal("foreground"),
        margin: literal(36),
      },
    },
  ],
  outputs: {
    fileId: fromStep("watermark", "fileId"),
    filename: fromStep("watermark", "filename"),
    pageCount: fromStep("watermark", "pageCount"),
    numberedPages: fromStep("numbers", "totalNumbered"),
  },
  budget: { maxSteps: 3, maxParallel: 1, maxDurationMs: 60_000 },
  permissions: {
    allowedToolIds: [
      "pdf_organize",
      "pdf_add_page_numbers",
      "pdf_add_watermark",
    ],
    allowedEnvironments: ["browser", "node", "worker"],
  },
};

export const pdfImageDocumentWorkflow: WorkflowDefinition = {
  id: "pdf-image-document",
  name: "PDF from image document",
  description:
    "Combine images into a PDF, resize pages to a consistent size and compress the result.",
  inputs: {
    files: {
      required: true,
      description:
        "Array of image file entries [{ name, fileId }] in page order",
    },
  },
  steps: [
    {
      id: "images",
      toolId: "pdf_images_to_pdf",
      inputs: {
        files: fromInput("files"),
        pageSize: literal("a4"),
        width: literal(0),
        height: literal(0),
        orientation: literal("auto"),
        margin: literal(24),
        fit: literal("contain"),
        align: literal("center"),
        quality: literal(85),
        background: literal("#ffffff"),
        imagesPerPage: literal(1),
      },
    },
    {
      id: "resize",
      toolId: "pdf_resize",
      inputs: {
        fileId: fromStep("images", "fileId"),
        pages: literal("all"),
        size: literal("a4"),
        width: literal(0),
        height: literal(0),
        orientation: literal("portrait"),
        mode: literal("scale"),
        margins: literal(0),
      },
    },
    {
      id: "compress",
      toolId: "pdf_compress",
      inputs: {
        fileId: fromStep("resize", "fileId"),
        preset: literal("balanced"),
        quality: literal(75),
        maxDimension: literal(2000),
        stripMetadata: literal("no"),
        rasterize: literal("no"),
        dpi: literal(120),
      },
    },
  ],
  outputs: {
    fileId: fromStep("compress", "fileId"),
    filename: fromStep("compress", "filename"),
    pageCount: fromStep("compress", "pageCount"),
    resultSize: fromStep("compress", "size"),
  },
  budget: { maxSteps: 3, maxParallel: 1, maxDurationMs: 90_000 },
  permissions: {
    allowedToolIds: ["pdf_images_to_pdf", "pdf_resize", "pdf_compress"],
    allowedEnvironments: ["browser", "node"],
  },
};

export const pdfScannedDocumentWorkflow: WorkflowDefinition = {
  id: "pdf-scanned-document",
  name: "Scanned PDF OCR and text export",
  description:
    "Run local OCR on a scanned PDF, create a searchable PDF, then extract the searchable text.",
  inputs: {
    fileId: {
      required: true,
      description: "Temporary file reference for the scanned PDF",
    },
    pages: {
      defaultValue: "1",
      description: "Pages to OCR, for example 1, 2-3",
    },
  },
  steps: [
    {
      id: "ocr",
      toolId: "pdf_ocr",
      inputs: {
        fileId: fromInput("fileId"),
        pages: fromInput("pages"),
        language: literal("eng"),
        output: literal("searchable-pdf"),
        dpi: literal(200),
        preprocess: literal("grayscale"),
      },
    },
    {
      id: "text",
      toolId: "pdf_to_text",
      inputs: {
        fileId: fromStep("ocr", "fileId"),
        pages: literal("all"),
        separator: literal("markers"),
      },
    },
  ],
  outputs: {
    fileId: fromStep("ocr", "fileId"),
    filename: fromStep("ocr", "filename"),
    text: fromStep("text", "text"),
    pageCount: fromStep("text", "pageCount"),
    ocrConfidence: fromStep("ocr", "averageConfidence"),
  },
  budget: { maxSteps: 2, maxParallel: 1, maxDurationMs: 120_000 },
  permissions: {
    allowedToolIds: ["pdf_ocr", "pdf_to_text"],
    allowedEnvironments: ["browser", "node"],
  },
};

export const pdfSecurePreparationWorkflow: WorkflowDefinition = {
  id: "pdf-secure-preparation",
  name: "Secure PDF preparation",
  description:
    "Permanently redact selected regions, clear PDF Info metadata and protect the final document with AES-256 encryption.",
  inputs: {
    fileId: {
      required: true,
      description: "Temporary file reference for the source PDF",
    },
    regions: {
      required: true,
      description:
        "Redaction regions JSON array of { page, x, y, width, height }",
    },
    userPassword: {
      required: true,
      description: "Password required to open the protected PDF",
    },
    ownerPassword: {
      required: true,
      description: "Owner password with full access",
    },
  },
  steps: [
    {
      id: "redact",
      toolId: "pdf_redact",
      inputs: {
        fileId: fromInput("fileId"),
        regions: fromInput("regions"),
        dpi: literal(120),
        format: literal("png"),
      },
    },
    {
      id: "metadata",
      toolId: "pdf_edit_metadata",
      inputs: {
        fileId: fromStep("redact", "fileId"),
        removeAll: literal("yes"),
      },
    },
    {
      id: "protect",
      toolId: "pdf_protect",
      inputs: {
        fileId: fromStep("metadata", "fileId"),
        userPassword: fromInput("userPassword"),
        ownerPassword: fromInput("ownerPassword"),
        algorithm: literal("AES-256"),
        printing: literal("highResolution"),
        allowCopying: literal("no"),
        allowModifying: literal("no"),
        allowAnnotating: literal("no"),
        allowFillingForms: literal("yes"),
        allowAccessibility: literal("yes"),
        allowAssembly: literal("no"),
      },
    },
  ],
  outputs: {
    fileId: fromStep("protect", "fileId"),
    filename: fromStep("protect", "filename"),
    algorithm: fromStep("protect", "algorithm"),
    redactedPages: fromStep("redact", "redactedPages"),
  },
  budget: { maxSteps: 3, maxParallel: 1, maxDurationMs: 120_000 },
  permissions: {
    allowedToolIds: ["pdf_redact", "pdf_edit_metadata", "pdf_protect"],
    allowedEnvironments: ["browser", "node"],
  },
};

export const PDF_WORKFLOWS: WorkflowDefinition[] = [
  pdfDocumentOptimizationWorkflow,
  pdfDocumentPreparationWorkflow,
  pdfImageDocumentWorkflow,
  pdfScannedDocumentWorkflow,
  pdfSecurePreparationWorkflow,
];

export const imageWebsiteOptimizationWorkflow: WorkflowDefinition = {
  id: "image-website-optimization",
  name: "Website image optimization",
  description:
    "Resize an image to web dimensions, convert to WebP/AVIF/JPEG, compress it and strip metadata.",
  inputs: {
    fileId: {
      required: true,
      description: "Temporary file reference for the source image",
    },
    maxWidth: {
      defaultValue: 1920,
      description: "Target maximum width in pixels",
    },
    format: { defaultValue: "webp", description: "webp, avif or jpeg" },
    quality: { defaultValue: 78, description: "Output quality 1-100" },
  },
  steps: [
    {
      id: "resize",
      toolId: "image_resizer",
      inputs: {
        fileId: fromInput("fileId"),
        width: fromInput("maxWidth"),
        height: literal(0),
        scale: literal(0),
        fit: literal("stretch"),
        format: literal("auto"),
        quality: literal(92),
        background: literal("#ffffff"),
      },
    },
    {
      id: "convert",
      toolId: "image_converter",
      inputs: {
        fileId: fromStep("resize", "fileId"),
        format: fromInput("format"),
        quality: literal(88),
        background: literal("#ffffff"),
      },
    },
    {
      id: "compress",
      toolId: "image_compressor",
      inputs: {
        fileId: fromStep("convert", "fileId"),
        format: fromInput("format"),
        quality: fromInput("quality"),
        lossless: literal(false),
        progressive: literal(false),
        maxWidth: literal(0),
        maxHeight: literal(0),
        background: literal("#ffffff"),
        keepOriginalIfSmaller: literal(true),
      },
    },
    {
      id: "strip",
      toolId: "image_remove_metadata",
      inputs: {
        fileId: fromStep("compress", "fileId"),
        keepColorProfile: literal(false),
        reencode: literal(false),
        quality: literal(92),
      },
    },
  ],
  outputs: {
    fileId: fromStep("strip", "fileId"),
    filename: fromStep("strip", "filename"),
    format: fromStep("strip", "format"),
    originalSize: fromStep("resize", "originalSize"),
    resultSize: fromStep("strip", "size"),
  },
  budget: { maxSteps: 4, maxParallel: 1, maxDurationMs: 90_000, maxCredits: 4 },
  permissions: {
    allowedToolIds: [
      "image_resizer",
      "image_converter",
      "image_compressor",
      "image_remove_metadata",
    ],
    allowedEnvironments: ["browser", "node"],
  },
};

export const imageEcommerceWorkflow: WorkflowDefinition = {
  id: "image-ecommerce-product",
  name: "E-commerce product images",
  description:
    "Remove a uniform background, replace it with a solid color, resize and compress a product image.",
  inputs: {
    fileId: {
      required: true,
      description: "Temporary file reference for the product image",
    },
    backgroundColor: {
      defaultValue: "#ffffff",
      description: "Solid background hex color",
    },
    width: { defaultValue: 1200, description: "Target width in pixels" },
    tolerance: {
      defaultValue: 36,
      description: "Background color tolerance 1-180",
    },
  },
  steps: [
    {
      id: "remove",
      toolId: "image_remove_background",
      inputs: {
        fileId: fromInput("fileId"),
        tolerance: fromInput("tolerance"),
        feather: literal(2),
        backgroundColor: literal("auto"),
        edgeConnected: literal(true),
      },
    },
    {
      id: "replace",
      toolId: "image_change_background",
      inputs: {
        fileId: fromStep("remove", "fileId"),
        backgroundColor: fromInput("backgroundColor"),
        color2: literal("#ffffff"),
        backgroundStyle: literal("solid"),
        gradientDirection: literal("vertical"),
        tolerance: literal(36),
        feather: literal(2),
        format: literal("png"),
        quality: literal(92),
      },
    },
    {
      id: "resize",
      toolId: "image_resizer",
      inputs: {
        fileId: fromStep("replace", "fileId"),
        width: fromInput("width"),
        height: literal(0),
        scale: literal(0),
        fit: literal("stretch"),
        format: literal("webp"),
        quality: literal(90),
        background: fromInput("backgroundColor"),
      },
    },
    {
      id: "compress",
      toolId: "image_compressor",
      inputs: {
        fileId: fromStep("resize", "fileId"),
        format: literal("webp"),
        quality: literal(80),
        lossless: literal(false),
        progressive: literal(false),
        maxWidth: literal(0),
        maxHeight: literal(0),
        background: fromInput("backgroundColor"),
        keepOriginalIfSmaller: literal(true),
      },
    },
  ],
  outputs: {
    fileId: fromStep("compress", "fileId"),
    filename: fromStep("compress", "filename"),
    format: fromStep("compress", "format"),
    width: fromStep("resize", "width"),
    height: fromStep("resize", "height"),
    resultSize: fromStep("compress", "size"),
  },
  budget: {
    maxSteps: 4,
    maxParallel: 1,
    maxDurationMs: 120_000,
    maxCredits: 4,
  },
  permissions: {
    allowedToolIds: [
      "image_remove_background",
      "image_change_background",
      "image_resizer",
      "image_compressor",
    ],
    allowedEnvironments: ["browser", "node"],
  },
};

export const imageSocialPreparationWorkflow: WorkflowDefinition = {
  id: "image-social-preparation",
  name: "Social media image preparation",
  description:
    "Fit an image to a post aspect ratio, resize to the target width, add a headline and compress for upload.",
  inputs: {
    fileId: {
      required: true,
      description: "Temporary file reference for the source image",
    },
    ratio: { defaultValue: "1:1", description: "1:1, 4:5, 16:9 or 9:16" },
    background: {
      defaultValue: "#ffffff",
      description: "Padding background hex color",
    },
    width: { defaultValue: 1080, description: "Target width in pixels" },
    headline: {
      defaultValue: "New post",
      description: "Headline text overlay",
    },
    quality: { defaultValue: 82, description: "Final JPEG quality 1-100" },
  },
  steps: [
    {
      id: "aspect",
      toolId: "image_aspect_ratio",
      inputs: {
        fileId: fromInput("fileId"),
        ratio: fromInput("ratio"),
        ratioWidth: literal(1),
        ratioHeight: literal(1),
        mode: literal("pad"),
        background: fromInput("background"),
        format: literal("png"),
        quality: literal(92),
      },
    },
    {
      id: "resize",
      toolId: "image_resizer",
      inputs: {
        fileId: fromStep("aspect", "fileId"),
        width: fromInput("width"),
        height: literal(0),
        scale: literal(0),
        fit: literal("stretch"),
        format: literal("png"),
        quality: literal(92),
        background: fromInput("background"),
      },
    },
    {
      id: "text",
      toolId: "image_add_text",
      inputs: {
        fileId: fromStep("resize", "fileId"),
        text: fromInput("headline"),
        xPercent: literal(50),
        yPercent: literal(82),
        fontSizePercent: literal(7),
        color: literal("#ffffff"),
        opacity: literal(1),
        align: literal("center"),
        baseline: literal("middle"),
        rotation: literal(0),
        fontFamily: literal("sans-serif"),
        fontWeight: literal("bold"),
        strokeColor: literal("#181818"),
        strokeWidth: literal(3),
        shadow: literal(true),
        backgroundColor: literal(""),
        maxWidthPercent: literal(88),
        lineHeight: literal(1.15),
        uppercase: literal(false),
        format: literal("png"),
        quality: literal(92),
        background: fromInput("background"),
      },
    },
    {
      id: "compress",
      toolId: "image_compressor",
      inputs: {
        fileId: fromStep("text", "fileId"),
        format: literal("jpeg"),
        quality: fromInput("quality"),
        lossless: literal(false),
        progressive: literal(true),
        maxWidth: literal(0),
        maxHeight: literal(0),
        background: fromInput("background"),
        keepOriginalIfSmaller: literal(true),
      },
    },
  ],
  outputs: {
    fileId: fromStep("compress", "fileId"),
    filename: fromStep("compress", "filename"),
    format: fromStep("compress", "format"),
    width: fromStep("resize", "width"),
    height: fromStep("resize", "height"),
    resultSize: fromStep("compress", "size"),
  },
  budget: { maxSteps: 4, maxParallel: 1, maxDurationMs: 90_000, maxCredits: 4 },
  permissions: {
    allowedToolIds: [
      "image_aspect_ratio",
      "image_resizer",
      "image_add_text",
      "image_compressor",
    ],
    allowedEnvironments: ["browser", "node"],
  },
};

export const imageDocumentPreparationWorkflow: WorkflowDefinition = {
  id: "image-document-preparation",
  name: "Scanned document image preparation",
  description:
    "Crop a scanned image, enhance contrast, remove metadata and convert it to PDF.",
  inputs: {
    fileId: {
      required: true,
      description: "Temporary file reference for the scanned image",
    },
    x: { defaultValue: 0, description: "Crop left offset in pixels" },
    y: { defaultValue: 0, description: "Crop top offset in pixels" },
    width: { defaultValue: 1000, description: "Crop width in pixels" },
    height: { defaultValue: 1400, description: "Crop height in pixels" },
    contrast: {
      defaultValue: 25,
      description: "Contrast adjustment -100 to 100",
    },
  },
  steps: [
    {
      id: "crop",
      toolId: "image_cropper",
      inputs: {
        fileId: fromInput("fileId"),
        x: fromInput("x"),
        y: fromInput("y"),
        width: fromInput("width"),
        height: fromInput("height"),
        format: literal("jpeg"),
        quality: literal(92),
        background: literal("#ffffff"),
      },
    },
    {
      id: "contrast",
      toolId: "image_contrast",
      inputs: {
        fileId: fromStep("crop", "fileId"),
        contrast: fromInput("contrast"),
        format: literal("jpeg"),
        quality: literal(92),
        background: literal("#ffffff"),
      },
    },
    {
      id: "metadata",
      toolId: "image_remove_metadata",
      inputs: {
        fileId: fromStep("contrast", "fileId"),
        keepColorProfile: literal(false),
        reencode: literal(false),
        quality: literal(92),
      },
    },
    {
      id: "pdf",
      toolId: "pdf_jpg_to_pdf",
      inputs: {
        fileId: fromStep("metadata", "fileId"),
        pageSize: literal("a4"),
        width: literal(0),
        height: literal(0),
        orientation: literal("auto"),
        margin: literal(16),
        fit: literal("contain"),
        align: literal("center"),
        quality: literal(88),
        background: literal("#ffffff"),
        outputName: literal("scanned-document.pdf"),
      },
    },
  ],
  outputs: {
    fileId: fromStep("pdf", "fileId"),
    filename: fromStep("pdf", "filename"),
    format: fromStep("pdf", "format"),
    pageCount: fromStep("pdf", "pageCount"),
    originalSize: fromStep("crop", "originalSize"),
    resultSize: fromStep("pdf", "size"),
  },
  budget: {
    maxSteps: 4,
    maxParallel: 1,
    maxDurationMs: 120_000,
    maxCredits: 4,
  },
  permissions: {
    allowedToolIds: [
      "image_cropper",
      "image_contrast",
      "image_remove_metadata",
      "pdf_jpg_to_pdf",
    ],
    allowedEnvironments: ["browser", "node"],
  },
};

export const imagePrivacyProtectionWorkflow: WorkflowDefinition = {
  id: "image-privacy-protection",
  name: "Privacy protection",
  description:
    "Pixelate selected private regions, strip all metadata and export a safer image for sharing.",
  inputs: {
    fileId: {
      required: true,
      description: "Temporary file reference for the image",
    },
    regions: {
      required: true,
      description: "Regions JSON array of {x,y,width,height}",
    },
    radius: {
      defaultValue: 28,
      description: "Pixel block size or blur radius 2-60",
    },
    mode: { defaultValue: "pixelate", description: "pixelate or blur" },
  },
  steps: [
    {
      id: "redact",
      toolId: "image_blur_face",
      inputs: {
        fileId: fromInput("fileId"),
        mode: fromInput("mode"),
        radius: fromInput("radius"),
        regions: fromInput("regions"),
        autoDetect: literal(false),
        format: literal("png"),
        quality: literal(92),
        background: literal("#ffffff"),
      },
    },
    {
      id: "metadata",
      toolId: "image_remove_metadata",
      inputs: {
        fileId: fromStep("redact", "fileId"),
        keepColorProfile: literal(false),
        reencode: literal(false),
        quality: literal(92),
      },
    },
  ],
  outputs: {
    fileId: fromStep("metadata", "fileId"),
    filename: fromStep("metadata", "filename"),
    format: fromStep("metadata", "format"),
    resultSize: fromStep("metadata", "size"),
  },
  budget: { maxSteps: 2, maxParallel: 1, maxDurationMs: 60_000, maxCredits: 2 },
  permissions: {
    allowedToolIds: ["image_blur_face", "image_remove_metadata"],
    allowedEnvironments: ["browser", "node"],
  },
};

export const imageBulkWebConversionWorkflow: WorkflowDefinition = {
  id: "image-bulk-web-conversion",
  name: "Bulk image conversion for the web",
  description:
    "Resize, convert, compress and strip metadata from up to 20 images with one shared setting and download a ZIP.",
  inputs: {
    files: {
      required: true,
      description: "Array of { name, fileId } image entries (max 20)",
    },
    maxWidth: { defaultValue: 1920, description: "Maximum width in pixels" },
    maxHeight: { defaultValue: 1920, description: "Maximum height in pixels" },
    quality: { defaultValue: 78, description: "Quality 1-100" },
    format: { defaultValue: "webp", description: "webp, jpeg or avif" },
  },
  steps: [
    {
      id: "optimize",
      toolId: "optimize_images_for_web",
      inputs: {
        files: fromInput("files"),
        maxWidth: fromInput("maxWidth"),
        maxHeight: fromInput("maxHeight"),
        quality: fromInput("quality"),
        format: fromInput("format"),
        background: literal("#ffffff"),
      },
    },
  ],
  outputs: {
    fileId: fromStep("optimize", "fileId"),
    filename: fromStep("optimize", "filename"),
    format: fromStep("optimize", "format"),
    entryCount: fromStep("optimize", "entryCount"),
    size: fromStep("optimize", "size"),
  },
  budget: {
    maxSteps: 1,
    maxParallel: 1,
    maxDurationMs: 180_000,
    maxCredits: 1,
  },
  permissions: {
    allowedToolIds: ["optimize_images_for_web"],
    allowedEnvironments: ["browser", "node"],
  },
};

export const IMAGE_WORKFLOWS: WorkflowDefinition[] = [
  imageWebsiteOptimizationWorkflow,
  imageEcommerceWorkflow,
  imageSocialPreparationWorkflow,
  imageDocumentPreparationWorkflow,
  imagePrivacyProtectionWorkflow,
  imageBulkWebConversionWorkflow,
];

/* -------------------------------------------------------------------------- */
/* Phase 10 Finance workflows                                                 */
/* -------------------------------------------------------------------------- */

export const financeBudgetPlanWorkflow: WorkflowDefinition = {
  id: "finance-budget-invest-retire",
  name: "Budget → invest → retirement",
  description:
    "Turn a monthly budget surplus into an investment projection, then use that balance in a retirement projection.",
  inputs: {
    monthlyIncome: { defaultValue: 6000 },
    housing: { defaultValue: 1800 },
    food: { defaultValue: 650 },
    transport: { defaultValue: 350 },
    utilities: { defaultValue: 250 },
    insurance: { defaultValue: 220 },
    debtPayments: { defaultValue: 450 },
    otherExpenses: { defaultValue: 500 },
    savings: { defaultValue: 800 },
    annualReturn: { defaultValue: 7 },
    years: { defaultValue: 20 },
    currentAge: { defaultValue: 32 },
    retirementAge: { defaultValue: 65 },
    inflation: { defaultValue: 2.5 },
    annualFee: { defaultValue: 0.3 },
    currency: { defaultValue: "USD" },
  },
  steps: [
    {
      id: "budget",
      toolId: "monthly_budget",
      inputs: {
        currency: fromInput("currency"),
        monthlyIncome: fromInput("monthlyIncome"),
        housing: fromInput("housing"),
        food: fromInput("food"),
        transport: fromInput("transport"),
        utilities: fromInput("utilities"),
        insurance: fromInput("insurance"),
        debtPayments: fromInput("debtPayments"),
        otherExpenses: fromInput("otherExpenses"),
        savings: fromInput("savings"),
      },
    },
    {
      id: "invest",
      toolId: "investment_growth",
      inputs: {
        currency: fromInput("currency"),
        initialInvestment: literal(0),
        monthlyContribution: fromStep("budget", "surplus"),
        annualReturn: fromInput("annualReturn"),
        years: fromInput("years"),
        inflation: fromInput("inflation"),
        annualFee: fromInput("annualFee"),
        compounding: literal("annually"),
      },
    },
    {
      id: "retirement",
      toolId: "retirement_savings",
      inputs: {
        currency: fromInput("currency"),
        currentAge: fromInput("currentAge"),
        retirementAge: fromInput("retirementAge"),
        currentSavings: fromStep("invest", "futureValue"),
        monthlyContribution: fromStep("budget", "surplus"),
        annualReturnPct: fromInput("annualReturn"),
        inflationPct: fromInput("inflation"),
        annualFeePct: fromInput("annualFee"),
      },
    },
  ],
  outputs: {
    monthlySurplus: fromStep("budget", "surplus"),
    investedValue: fromStep("invest", "futureValue"),
    retirementSavings: fromStep("retirement", "projectedSavings"),
    inflationAdjusted: fromStep("retirement", "inflationAdjustedSavings"),
  },
  budget: { maxSteps: 3, maxParallel: 1, maxDurationMs: 20_000 },
  permissions: {
    allowedToolIds: [
      "monthly_budget",
      "investment_growth",
      "retirement_savings",
    ],
  },
};

export const financePropertyInvestmentWorkflow: WorkflowDefinition = {
  id: "finance-property-investment",
  name: "Property → mortgage → rental cash flow → ROI",
  description:
    "Size a down payment, calculate the mortgage, subtract rental costs, then measure the property return.",
  inputs: {
    price: { defaultValue: 400000 },
    downPaymentPct: { defaultValue: 20 },
    closingCostPct: { defaultValue: 3 },
    mortgageRate: { defaultValue: 6.5 },
    mortgageYears: { defaultValue: 30 },
    annualPropertyTax: { defaultValue: 4800 },
    annualInsurance: { defaultValue: 1800 },
    monthlyHoa: { defaultValue: 0 },
    monthlyPmi: { defaultValue: 0 },
    monthlyRent: { defaultValue: 2400 },
    vacancyPct: { defaultValue: 5 },
    monthlyTaxes: { defaultValue: 400 },
    monthlyInsurance: { defaultValue: 150 },
    monthlyMaintenance: { defaultValue: 200 },
    managementPct: { defaultValue: 8 },
    otherMonthly: { defaultValue: 0 },
    appreciationAmount: { defaultValue: 30000 },
    horizonYears: { defaultValue: 5 },
    saleCosts: { defaultValue: 6000 },
    currency: { defaultValue: "USD" },
  },
  steps: [
    {
      id: "down",
      toolId: "mortgage_down_payment",
      inputs: {
        currency: fromInput("currency"),
        price: fromInput("price"),
        downPaymentPct: fromInput("downPaymentPct"),
        closingCostPct: fromInput("closingCostPct"),
        annualRate: fromInput("mortgageRate"),
        years: fromInput("mortgageYears"),
      },
    },
    {
      id: "mortgage",
      toolId: "mortgage_calculator",
      inputs: {
        currency: fromInput("currency"),
        price: fromInput("price"),
        downPayment: fromStep("down", "downPayment"),
        annualRate: fromInput("mortgageRate"),
        years: fromInput("mortgageYears"),
        annualPropertyTax: fromInput("annualPropertyTax"),
        annualInsurance: fromInput("annualInsurance"),
        monthlyHoa: fromInput("monthlyHoa"),
        monthlyPmi: fromInput("monthlyPmi"),
      },
    },
    {
      id: "rental",
      toolId: "rental_cash_flow",
      inputs: {
        currency: fromInput("currency"),
        monthlyRent: fromInput("monthlyRent"),
        vacancyPct: fromInput("vacancyPct"),
        mortgagePayment: fromStep("mortgage", "monthlyPayment"),
        monthlyTaxes: fromInput("monthlyTaxes"),
        monthlyInsurance: fromInput("monthlyInsurance"),
        monthlyMaintenance: fromInput("monthlyMaintenance"),
        managementPct: fromInput("managementPct"),
        otherMonthly: fromInput("otherMonthly"),
      },
    },
    {
      id: "roi",
      toolId: "real_estate_roi",
      inputs: {
        currency: fromInput("currency"),
        initialCash: fromStep("down", "cashNeeded"),
        annualCashFlow: fromStep("rental", "annualCashFlow"),
        propertyAppreciation: fromInput("appreciationAmount"),
        years: fromInput("horizonYears"),
        saleCosts: fromInput("saleCosts"),
      },
    },
  ],
  outputs: {
    cashNeeded: fromStep("down", "cashNeeded"),
    monthlyMortgage: fromStep("mortgage", "monthlyPayment"),
    monthlyCashFlow: fromStep("rental", "monthlyCashFlow"),
    annualCashFlow: fromStep("rental", "annualCashFlow"),
    roiPct: fromStep("roi", "roiPct"),
  },
  budget: { maxSteps: 4, maxParallel: 1, maxDurationMs: 30_000 },
  permissions: {
    allowedToolIds: [
      "mortgage_down_payment",
      "mortgage_calculator",
      "rental_cash_flow",
      "real_estate_roi",
    ],
  },
};

export const financeLoanRepaymentWorkflow: WorkflowDefinition = {
  id: "finance-loan-repayment-plan",
  name: "Loan amortization → early repayment comparison",
  description:
    "Build the baseline amortization schedule and compare it with a plan that adds extra principal every month.",
  inputs: {
    principal: { defaultValue: 250000 },
    annualRate: { defaultValue: 6 },
    years: { defaultValue: 30 },
    extraPayment: { defaultValue: 250 },
    currency: { defaultValue: "USD" },
  },
  steps: [
    {
      id: "amortization",
      toolId: "loan_amortization",
      inputs: {
        currency: fromInput("currency"),
        principal: fromInput("principal"),
        annualRate: fromInput("annualRate"),
        years: fromInput("years"),
        extraPayment: literal(0),
        startDate: literal(""),
      },
    },
    {
      id: "accelerated",
      toolId: "early_loan_repayment",
      inputs: {
        currency: fromInput("currency"),
        principal: fromInput("principal"),
        annualRate: fromInput("annualRate"),
        years: fromInput("years"),
        extraPayment: fromInput("extraPayment"),
      },
    },
  ],
  outputs: {
    baselinePayment: fromStep("amortization", "monthlyPayment"),
    baselineInterest: fromStep("amortization", "totalInterest"),
    interestSaved: fromStep("accelerated", "interestSaved"),
    monthsSaved: fromStep("accelerated", "monthsSaved"),
  },
  budget: { maxSteps: 2, maxParallel: 1, maxDurationMs: 20_000 },
  permissions: {
    allowedToolIds: ["loan_amortization", "early_loan_repayment"],
  },
};

export const financeSalaryReserveWorkflow: WorkflowDefinition = {
  id: "finance-salary-emergency-fund",
  name: "Salary → expense allocation → emergency fund",
  description:
    "Convert salary to monthly pay, allocate it across needs, wants and savings, then use the savings slice to fund an emergency reserve.",
  inputs: {
    annualSalary: { defaultValue: 75000 },
    hoursPerWeek: { defaultValue: 40 },
    weeksPerYear: { defaultValue: 52 },
    needsPct: { defaultValue: 50 },
    wantsPct: { defaultValue: 30 },
    savingsPct: { defaultValue: 20 },
    monthlyExpenses: { defaultValue: 3500 },
    monthsTarget: { defaultValue: 6 },
    currentSavings: { defaultValue: 8000 },
    currency: { defaultValue: "USD" },
  },
  steps: [
    {
      id: "salary",
      toolId: "salary_calculator",
      inputs: {
        currency: fromInput("currency"),
        annualSalary: fromInput("annualSalary"),
        hoursPerWeek: fromInput("hoursPerWeek"),
        weeksPerYear: fromInput("weeksPerYear"),
      },
    },
    {
      id: "allocation",
      toolId: "expense_allocation",
      inputs: {
        currency: fromInput("currency"),
        monthlyIncome: fromStep("salary", "monthly"),
        needsPct: fromInput("needsPct"),
        wantsPct: fromInput("wantsPct"),
        savingsPct: fromInput("savingsPct"),
      },
    },
    {
      id: "reserve",
      toolId: "emergency_fund",
      inputs: {
        currency: fromInput("currency"),
        monthlyExpenses: fromInput("monthlyExpenses"),
        monthsTarget: fromInput("monthsTarget"),
        currentSavings: fromInput("currentSavings"),
        monthlySavings: fromStep("allocation", "savings"),
      },
    },
  ],
  outputs: {
    monthlyGross: fromStep("salary", "monthly"),
    needs: fromStep("allocation", "needs"),
    wants: fromStep("allocation", "wants"),
    savings: fromStep("allocation", "savings"),
    emergencyTarget: fromStep("reserve", "target"),
    monthsToTarget: fromStep("reserve", "monthsToTarget"),
  },
  budget: { maxSteps: 3, maxParallel: 1, maxDurationMs: 20_000 },
  permissions: {
    allowedToolIds: [
      "salary_calculator",
      "expense_allocation",
      "emergency_fund",
    ],
  },
};

export const financeBusinessPlanWorkflow: WorkflowDefinition = {
  id: "finance-business-plan",
  name: "Revenue → margin → break-even → runway",
  description:
    "Calculate net revenue, measure its margin, find the break-even volume and project cash runway.",
  inputs: {
    units: { defaultValue: 1000 },
    pricePerUnit: { defaultValue: 50 },
    discountPct: { defaultValue: 5 },
    returnsPct: { defaultValue: 2 },
    profit: { defaultValue: 20000 },
    fixedCosts: { defaultValue: 50000 },
    variableCostPerUnit: { defaultValue: 20 },
    cashBalance: { defaultValue: 500000 },
    monthlyExpenses: { defaultValue: 80000 },
    revenueGrowthPct: { defaultValue: 8 },
    currency: { defaultValue: "USD" },
  },
  steps: [
    {
      id: "revenue",
      toolId: "revenue_calculator",
      inputs: {
        currency: fromInput("currency"),
        units: fromInput("units"),
        pricePerUnit: fromInput("pricePerUnit"),
        discountPct: fromInput("discountPct"),
        returnsPct: fromInput("returnsPct"),
      },
    },
    {
      id: "margin",
      toolId: "profit_margin",
      inputs: {
        currency: fromInput("currency"),
        profit: fromInput("profit"),
        revenue: fromStep("revenue", "netRevenue"),
      },
    },
    {
      id: "breakEven",
      toolId: "break_even_point",
      inputs: {
        currency: fromInput("currency"),
        fixedCosts: fromInput("fixedCosts"),
        pricePerUnit: fromStep("revenue", "averagePrice"),
        variableCostPerUnit: fromInput("variableCostPerUnit"),
      },
    },
    {
      id: "runway",
      toolId: "startup_cash_runway",
      inputs: {
        currency: fromInput("currency"),
        cashBalance: fromInput("cashBalance"),
        monthlyRevenue: fromStep("revenue", "netRevenue"),
        monthlyExpenses: fromInput("monthlyExpenses"),
        revenueGrowthPct: fromInput("revenueGrowthPct"),
      },
    },
  ],
  outputs: {
    netRevenue: fromStep("revenue", "netRevenue"),
    marginPct: fromStep("margin", "marginPct"),
    breakEvenUnits: fromStep("breakEven", "breakEvenUnits"),
    runwayMonths: fromStep("runway", "runwayMonths"),
  },
  budget: { maxSteps: 4, maxParallel: 1, maxDurationMs: 25_000 },
  permissions: {
    allowedToolIds: [
      "revenue_calculator",
      "profit_margin",
      "break_even_point",
      "startup_cash_runway",
    ],
  },
};

export const financeUnitEconomicsWorkflow: WorkflowDefinition = {
  id: "finance-unit-economics",
  name: "CAC → LTV → LTV-to-CAC ratio",
  description:
    "Calculate acquisition cost and lifetime value, then compare them in one unit-economics ratio.",
  inputs: {
    marketingSpend: { defaultValue: 20000 },
    salesSpend: { defaultValue: 15000 },
    newCustomers: { defaultValue: 100 },
    monthlyArpu: { defaultValue: 50 },
    grossMarginPct: { defaultValue: 80 },
    monthlyChurnPct: { defaultValue: 3 },
    currency: { defaultValue: "USD" },
  },
  steps: [
    {
      id: "cac",
      toolId: "customer_acquisition_cost",
      inputs: {
        currency: fromInput("currency"),
        marketingSpend: fromInput("marketingSpend"),
        salesSpend: fromInput("salesSpend"),
        newCustomers: fromInput("newCustomers"),
      },
    },
    {
      id: "ltv",
      toolId: "customer_lifetime_value",
      inputs: {
        currency: fromInput("currency"),
        monthlyArpu: fromInput("monthlyArpu"),
        grossMarginPct: fromInput("grossMarginPct"),
        monthlyChurnPct: fromInput("monthlyChurnPct"),
      },
    },
    {
      id: "ratio",
      toolId: "ltv_to_cac_ratio",
      inputs: {
        currency: fromInput("currency"),
        ltv: fromStep("ltv", "ltv"),
        cac: fromStep("cac", "cac"),
      },
    },
  ],
  outputs: {
    cac: fromStep("cac", "cac"),
    ltv: fromStep("ltv", "ltv"),
    ratio: fromStep("ratio", "ratio"),
    health: fromStep("ratio", "health"),
  },
  budget: { maxSteps: 3, maxParallel: 1, maxDurationMs: 15_000 },
  permissions: {
    allowedToolIds: [
      "customer_acquisition_cost",
      "customer_lifetime_value",
      "ltv_to_cac_ratio",
    ],
  },
};

export const financeDividendReinvestmentWorkflow: WorkflowDefinition = {
  id: "finance-dividend-reinvestment",
  name: "Dividend income → reinvestment → inflation",
  description:
    "Calculate dividend income, reinvest it with growth, then see what the ending value is worth after inflation.",
  inputs: {
    shares: { defaultValue: 500 },
    dividendPerShare: { defaultValue: 0.5 },
    frequency: { defaultValue: "quarterly" },
    sharePrice: { defaultValue: 60 },
    years: { defaultValue: 10 },
    dividendGrowthPct: { defaultValue: 3 },
    priceGrowthPct: { defaultValue: 4 },
    inflationPct: { defaultValue: 2.5 },
    currency: { defaultValue: "USD" },
  },
  steps: [
    {
      id: "income",
      toolId: "dividend_income",
      inputs: {
        currency: fromInput("currency"),
        shares: fromInput("shares"),
        dividendPerShare: fromInput("dividendPerShare"),
        frequency: fromInput("frequency"),
      },
    },
    {
      id: "reinvest",
      toolId: "dividend_reinvestment",
      inputs: {
        currency: fromInput("currency"),
        startingShares: fromStep("income", "shares"),
        sharePrice: fromInput("sharePrice"),
        annualDividendPerShare: fromInput("dividendPerShare"),
        years: fromInput("years"),
        dividendGrowthPct: fromInput("dividendGrowthPct"),
        priceGrowthPct: fromInput("priceGrowthPct"),
      },
    },
    {
      id: "inflation",
      toolId: "inflation_calculator",
      inputs: {
        currency: fromInput("currency"),
        amount: fromStep("reinvest", "finalValue"),
        inflationPct: fromInput("inflationPct"),
        years: fromInput("years"),
      },
    },
  ],
  outputs: {
    annualIncome: fromStep("income", "annualIncome"),
    reinvestedValue: fromStep("reinvest", "finalValue"),
    inflatedValue: fromStep("inflation", "futureCost"),
    purchasingPower: fromStep("inflation", "purchasingPower"),
  },
  budget: { maxSteps: 3, maxParallel: 1, maxDurationMs: 20_000 },
  permissions: {
    allowedToolIds: [
      "dividend_income",
      "dividend_reinvestment",
      "inflation_calculator",
    ],
  },
};

export const FINANCE_WORKFLOWS: WorkflowDefinition[] = [
  financeBudgetPlanWorkflow,
  financePropertyInvestmentWorkflow,
  financeLoanRepaymentWorkflow,
  financeSalaryReserveWorkflow,
  financeBusinessPlanWorkflow,
  financeUnitEconomicsWorkflow,
  financeDividendReinvestmentWorkflow,
];

/* ------------------------- Daily everyday workflows ------------------------ */

export const dailyApplianceBillWorkflow: WorkflowDefinition = {
  id: "daily-appliance-electricity",
  name: "Appliance running cost → electricity bill",
  description:
    "Add up what your appliances cost to run, then turn that energy use into a full bill with standing charge and tax.",
  inputs: {
    appliances: {
      defaultValue: "Fridge|150|24\nWasher|2000|1\nTV|120|3\nHeater|1500|2",
    },
    days: { defaultValue: 30 },
    tariffPerKwh: { defaultValue: 0.28 },
    standingCharge: { defaultValue: 17.05 },
    taxPct: { defaultValue: 5 },
    currency: { defaultValue: "USD" },
  },
  steps: [
    {
      id: "appliances",
      toolId: "appliance_running_cost_calculator",
      inputs: {
        currency: fromInput("currency"),
        appliances: fromInput("appliances"),
        days: fromInput("days"),
        tariffPerKwh: fromInput("tariffPerKwh"),
      },
    },
    {
      id: "bill",
      toolId: "electricity_cost_calculator",
      inputs: {
        currency: fromInput("currency"),
        kwh: fromStep("appliances", "totalKwh"),
        tariffPerKwh: fromInput("tariffPerKwh"),
        standingCharge: fromInput("standingCharge"),
        taxPct: fromInput("taxPct"),
      },
    },
  ],
  outputs: {
    totalKwh: fromStep("appliances", "totalKwh"),
    applianceCost: fromStep("appliances", "totalCost"),
    billTotal: fromStep("bill", "total"),
    effectivePerKwh: fromStep("bill", "effectivePerKwh"),
  },
  budget: { maxSteps: 2, maxParallel: 1, maxDurationMs: 10_000 },
  permissions: {
    allowedToolIds: [
      "appliance_running_cost_calculator",
      "electricity_cost_calculator",
    ],
  },
};

export const dailyCommuteCostWorkflow: WorkflowDefinition = {
  id: "daily-commute-cost",
  name: "Fuel cost → commute comparison",
  description:
    "Price one trip's fuel, then compare a year of driving to transit with parking and fixed car costs.",
  inputs: {
    distanceKm: { defaultValue: 18 },
    consumption: { defaultValue: 7.1 },
    fuelEconomy: { defaultValue: 14 },
    fuelPrice: { defaultValue: 1.8 },
    daysPerWeek: { defaultValue: 5 },
    weeksPerYear: { defaultValue: 46 },
    parkingPerDay: { defaultValue: 6 },
    transitPerDay: { defaultValue: 7 },
    carFixedPerYear: { defaultValue: 1200 },
  },
  steps: [
    {
      id: "fuel",
      toolId: "fuel_cost_calculator",
      inputs: {
        distanceKm: fromInput("distanceKm"),
        consumption: fromInput("consumption"),
        consumptionUnit: literal("L/100 km"),
        pricePerLiter: fromInput("fuelPrice"),
      },
    },
    {
      id: "commute",
      toolId: "commute_cost_calculator",
      inputs: {
        distanceOneWay: fromInput("distanceKm"),
        daysPerWeek: fromInput("daysPerWeek"),
        weeksPerYear: fromInput("weeksPerYear"),
        fuelEconomy: fromInput("fuelEconomy"),
        fuelPrice: fromInput("fuelPrice"),
        parkingPerDay: fromInput("parkingPerDay"),
        transitPerDay: fromInput("transitPerDay"),
        carFixedPerYear: fromInput("carFixedPerYear"),
      },
    },
  ],
  outputs: {
    tripFuelCost: fromStep("fuel", "totalCost"),
    carPerYear: fromStep("commute", "carPerYear"),
    transitPerYear: fromStep("commute", "transitPerYear"),
    cheaper: fromStep("commute", "cheaper"),
    yearlyDifference: fromStep("commute", "difference"),
  },
  budget: { maxSteps: 2, maxParallel: 1, maxDurationMs: 10_000 },
  permissions: {
    allowedToolIds: ["fuel_cost_calculator", "commute_cost_calculator"],
  },
};

export const dailySalaryBudgetSavingsWorkflow: WorkflowDefinition = {
  id: "daily-salary-budget-savings",
  name: "Salary → monthly budget → savings goal",
  description:
    "Turn an annual salary into a monthly take-home estimate, budget it, and see how the surplus shortens a savings goal.",
  inputs: {
    annualSalary: { defaultValue: 72000 },
    hoursPerWeek: { defaultValue: 40 },
    weeksPerYear: { defaultValue: 52 },
    housing: { defaultValue: 1800 },
    food: { defaultValue: 650 },
    transport: { defaultValue: 350 },
    utilities: { defaultValue: 250 },
    insurance: { defaultValue: 220 },
    debtPayments: { defaultValue: 450 },
    otherExpenses: { defaultValue: 500 },
    savings: { defaultValue: 800 },
    goal: { defaultValue: 25000 },
    currentSavings: { defaultValue: 5000 },
    annualRatePct: { defaultValue: 3 },
    currency: { defaultValue: "USD" },
  },
  steps: [
    {
      id: "salary",
      toolId: "salary_calculator",
      inputs: {
        currency: fromInput("currency"),
        annualSalary: fromInput("annualSalary"),
        hoursPerWeek: fromInput("hoursPerWeek"),
        weeksPerYear: fromInput("weeksPerYear"),
      },
    },
    {
      id: "budget",
      toolId: "monthly_budget",
      inputs: {
        currency: fromInput("currency"),
        monthlyIncome: fromStep("salary", "monthly"),
        housing: fromInput("housing"),
        food: fromInput("food"),
        transport: fromInput("transport"),
        utilities: fromInput("utilities"),
        insurance: fromInput("insurance"),
        debtPayments: fromInput("debtPayments"),
        otherExpenses: fromInput("otherExpenses"),
        savings: fromInput("savings"),
      },
    },
    {
      id: "savings",
      toolId: "savings_goal",
      inputs: {
        currency: fromInput("currency"),
        goal: fromInput("goal"),
        currentSavings: fromInput("currentSavings"),
        annualRatePct: fromInput("annualRatePct"),
        monthlyContribution: fromStep("budget", "surplus"),
      },
    },
  ],
  outputs: {
    monthlyIncome: fromStep("salary", "monthly"),
    monthlySurplus: fromStep("budget", "surplus"),
    savingsRate: fromStep("budget", "savingsRatePct"),
    monthsToGoal: fromStep("savings", "months"),
    goalReached: fromStep("savings", "reached"),
  },
  budget: { maxSteps: 3, maxParallel: 1, maxDurationMs: 15_000 },
  permissions: {
    allowedToolIds: ["salary_calculator", "monthly_budget", "savings_goal"],
  },
};

export const dailyEventPlanWorkflow: WorkflowDefinition = {
  id: "daily-event-plan",
  name: "Event planner → guest list → party quantities",
  description:
    "Plan an event, confirm the guest list, then size drinks and food from the confirmed seats.",
  inputs: {
    eventName: { defaultValue: "Birthday party" },
    eventDate: { defaultValue: "2027-01-16" },
    today: { defaultValue: "2026-12-23" },
    startTime: { defaultValue: "18:00" },
    durationHours: { defaultValue: 4 },
    guestCount: { defaultValue: 20 },
    budget: { defaultValue: 400 },
    checklist: {
      defaultValue:
        "Book venue|yes\nSend invites|yes\nOrder cake|no\nPlaylist|no",
    },
    guestList: {
      defaultValue:
        "Maya|confirmed|2|vegetarian\nSam|confirmed|1|\nAli|pending|2|halal\nJo|declined|2|",
    },
    capacity: { defaultValue: 30 },
    hours: { defaultValue: 4 },
    meal: { defaultValue: "dinner" },
    date: { defaultValue: "2027-01-16" },
    currency: { defaultValue: "USD" },
  },
  steps: [
    {
      id: "event",
      toolId: "event_planner",
      inputs: {
        eventName: fromInput("eventName"),
        eventDate: fromInput("eventDate"),
        today: fromInput("today"),
        startTime: fromInput("startTime"),
        durationHours: fromInput("durationHours"),
        guestCount: fromInput("guestCount"),
        budget: fromInput("budget"),
        checklist: fromInput("checklist"),
      },
    },
    {
      id: "guests",
      toolId: "event_guest_list_manager",
      inputs: {
        guests: fromInput("guestList"),
        capacity: fromInput("capacity"),
      },
    },
    {
      id: "party",
      toolId: "party_planner",
      inputs: {
        guests: fromStep("guests", "seatsUsed"),
        hours: fromInput("hours"),
        budget: fromInput("budget"),
        meal: fromInput("meal"),
        date: fromInput("date"),
        currency: fromInput("currency"),
      },
    },
  ],
  outputs: {
    daysUntil: fromStep("event", "daysUntil"),
    seatsUsed: fromStep("guests", "seatsUsed"),
    drinks: fromStep("party", "drinks"),
    mains: fromStep("party", "mains"),
    costPerGuest: fromStep("party", "perGuest"),
  },
  budget: { maxSteps: 3, maxParallel: 1, maxDurationMs: 15_000 },
  permissions: {
    allowedToolIds: [
      "event_planner",
      "event_guest_list_manager",
      "party_planner",
    ],
  },
};

export const dailyWeddingPlanWorkflow: WorkflowDefinition = {
  id: "daily-wedding-plan",
  name: "Guest list → wedding budget → planning checklist",
  description:
    "Confirm seats, see the cost per guest against your wedding budget, and generate the dated planning checklist.",
  inputs: {
    weddingDate: { defaultValue: "2027-09-18" },
    today: { defaultValue: "2026-12-23" },
    guestList: {
      defaultValue: "Maya|confirmed|2|\nSam|confirmed|1|\nAli|pending|2|halal",
    },
    capacity: { defaultValue: 80 },
    totalBudget: { defaultValue: 20000 },
    categories: {
      defaultValue:
        "Venue and catering|9500\nPhotography|2200\nAttire and beauty|1400\nFlowers and decor|900",
    },
    currency: { defaultValue: "USD" },
  },
  steps: [
    {
      id: "guests",
      toolId: "event_guest_list_manager",
      inputs: {
        guests: fromInput("guestList"),
        capacity: fromInput("capacity"),
      },
    },
    {
      id: "budget",
      toolId: "wedding_budget_planner",
      inputs: {
        totalBudget: fromInput("totalBudget"),
        guestCount: fromStep("guests", "seatsUsed"),
        categories: fromInput("categories"),
        currency: fromInput("currency"),
      },
    },
    {
      id: "checklist",
      toolId: "wedding_planning_checklist",
      inputs: {
        weddingDate: fromInput("weddingDate"),
        today: fromInput("today"),
      },
    },
  ],
  outputs: {
    seatsUsed: fromStep("guests", "seatsUsed"),
    costPerGuest: fromStep("budget", "perGuest"),
    budgetRemaining: fromStep("budget", "remaining"),
    monthsLeft: fromStep("checklist", "monthsLeft"),
    nextTask: fromStep("checklist", "nextTask"),
  },
  budget: { maxSteps: 3, maxParallel: 1, maxDurationMs: 15_000 },
  permissions: {
    allowedToolIds: [
      "event_guest_list_manager",
      "wedding_budget_planner",
      "wedding_planning_checklist",
    ],
  },
};

export const dailyTripPackingWorkflow: WorkflowDefinition = {
  id: "daily-trip-packing",
  name: "Packing checklist → travel budget → luggage weight",
  description:
    "Generate a packing list, budget the trip, and check the bag against an airline limit.",
  inputs: {
    days: { defaultValue: 7 },
    climate: { defaultValue: "mild" },
    tripType: { defaultValue: "city" },
    travelers: { defaultValue: 2 },
    laundry: { defaultValue: false },
    carryOnOnly: { defaultValue: true },
    currency: { defaultValue: "USD" },
    categories: {
      defaultValue:
        "Flights|620\nAccommodation|540\nFood|280\nActivities|150\nLocal transport|90",
    },
    bufferPct: { defaultValue: 10 },
    limitKg: { defaultValue: 23 },
    luggageItems: {
      defaultValue:
        "Suitcase|3.2|1\nClothes|4.5|1\nShoes|0.9|2\nToiletries|1.2|1",
    },
  },
  steps: [
    {
      id: "packing",
      toolId: "travel_packing_checklist",
      inputs: {
        days: fromInput("days"),
        climate: fromInput("climate"),
        tripType: fromInput("tripType"),
        travelers: fromInput("travelers"),
        laundry: fromInput("laundry"),
        carryOnOnly: fromInput("carryOnOnly"),
      },
    },
    {
      id: "budget",
      toolId: "travel_budget_planner",
      inputs: {
        days: fromInput("days"),
        travelers: fromInput("travelers"),
        currency: fromInput("currency"),
        categories: fromInput("categories"),
        bufferPct: fromInput("bufferPct"),
      },
    },
    {
      id: "luggage",
      toolId: "luggage_weight_planner",
      inputs: {
        limitKg: fromInput("limitKg"),
        items: fromInput("luggageItems"),
      },
    },
  ],
  outputs: {
    packingItems: fromStep("packing", "itemCount"),
    tripTotal: fromStep("budget", "total"),
    perDay: fromStep("budget", "perDay"),
    luggageKg: fromStep("luggage", "totalKg"),
    overLimit: fromStep("luggage", "overLimit"),
  },
  budget: { maxSteps: 3, maxParallel: 1, maxDurationMs: 15_000 },
  permissions: {
    allowedToolIds: [
      "travel_packing_checklist",
      "travel_budget_planner",
      "luggage_weight_planner",
    ],
  },
};

export const dailyMealCostWorkflow: WorkflowDefinition = {
  id: "daily-meal-cost",
  name: "Grocery quantities → meal cost → shopping budget",
  description:
    "Aggregate ingredients for your meals, cost them per serving, and check the shop against a budget.",
  inputs: {
    meals: { defaultValue: "Tacos|4\nSoup|6\nTacos|2" },
    demands: {
      defaultValue:
        "Tacos|tortillas|2|pieces\nTacos|cheese|30|g\nSoup|lentils|80|g\nSoup|stock|250|ml",
    },
    ingredients: {
      defaultValue:
        "Tortillas|2.5|10|10\nCheese|5|200|120\nLentils|2.2|500|480\nStock|1.5|2000|1500",
    },
    shoppingItems: {
      defaultValue:
        "Tortillas|2.5|Bakery\nCheese|5|Dairy\nLentils|2.2|Pantry\nStock|1.5|Pantry",
    },
    currency: { defaultValue: "USD" },
  },
  steps: [
    {
      id: "groceries",
      toolId: "grocery_quantity_planner",
      inputs: {
        meals: fromInput("meals"),
        demands: fromInput("demands"),
      },
    },
    {
      id: "cost",
      toolId: "meal_cost_calculator",
      inputs: {
        servings: fromStep("groceries", "totalServings"),
        ingredients: fromInput("ingredients"),
        currency: fromInput("currency"),
      },
    },
    {
      id: "budget",
      toolId: "shopping_budget_tracker",
      inputs: {
        items: fromInput("shoppingItems"),
        budget: fromStep("cost", "total"),
        currency: fromInput("currency"),
      },
    },
  ],
  outputs: {
    totalServings: fromStep("groceries", "totalServings"),
    mealTotal: fromStep("cost", "total"),
    perServing: fromStep("cost", "perServing"),
    budgetUsedPct: fromStep("budget", "pctUsed"),
  },
  budget: { maxSteps: 3, maxParallel: 1, maxDurationMs: 15_000 },
  permissions: {
    allowedToolIds: [
      "grocery_quantity_planner",
      "meal_cost_calculator",
      "shopping_budget_tracker",
    ],
  },
};

export const dailyFocusReportWorkflow: WorkflowDefinition = {
  id: "daily-focus-report",
  name: "Daily planner → Pomodoro → productivity score",
  description:
    "Plan the day, run a Pomodoro schedule, and score the day from the plan and the focus minutes.",
  inputs: {
    date: { defaultValue: "2026-12-23" },
    startTime: { defaultValue: "08:30" },
    items: {
      defaultValue: "Deep work|90\nEmail and admin|30\nWalk|40\nLunch|45",
    },
    bufferMinutes: { defaultValue: 5 },
    workMinutes: { defaultValue: 25 },
    shortBreakMinutes: { defaultValue: 5 },
    longBreakMinutes: { defaultValue: 15 },
    cyclesBeforeLong: { defaultValue: 4 },
    totalWorkCycles: { defaultValue: 4 },
    tasksCompleted: { defaultValue: 3 },
    habitsDone: { defaultValue: 2 },
    habitsTotal: { defaultValue: 4 },
  },
  steps: [
    {
      id: "plan",
      toolId: "daily_planner",
      inputs: {
        date: fromInput("date"),
        startTime: fromInput("startTime"),
        items: fromInput("items"),
        bufferMinutes: fromInput("bufferMinutes"),
      },
    },
    {
      id: "focus",
      toolId: "pomodoro_timer",
      inputs: {
        workMinutes: fromInput("workMinutes"),
        shortBreakMinutes: fromInput("shortBreakMinutes"),
        longBreakMinutes: fromInput("longBreakMinutes"),
        cyclesBeforeLong: fromInput("cyclesBeforeLong"),
        totalWorkCycles: fromInput("totalWorkCycles"),
        startTime: fromInput("startTime"),
      },
    },
    {
      id: "score",
      toolId: "productivity_dashboard",
      inputs: {
        tasksCompleted: fromInput("tasksCompleted"),
        tasksPlanned: fromStep("plan", "taskCount"),
        focusMinutes: fromStep("focus", "focusMinutes"),
        focusTargetMinutes: fromStep("plan", "plannedMinutes"),
        habitsDone: fromInput("habitsDone"),
        habitsTotal: fromInput("habitsTotal"),
      },
    },
  ],
  outputs: {
    plannedMinutes: fromStep("plan", "plannedMinutes"),
    dayEnds: fromStep("plan", "endTime"),
    focusMinutes: fromStep("focus", "focusMinutes"),
    sessionEnds: fromStep("focus", "endsAt"),
    overallPct: fromStep("score", "overallPct"),
    insight: fromStep("score", "insight"),
  },
  budget: { maxSteps: 3, maxParallel: 1, maxDurationMs: 15_000 },
  permissions: {
    allowedToolIds: [
      "daily_planner",
      "pomodoro_timer",
      "productivity_dashboard",
    ],
  },
};

export const DAILY_WORKFLOWS: WorkflowDefinition[] = [
  dailyApplianceBillWorkflow,
  dailyCommuteCostWorkflow,
  dailySalaryBudgetSavingsWorkflow,
  dailyEventPlanWorkflow,
  dailyWeddingPlanWorkflow,
  dailyTripPackingWorkflow,
  dailyMealCostWorkflow,
  dailyFocusReportWorkflow,
];

/* --------------------------- Media everyday workflows --------------------------- */

export const mediaToneAnalysisWorkflow: WorkflowDefinition = {
  id: "media-tone-analysis",
  name: "Tone → waveform → spectrum",
  description:
    "Generate a tone, turn it into waveform peaks and measure its dominant frequency in one sequence.",
  inputs: {
    frequency: { defaultValue: 440 },
    seconds: { defaultValue: 1 },
    waveform: { defaultValue: "sine" },
    amplitudeDb: { defaultValue: -6 },
    buckets: { defaultValue: 120 },
    fftSize: { defaultValue: 1024 },
    atSec: { defaultValue: 0.2 },
  },
  steps: [
    {
      id: "tone",
      toolId: "audio_tone_generator",
      inputs: {
        frequency: fromInput("frequency"),
        seconds: fromInput("seconds"),
        waveform: fromInput("waveform"),
        amplitudeDb: fromInput("amplitudeDb"),
      },
    },
    {
      id: "waveform",
      toolId: "audio_waveform_generator",
      inputs: {
        bytes: fromStep("tone", "bytes"),
        buckets: fromInput("buckets"),
        format: literal("json"),
      },
    },
    {
      id: "spectrum",
      toolId: "audio_spectrum_analyzer",
      inputs: {
        bytes: fromStep("tone", "bytes"),
        fftSize: fromInput("fftSize"),
        atSec: fromInput("atSec"),
      },
    },
  ],
  outputs: {
    durationSec: fromStep("tone", "durationSec"),
    waveformPeaks: fromStep("waveform", "peaks"),
    dominantHz: fromStep("spectrum", "dominantHz"),
    peakDb: fromStep("spectrum", "peakDb"),
  },
  budget: { maxSteps: 3, maxParallel: 1, maxDurationMs: 20_000 },
  permissions: {
    allowedToolIds: [
      "audio_tone_generator",
      "audio_waveform_generator",
      "audio_spectrum_analyzer",
    ],
  },
};

export const mediaToneCleanupWorkflow: WorkflowDefinition = {
  id: "media-tone-cleanup",
  name: "Tone → EQ → compress → normalize",
  description:
    "Shape a tone with EQ, limit its peaks and normalize the final level, chaining file outputs into the next tool.",
  inputs: {
    frequency: { defaultValue: 440 },
    seconds: { defaultValue: 1 },
    waveform: { defaultValue: "triangle" },
    amplitudeDb: { defaultValue: -6 },
    lowDb: { defaultValue: 2 },
    midDb: { defaultValue: -1 },
    highDb: { defaultValue: 1 },
    thresholdDb: { defaultValue: -18 },
    ratio: { defaultValue: 4 },
    targetDb: { defaultValue: -1 },
  },
  steps: [
    {
      id: "tone",
      toolId: "audio_tone_generator",
      inputs: {
        frequency: fromInput("frequency"),
        seconds: fromInput("seconds"),
        waveform: fromInput("waveform"),
        amplitudeDb: fromInput("amplitudeDb"),
      },
    },
    {
      id: "eq",
      toolId: "audio_equalizer",
      inputs: {
        bytes: fromStep("tone", "bytes"),
        lowDb: fromInput("lowDb"),
        midDb: fromInput("midDb"),
        highDb: fromInput("highDb"),
      },
    },
    {
      id: "compress",
      toolId: "audio_compressor_limiter",
      inputs: {
        bytes: fromStep("eq", "bytes"),
        thresholdDb: fromInput("thresholdDb"),
        ratio: fromInput("ratio"),
        attackMs: literal(10),
        releaseMs: literal(150),
        makeupDb: literal(2),
        ceilingDb: literal(-1),
      },
    },
    {
      id: "normalize",
      toolId: "audio_normalizer",
      inputs: {
        bytes: fromStep("compress", "bytes"),
        mode: literal("peak"),
        targetDb: fromInput("targetDb"),
      },
    },
  ],
  outputs: {
    eqDuration: fromStep("eq", "durationSec"),
    compressedPeak: fromStep("compress", "peakDbAfter"),
    finalPeak: fromStep("normalize", "peakDbAfter"),
  },
  budget: { maxSteps: 4, maxParallel: 1, maxDurationMs: 30_000 },
  permissions: {
    allowedToolIds: [
      "audio_tone_generator",
      "audio_equalizer",
      "audio_compressor_limiter",
      "audio_normalizer",
    ],
  },
};

export const mediaVideoCompressionPlanWorkflow: WorkflowDefinition = {
  id: "media-video-compression-plan",
  name: "Bitrate plan → compression estimate",
  description:
    "Pick a bitrate for your resolution and frame rate, then estimate the compressed size against the original.",
  inputs: {
    width: { defaultValue: 1920 },
    height: { defaultValue: 1080 },
    fps: { defaultValue: 30 },
    quality: { defaultValue: "medium" },
    durationSec: { defaultValue: 60 },
    originalMb: { defaultValue: 25 },
  },
  steps: [
    {
      id: "bitrate",
      toolId: "video_bitrate_changer",
      inputs: {
        width: fromInput("width"),
        height: fromInput("height"),
        fps: fromInput("fps"),
        quality: fromInput("quality"),
        durationSec: fromInput("durationSec"),
      },
    },
    {
      id: "compression",
      toolId: "video_compressor",
      inputs: {
        videoKbps: fromStep("bitrate", "videoKbps"),
        audioKbps: fromStep("bitrate", "audioKbps"),
        durationSec: fromInput("durationSec"),
        originalMb: fromInput("originalMb"),
      },
    },
  ],
  outputs: {
    videoKbps: fromStep("bitrate", "videoKbps"),
    projectedMb: fromStep("compression", "projectedMb"),
    savedPct: fromStep("compression", "savedPct"),
  },
  budget: { maxSteps: 2, maxParallel: 1, maxDurationMs: 10_000 },
  permissions: {
    allowedToolIds: ["video_bitrate_changer", "video_compressor"],
  },
};

export const MEDIA_WORKFLOWS: WorkflowDefinition[] = [
  mediaToneAnalysisWorkflow,
  mediaToneCleanupWorkflow,
  mediaVideoCompressionPlanWorkflow,
];

export const REFERENCE_WORKFLOWS: WorkflowDefinition[] = [
  jsonChecksumWorkflow,
  ...GENERATOR_WORKFLOWS,
  ...FINANCE_WORKFLOWS,
  ...DAILY_WORKFLOWS,
  ...MEDIA_WORKFLOWS,
  imageOptimizeWorkflow,
  pdfExtractRotateWorkflow,
  ...PDF_WORKFLOWS,
  ...IMAGE_WORKFLOWS,
];

export function workflowByTemplate(template: string) {
  return REFERENCE_WORKFLOWS.find((workflow) => workflow.id === template);
}

export type { StoredFileHandle };
