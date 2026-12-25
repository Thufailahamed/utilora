# Calculator Precision and Accuracy

## Number representation

Calculator outputs are JavaScript numbers (IEEE-754 binary64, about 15–17
significant decimal digits). That is precise enough for the published use
cases, but it is not exact decimal arithmetic:

- `0.1 + 0.2` is `0.30000000000000004` in binary floating point.
- Very large integers lose exactness above `Number.MAX_SAFE_INTEGER`
  (9,007,199,254,740,991).
- Repeated operations accumulate rounding error.

Where decimal exactness matters, the engine uses its own arbitrary-precision
`Decimal` (BigInt unscaled value + scale) instead: the decimal calculator, unit
conversions and display formatting. Fraction arithmetic uses exact integer
numerators and denominators and rejects results outside the safe integer
range.

## Rounding

- `roundNumber(value, places, mode)` supports `half-up`, `half-even`, `floor`,
  `ceil` and `trunc`.
- Default display rounding is half-up; scientific and financial contexts that
  need banker's rounding can choose `half-even`.
- The website formats numbers for display (up to 12 significant digits). The
  stored value is not rounded by the renderer, so copying the raw value keeps
  full precision.
- Significant figures are counted from the written input so trailing zeros
  are preserved (`0.004560` has four).

## Exactness claims

| Result kind                                      | Claim                                                           |
| ------------------------------------------------ | --------------------------------------------------------------- |
| Integer arithmetic within the safe range         | exact                                                           |
| Fraction arithmetic within the safe range        | exact rational result, reduced                                  |
| Decimal calculator                               | exact decimal for + − ×, 20-place half-even for ÷               |
| Roots of perfect squares/cubes/powers            | detected by an exact integer check                              |
| Transcendental functions (sin, log, exp, gamma…) | IEEE-754 approximations of the standard library, not exact      |
| Normal CDF                                       | Abramowitz–Stegun `erfc` approximation, absolute error < 1.5e-7 |
| Inverse normal                                   | Acklam rational approximation, relative error < 1.15e-9         |
| Chi-square / Student-t tails                     | regularized incomplete gamma/beta series, tolerance 1e-15       |
| Numerical integration                            | adaptive Simpson with a reported error estimate                 |
| Definite integrals of polynomials                | checked against closed-form values in tests                     |
| Ellipse perimeter                                | Ramanujan's second approximation, labeled approximate           |
| Eigenvalues above 2×2                            | numeric characteristic-polynomial roots, tolerance 1e-12        |
| Projectile/free-fall                             | ideal vacuum models unless air resistance is explicitly absent  |

## Angles

Trigonometric functions accept degrees or radians through an explicit mode
field. Inverse functions return the principal value in the selected mode.
`tan(90°)` is rejected rather than returning a huge finite approximation.

## Special functions and bounds

- Factorial is limited to 170 (beyond that a double overflows to Infinity).
- Binomial distributions are limited to n ≤ 1000.
- Numerical root finding, integration and series run at most 1,000 iterations.
- Matrices are limited to 8×8.
- Symbolic calculus is bounded to polynomials and the documented standard
  terms; unsupported input fails with an explicit message.

## What we do not claim

- Exact symbolic equality over arbitrary expressions.
- Arbitrary-precision results for every calculator (only where documented).
- Professional engineering accuracy or code compliance. Construction and
  engineering results are preliminary estimates that require a qualified
  professional and local code checks.
- Statistical conclusions beyond the assumptions of the named test.
