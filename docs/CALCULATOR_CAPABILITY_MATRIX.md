# Calculator Capability Matrix

Generated from the catalog (508 specs). Every calculator is a pure, deterministic calculation in `@utilora/calculator-engine`: no file input, no network, no WASM, no Canvas, no clock and no randomness.

## Platforms and environments

| Capability           | Value                                                              |
| -------------------- | ------------------------------------------------------------------ |
| Registry platforms   | web, iOS, Android, API, remote MCP, local MCP, CLI, SDK            |
| Runtime environments | browser, native, node, worker                                      |
| Side effects         | pure                                                               |
| Network access       | none                                                               |
| File access          | none                                                               |
| Timeout              | 10 seconds per execution                                           |
| Input size           | bounded string fields (20,000 characters each) plus finite numbers |
| Worker compatible    | yes                                                                |

## Per-calculator contract

| Calculator                                  | Topic        | Inputs | Outputs | Output kinds                          |
| ------------------------------------------- | ------------ | ------ | ------- | ------------------------------------- |
| Basic calculator                            | mathematics  | 1      | 2       | number, text                          |
| Scientific calculator                       | mathematics  | 2      | 3       | number, text                          |
| Percentage increase calculator              | everyday     | 2      | 3       | number, text                          |
| Percentage decrease calculator              | everyday     | 2      | 3       | number, text                          |
| Reverse percentage calculator               | everyday     | 2      | 2       | number, text                          |
| Fraction calculator                         | mathematics  | 5      | 5       | integer, number, text                 |
| Mixed number calculator                     | mathematics  | 7      | 5       | integer, number, text                 |
| Decimal calculator                          | mathematics  | 3      | 3       | number, text                          |
| Ratio calculator                            | mathematics  | 2      | 3       | text, number, integer                 |
| Proportion calculator                       | mathematics  | 3      | 2       | number, text                          |
| Average calculator                          | mathematics  | 1      | 5       | number, text, integer                 |
| Weighted average calculator                 | statistics   | 1      | 3       | number, integer                       |
| Greatest common divisor calculator          | mathematics  | 1      | 2       | integer                               |
| Least common multiple calculator            | mathematics  | 1      | 2       | number, integer                       |
| Prime number checker                        | mathematics  | 1      | 3       | boolean, text, integer                |
| Prime factorization calculator              | mathematics  | 1      | 4       | text, numbers, integer, boolean       |
| Factor calculator                           | mathematics  | 1      | 5       | numbers, integer, number, text        |
| Multiples calculator                        | mathematics  | 2      | 2       | numbers, text                         |
| Exponent calculator                         | mathematics  | 2      | 3       | number, text                          |
| Square root calculator                      | mathematics  | 1      | 3       | number, boolean, text                 |
| Cube root calculator                        | mathematics  | 1      | 2       | number, boolean                       |
| Nth root calculator                         | mathematics  | 2      | 3       | number, boolean, text                 |
| Logarithm calculator                        | mathematics  | 2      | 3       | number, text                          |
| Natural logarithm calculator                | mathematics  | 1      | 3       | number                                |
| Absolute value calculator                   | mathematics  | 1      | 2       | number, text                          |
| Modulo calculator                           | mathematics  | 2      | 3       | number, integer                       |
| Rounding calculator                         | mathematics  | 3      | 3       | number, integer                       |
| Significant figures calculator              | mathematics  | 2      | 3       | integer, number, text                 |
| Linear Equation Solver                      | mathematics  | 3      | 3       | number, text                          |
| Quadratic Equation Solver                   | mathematics  | 3      | 5       | numbers, number, text                 |
| Cubic Equation Solver                       | mathematics  | 4      | 5       | numbers, integer, text, number        |
| Quartic Equation Solver                     | mathematics  | 5      | 5       | numbers, integer, text, number        |
| Polynomial Addition Calculator              | mathematics  | 2      | 4       | text, integer, numbers                |
| Polynomial Subtraction Calculator           | mathematics  | 2      | 4       | text, integer, numbers                |
| Polynomial Multiplication Calculator        | mathematics  | 2      | 4       | text, integer, numbers                |
| Polynomial Division Calculator              | mathematics  | 2      | 4       | text, integer                         |
| Polynomial Evaluation Calculator            | mathematics  | 2      | 3       | number, integer, text                 |
| Polynomial Factorization Calculator         | mathematics  | 1      | 5       | text, numbers, integer, number        |
| Simplify Algebraic Expressions              | mathematics  | 1      | 5       | text, integer, numbers, number        |
| Expand Algebraic Expressions                | mathematics  | 1      | 5       | text, integer, numbers, number        |
| Two-Variable Equation System Solver         | mathematics  | 1      | 5       | number, text                          |
| Three-Variable Equation System Solver       | mathematics  | 1      | 5       | number, text                          |
| Linear Inequality Solver                    | mathematics  | 4      | 3       | number, text                          |
| Quadratic Inequality Solver                 | mathematics  | 4      | 4       | text, numbers, number                 |
| Absolute Value Equation Solver              | mathematics  | 3      | 3       | numbers, integer, text                |
| Exponential Equation Solver                 | mathematics  | 3      | 3       | number, text                          |
| Logarithmic Equation Solver                 | mathematics  | 2      | 3       | number, text                          |
| Arithmetic Sequence Calculator              | mathematics  | 3      | 4       | number, text                          |
| Geometric Sequence Calculator               | mathematics  | 3      | 4       | number, text                          |
| Arithmetic Series Calculator                | mathematics  | 3      | 3       | number                                |
| Geometric Series Calculator                 | mathematics  | 3      | 3       | number, text                          |
| Fibonacci Sequence Calculator               | mathematics  | 1      | 4       | number, text                          |
| Binomial Expansion Calculator               | mathematics  | 3      | 4       | text, numbers, integer, number        |
| Completing the Square Calculator            | mathematics  | 3      | 5       | text, number                          |
| Slope-Intercept Form Calculator             | mathematics  | 4      | 4       | number, text                          |
| Point-Slope Form Calculator                 | mathematics  | 3      | 4       | text, number                          |
| Function Evaluation Calculator              | mathematics  | 2      | 4       | number, text                          |
| Function Composition Calculator             | mathematics  | 3      | 3       | number, text                          |
| Circle Area Calculator                      | mathematics  | 1      | 3       | number                                |
| Circle Circumference Calculator             | mathematics  | 1      | 3       | number                                |
| Circle Sector Calculator                    | mathematics  | 2      | 4       | number                                |
| Circle Segment Calculator                   | mathematics  | 2      | 4       | number                                |
| Arc Length Calculator                       | mathematics  | 2      | 3       | number                                |
| Annulus Area Calculator                     | mathematics  | 2      | 4       | number                                |
| Ellipse Area Calculator                     | mathematics  | 2      | 4       | number                                |
| Ellipse Perimeter Calculator                | mathematics  | 2      | 3       | number, text                          |
| Triangle Area Calculator                    | mathematics  | 3      | 4       | number, text                          |
| Triangle Perimeter Calculator               | mathematics  | 3      | 3       | number                                |
| Right Triangle Calculator                   | mathematics  | 5      | 5       | number                                |
| Equilateral Triangle Calculator             | mathematics  | 1      | 5       | number                                |
| Isosceles Triangle Calculator               | mathematics  | 2      | 5       | number                                |
| Scalene Triangle Calculator                 | mathematics  | 3      | 5       | number                                |
| Heron's Formula Calculator                  | mathematics  | 3      | 4       | number, text                          |
| Pythagorean Theorem Calculator              | mathematics  | 2      | 3       | number                                |
| Rectangle Area Calculator                   | mathematics  | 2      | 3       | number                                |
| Rectangle Perimeter Calculator              | mathematics  | 2      | 3       | number                                |
| Square Area Calculator                      | mathematics  | 1      | 3       | number                                |
| Square Diagonal Calculator                  | mathematics  | 1      | 3       | number                                |
| Parallelogram Area Calculator               | mathematics  | 3      | 3       | number                                |
| Rhombus Area Calculator                     | mathematics  | 2      | 3       | number                                |
| Trapezoid Area Calculator                   | mathematics  | 3      | 3       | number, text                          |
| Kite Area Calculator                        | mathematics  | 2      | 2       | number, text                          |
| Regular Polygon Calculator                  | mathematics  | 2      | 4       | number                                |
| Polygon Interior Angle Calculator           | mathematics  | 1      | 4       | number, integer                       |
| Cube Volume Calculator                      | mathematics  | 1      | 3       | number                                |
| Cube Surface Area Calculator                | mathematics  | 1      | 3       | number                                |
| Rectangular Prism Calculator                | mathematics  | 3      | 4       | number                                |
| Sphere Volume Calculator                    | mathematics  | 1      | 3       | number                                |
| Sphere Surface Area Calculator              | mathematics  | 1      | 3       | number                                |
| Hemisphere Calculator                       | mathematics  | 1      | 3       | number                                |
| Cylinder Volume Calculator                  | mathematics  | 2      | 3       | number                                |
| Cylinder Surface Area Calculator            | mathematics  | 2      | 3       | number                                |
| Cone Volume Calculator                      | mathematics  | 2      | 3       | number                                |
| Cone Surface Area Calculator                | mathematics  | 2      | 3       | number                                |
| Pyramid Volume Calculator                   | mathematics  | 2      | 4       | number                                |
| Frustum Volume Calculator                   | mathematics  | 3      | 4       | number                                |
| Torus Volume Calculator                     | mathematics  | 2      | 2       | number                                |
| Capsule Volume Calculator                   | mathematics  | 2      | 3       | number                                |
| Sine calculator                             | mathematics  | 2      | 2       | number                                |
| Cosine calculator                           | mathematics  | 2      | 2       | number                                |
| Tangent calculator                          | mathematics  | 2      | 2       | number                                |
| Inverse sine calculator                     | mathematics  | 1      | 2       | number                                |
| Inverse cosine calculator                   | mathematics  | 1      | 2       | number                                |
| Inverse tangent calculator                  | mathematics  | 1      | 2       | number                                |
| Secant calculator                           | mathematics  | 2      | 2       | number                                |
| Cosecant calculator                         | mathematics  | 2      | 2       | number                                |
| Cotangent calculator                        | mathematics  | 2      | 2       | number                                |
| Degree to radian calculator                 | mathematics  | 1      | 2       | number                                |
| Radian to degree calculator                 | mathematics  | 1      | 2       | number                                |
| Law of sines calculator                     | mathematics  | 3      | 5       | number, integer, text                 |
| Law of cosines calculator                   | mathematics  | 5      | 5       | number                                |
| Distance between two points calculator      | mathematics  | 4      | 3       | number                                |
| Midpoint calculator                         | mathematics  | 4      | 2       | number                                |
| Line slope calculator                       | mathematics  | 4      | 3       | number                                |
| Line intersection calculator                | mathematics  | 6      | 2       | number                                |
| Point-to-line distance calculator           | mathematics  | 5      | 3       | number                                |
| Cartesian to polar calculator               | mathematics  | 2      | 3       | number                                |
| Polar to Cartesian calculator               | mathematics  | 3      | 2       | number                                |
| Derivative calculator                       | mathematics  | 2      | 2       | text, number                          |
| Second derivative calculator                | mathematics  | 2      | 3       | text, number                          |
| Partial derivative calculator               | mathematics  | 5      | 2       | text, number                          |
| Indefinite integral calculator              | mathematics  | 1      | 2       | text                                  |
| Definite integral calculator                | mathematics  | 3      | 2       | number                                |
| Numerical integration calculator            | mathematics  | 4      | 3       | number, integer                       |
| Limit calculator                            | mathematics  | 2      | 4       | text, boolean                         |
| Taylor series calculator                    | mathematics  | 3      | 2       | numbers, text                         |
| Maclaurin series calculator                 | mathematics  | 2      | 2       | numbers, text                         |
| Gradient calculator                         | mathematics  | 4      | 4       | number                                |
| Divergence calculator                       | mathematics  | 6      | 4       | number                                |
| Curl calculator                             | mathematics  | 6      | 4       | number                                |
| Tangent line calculator                     | mathematics  | 2      | 3       | number, text                          |
| Normal line calculator                      | mathematics  | 2      | 3       | number, text                          |
| Critical point calculator                   | mathematics  | 3      | 3       | numbers, integer, text                |
| Local extrema calculator                    | mathematics  | 3      | 3       | numbers, text                         |
| Inflection point calculator                 | mathematics  | 3      | 3       | numbers, integer, text                |
| Newton–Raphson calculator                   | mathematics  | 4      | 5       | number, integer, boolean, text        |
| Bisection method calculator                 | mathematics  | 5      | 5       | number, integer, boolean, text        |
| Secant method calculator                    | mathematics  | 5      | 5       | number, integer, boolean, text        |
| Trapezoidal rule calculator                 | mathematics  | 4      | 4       | number, integer                       |
| Simpson's rule calculator                   | mathematics  | 4      | 4       | number, integer                       |
| Linear interpolation calculator             | mathematics  | 5      | 3       | number, text                          |
| Polynomial interpolation calculator         | mathematics  | 2      | 3       | number, integer, numbers              |
| Euler's method calculator                   | mathematics  | 5      | 4       | number, integer, text                 |
| Matrix Addition Calculator                  | mathematics  | 2      | 2       | texts, text                           |
| Matrix Subtraction Calculator               | mathematics  | 2      | 2       | texts, text                           |
| Matrix Multiplication Calculator            | mathematics  | 2      | 2       | texts, text                           |
| Matrix Transpose Calculator                 | mathematics  | 1      | 2       | texts, text                           |
| Matrix Determinant Calculator               | mathematics  | 1      | 3       | number, boolean, text                 |
| Matrix Inverse Calculator                   | mathematics  | 1      | 3       | texts, number, text                   |
| Matrix Rank Calculator                      | mathematics  | 1      | 3       | integer, numbers, text                |
| Matrix Trace Calculator                     | mathematics  | 1      | 3       | number, numbers, text                 |
| Eigenvalue Calculator                       | mathematics  | 1      | 3       | numbers, text                         |
| Eigenvector Calculator                      | mathematics  | 1      | 3       | texts, numbers, text                  |
| Gaussian Elimination Calculator             | mathematics  | 1      | 4       | texts, text, integer                  |
| Reduced Row Echelon Form Calculator         | mathematics  | 1      | 3       | texts, integer, numbers               |
| LU Decomposition Calculator                 | mathematics  | 1      | 4       | texts, text, number                   |
| Vector Addition Calculator                  | mathematics  | 2      | 2       | numbers, integer                      |
| Vector Subtraction Calculator               | mathematics  | 2      | 2       | numbers, integer                      |
| Vector Magnitude Calculator                 | mathematics  | 1      | 4       | number, integer                       |
| Vector Dot Product Calculator               | mathematics  | 2      | 3       | number, integer, boolean              |
| Vector Cross Product Calculator             | mathematics  | 2      | 3       | numbers, number, boolean              |
| Angle Between Vectors Calculator            | mathematics  | 2      | 3       | number                                |
| Vector Projection Calculator                | mathematics  | 2      | 3       | numbers, number                       |
| Mean Calculator                             | statistics   | 1      | 4       | number, integer                       |
| Median Calculator                           | statistics   | 1      | 3       | number, numbers, integer              |
| Mode Calculator                             | statistics   | 1      | 4       | text, numbers, integer                |
| Range Calculator                            | statistics   | 1      | 4       | number, integer                       |
| Variance Calculator                         | statistics   | 1      | 5       | number                                |
| Standard Deviation Calculator               | statistics   | 1      | 5       | number                                |
| Population Standard Deviation Calculator    | statistics   | 1      | 4       | number, integer                       |
| Sample Standard Deviation Calculator        | statistics   | 1      | 4       | number, integer                       |
| Quartile Calculator                         | statistics   | 1      | 5       | number, integer                       |
| Interquartile Range Calculator              | statistics   | 1      | 4       | number, integer                       |
| Percentile Calculator                       | statistics   | 2      | 3       | number, integer                       |
| Z-Score Calculator                          | statistics   | 3      | 3       | number                                |
| Standard Error Calculator                   | statistics   | 1      | 4       | number, integer                       |
| Coefficient of Variation Calculator         | statistics   | 1      | 3       | number                                |
| Geometric Mean Calculator                   | statistics   | 1      | 3       | number, integer                       |
| Harmonic Mean Calculator                    | statistics   | 1      | 3       | number, integer                       |
| Root Mean Square Calculator                 | statistics   | 1      | 3       | number, integer                       |
| Pearson Correlation Calculator              | statistics   | 2      | 3       | number, integer                       |
| Spearman Correlation Calculator             | statistics   | 2      | 2       | number, integer                       |
| Linear Regression Calculator                | statistics   | 2      | 5       | number, text, integer                 |
| R-Squared Calculator                        | statistics   | 2      | 4       | number, integer                       |
| Covariance Calculator                       | statistics   | 2      | 3       | number, integer                       |
| Permutation Calculator                      | statistics   | 2      | 2       | number, text                          |
| Combination Calculator                      | statistics   | 2      | 2       | number, text                          |
| Factorial Calculator                        | statistics   | 1      | 3       | number, text, integer                 |
| Basic Probability Calculator                | statistics   | 2      | 3       | number                                |
| Conditional Probability Calculator          | statistics   | 2      | 2       | number                                |
| Bayes' Theorem Calculator                   | statistics   | 3      | 3       | number                                |
| Binomial Distribution Calculator            | statistics   | 3      | 4       | number                                |
| Normal Distribution Calculator              | statistics   | 5      | 4       | number                                |
| Poisson Distribution Calculator             | statistics   | 2      | 4       | number                                |
| Exponential Distribution Calculator         | statistics   | 2      | 5       | number                                |
| Confidence Interval Calculator              | statistics   | 4      | 5       | number                                |
| Sample Size Calculator                      | statistics   | 3      | 3       | integer, number                       |
| Chi-Square Test Calculator                  | statistics   | 2      | 3       | number, integer                       |
| Speed Calculator                            | science      | 2      | 3       | number                                |
| Velocity Calculator                         | science      | 3      | 3       | number                                |
| Acceleration Calculator                     | science      | 3      | 3       | number                                |
| Distance-Time Calculator                    | science      | 2      | 3       | number                                |
| Uniform Motion Calculator                   | science      | 3      | 2       | number                                |
| Uniformly Accelerated Motion Calculator     | science      | 3      | 3       | number                                |
| Free Fall Calculator                        | science      | 3      | 4       | number                                |
| Projectile Motion Calculator                | science      | 3      | 4       | number                                |
| Force Calculator                            | science      | 2      | 2       | number                                |
| Newton's Second Law Calculator              | science      | 4      | 3       | number                                |
| Weight Force Calculator                     | science      | 1      | 3       | number                                |
| Momentum Calculator                         | science      | 2      | 3       | number                                |
| Impulse Calculator                          | science      | 3      | 3       | number                                |
| Kinetic Energy Calculator                   | science      | 2      | 2       | number                                |
| Gravitational Potential Energy Calculator   | science      | 2      | 2       | number                                |
| Mechanical Work Calculator                  | science      | 3      | 2       | number                                |
| Mechanical Power Calculator                 | science      | 2      | 2       | number                                |
| Mechanical Efficiency Calculator            | science      | 2      | 3       | number, text                          |
| Friction Force Calculator                   | science      | 3      | 3       | number                                |
| Centripetal Force Calculator                | science      | 3      | 2       | number                                |
| Centripetal Acceleration Calculator         | science      | 2      | 2       | number                                |
| Angular Velocity Calculator                 | science      | 2      | 3       | number                                |
| Angular Acceleration Calculator             | science      | 3      | 3       | number                                |
| Torque Calculator                           | science      | 3      | 2       | number                                |
| Moment of Inertia Calculator                | science      | 3      | 4       | number, text                          |
| Rotational Kinetic Energy Calculator        | science      | 2      | 2       | number                                |
| Hooke's Law Calculator                      | science      | 2      | 2       | number                                |
| Spring Potential Energy Calculator          | science      | 3      | 2       | number                                |
| Simple Harmonic Motion Calculator           | science      | 3      | 5       | number                                |
| Pendulum Period Calculator                  | science      | 2      | 3       | number                                |
| Gravitational Force Calculator              | science      | 3      | 2       | number                                |
| Escape Velocity Calculator                  | science      | 2      | 2       | number                                |
| Orbital Velocity Calculator                 | science      | 2      | 4       | number                                |
| Pressure Calculator                         | science      | 2      | 3       | number                                |
| Density Calculator                          | science      | 2      | 2       | number                                |
| Buoyancy Calculator                         | science      | 3      | 4       | number, text                          |
| Hydrostatic Pressure Calculator             | science      | 2      | 3       | number                                |
| Fluid Flow Rate Calculator                  | science      | 5      | 3       | number                                |
| Bernoulli Equation Calculator               | science      | 6      | 2       | number                                |
| Reynolds Number Calculator                  | science      | 5      | 3       | number, text                          |
| Ohm's law calculator                        | engineering  | 4      | 4       | number                                |
| Electrical power calculator                 | engineering  | 2      | 3       | number                                |
| Electrical energy calculator                | engineering  | 2      | 3       | number                                |
| Voltage calculator                          | engineering  | 2      | 2       | number                                |
| Current calculator                          | engineering  | 2      | 3       | number                                |
| Resistance calculator                       | engineering  | 2      | 3       | number                                |
| Series resistance calculator                | engineering  | 1      | 3       | number, integer                       |
| Parallel resistance calculator              | engineering  | 1      | 3       | number, integer                       |
| Voltage divider calculator                  | engineering  | 3      | 4       | number                                |
| Current divider calculator                  | engineering  | 3      | 3       | number                                |
| Resistor color code calculator              | engineering  | 4      | 5       | number, text                          |
| LED resistor calculator                     | engineering  | 3      | 5       | number, text                          |
| Capacitor charge calculator                 | engineering  | 2      | 3       | number                                |
| Capacitor energy calculator                 | engineering  | 2      | 3       | number                                |
| Series capacitance calculator               | engineering  | 1      | 3       | number, integer                       |
| Parallel capacitance calculator             | engineering  | 1      | 3       | number, integer                       |
| RC time constant calculator                 | engineering  | 2      | 3       | number                                |
| RL time constant calculator                 | engineering  | 2      | 3       | number                                |
| Inductive reactance calculator              | engineering  | 2      | 2       | number                                |
| Capacitive reactance calculator             | engineering  | 2      | 2       | number                                |
| RLC impedance calculator                    | engineering  | 4      | 5       | number, text                          |
| Resonant frequency calculator               | engineering  | 2      | 3       | number                                |
| Transformer turns ratio calculator          | engineering  | 3      | 4       | number, text                          |
| Single-phase power calculator               | engineering  | 3      | 3       | number                                |
| Three-phase power calculator                | engineering  | 3      | 3       | number                                |
| Power factor calculator                     | engineering  | 2      | 3       | number                                |
| Battery runtime calculator                  | engineering  | 3      | 3       | number                                |
| Battery capacity calculator                 | engineering  | 2      | 3       | number                                |
| Electrical voltage drop calculator          | engineering  | 4      | 4       | number                                |
| Solar panel energy output calculator        | engineering  | 4      | 4       | number                                |
| Molar Mass Calculator                       | science      | 1      | 5       | number, text, integer                 |
| Molecular Weight Calculator                 | science      | 1      | 4       | number, integer, text                 |
| Mole Calculator                             | science      | 2      | 4       | number, text                          |
| Mole-to-Mass Calculator                     | science      | 2      | 3       | number, text                          |
| Mass-to-Mole Calculator                     | science      | 2      | 3       | number, text                          |
| Molarity Calculator                         | science      | 2      | 3       | number, text                          |
| Molality Calculator                         | science      | 2      | 2       | number, text                          |
| Normality Calculator                        | science      | 4      | 4       | number, text                          |
| Mole Fraction Calculator                    | science      | 1      | 4       | numbers, number, text                 |
| Solution Dilution Calculator                | science      | 5      | 3       | number, text                          |
| Mass Percentage Calculator                  | science      | 2      | 3       | number                                |
| Volume Percentage Calculator                | science      | 2      | 3       | number                                |
| Parts Per Million Calculator                | science      | 2      | 3       | number                                |
| Parts Per Billion Calculator                | science      | 2      | 3       | number                                |
| pH Calculator                               | science      | 1      | 5       | number, text                          |
| pOH Calculator                              | science      | 1      | 5       | number, text                          |
| Hydrogen Ion Concentration Calculator       | science      | 1      | 5       | number, text                          |
| Hydroxide Ion Concentration Calculator      | science      | 1      | 5       | number, text                          |
| Henderson-Hasselbalch Calculator            | science      | 3      | 4       | number, text                          |
| Ideal Gas Law Calculator                    | science      | 5      | 5       | number, text                          |
| Boyle's Law Calculator                      | science      | 5      | 3       | number, text                          |
| Charles's Law Calculator                    | science      | 5      | 3       | number, text                          |
| Gay-Lussac's Law Calculator                 | science      | 5      | 3       | number, text                          |
| Combined Gas Law Calculator                 | science      | 7      | 3       | number, text                          |
| Chemical Equation Balancer                  | science      | 1      | 4       | text, numbers, boolean                |
| Concrete Volume Calculator                  | construction | 4      | 3       | number                                |
| Concrete Slab Calculator                    | construction | 4      | 4       | number                                |
| Concrete Column Calculator                  | construction | 6      | 4       | number                                |
| Concrete Footing Calculator                 | construction | 5      | 3       | number                                |
| Concrete Beam Volume Calculator             | construction | 5      | 4       | number                                |
| Concrete Mix Quantity Estimator             | construction | 3      | 5       | number, integer                       |
| Cement Quantity Calculator                  | construction | 3      | 4       | number, integer                       |
| Sand Quantity Calculator                    | construction | 4      | 3       | number                                |
| Aggregate Quantity Calculator               | construction | 4      | 3       | number                                |
| Brick Quantity Calculator                   | construction | 6      | 4       | number, integer                       |
| Concrete Block Calculator                   | construction | 6      | 4       | number, integer                       |
| Mortar Quantity Calculator                  | construction | 8      | 5       | number, integer                       |
| Plaster Quantity Calculator                 | construction | 4      | 5       | number, integer                       |
| Paint Coverage Calculator                   | construction | 4      | 4       | number, integer                       |
| Tile Quantity Calculator                    | construction | 4      | 3       | number, integer                       |
| Flooring Calculator                         | construction | 3      | 3       | number                                |
| Carpet Quantity Calculator                  | construction | 4      | 4       | number, integer                       |
| Wallpaper Calculator                        | construction | 7      | 5       | number, integer                       |
| Roofing Area Calculator                     | construction | 5      | 4       | number                                |
| Roof Pitch Calculator                       | construction | 2      | 4       | number, text                          |
| Stair Geometry Calculator                   | construction | 2      | 5       | integer, number                       |
| Excavation Volume Calculator                | construction | 4      | 3       | number                                |
| Backfill Volume Calculator                  | construction | 5      | 3       | number                                |
| Gravel Quantity Calculator                  | construction | 4      | 5       | number                                |
| Asphalt Quantity Calculator                 | construction | 4      | 5       | number                                |
| Reinforcement Bar Weight Calculator         | construction | 4      | 4       | number                                |
| Steel Plate Weight Calculator               | construction | 4      | 4       | number                                |
| Steel Pipe Weight Calculator                | construction | 4      | 4       | number                                |
| Structural Section Area Calculator          | construction | 6      | 3       | number                                |
| Beam Reaction Calculator                    | construction | 4      | 4       | number                                |
| Simply Supported Beam Deflection Calculator | construction | 6      | 3       | number                                |
| Cantilever Beam Deflection Calculator       | construction | 6      | 3       | number                                |
| Bending Stress Calculator                   | construction | 5      | 2       | number                                |
| Shear Stress Calculator                     | construction | 6      | 2       | number                                |
| Soil Bearing Pressure Calculator            | construction | 4      | 4       | number, boolean                       |
| Gear Ratio Calculator                       | engineering  | 2      | 4       | number, text                          |
| Gear Speed Calculator                       | engineering  | 3      | 3       | number                                |
| Pulley Ratio Calculator                     | engineering  | 2      | 3       | number, text                          |
| Belt Length Calculator                      | engineering  | 3      | 2       | number                                |
| Shaft Power Calculator                      | engineering  | 2      | 3       | number                                |
| Mechanical Advantage Calculator             | engineering  | 3      | 3       | number                                |
| Hydraulic Force Calculator                  | engineering  | 2      | 2       | number                                |
| Hydraulic Power Calculator                  | engineering  | 2      | 3       | number                                |
| Pump Power Calculator                       | engineering  | 4      | 3       | number                                |
| Pipe Flow Velocity Calculator               | engineering  | 2      | 3       | number                                |
| Pipe Pressure Loss Calculator               | engineering  | 4      | 3       | number                                |
| Darcy-Weisbach Equation Calculator          | engineering  | 6      | 5       | number                                |
| Thermal Expansion Calculator                | engineering  | 4      | 3       | number                                |
| Linear Expansion Calculator                 | engineering  | 3      | 4       | number                                |
| Volumetric Expansion Calculator             | engineering  | 3      | 3       | number                                |
| Specific Heat Calculator                    | engineering  | 3      | 3       | number                                |
| Heat Transfer Calculator                    | engineering  | 4      | 4       | number                                |
| Thermal Resistance Calculator               | engineering  | 3      | 3       | number                                |
| Heat Conduction Calculator                  | engineering  | 4      | 3       | number                                |
| Convection Heat Transfer Calculator         | engineering  | 3      | 3       | number                                |
| Radiation Heat Transfer Calculator          | engineering  | 4      | 2       | number                                |
| Heat Exchanger LMTD Calculator              | engineering  | 5      | 3       | number                                |
| Carnot Efficiency Calculator                | engineering  | 2      | 4       | number                                |
| Stress-Strain Calculator                    | engineering  | 4      | 3       | number                                |
| Young's Modulus Calculator                  | engineering  | 2      | 2       | number                                |
| Fuel Consumption Calculator                 | everyday     | 2      | 4       | number                                |
| Fuel Cost Calculator                        | everyday     | 4      | 4       | number                                |
| Trip Fuel Calculator                        | everyday     | 4      | 3       | number                                |
| Travel Time Calculator                      | everyday     | 2      | 3       | number, text                          |
| Average Travel Speed Calculator             | everyday     | 2      | 3       | number                                |
| Vehicle Stopping Distance Estimator         | everyday     | 3      | 4       | number, text                          |
| Vehicle Braking Distance Estimator          | everyday     | 2      | 4       | number, text                          |
| Tire Size Calculator                        | everyday     | 4      | 5       | number                                |
| Tire Circumference Calculator               | everyday     | 3      | 5       | number                                |
| Speedometer Error Calculator                | everyday     | 3      | 5       | number                                |
| Engine Displacement Calculator              | everyday     | 3      | 4       | number                                |
| Engine Compression Ratio Calculator         | everyday     | 3      | 4       | number                                |
| Power-to-Weight Ratio Calculator            | everyday     | 2      | 3       | number                                |
| EV Charging Time Calculator                 | everyday     | 5      | 4       | number                                |
| EV Energy Consumption Calculator            | everyday     | 2      | 4       | number                                |
| Age Calculator                              | everyday     | 2      | 5       | integer                               |
| Date Difference Calculator                  | everyday     | 2      | 4       | integer, text                         |
| Days Between Dates Calculator               | everyday     | 4      | 5       | integer                               |
| Add Days to Date Calculator                 | everyday     | 2      | 3       | text, integer                         |
| Subtract Days from Date Calculator          | everyday     | 2      | 3       | text, integer                         |
| Business Days Calculator                    | everyday     | 3      | 4       | text, integer                         |
| Week Number Calculator                      | everyday     | 1      | 5       | integer, text                         |
| Day of the Week Calculator                  | everyday     | 1      | 4       | text, integer, boolean                |
| Leap Year Checker                           | everyday     | 1      | 4       | boolean, integer, text                |
| Time Duration Calculator                    | everyday     | 3      | 5       | integer, number, text                 |
| Hours and Minutes Calculator                | everyday     | 2      | 5       | integer, text, number                 |
| Time Addition Calculator                    | everyday     | 2      | 3       | text, integer, number                 |
| Time Subtraction Calculator                 | everyday     | 2      | 4       | text, integer, number                 |
| Countdown Calculator                        | everyday     | 2      | 5       | integer, text                         |
| Working Hours Calculator                    | everyday     | 4      | 5       | integer, number, text                 |
| GPA Calculator                              | mathematics  | 1      | 4       | number, integer, text                 |
| CGPA Calculator                             | mathematics  | 1      | 4       | number, integer, text                 |
| Weighted Grade Calculator                   | mathematics  | 1      | 4       | number, text, integer                 |
| Final Exam Grade Calculator                 | mathematics  | 3      | 3       | number, boolean, text                 |
| Required Exam Score Calculator              | mathematics  | 3      | 4       | number, boolean                       |
| Grade Percentage Calculator                 | mathematics  | 2      | 3       | number, text                          |
| Marks-to-Percentage Calculator              | mathematics  | 2      | 3       | number, text                          |
| Percentage-to-Marks Calculator              | mathematics  | 2      | 3       | number, integer                       |
| Attendance Percentage Calculator            | mathematics  | 3      | 3       | number, integer                       |
| Required Attendance Calculator              | mathematics  | 4      | 4       | integer, boolean, number              |
| Study Time Calculator                       | mathematics  | 4      | 4       | number                                |
| Scale Factor Calculator                     | mathematics  | 2      | 4       | number                                |
| Map Scale Calculator                        | mathematics  | 3      | 4       | number                                |
| Image Aspect Ratio Calculator               | mathematics  | 2      | 5       | text, number                          |
| Screen Size and Dimensions Calculator       | mathematics  | 4      | 5       | number                                |
| House Construction Cost Calculator          | construction | 12     | 7       | number, texts                         |
| Renovation Budget Calculator                | construction | 5      | 8       | number, integer, texts                |
| Construction Contingency Calculator         | construction | 5      | 6       | number                                |
| Material Wastage Calculator                 | construction | 5      | 7       | integer, number                       |
| Moving Cost Calculator                      | everyday     | 12     | 4       | number, text                          |
| Garden Soil Calculator                      | construction | 10     | 6       | number, integer                       |
| Plant Spacing Calculator                    | construction | 8      | 6       | integer, number                       |
| Room Dimensions Calculator                  | construction | 7      | 7       | number                                |
| Furniture Spacing Calculator                | construction | 7      | 6       | boolean, number                       |
| Home Solar System Calculator                | construction | 12     | 7       | integer, number                       |
| Roofing Materials Calculator                | construction | 11     | 6       | number, integer                       |
| Online Stopwatch                            | time         | 1      | 8       | integer, number, text, texts          |
| Countdown Timer                             | time         | 4      | 5       | integer, text, boolean, texts         |
| Online Alarm Clock                          | time         | 4      | 5       | text, integer                         |
| Pomodoro Timer                              | time         | 6      | 5       | integer, text, texts                  |
| Interval Timer                              | time         | 5      | 5       | integer, text, texts                  |
| Multiple Timers                             | time         | 1      | 6       | integer, text, texts                  |
| World Clock                                 | time         | 2      | 4       | integer, texts                        |
| Fullscreen Digital Clock                    | time         | 3      | 5       | text                                  |
| Analog Clock                                | time         | 1      | 4       | number, text                          |
| Event Countdown                             | time         | 3      | 6       | text, integer, boolean                |
| Time Zone Meeting Planner                   | time         | 3      | 4       | texts, text                           |
| Working Hours Tracker                       | time         | 2      | 6       | number, integer, texts                |
| Timesheet Calculator                        | time         | 5      | 6       | number, texts                         |
| Lap Timer                                   | time         | 3      | 7       | integer, number, text, texts          |
| Presentation Timer                          | time         | 2      | 5       | integer, number, boolean, texts       |
| Daily Planner                               | productivity | 4      | 5       | integer, text, texts                  |
| Weekly Planner                              | productivity | 3      | 5       | integer, number, text, texts          |
| Monthly Planner                             | productivity | 5      | 7       | text, integer, number, texts          |
| To-Do List                                  | productivity | 1      | 6       | integer, number, texts                |
| Task Board                                  | productivity | 2      | 7       | integer, number, texts                |
| Eisenhower Matrix                           | productivity | 1      | 6       | integer, texts                        |
| Habit Tracker                               | productivity | 4      | 6       | integer, number, boolean              |
| Goal Tracker                                | productivity | 6      | 6       | number, integer, boolean, text        |
| Focus Session Tracker                       | productivity | 1      | 7       | integer, number, text, texts          |
| Time Blocking Planner                       | productivity | 2      | 5       | integer, text, texts                  |
| Personal Kanban Board                       | productivity | 2      | 4       | integer, number, texts                |
| Quick Notes                                 | productivity | 3      | 6       | integer, number, text, texts, boolean |
| Daily Journal                               | productivity | 4      | 6       | integer, number, text                 |
| Project Checklist                           | productivity | 2      | 6       | number, integer, texts                |
| Productivity Dashboard                      | productivity | 6      | 6       | number, text                          |
| Interactive Calendar                        | calendar     | 3      | 6       | text, integer, texts                  |
| Birthday Tracker                            | calendar     | 3      | 4       | integer, text, texts                  |
| Anniversary Tracker                         | calendar     | 2      | 3       | text, texts                           |
| Event Planner                               | calendar     | 8      | 6       | integer, number, texts                |
| Holiday Calendar                            | calendar     | 3      | 4       | integer, text, texts                  |
| Recurring Event Planner                     | calendar     | 5      | 5       | integer, text, texts                  |
| Meeting Scheduler                           | calendar     | 3      | 4       | text, integer, texts                  |
| Availability Planner                        | calendar     | 4      | 5       | integer, text, texts                  |
| Calendar Event File Builder                 | calendar     | 8      | 5       | text, integer                         |
| Event Guest List Manager                    | calendar     | 2      | 7       | integer, boolean, texts               |
| Road Trip Planner                           | travel       | 5      | 7       | integer, number, texts                |
| Travel Packing Checklist                    | travel       | 6      | 4       | integer, texts                        |
| Travel Budget Planner                       | travel       | 5      | 6       | number, text, texts                   |
| Trip Itinerary Builder                      | travel       | 2      | 5       | integer, number, texts                |
| Travel Expense Tracker                      | travel       | 3      | 6       | number, boolean, texts                |
| Vehicle Mileage Tracker                     | travel       | 1      | 7       | integer, number, text, texts          |
| Parking Cost Calculator                     | travel       | 5      | 5       | integer, number, boolean              |
| Commute Cost Calculator                     | travel       | 8      | 5       | number, text                          |
| Luggage Weight Planner                      | travel       | 2      | 6       | number, boolean, text, texts          |
| Shopping List                               | shopping     | 3      | 6       | number, integer, text, texts          |
| Grocery List                                | shopping     | 3      | 6       | integer, number, texts                |
| Product Price Comparison                    | shopping     | 3      | 3       | text, texts                           |
| Unit Price Comparison                       | shopping     | 4      | 4       | text, number, texts                   |
| Shopping Budget Tracker                     | shopping     | 3      | 5       | number, boolean, texts                |
| Discount Comparison                         | shopping     | 3      | 3       | text, number, texts                   |
| Bulk Purchase Savings Calculator            | shopping     | 6      | 6       | number, boolean                       |
| Coupon Savings Calculator                   | shopping     | 3      | 5       | number, integer, texts                |
| Subscription Tracker                        | shopping     | 1      | 6       | number, text, texts                   |
| Purchase Decision Comparison                | shopping     | 2      | 2       | text, texts                           |
| Household Inventory Tracker                 | household    | 4      | 6       | integer, number, text, texts          |
| Home Maintenance Planner                    | household    | 2      | 4       | integer, text, texts                  |
| Cleaning Schedule Planner                   | household    | 3      | 3       | integer, number, texts                |
| Moving House Checklist                      | household    | 4      | 7       | integer, text, texts                  |
| Electricity Consumption Calculator          | household    | 6      | 7       | number                                |
| Electricity Cost Calculator                 | household    | 5      | 4       | number                                |
| Water Consumption Calculator                | household    | 5      | 5       | number                                |
| Appliance Running Cost Calculator           | household    | 4      | 4       | number, texts                         |
| Household Chore Planner                     | household    | 2      | 6       | integer, boolean, text, texts         |
| Room Organization Planner                   | household    | 3      | 5       | integer, texts                        |
| Weekly Meal Planner                         | cooking      | 3      | 5       | integer, texts                        |
| Recipe Organizer                            | cooking      | 2      | 5       | integer, number, text, texts          |
| Recipe Serving Adjuster                     | cooking      | 4      | 4       | number, integer, text, texts          |
| Ingredient Substitution Reference           | cooking      | 4      | 4       | integer, boolean, texts, text         |
| Kitchen Timer                               | cooking      | 1      | 4       | integer, text, texts                  |
| Cooking Schedule Planner                    | cooking      | 2      | 3       | text, number, texts                   |
| Grocery Quantity Planner                    | cooking      | 2      | 3       | integer, texts                        |
| Meal Cost Calculator                        | cooking      | 3      | 3       | number, texts                         |
| Pantry Inventory Tracker                    | cooking      | 3      | 5       | integer, texts                        |
| Food Expiry Tracker                         | cooking      | 3      | 6       | integer, texts, text                  |
| Family Schedule Planner                     | family       | 2      | 4       | integer, texts                        |
| Family Chore Assignment Tool                | family       | 2      | 4       | integer, boolean, texts               |
| Gift Idea Organizer                         | family       | 3      | 3       | number, texts                         |
| Gift Budget Planner                         | family       | 3      | 4       | number, texts                         |
| Party Planner                               | family       | 6      | 7       | integer, number, texts                |
| Wedding Planning Checklist                  | family       | 2      | 5       | integer, text, texts                  |
| Wedding Budget Planner                      | family       | 4      | 5       | number, boolean, texts                |
| Group Expense Organizer                     | family       | 3      | 4       | number, integer, texts                |
| Group Availability Planner                  | family       | 2      | 4       | integer, texts                        |
| Secret Santa Assignment Tool                | family       | 2      | 4       | integer, boolean, texts               |
| Weighted Decision Matrix                    | decisions    | 2      | 6       | text, integer, number, boolean, texts |
| Pros and Cons Analyzer                      | decisions    | 3      | 7       | number, text                          |
| Random Activity Picker                      | decisions    | 3      | 3       | integer, texts, text                  |
| Priority Ranking Tool                       | decisions    | 1      | 3       | text, texts                           |
| Choice Comparison Tool                      | decisions    | 2      | 3       | text, texts                           |
| Bookmark Organizer                          | digital      | 2      | 5       | integer, texts                        |
| Reading List Tracker                        | digital      | 1      | 6       | integer, text, texts                  |
| Movie and TV Watchlist                      | digital      | 1      | 6       | integer, number, text, texts          |
| Personal Collection Tracker                 | digital      | 1      | 5       | integer, number, text, texts          |
| Digital File Organization Planner           | digital      | 5      | 5       | integer, number, texts                |

## Known boundaries

- Results use IEEE-754 double precision; the display rounds, the stored value does not.
- Engineering and construction calculators are preliminary estimates, not code-compliance checks or professional advice.
- Distribution and special-function calculators rely on documented numerical approximations with stated error bounds.
- Symbolic calculus is deliberately bounded; unsupported expressions fail with an explicit message instead of a fabricated answer.
