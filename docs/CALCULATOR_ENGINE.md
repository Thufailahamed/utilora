# Calculator and Numerical Engine

`@utilora/calculator-engine` provides safe mathematical evaluation, arbitrary-precision decimals, statistics, unit conversion and calculation result contracts. It is pure TypeScript, fully local and Worker-compatible.

## Restricted expression parser (no eval)

- Tokenizer + recursive-descent/Pratt-like parser supporting numbers (decimal + scientific notation), `+ - * / % ^` (power right-associative, standard precedence, unary minus), parentheses, constants `pi`, `e`, `tau`, variables from an allow-listed object, functions `sqrt`, `abs`, `round`, `floor`, `ceil`, `ln`, `log` (optional base), `exp`, `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `min`, `max`, `pow`, angle mode radians/degrees.
- **No `eval` or `new Function`** anywhere. Expression length ≤256 chars, tokens ≤256, nesting depth ≤32, argument arity checks, finite-result enforcement, domain errors: division/modulo by zero, sqrt negative, log ≤0, invalid log base, asin/acos outside [-1,1], invalid variables/functions, trailing tokens, unexpected characters.
- `validateExpression(expression, variables?)` checks syntax/unknown identifiers without executing; `evaluateExpression(expression, options)` returns `{value, decimal, variables, functions}`.

## Decimal arithmetic

`Decimal` stores BigInt unscaled value + non-negative scale: `from` (string/number/bigint/Decimal, scientific notation), align/add/subtract/multiply/divide (precision default 20, rounding modes half-up/half-even/floor/ceil/trunc), modulo, `pow` (integer exponent; non-integer via number math), negate, normalize, round(places, mode), compare, toNumber, toString (trim option), toFixed, toJSON. Used for precision-sensitive financial calculations; `roundNumber`/`formatDecimal` helpers.

## Statistics & units

- `calculateStatistics(values)` → count, sum, mean, median, mode(s), min, max, sample variance, standard deviation, q1/q3; `percentile(values, p)` validates finite values and p 0–100. Empty/non-finite inputs throw.
- `convertUnit(value, from, to, units)` with `DEFAULT_UNITS` for length (m/km/cm/mm/mi/ft/in), mass (kg/g/lb/oz), temperature (C/F/K); rejects cross-family conversions, unknown units, non-finite values, temperatures below absolute zero.
- `createCalculationResult({value, formula, display?, unit?, steps?, assumptions?, warnings?, chartData?, exact?})` produces the reusable result contract (value, display, formula, unit, steps, assumptions, warnings, chartData, exact) and rejects non-finite values.

## Tests and boundaries

Tests cover precedence, exponent association, scientific notation, functions/domains, degree mode, variables, rejection of malicious identifiers/functions (`alert(1)`, `globalThis`), overlong expressions, decimal precision/rounding (`0.1+0.2`, `1/3` rounding, half-even), rounding helpers, statistics, unit conversion/errors. Financial/scientific tools must use this engine's decimal/statistics/formula validation; they must not use JS eval or expose infinite loops. Existing `percentage_calculator`/`unit_converter` registry tools remain for backward compatibility; future calculators should build on this engine.
