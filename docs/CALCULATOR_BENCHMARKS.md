# Calculator Benchmarks

Measured on 2026-12-22 with `scripts/calculator-benchmarks.ts` on an idle
machine. These are **Node numbers**, not browser claims: Node v24.16.0,
darwin/arm64, 20 runs per calculator after one warm-up, average milliseconds per
run. Rounding hides sub-microsecond work.

| Calculator                          | Id                                    | Average ms |
| ----------------------------------- | ------------------------------------- | ---------: |
| Critical point calculator           | `critical_point_calculator`           |     1.8803 |
| Inflection point calculator         | `inflection_point_calculator`         |     1.8427 |
| Local extrema calculator            | `local_extrema_calculator`            |     1.7865 |
| Trapezoidal rule calculator         | `trapezoidal_rule_calculator`         |     0.1640 |
| Simpson's rule calculator           | `simpson_rule_calculator`             |     0.1583 |
| Confidence interval calculator      | `confidence_interval_calculator`      |     0.0558 |
| Prime factorization calculator      | `prime_factorization_calculator`      |     0.0456 |
| Limit calculator                    | `limit_calculator`                    |     0.0359 |
| Taylor series calculator            | `taylor_series_calculator`            |     0.0352 |
| Gradient calculator                 | `gradient_calculator`                 |     0.0313 |
| Cubic equation solver               | `cubic_equation_solver`               |     0.0283 |
| Numerical integration calculator    | `numerical_integration_calculator`    |     0.0273 |
| Quartic equation solver             | `quartic_equation_solver`             |     0.0237 |
| Maclaurin series calculator         | `maclaurin_series_calculator`         |     0.0203 |
| Bisection method calculator         | `bisection_method_calculator`         |     0.0187 |
| Curl calculator                     | `curl_calculator`                     |     0.0171 |
| Chemical equation balancer          | `chemical_equation_balancer`          |     0.0167 |
| Newton–Raphson calculator           | `newton_raphson_calculator`           |     0.0155 |
| Polynomial factorization calculator | `polynomial_factorization_calculator` |     0.0133 |
| Molar mass calculator               | `molar_mass_calculator`               |     0.0126 |

Total across all 398 calculators: **6.72 ms average per full catalog pass**.

The three calculus searches dominate because they sample an expression on a
bounded grid. Everything else is well below a millisecond, so calculator pages
have no performance concerns at the documented input limits.

Reproduce:

```bash
node --experimental-strip-types scripts/calculator-benchmarks.ts
```

Browser timings for the new pages have not been measured; add them to
`scripts/browser-benchmarks.mjs` before making any browser performance claim.
