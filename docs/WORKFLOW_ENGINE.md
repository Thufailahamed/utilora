# Workflow Engine (Phase 2)

`@utilora/workflow-engine` upgrades the hard-coded Phase 0/1 JSON→SHA-256 function into a validated DAG runner while preserving `formattedJsonChecksum()` for backward compatibility.

## Definition model

- `WorkflowDefinition`: `id`, `name`, `description?`, typed `inputs` definitions (`required`, `description`, `defaultValue`), `steps`, `outputs?`, `budget?`, `permissions?`.
- `WorkflowStep`: `id`, `toolId`, `inputs: Record<string, InputBinding>`, optional `when` condition. Bindings: `literal(value)`, `fromInput(key)`, `fromStep(stepId, path?)` with dot/bracket-index path resolution.
- `WorkflowCondition`: references a step output path with `equals`, `notEquals`, exists/truthy checks.
- Budgets: `maxSteps` (default 32), `maxParallel` (1–8, default 2), `maxDurationMs` (default 60s), `maxCredits`. Permissions: `allowedToolIds`, `allowedEnvironments`, `maxCreditCost` (merged with run-time overrides).
- No loops: cycles are rejected. Conditions are evaluated only after their dependency completes.

## Validation (`validateWorkflow`)

Checks id/name, step count budget, unique step ids, unknown tools, environment availability, permission allow-lists, credit cost limits, input keys against tool input JSON schema properties, binding input keys against workflow inputs, step dependencies existence/self-dependency, output path existence against source tool output JSON schema, condition references/path existence, workflow output bindings, budget ranges and topological **cycle detection** (Kahn). Returns `{valid, errors, order, dependencies}`. Execution refuses invalid workflows with `INVALID_WORKFLOW` before running any tools.

## Execution (`runWorkflow`)

- Resolves inputs/defaults, validates, then schedules steps dependency-first with controlled parallelism. Blocked dependents are skipped with a reason; independent branches continue for partial results.
- Per-step execution uses `@utilora/tool-runtime.execute` with environment/randomUUID/signal/files/real progress. Credits are reserved before execution (failed budget checks produce `BUDGET_EXCEEDED`), tool permissions enforced by validation; `creditsUsed` returned. Overall progress events fire on step completion; per-step progress/events forwarded only when reported.
- Cancellation aborts active step controllers and marks pending/cancelled steps; result state `cancelled`. Budget timeout aborts active steps and returns `timed-out`. Failed step states include structured error codes. Output binding failures become `outputErrors` (state failed) while step results remain available.
- **Partial results:** stepResults always included; `partial` flag true when some steps completed while others failed/cancelled/skipped.
- **Temporary file cleanup:** tracks `fileId` values in step outputs; intermediate files not referenced by final outputs are passed to `files.cleanupExecutionFiles()` (failures ignored). Final output files remain for preview/download until expiry.
- Results include events (workflow-start/step-state/step-progress/workflow-progress/workflow-end), durations, credits, intermediateFileIds.

## Reference workflows (genuinely implemented operations)

1. **`json-checksum`** (`jsonChecksumWorkflow`): `json_formatter` (format) → `sha256_checksum` on formatted text. Outputs `formatted`, `checksum`; validated with allowedToolIds and 2-step budget. Existing `formattedJsonChecksum()` remains.
2. **`image-optimize`** (`imageOptimizeWorkflow`): `image_resizer` (width/fit contain) → `image_compressor` (quality/format) using structured file references; outputs `fileId`, `filename`, `originalSize`, `resultSize`; intermediate resized file cleaned. Inputs: fileId, width (default 1280), quality (78), format (jpeg).
3. **`pdf-extract-rotate`** (`pdfExtractRotateWorkflow`): `pdf_page_extractor` → `pdf_page_rotator` (`pages: "all"`, degrees default "90") using structured file refs; outputs `fileId`, `filename`, `pageCount`, `originalSize`, `resultSize`; intermediate extracted PDF cleaned.

Tests create real PDF/PNG fixtures, execute all three workflows (Node), verify outputs and cleanup, cycle/mapping/budget/permission validation, condition skip, credit budget and cancellation. The visual workflow editor and arbitrary user-authored graphs stay deferred; local workflow runner UI currently exposes the JSON reference workflow; the new engine is ready for UI integration and future templates.
