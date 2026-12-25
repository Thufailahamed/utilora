# Calculator Security and Input Validation

## Untrusted input

Every calculator input is validated twice:

1. The registry Zod schema enforces types, select membership, string length
   (20,000 characters per text field) and numeric bounds.
2. The formula re-checks its mathematical domain and throws a readable error
   for impossible input (division by zero, even root of a negative number,
   logarithm of a non-positive number, triangle inequality, singular matrix,
   probability outside 0–1, impossible dates, non-positive temperatures in
   kelvin, and so on).

The output is parsed against its declared schema before it leaves the runtime,
so a non-finite number, wrong type or undeclared key becomes a failed
execution rather than a wrong answer.

## No dynamic code evaluation

The only expression evaluator is the tokenizer/parser in
`packages/calculator-engine/index.ts`. It accepts numbers, whitelisted
functions, constants and caller-provided variables; it never calls `eval` or
`new Function`. Expression length (256), token count (256) and nesting depth
(32) are bounded. `validateExpression()` exposes the same parser for previews.

## Bounded work

- Matrix operations: 8×8 maximum.
- Lists and numeric fields: bounded by the schema and the group (up to 10,000
  values where stated).
- Iterative methods: at most 1,000 iterations.
- Sequences: at most 10,000 terms.
- Recursion: polynomial degree ≤ 20, factorial ≤ 170.
- Every loop terminates on a fixed bound, not on user-controlled recursion.

## No ambient capabilities

Calculators do not use the network, filesystem, clock, randomness or browser
storage. There is no upload path and no file field. They run in the browser
inline or in the local Web Worker, and in Node inside MCP/API/SDK/CLI
execution. Nothing is logged: the runtime never records input or output
payloads.

## Output safety

Outputs are numbers, booleans and plain strings. Text is rendered by React as
text (no `dangerouslySetInnerHTML`), so a formula or unit string cannot inject
markup. Arrays are bounded and long lists are truncated in the UI with a count
of the remaining items.

## Honest failure

A failed calculation keeps the user's input, explains the problem in an
`role="alert"` message and produces no result card. No calculator silently
returns `NaN`, `Infinity`, a zero placeholder or a random value.
