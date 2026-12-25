import {
  defineCalculator,
  inputMatrix,
  inputNumberList,
  inputString,
  parseNumberList,
  type CalculatorInput,
  type CalculatorSpec,
} from "../core/spec.ts";

/* ------------------------------ shared limits ----------------------------- */

const MAX_DIMENSION = 8;
const PIVOT_TOLERANCE = 1e-12;
const MATRIX_HINT =
  "Rows separated by ; or new lines, columns by spaces or commas. Example: 1 2; 3 4";
const VECTOR_HINT = "Comma or space separated numbers, for example 3, 4 or 3 4";
const PARAMETER_NAMES = ["t", "s", "u", "v", "w", "z", "p", "q"];

type Matrix = number[][];
type ComplexValue = { real: number; imaginary: number };
type EigenPair = { eigenvalue: number; vector: number[] };

/* ---------------------------- matrix primitives --------------------------- */

function matrixFrom(input: CalculatorInput, key: string): Matrix {
  const matrix = inputMatrix(input, key);
  if (matrix.length > MAX_DIMENSION || matrix[0]!.length > MAX_DIMENSION)
    throw new Error(
      `Matrices are limited to ${MAX_DIMENSION} rows and ${MAX_DIMENSION} columns.`,
    );
  return matrix;
}

function requireSquare(matrix: Matrix, label = "The matrix"): Matrix {
  if (matrix.length !== matrix[0]!.length)
    throw new Error(
      `${label} must be square (the same number of rows and columns).`,
    );
  return matrix;
}

function requireSameSize(a: Matrix, b: Matrix): void {
  if (a.length !== b.length || a[0]!.length !== b[0]!.length)
    throw new Error(
      "Both matrices must have the same number of rows and columns.",
    );
}

function cloneMatrix(matrix: Matrix): Matrix {
  return matrix.map((row) => [...row]);
}

function assertFiniteMatrix(matrix: Matrix, label = "The result"): Matrix {
  if (matrix.some((row) => row.some((value) => !Number.isFinite(value))))
    throw new Error(`${label} is not finite; the numbers are too large.`);
  return matrix;
}

function addMatrices(a: Matrix, b: Matrix): Matrix {
  return a.map((row, index) =>
    row.map((value, column) => value + b[index]![column]!),
  );
}

function subtractMatrices(a: Matrix, b: Matrix): Matrix {
  return a.map((row, index) =>
    row.map((value, column) => value - b[index]![column]!),
  );
}

function multiplyMatrices(a: Matrix, b: Matrix): Matrix {
  if (a[0]!.length !== b.length)
    throw new Error(
      `The number of columns in the first matrix (${a[0]!.length}) must equal the number of rows in the second (${b.length}).`,
    );
  const rows = a.length;
  const columns = b[0]!.length;
  const inner = b.length;
  const product: Matrix = Array.from({ length: rows }, () =>
    Array<number>(columns).fill(0),
  );
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      let total = 0;
      for (let index = 0; index < inner; index++)
        total += a[row]![index]! * b[index]![column]!;
      product[row]![column] = total;
    }
  }
  return product;
}

function transposeMatrix(matrix: Matrix): Matrix {
  return matrix[0]!.map((_, column) => matrix.map((row) => row[column]!));
}

type LuDecomposition = {
  L: Matrix;
  U: Matrix;
  /** Original row indices in their final order, so P·A = L·U. */
  permutation: number[];
  swaps: number;
  singular: boolean;
};

function luDecompose(matrix: Matrix): LuDecomposition {
  const size = requireSquare(matrix).length;
  const working = cloneMatrix(matrix);
  const permutation = Array.from({ length: size }, (_, index) => index);
  let swaps = 0;
  let singular = false;

  for (let column = 0; column < size; column++) {
    let pivot = column;
    for (let row = column + 1; row < size; row++)
      if (Math.abs(working[row]![column]!) > Math.abs(working[pivot]![column]!))
        pivot = row;
    if (Math.abs(working[pivot]![column]!) <= PIVOT_TOLERANCE) {
      singular = true;
      continue;
    }
    if (pivot !== column) {
      [working[column], working[pivot]] = [working[pivot]!, working[column]!];
      [permutation[column], permutation[pivot]] = [
        permutation[pivot]!,
        permutation[column]!,
      ];
      swaps++;
    }
    for (let row = column + 1; row < size; row++) {
      const factor = working[row]![column]! / working[column]![column]!;
      working[row]![column] = factor;
      for (let k = column + 1; k < size; k++)
        working[row]![k] = working[row]![k]! - factor * working[column]![k]!;
    }
  }

  const L: Matrix = Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, column) =>
      row === column ? 1 : row > column ? working[row]![column]! : 0,
    ),
  );
  const U: Matrix = Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, column) =>
      column >= row ? working[row]![column]! : 0,
    ),
  );
  return { L, U, permutation, swaps, singular };
}

function determinantOf(matrix: Matrix): { value: number; singular: boolean } {
  const decomposition = luDecompose(matrix);
  if (decomposition.singular) return { value: 0, singular: true };
  let value = decomposition.swaps % 2 === 0 ? 1 : -1;
  for (let index = 0; index < decomposition.U.length; index++)
    value *= decomposition.U[index]![index]!;
  if (!Number.isFinite(value))
    throw new Error("The determinant is too large to represent.");
  return { value, singular: false };
}

function invertMatrix(matrix: Matrix): Matrix {
  const size = requireSquare(matrix).length;
  const augmented: Matrix = matrix.map((row, index) => [
    ...row,
    ...Array.from({ length: size }, (_, column) => (index === column ? 1 : 0)),
  ]);

  for (let column = 0; column < size; column++) {
    let pivot = column;
    for (let row = column + 1; row < size; row++)
      if (
        Math.abs(augmented[row]![column]!) >
        Math.abs(augmented[pivot]![column]!)
      )
        pivot = row;
    if (Math.abs(augmented[pivot]![column]!) <= PIVOT_TOLERANCE)
      throw new Error("The matrix is singular, so it has no inverse.");
    if (pivot !== column)
      [augmented[column], augmented[pivot]] = [
        augmented[pivot]!,
        augmented[column]!,
      ];
    const divisor = augmented[column]![column]!;
    for (let k = 0; k < 2 * size; k++)
      augmented[column]![k] = augmented[column]![k]! / divisor;
    for (let row = 0; row < size; row++) {
      if (row === column) continue;
      const factor = augmented[row]![column]!;
      if (factor === 0) continue;
      for (let k = 0; k < 2 * size; k++)
        augmented[row]![k] =
          augmented[row]![k]! - factor * augmented[column]![k]!;
    }
  }

  return assertFiniteMatrix(
    augmented.map((row) => row.slice(size)),
    "The inverse",
  );
}

type RrefResult = { matrix: Matrix; pivots: number[]; rank: number };

function rref(matrix: Matrix): RrefResult {
  const working = cloneMatrix(matrix);
  const rowCount = working.length;
  const columnCount = working[0]!.length;
  const pivots: number[] = [];
  let pivotRow = 0;

  for (let column = 0; column < columnCount && pivotRow < rowCount; column++) {
    let best = pivotRow;
    for (let row = pivotRow + 1; row < rowCount; row++)
      if (Math.abs(working[row]![column]!) > Math.abs(working[best]![column]!))
        best = row;
    if (Math.abs(working[best]![column]!) <= PIVOT_TOLERANCE) continue;
    if (best !== pivotRow)
      [working[pivotRow], working[best]] = [working[best]!, working[pivotRow]!];
    const divisor = working[pivotRow]![column]!;
    for (let k = column; k < columnCount; k++)
      working[pivotRow]![k] = working[pivotRow]![k]! / divisor;
    for (let row = 0; row < rowCount; row++) {
      if (row === pivotRow) continue;
      const factor = working[row]![column]!;
      if (Math.abs(factor) <= PIVOT_TOLERANCE) continue;
      for (let k = column; k < columnCount; k++)
        working[row]![k] = working[row]![k]! - factor * working[pivotRow]![k]!;
    }
    pivots.push(column);
    pivotRow++;
  }

  return { matrix: working, pivots, rank: pivots.length };
}

function nullSpaceBasis(matrix: Matrix): number[][] {
  const reduced = rref(matrix);
  const columnCount = matrix[0]!.length;
  const freeColumns = Array.from(
    { length: columnCount },
    (_, index) => index,
  ).filter((column) => !reduced.pivots.includes(column));
  return freeColumns.map((freeColumn) => {
    const vector = Array<number>(columnCount).fill(0);
    vector[freeColumn] = 1;
    reduced.pivots.forEach((pivotColumn, row) => {
      vector[pivotColumn] = -reduced.matrix[row]![freeColumn]!;
    });
    return vector;
  });
}

/* ------------------------------- eigen solver ----------------------------- */

function clampValue(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function approximatelyEqual(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
}

function isComplexValue(value: ComplexValue): boolean {
  return Math.abs(value.imaginary) > 1e-9 * Math.max(1, Math.abs(value.real));
}

function eigenvaluesOf2x2(matrix: Matrix): ComplexValue[] {
  const a = matrix[0]![0]!;
  const b = matrix[0]![1]!;
  const c = matrix[1]![0]!;
  const d = matrix[1]![1]!;
  const trace = a + d;
  const determinant = a * d - b * c;
  const discriminant = trace * trace - 4 * determinant;
  if (
    discriminant >=
    -1e-12 * Math.max(1, trace * trace, Math.abs(4 * determinant))
  ) {
    const root = Math.sqrt(Math.max(0, discriminant));
    return [
      { real: (trace + root) / 2, imaginary: 0 },
      { real: (trace - root) / 2, imaginary: 0 },
    ];
  }
  const real = trace / 2;
  const imaginary = Math.sqrt(-discriminant) / 2;
  return [
    { real, imaginary },
    { real, imaginary: -imaginary },
  ];
}

function eigenvaluesOf3x3(matrix: Matrix): ComplexValue[] {
  const a11 = matrix[0]![0]!;
  const a12 = matrix[0]![1]!;
  const a13 = matrix[0]![2]!;
  const a21 = matrix[1]![0]!;
  const a22 = matrix[1]![1]!;
  const a23 = matrix[1]![2]!;
  const a31 = matrix[2]![0]!;
  const a32 = matrix[2]![1]!;
  const a33 = matrix[2]![2]!;

  const trace = a11 + a22 + a33;
  const minorSum =
    a11 * a22 - a12 * a21 + (a11 * a33 - a13 * a31) + (a22 * a33 - a23 * a32);
  const determinant =
    a11 * (a22 * a33 - a23 * a32) -
    a12 * (a21 * a33 - a23 * a31) +
    a13 * (a21 * a32 - a22 * a31);

  // det(λI − A) = λ³ − trace·λ² + minorSum·λ − determinant
  const a = -trace;
  const b = minorSum;
  const c = -determinant;
  const p = b - (a * a) / 3;
  const q = (2 * a * a * a) / 27 - (a * b) / 3 + c;
  const discriminant = -(4 * p * p * p + 27 * q * q);
  const shift = -a / 3;
  const scale = Math.max(1, Math.abs(p) ** 3, q * q);

  if (discriminant > 1e-12 * scale && p < 0) {
    const radius = 2 * Math.sqrt(-p / 3);
    const cosine = clampValue(((3 * q) / (2 * p)) * Math.sqrt(-3 / p), -1, 1);
    const theta = Math.acos(cosine) / 3;
    return [0, 1, 2].map((index) => ({
      real: radius * Math.cos(theta - (2 * Math.PI * index) / 3) + shift,
      imaginary: 0,
    }));
  }

  const half = q / 2;
  const inner = half * half + (p * p * p) / 27;
  const sqrtInner = Math.sqrt(Math.max(0, inner));
  const depressedReal =
    Math.cbrt(-half + sqrtInner) + Math.cbrt(-half - sqrtInner);
  // The remaining quadratic t² + t₀t + (p + t₀²) has discriminant −(3t₀² + 4p).
  const pairImaginary =
    Math.sqrt(Math.max(0, 3 * depressedReal * depressedReal + 4 * p)) / 2;
  return [
    { real: depressedReal + shift, imaginary: 0 },
    { real: -depressedReal / 2 + shift, imaginary: pairImaginary },
    { real: -depressedReal / 2 + shift, imaginary: -pairImaginary },
  ];
}

function eigenvalueAnalysis(matrix: Matrix): ComplexValue[] {
  const size = requireSquare(matrix).length;
  if (size > 3)
    throw new Error("Eigenvalues are computed for matrices up to 3 × 3.");
  const values =
    size === 1
      ? [{ real: matrix[0]![0]!, imaginary: 0 }]
      : size === 2
        ? eigenvaluesOf2x2(matrix)
        : eigenvaluesOf3x3(matrix);
  return values.sort(
    (first, second) =>
      second.real - first.real || second.imaginary - first.imaginary,
  );
}

function vectorNorm(vector: readonly number[]): number {
  return Math.sqrt(vector.reduce((total, value) => total + value * value, 0));
}

function normalizeVector(vector: readonly number[]): number[] {
  const norm = vectorNorm(vector);
  return norm === 0 ? [...vector] : vector.map((value) => value / norm);
}

function eigenvectorsFor(matrix: Matrix, values: ComplexValue[]): EigenPair[] {
  const distinct: number[] = [];
  for (const value of values) {
    if (isComplexValue(value)) continue;
    if (!distinct.some((existing) => approximatelyEqual(existing, value.real)))
      distinct.push(value.real);
  }
  const pairs: EigenPair[] = [];
  for (const eigenvalue of distinct) {
    const shifted = matrix.map((row, rowIndex) =>
      row.map((value, columnIndex) =>
        rowIndex === columnIndex ? value - eigenvalue : value,
      ),
    );
    for (const vector of nullSpaceBasis(shifted))
      pairs.push({ eigenvalue, vector: normalizeVector(vector) });
  }
  return pairs;
}

function isDefective(values: ComplexValue[], pairs: EigenPair[]): boolean {
  const realValues = values
    .filter((value) => !isComplexValue(value))
    .map((value) => value.real);
  const distinct: number[] = [];
  for (const value of realValues)
    if (!distinct.some((existing) => approximatelyEqual(existing, value)))
      distinct.push(value);
  return distinct.some((value) => {
    const multiplicity = realValues.filter((other) =>
      approximatelyEqual(other, value),
    ).length;
    const found = pairs.filter((pair) =>
      approximatelyEqual(pair.eigenvalue, value),
    ).length;
    return found < multiplicity;
  });
}

/* ----------------------------- vector primitives -------------------------- */

function vectorFrom(input: CalculatorInput, key: string): number[] {
  return inputNumberList(input, key, { min: 2, max: 10 });
}

function requireSameLength(a: readonly number[], b: readonly number[]): void {
  if (a.length !== b.length)
    throw new Error("Both vectors must have the same number of components.");
}

function dotProduct(a: readonly number[], b: readonly number[]): number {
  return a.reduce((total, value, index) => total + value * b[index]!, 0);
}

function crossProduct(a: readonly number[], b: readonly number[]): number[] {
  if (a.length !== 3 || b.length !== 3)
    throw new Error(
      "The cross product is defined for 3D vectors (exactly 3 components).",
    );
  return [
    a[1]! * b[2]! - a[2]! * b[1]!,
    a[2]! * b[0]! - a[0]! * b[2]!,
    a[0]! * b[1]! - a[1]! * b[0]!,
  ];
}

/* -------------------------------- formatting ------------------------------ */

function formatValue(value: number): string {
  if (!Number.isFinite(value)) throw new Error("The result is not finite.");
  if (Math.abs(value) < 1e-12) return "0";
  return String(Number(value.toPrecision(10)));
}

function formatVector(vector: readonly number[]): string {
  return `[${vector.map(formatValue).join(", ")}]`;
}

function formatMatrix(matrix: Matrix): string[] {
  const widths = matrix[0]!.map((_, column) =>
    Math.max(...matrix.map((row) => formatValue(row[column]!).length)),
  );
  return matrix.map((row) =>
    row
      .map((value, column) => formatValue(value).padStart(widths[column]!))
      .join("  ")
      .trim(),
  );
}

function formatAugmented(rows: Matrix, coefficientColumns: number): string[] {
  const formatted = rows.map((row) => row.map(formatValue));
  const widths = Array.from({ length: coefficientColumns + 1 }, (_, column) =>
    Math.max(...formatted.map((row) => row[column]!.length)),
  );
  return formatted.map((row) => {
    const coefficients = row
      .slice(0, coefficientColumns)
      .map((value, column) => value.padStart(widths[column]!))
      .join("  ");
    const constant = row[coefficientColumns]!.padStart(
      widths[coefficientColumns]!,
    );
    return `${coefficients} | ${constant}`;
  });
}

function formatComplex(value: ComplexValue): string {
  if (!isComplexValue(value)) return formatValue(value.real);
  const sign = value.imaginary < 0 ? "−" : "+";
  return `${formatValue(value.real)} ${sign} ${formatValue(Math.abs(value.imaginary))}i`;
}

/* ------------------------ gaussian elimination helpers -------------------- */

function parseAugmentedSystem(raw: string): {
  coefficients: Matrix;
  constants: number[];
} {
  const lines = raw
    .split(/[;\n]+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) throw new Error("Enter at least one equation row.");
  const coefficients: Matrix = [];
  const constants: number[] = [];
  for (const line of lines) {
    const parts = line.split("|");
    if (parts.length !== 2)
      throw new Error(
        "Each row needs coefficients and a constant separated by |, for example 2 3 | 8.",
      );
    coefficients.push(parseNumberList(parts[0]!));
    const constant = parseNumberList(parts[1]!);
    if (constant.length !== 1)
      throw new Error("Each row must have exactly one constant after |.");
    constants.push(constant[0]!);
  }
  const width = coefficients[0]!.length;
  if (coefficients.some((row) => row.length !== width))
    throw new Error("Every row must have the same number of coefficients.");
  if (coefficients.length > MAX_DIMENSION || width > MAX_DIMENSION)
    throw new Error(
      `Systems are limited to ${MAX_DIMENSION} equations and ${MAX_DIMENSION} variables.`,
    );
  return { coefficients, constants };
}

function rowEchelon(augmented: Matrix, coefficientColumns: number): Matrix {
  const working = cloneMatrix(augmented);
  let pivotRow = 0;
  for (
    let column = 0;
    column < coefficientColumns && pivotRow < working.length;
    column++
  ) {
    let best = pivotRow;
    for (let row = pivotRow + 1; row < working.length; row++)
      if (Math.abs(working[row]![column]!) > Math.abs(working[best]![column]!))
        best = row;
    if (Math.abs(working[best]![column]!) <= PIVOT_TOLERANCE) continue;
    if (best !== pivotRow)
      [working[pivotRow], working[best]] = [working[best]!, working[pivotRow]!];
    for (let row = pivotRow + 1; row < working.length; row++) {
      const factor = working[row]![column]! / working[pivotRow]![column]!;
      if (factor === 0) continue;
      for (let k = column; k <= coefficientColumns; k++)
        working[row]![k] = working[row]![k]! - factor * working[pivotRow]![k]!;
    }
    pivotRow++;
  }
  return working;
}

function generalSolutionText(
  reduced: Matrix,
  pivots: readonly number[],
  variableCount: number,
): string[] {
  const freeColumns = Array.from(
    { length: variableCount },
    (_, index) => index,
  ).filter((column) => !pivots.includes(column));
  const parameterOf = new Map<number, string>();
  freeColumns.forEach((column, index) =>
    parameterOf.set(column, PARAMETER_NAMES[index] ?? `t${index + 1}`),
  );
  const lines: string[] = [];
  for (let variable = 0; variable < variableCount; variable++) {
    const pivotIndex = pivots.indexOf(variable);
    if (pivotIndex === -1) {
      lines.push(`x${variable + 1} = ${parameterOf.get(variable)!}`);
      continue;
    }
    const terms: string[] = [formatValue(reduced[pivotIndex]![variableCount]!)];
    for (const free of freeColumns) {
      const coefficient = reduced[pivotIndex]![free]!;
      if (Math.abs(coefficient) <= PIVOT_TOLERANCE) continue;
      const parameter = parameterOf.get(free)!;
      const magnitude = Math.abs(coefficient);
      const factor = approximatelyEqual(magnitude, 1)
        ? parameter
        : `${formatValue(magnitude)}${parameter}`;
      terms.push(`${coefficient < 0 ? "−" : "+"} ${factor}`);
    }
    lines.push(`x${variable + 1} = ${terms.join(" ")}`);
  }
  return lines;
}

/* ---------------------------------- specs --------------------------------- */

export const linearAlgebraSpecs: CalculatorSpec[] = [
  defineCalculator({
    id: "matrix_addition_calculator",
    name: "Matrix Addition Calculator",
    slug: "matrix-addition",
    topic: "mathematics",
    description: "Add two matrices of the same size element by element.",
    keywords: ["matrix sum", "add matrices", "matrix addition"],
    formula: {
      id: "linear_algebra.matrix_addition",
      expression: "C = A + B, cᵢⱼ = aᵢⱼ + bᵢⱼ",
      variables: "A, B = matrices with equal dimensions",
      assumptions: [
        "Both matrices must have the same dimensions.",
        "Matrices are limited to 8 × 8.",
      ],
      source: "Matrix algebra definition",
    },
    fields: [
      {
        key: "matrixA",
        label: "Matrix A",
        kind: "text",
        default: "1 2; 3 4",
        rows: 3,
        hint: MATRIX_HINT,
      },
      {
        key: "matrixB",
        label: "Matrix B",
        kind: "text",
        default: "5 6; 7 8",
        rows: 3,
        hint: MATRIX_HINT,
      },
    ],
    outputs: [
      { key: "sum", label: "A + B", kind: "texts" },
      { key: "dimensions", label: "Dimensions", kind: "text" },
    ],
    example: { matrixA: "1 2; 3 4", matrixB: "5 6; 7 8" },
    compute: (input) => {
      const a = matrixFrom(input, "matrixA");
      const b = matrixFrom(input, "matrixB");
      requireSameSize(a, b);
      const sum = assertFiniteMatrix(addMatrices(a, b));
      return {
        sum: formatMatrix(sum),
        dimensions: `${sum.length} × ${sum[0]!.length}`,
      };
    },
  }),

  defineCalculator({
    id: "matrix_subtraction_calculator",
    name: "Matrix Subtraction Calculator",
    slug: "matrix-subtraction",
    topic: "mathematics",
    description:
      "Subtract one matrix from another of the same size, element by element.",
    keywords: ["matrix difference", "subtract matrices", "A - B"],
    formula: {
      id: "linear_algebra.matrix_subtraction",
      expression: "C = A − B, cᵢⱼ = aᵢⱼ − bᵢⱼ",
      variables: "A, B = matrices with equal dimensions",
      assumptions: [
        "Both matrices must have the same dimensions.",
        "Matrices are limited to 8 × 8.",
      ],
      source: "Matrix algebra definition",
    },
    fields: [
      {
        key: "matrixA",
        label: "Matrix A",
        kind: "text",
        default: "5 6; 7 8",
        rows: 3,
        hint: MATRIX_HINT,
      },
      {
        key: "matrixB",
        label: "Matrix B",
        kind: "text",
        default: "1 2; 3 4",
        rows: 3,
        hint: MATRIX_HINT,
      },
    ],
    outputs: [
      { key: "difference", label: "A − B", kind: "texts" },
      { key: "dimensions", label: "Dimensions", kind: "text" },
    ],
    example: { matrixA: "5 6; 7 8", matrixB: "1 2; 3 4" },
    compute: (input) => {
      const a = matrixFrom(input, "matrixA");
      const b = matrixFrom(input, "matrixB");
      requireSameSize(a, b);
      const difference = assertFiniteMatrix(subtractMatrices(a, b));
      return {
        difference: formatMatrix(difference),
        dimensions: `${difference.length} × ${difference[0]!.length}`,
      };
    },
  }),

  defineCalculator({
    id: "matrix_multiplication_calculator",
    name: "Matrix Multiplication Calculator",
    slug: "matrix-multiplication",
    topic: "mathematics",
    description:
      "Multiply two matrices when the columns of the first match the rows of the second.",
    keywords: ["matrix product", "AB", "multiply matrices"],
    formula: {
      id: "linear_algebra.matrix_multiplication",
      expression: "(A·B)ᵢⱼ = Σₖ aᵢₖ · bₖⱼ",
      variables: "A = m × n matrix, B = n × p matrix",
      assumptions: [
        "The first matrix's column count must equal the second matrix's row count.",
        "Matrices are limited to 8 × 8.",
      ],
      source: "Matrix multiplication definition",
    },
    fields: [
      {
        key: "matrixA",
        label: "Matrix A",
        kind: "text",
        default: "1 2; 3 4",
        rows: 3,
        hint: MATRIX_HINT,
      },
      {
        key: "matrixB",
        label: "Matrix B",
        kind: "text",
        default: "5 6; 7 8",
        rows: 3,
        hint: MATRIX_HINT,
      },
    ],
    outputs: [
      { key: "product", label: "A · B", kind: "texts" },
      { key: "dimensions", label: "Dimensions", kind: "text" },
    ],
    example: { matrixA: "1 2; 3 4", matrixB: "5 6; 7 8" },
    compute: (input) => {
      const a = matrixFrom(input, "matrixA");
      const b = matrixFrom(input, "matrixB");
      const product = assertFiniteMatrix(multiplyMatrices(a, b));
      return {
        product: formatMatrix(product),
        dimensions: `(${a.length} × ${a[0]!.length}) · (${b.length} × ${b[0]!.length}) = ${product.length} × ${product[0]!.length}`,
      };
    },
  }),

  defineCalculator({
    id: "matrix_transpose_calculator",
    name: "Matrix Transpose Calculator",
    slug: "matrix-transpose",
    topic: "mathematics",
    description:
      "Flip a matrix across its diagonal, turning rows into columns.",
    keywords: ["transpose", "Aᵀ", "swap rows and columns"],
    formula: {
      id: "linear_algebra.matrix_transpose",
      expression: "(Aᵀ)ᵢⱼ = aⱼᵢ",
      variables: "A = m × n matrix",
      assumptions: ["Matrices are limited to 8 × 8."],
      source: "Matrix transpose definition",
    },
    fields: [
      {
        key: "matrix",
        label: "Matrix",
        kind: "text",
        default: "1 2 3; 4 5 6",
        rows: 3,
        hint: MATRIX_HINT,
      },
    ],
    outputs: [
      { key: "transpose", label: "Transpose Aᵀ", kind: "texts" },
      { key: "dimensions", label: "Dimensions", kind: "text" },
    ],
    example: { matrix: "1 2 3; 4 5 6" },
    compute: (input) => {
      const matrix = matrixFrom(input, "matrix");
      const transpose = transposeMatrix(matrix);
      return {
        transpose: formatMatrix(transpose),
        dimensions: `${matrix.length} × ${matrix[0]!.length} → ${transpose.length} × ${transpose[0]!.length}`,
      };
    },
  }),

  defineCalculator({
    id: "matrix_determinant_calculator",
    name: "Matrix Determinant Calculator",
    slug: "matrix-determinant",
    topic: "mathematics",
    description:
      "Find the determinant of a square matrix with LU decomposition and partial pivoting.",
    keywords: ["det", "determinant of 3x3", "matrix determinant"],
    formula: {
      id: "linear_algebra.matrix_determinant",
      expression:
        "det(A) = ∏ diag(U) · (−1)^swaps for the LU factorization with row swaps",
      variables: "A = square matrix, U = upper triangular factor",
      assumptions: [
        "The matrix must be square.",
        "A determinant below the 1e-12 pivot tolerance is reported as 0.",
      ],
      source: "Determinant definition and LU factorization",
    },
    fields: [
      {
        key: "matrix",
        label: "Matrix",
        kind: "text",
        default: "1 2; 3 4",
        rows: 3,
        hint: MATRIX_HINT,
      },
    ],
    outputs: [
      { key: "determinant", label: "Determinant", kind: "number" },
      { key: "singular", label: "Singular?", kind: "boolean" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { matrix: "1 2; 3 4" },
    compute: (input) => {
      const matrix = requireSquare(matrixFrom(input, "matrix"));
      const result = determinantOf(matrix);
      return {
        determinant: result.value,
        singular: result.singular,
        note: result.singular
          ? "The matrix is singular: its determinant is 0 and it has no inverse."
          : "A non-zero determinant means the matrix is invertible.",
      };
    },
  }),

  defineCalculator({
    id: "matrix_inverse_calculator",
    name: "Matrix Inverse Calculator",
    slug: "matrix-inverse",
    topic: "mathematics",
    description:
      "Invert a square matrix with Gauss-Jordan elimination and pivoting.",
    keywords: ["inverse matrix", "A⁻¹", "invert matrix"],
    formula: {
      id: "linear_algebra.matrix_inverse",
      expression: "A · A⁻¹ = I, computed by row reducing [A | I] to [I | A⁻¹]",
      variables: "A = square matrix, I = identity matrix",
      assumptions: [
        "The matrix must be square and non-singular.",
        "Pivots below 1e-12 are treated as zero.",
      ],
      source: "Gauss-Jordan elimination",
    },
    fields: [
      {
        key: "matrix",
        label: "Matrix",
        kind: "text",
        default: "4 7; 2 6",
        rows: 3,
        hint: MATRIX_HINT,
      },
    ],
    outputs: [
      { key: "inverse", label: "Inverse A⁻¹", kind: "texts" },
      { key: "determinant", label: "Determinant", kind: "number" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { matrix: "4 7; 2 6" },
    compute: (input) => {
      const matrix = requireSquare(matrixFrom(input, "matrix"));
      const inverse = invertMatrix(matrix);
      const determinant = determinantOf(matrix).value;
      return {
        inverse: formatMatrix(inverse),
        determinant,
        note: "Multiplying the matrix by this inverse gives the identity matrix.",
      };
    },
  }),

  defineCalculator({
    id: "matrix_rank_calculator",
    name: "Matrix Rank Calculator",
    slug: "matrix-rank",
    topic: "mathematics",
    description:
      "Find the rank of a matrix as the number of non-zero rows in its reduced form.",
    keywords: ["rank", "row rank", "linearly independent rows"],
    formula: {
      id: "linear_algebra.matrix_rank",
      expression: "rank(A) = number of non-zero rows in RREF(A)",
      variables: "A = m × n matrix",
      assumptions: [
        "Matrices are limited to 8 × 8.",
        "Values below the 1e-12 pivot tolerance count as zero.",
      ],
      source: "Rank-nullity theorem",
    },
    fields: [
      {
        key: "matrix",
        label: "Matrix",
        kind: "text",
        default: "1 2 3; 4 5 6; 7 8 9",
        rows: 4,
        hint: MATRIX_HINT,
      },
    ],
    outputs: [
      { key: "rank", label: "Rank", kind: "integer" },
      { key: "pivotColumns", label: "Pivot columns", kind: "numbers" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { matrix: "1 2 3; 4 5 6; 7 8 9" },
    compute: (input) => {
      const matrix = matrixFrom(input, "matrix");
      const reduced = rref(matrix);
      const maximum = Math.min(matrix.length, matrix[0]!.length);
      return {
        rank: reduced.rank,
        pivotColumns: reduced.pivots.map((column) => column + 1),
        note:
          reduced.rank === maximum
            ? `Full rank (${reduced.rank} of ${maximum}).`
            : `Rank deficient: rank ${reduced.rank} of ${maximum} possible.`,
      };
    },
  }),

  defineCalculator({
    id: "matrix_trace_calculator",
    name: "Matrix Trace Calculator",
    slug: "matrix-trace",
    topic: "mathematics",
    description: "Sum the main diagonal of a square matrix.",
    keywords: ["trace", "tr(A)", "sum of diagonal"],
    formula: {
      id: "linear_algebra.matrix_trace",
      expression: "tr(A) = Σᵢ aᵢᵢ",
      variables: "A = square matrix",
      assumptions: [
        "The matrix must be square.",
        "Matrices are limited to 8 × 8.",
      ],
      source: "Matrix trace definition",
    },
    fields: [
      {
        key: "matrix",
        label: "Matrix",
        kind: "text",
        default: "1 2; 3 4",
        rows: 3,
        hint: MATRIX_HINT,
      },
    ],
    outputs: [
      { key: "trace", label: "Trace", kind: "number" },
      { key: "diagonal", label: "Main diagonal", kind: "numbers" },
      { key: "dimensions", label: "Dimensions", kind: "text" },
    ],
    example: { matrix: "1 2; 3 4" },
    compute: (input) => {
      const matrix = requireSquare(matrixFrom(input, "matrix"));
      const diagonal = matrix.map((row, index) => row[index]!);
      return {
        trace: diagonal.reduce((total, value) => total + value, 0),
        diagonal,
        dimensions: `${matrix.length} × ${matrix.length}`,
      };
    },
  }),

  defineCalculator({
    id: "eigenvalue_calculator",
    name: "Eigenvalue Calculator",
    slug: "eigenvalue",
    topic: "mathematics",
    description:
      "Find the eigenvalues of a 1 × 1 to 3 × 3 matrix from its characteristic polynomial.",
    keywords: ["eigenvalues", "characteristic polynomial", "spectrum"],
    formula: {
      id: "linear_algebra.eigenvalues",
      expression: "det(A − λI) = 0",
      variables: "A = square matrix, λ = eigenvalue, I = identity matrix",
      assumptions: [
        "Supported for matrices up to 3 × 3.",
        "Complex eigenvalues are reported honestly and only their real parts are listed.",
      ],
      source: "Characteristic polynomial of a matrix",
    },
    fields: [
      {
        key: "matrix",
        label: "Matrix (1 × 1 to 3 × 3)",
        kind: "text",
        default: "2 1 1; 1 2 1; 1 1 2",
        rows: 4,
        hint: MATRIX_HINT,
      },
    ],
    outputs: [
      {
        key: "eigenvalues",
        label: "Eigenvalues (real parts)",
        kind: "numbers",
      },
      { key: "classification", label: "Classification", kind: "text" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { matrix: "2 1 1; 1 2 1; 1 1 2" },
    compute: (input) => {
      const matrix = requireSquare(matrixFrom(input, "matrix"));
      const values = eigenvalueAnalysis(matrix);
      const hasComplex = values.some(isComplexValue);
      const realValues = values.filter((value) => !isComplexValue(value));
      const distinct = new Set(
        realValues.map((value) => formatValue(value.real)),
      ).size;
      return {
        eigenvalues: values.map((value) => value.real),
        classification: hasComplex
          ? realValues.length === 0
            ? "Complex conjugate pair (no real eigenvalues)"
            : "One real eigenvalue plus a complex conjugate pair"
          : distinct === values.length
            ? `${values.length} distinct real eigenvalue${values.length === 1 ? "" : "s"}`
            : `All eigenvalues are real (${distinct} distinct, some repeated)`,
        note: hasComplex
          ? `Complex eigenvalues: ${values
              .filter(isComplexValue)
              .map(formatComplex)
              .join(", ")}. The eigenvalues output lists only real parts.`
          : `λ = ${values.map((value) => formatValue(value.real)).join(", ")}`,
      };
    },
  }),

  defineCalculator({
    id: "eigenvector_calculator",
    name: "Eigenvector Calculator",
    slug: "eigenvector",
    topic: "mathematics",
    description:
      "Find normalized real eigenvectors by solving (A − λI)v = 0 for each real eigenvalue.",
    keywords: ["eigenvectors", "null space", "A v = λ v"],
    formula: {
      id: "linear_algebra.eigenvectors",
      expression: "(A − λI)v = 0 with v ≠ 0, then v is normalized",
      variables: "A = square matrix, λ = eigenvalue, v = eigenvector",
      assumptions: [
        "Supported for matrices up to 3 × 3.",
        "Only real eigenvectors are listed; complex eigenvalues have none.",
      ],
      source: "Eigenvector definition and null space",
    },
    fields: [
      {
        key: "matrix",
        label: "Matrix (1 × 1 to 3 × 3)",
        kind: "text",
        default: "2 1; 1 2",
        rows: 3,
        hint: MATRIX_HINT,
      },
    ],
    outputs: [
      { key: "eigenvectors", label: "Eigenvectors", kind: "texts" },
      { key: "eigenvalues", label: "Real eigenvalues", kind: "numbers" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { matrix: "2 1; 1 2" },
    compute: (input) => {
      const matrix = requireSquare(matrixFrom(input, "matrix"));
      const values = eigenvalueAnalysis(matrix);
      const pairs = eigenvectorsFor(matrix, values);
      const hasComplex = values.some(isComplexValue);
      const notes = ["Eigenvectors are normalized to unit length."];
      if (hasComplex)
        notes.push(
          "Complex eigenvalues are omitted because they have no real eigenvectors.",
        );
      if (isDefective(values, pairs))
        notes.push(
          "The matrix is defective: a repeated eigenvalue has fewer independent eigenvectors than its multiplicity.",
        );
      return {
        eigenvectors: pairs.length
          ? pairs.map(
              (pair) =>
                `λ = ${formatValue(pair.eigenvalue)}: v = ${formatVector(pair.vector)}`,
            )
          : ["No real eigenvectors: the eigenvalues are complex."],
        eigenvalues: values
          .filter((value) => !isComplexValue(value))
          .map((value) => value.real),
        note: notes.join(" "),
      };
    },
  }),

  defineCalculator({
    id: "gaussian_elimination_calculator",
    name: "Gaussian Elimination Calculator",
    slug: "gaussian-elimination",
    topic: "mathematics",
    description:
      "Row reduce an augmented system, then report whether it has a unique, infinite or no solution.",
    keywords: ["solve linear system", "row reduction", "elimination"],
    formula: {
      id: "linear_algebra.gaussian_elimination",
      expression: "[A | b] → row echelon form, then back-substitute",
      variables: "A = coefficient matrix, b = constants, x = unknowns",
      assumptions: [
        "One equation per row, with coefficients and the constant separated by |.",
        "Systems are limited to 8 equations and 8 variables.",
      ],
      source: "Gaussian elimination",
    },
    fields: [
      {
        key: "system",
        label: "Augmented system",
        kind: "text",
        default: "2 1 | 5; 1 -1 | 1",
        rows: 4,
        hint: "One equation per row, for example 2 3 | 8; 1 -1 | 1.",
      },
    ],
    outputs: [
      { key: "eliminated", label: "Row echelon form", kind: "texts" },
      { key: "solution", label: "Solution", kind: "texts" },
      { key: "classification", label: "Classification", kind: "text" },
      { key: "rank", label: "Rank", kind: "integer" },
    ],
    example: { system: "2 1 | 5; 1 -1 | 1" },
    compute: (input) => {
      const { coefficients, constants } = parseAugmentedSystem(
        inputString(input, "system"),
      );
      const augmented = coefficients.map((row, index) => [
        ...row,
        constants[index]!,
      ]);
      const variableCount = coefficients[0]!.length;
      const echelon = rowEchelon(augmented, variableCount);
      const reduced = rref(augmented);
      const coefficientPivots = reduced.pivots.filter(
        (column) => column < variableCount,
      );
      const inconsistent = reduced.matrix.some(
        (row) =>
          row
            .slice(0, variableCount)
            .every((value) => Math.abs(value) <= PIVOT_TOLERANCE) &&
          Math.abs(row[variableCount]!) > PIVOT_TOLERANCE,
      );
      const unique =
        !inconsistent && coefficientPivots.length === variableCount;
      const freeVariables = variableCount - coefficientPivots.length;
      return {
        eliminated: formatAugmented(echelon, variableCount),
        solution: inconsistent
          ? ["The equations contradict each other, so there is no solution."]
          : generalSolutionText(
              reduced.matrix,
              coefficientPivots,
              variableCount,
            ),
        classification: inconsistent
          ? "No solution (inconsistent system)"
          : unique
            ? "Unique solution"
            : `Infinitely many solutions (${freeVariables} free variable${freeVariables === 1 ? "" : "s"})`,
        rank: coefficientPivots.length,
      };
    },
  }),

  defineCalculator({
    id: "reduced_row_echelon_form_calculator",
    name: "Reduced Row Echelon Form Calculator",
    slug: "reduced-row-echelon-form",
    topic: "mathematics",
    description:
      "Compute the reduced row echelon form of a matrix with its rank and pivot columns.",
    keywords: ["RREF", "row reduced", "Gauss-Jordan"],
    formula: {
      id: "linear_algebra.rref",
      expression: "RREF(A) via Gauss-Jordan elimination",
      variables: "A = m × n matrix",
      assumptions: [
        "Matrices are limited to 8 × 8.",
        "Values below the 1e-12 pivot tolerance count as zero.",
      ],
      source: "Reduced row echelon form definition",
    },
    fields: [
      {
        key: "matrix",
        label: "Matrix",
        kind: "text",
        default: "1 2 3; 4 5 6; 7 8 9",
        rows: 4,
        hint: MATRIX_HINT,
      },
    ],
    outputs: [
      { key: "rref", label: "RREF", kind: "texts" },
      { key: "rank", label: "Rank", kind: "integer" },
      { key: "pivotColumns", label: "Pivot columns", kind: "numbers" },
    ],
    example: { matrix: "1 2 3; 4 5 6; 7 8 9" },
    compute: (input) => {
      const matrix = matrixFrom(input, "matrix");
      const reduced = rref(matrix);
      return {
        rref: formatMatrix(reduced.matrix),
        rank: reduced.rank,
        pivotColumns: reduced.pivots.map((column) => column + 1),
      };
    },
  }),

  defineCalculator({
    id: "lu_decomposition_calculator",
    name: "LU Decomposition Calculator",
    slug: "lu-decomposition",
    topic: "mathematics",
    description:
      "Factor a square matrix into a lower and upper triangular matrix with partial pivoting.",
    keywords: ["LU factorization", "lower upper", "Doolittle with pivoting"],
    formula: {
      id: "linear_algebra.lu_decomposition",
      expression: "P·A = L·U",
      variables:
        "P = row permutation, L = unit lower triangular, U = upper triangular",
      assumptions: [
        "The matrix must be square and non-singular.",
        "Pivots below 1e-12 are treated as zero.",
      ],
      source: "LU factorization with partial pivoting",
    },
    fields: [
      {
        key: "matrix",
        label: "Matrix",
        kind: "text",
        default: "4 3; 6 3",
        rows: 3,
        hint: MATRIX_HINT,
      },
    ],
    outputs: [
      { key: "l", label: "L (lower triangular)", kind: "texts" },
      { key: "u", label: "U (upper triangular)", kind: "texts" },
      { key: "permutation", label: "Permutation", kind: "text" },
      { key: "determinant", label: "Determinant", kind: "number" },
    ],
    example: { matrix: "4 3; 6 3" },
    compute: (input) => {
      const matrix = requireSquare(matrixFrom(input, "matrix"));
      const decomposition = luDecompose(matrix);
      if (decomposition.singular)
        throw new Error(
          "The matrix is singular, so it has no LU decomposition with a non-zero pivot.",
        );
      let determinant = decomposition.swaps % 2 === 0 ? 1 : -1;
      for (let index = 0; index < decomposition.U.length; index++)
        determinant *= decomposition.U[index]![index]!;
      return {
        l: formatMatrix(decomposition.L),
        u: formatMatrix(decomposition.U),
        permutation: `Row order after pivoting: ${decomposition.permutation
          .map((index) => index + 1)
          .join(
            ", ",
          )} (${decomposition.swaps} swap${decomposition.swaps === 1 ? "" : "s"})`,
        determinant,
      };
    },
  }),

  defineCalculator({
    id: "vector_addition_calculator",
    name: "Vector Addition Calculator",
    slug: "vector-addition",
    topic: "mathematics",
    description: "Add two vectors component by component.",
    keywords: ["vector sum", "add vectors", "resultant vector"],
    formula: {
      id: "linear_algebra.vector_addition",
      expression: "a + b = (a₁ + b₁, a₂ + b₂, …, aₙ + bₙ)",
      variables: "a, b = vectors with equal dimension",
      assumptions: [
        "Both vectors must have the same number of components (2–10).",
      ],
      source: "Vector addition definition",
    },
    fields: [
      {
        key: "vectorA",
        label: "Vector a",
        kind: "text",
        default: "1, 2, 3",
        rows: 2,
        hint: VECTOR_HINT,
      },
      {
        key: "vectorB",
        label: "Vector b",
        kind: "text",
        default: "4, 5, 6",
        rows: 2,
        hint: VECTOR_HINT,
      },
    ],
    outputs: [
      { key: "result", label: "a + b", kind: "numbers" },
      { key: "dimension", label: "Dimension", kind: "integer" },
    ],
    example: { vectorA: "1, 2, 3", vectorB: "4, 5, 6" },
    compute: (input) => {
      const a = vectorFrom(input, "vectorA");
      const b = vectorFrom(input, "vectorB");
      requireSameLength(a, b);
      const result = a.map((value, index) => value + b[index]!);
      if (result.some((value) => !Number.isFinite(value)))
        throw new Error("The result is not finite; the numbers are too large.");
      return { result, dimension: result.length };
    },
  }),

  defineCalculator({
    id: "vector_subtraction_calculator",
    name: "Vector Subtraction Calculator",
    slug: "vector-subtraction",
    topic: "mathematics",
    description: "Subtract one vector from another component by component.",
    keywords: ["vector difference", "subtract vectors", "a - b"],
    formula: {
      id: "linear_algebra.vector_subtraction",
      expression: "a − b = (a₁ − b₁, a₂ − b₂, …, aₙ − bₙ)",
      variables: "a, b = vectors with equal dimension",
      assumptions: [
        "Both vectors must have the same number of components (2–10).",
      ],
      source: "Vector subtraction definition",
    },
    fields: [
      {
        key: "vectorA",
        label: "Vector a",
        kind: "text",
        default: "4, 5, 6",
        rows: 2,
        hint: VECTOR_HINT,
      },
      {
        key: "vectorB",
        label: "Vector b",
        kind: "text",
        default: "1, 2, 3",
        rows: 2,
        hint: VECTOR_HINT,
      },
    ],
    outputs: [
      { key: "result", label: "a − b", kind: "numbers" },
      { key: "dimension", label: "Dimension", kind: "integer" },
    ],
    example: { vectorA: "4, 5, 6", vectorB: "1, 2, 3" },
    compute: (input) => {
      const a = vectorFrom(input, "vectorA");
      const b = vectorFrom(input, "vectorB");
      requireSameLength(a, b);
      const result = a.map((value, index) => value - b[index]!);
      if (result.some((value) => !Number.isFinite(value)))
        throw new Error("The result is not finite; the numbers are too large.");
      return { result, dimension: result.length };
    },
  }),

  defineCalculator({
    id: "vector_magnitude_calculator",
    name: "Vector Magnitude Calculator",
    slug: "vector-magnitude",
    topic: "mathematics",
    description:
      "Find the length of a vector with the Euclidean norm plus squared length and Manhattan length.",
    keywords: ["vector length", "norm", "|v|"],
    formula: {
      id: "linear_algebra.vector_magnitude",
      expression: "|v| = √(v₁² + v₂² + … + vₙ²)",
      variables: "v = vector with 2–10 components",
      assumptions: ["Vectors have 2–10 components."],
      source: "Euclidean norm definition",
    },
    fields: [
      {
        key: "vector",
        label: "Vector",
        kind: "text",
        default: "3, 4",
        rows: 2,
        hint: VECTOR_HINT,
      },
    ],
    outputs: [
      { key: "magnitude", label: "Magnitude |v|", kind: "number" },
      { key: "squaredMagnitude", label: "Squared length", kind: "number" },
      { key: "manhattan", label: "Manhattan length", kind: "number" },
      { key: "dimension", label: "Dimension", kind: "integer" },
    ],
    example: { vector: "3, 4" },
    compute: (input) => {
      const vector = vectorFrom(input, "vector");
      const squaredMagnitude = dotProduct(vector, vector);
      return {
        magnitude: Math.sqrt(squaredMagnitude),
        squaredMagnitude,
        manhattan: vector.reduce((total, value) => total + Math.abs(value), 0),
        dimension: vector.length,
      };
    },
  }),

  defineCalculator({
    id: "vector_dot_product_calculator",
    name: "Vector Dot Product Calculator",
    slug: "vector-dot-product",
    topic: "mathematics",
    description:
      "Multiply two vectors into a scalar with the dot product and test orthogonality.",
    keywords: ["dot product", "scalar product", "a · b"],
    formula: {
      id: "linear_algebra.vector_dot_product",
      expression: "a · b = Σᵢ aᵢ bᵢ = |a| |b| cos θ",
      variables: "a, b = vectors with equal dimension",
      assumptions: [
        "Both vectors must have the same number of components (2–10).",
      ],
      source: "Dot product definition",
    },
    fields: [
      {
        key: "vectorA",
        label: "Vector a",
        kind: "text",
        default: "1, 2, 3",
        rows: 2,
        hint: VECTOR_HINT,
      },
      {
        key: "vectorB",
        label: "Vector b",
        kind: "text",
        default: "4, 5, 6",
        rows: 2,
        hint: VECTOR_HINT,
      },
    ],
    outputs: [
      { key: "dotProduct", label: "a · b", kind: "number" },
      { key: "dimension", label: "Dimension", kind: "integer" },
      { key: "orthogonal", label: "Orthogonal?", kind: "boolean" },
    ],
    example: { vectorA: "1, 2, 3", vectorB: "4, 5, 6" },
    compute: (input) => {
      const a = vectorFrom(input, "vectorA");
      const b = vectorFrom(input, "vectorB");
      requireSameLength(a, b);
      const product = dotProduct(a, b);
      if (!Number.isFinite(product))
        throw new Error(
          "The dot product is not finite; the numbers are too large.",
        );
      return {
        dotProduct: product,
        dimension: a.length,
        orthogonal:
          Math.abs(product) <=
          1e-12 * Math.max(1, vectorNorm(a) * vectorNorm(b)),
      };
    },
  }),

  defineCalculator({
    id: "vector_cross_product_calculator",
    name: "Vector Cross Product Calculator",
    slug: "vector-cross-product",
    topic: "mathematics",
    description:
      "Compute the 3D cross product of two vectors and its magnitude.",
    keywords: ["cross product", "vector product", "a × b"],
    formula: {
      id: "linear_algebra.vector_cross_product",
      expression: "a × b = (a₂b₃ − a₃b₂, a₃b₁ − a₁b₃, a₁b₂ − a₂b₁)",
      variables: "a, b = 3D vectors",
      assumptions: ["Both vectors must have exactly 3 components."],
      source: "Cross product definition",
    },
    fields: [
      {
        key: "vectorA",
        label: "Vector a (3D)",
        kind: "text",
        default: "1, 2, 3",
        rows: 2,
        hint: VECTOR_HINT,
      },
      {
        key: "vectorB",
        label: "Vector b (3D)",
        kind: "text",
        default: "4, 5, 6",
        rows: 2,
        hint: VECTOR_HINT,
      },
    ],
    outputs: [
      { key: "crossProduct", label: "a × b", kind: "numbers" },
      { key: "magnitude", label: "Magnitude", kind: "number" },
      {
        key: "perpendicularToBoth",
        label: "Perpendicular to both?",
        kind: "boolean",
      },
    ],
    example: { vectorA: "1, 2, 3", vectorB: "4, 5, 6" },
    compute: (input) => {
      const a = vectorFrom(input, "vectorA");
      const b = vectorFrom(input, "vectorB");
      const product = crossProduct(a, b);
      const magnitude = vectorNorm(product);
      return {
        crossProduct: product,
        magnitude,
        perpendicularToBoth:
          Math.abs(dotProduct(product, a)) <=
            1e-12 * Math.max(1, magnitude * vectorNorm(a)) &&
          Math.abs(dotProduct(product, b)) <=
            1e-12 * Math.max(1, magnitude * vectorNorm(b)),
      };
    },
  }),

  defineCalculator({
    id: "angle_between_vectors_calculator",
    name: "Angle Between Vectors Calculator",
    slug: "angle-between-vectors",
    topic: "mathematics",
    description:
      "Find the angle between two non-zero vectors from their dot product.",
    keywords: ["angle between vectors", "cosine similarity", "theta"],
    formula: {
      id: "linear_algebra.angle_between_vectors",
      expression: "θ = arccos((a · b) / (|a| |b|))",
      variables: "a, b = non-zero vectors with equal dimension",
      assumptions: [
        "Zero vectors are rejected because their angle is undefined.",
        "Both vectors must have the same number of components (2–10).",
      ],
      source: "Dot product definition",
    },
    fields: [
      {
        key: "vectorA",
        label: "Vector a",
        kind: "text",
        default: "1, 0",
        rows: 2,
        hint: VECTOR_HINT,
      },
      {
        key: "vectorB",
        label: "Vector b",
        kind: "text",
        default: "0, 1",
        rows: 2,
        hint: VECTOR_HINT,
      },
    ],
    outputs: [
      { key: "angleDegrees", label: "Angle (degrees)", kind: "number" },
      { key: "angleRadians", label: "Angle (radians)", kind: "number" },
      { key: "cosine", label: "Cosine of angle", kind: "number" },
    ],
    example: { vectorA: "1, 0", vectorB: "0, 1" },
    compute: (input) => {
      const a = vectorFrom(input, "vectorA");
      const b = vectorFrom(input, "vectorB");
      requireSameLength(a, b);
      const normA = vectorNorm(a);
      const normB = vectorNorm(b);
      if (normA === 0 || normB === 0)
        throw new Error("The angle is undefined for a zero vector.");
      const cosine = clampValue(dotProduct(a, b) / (normA * normB), -1, 1);
      const angleRadians = Math.acos(cosine);
      return {
        angleDegrees: (angleRadians * 180) / Math.PI,
        angleRadians,
        cosine,
      };
    },
  }),

  defineCalculator({
    id: "vector_projection_calculator",
    name: "Vector Projection Calculator",
    slug: "vector-projection",
    topic: "mathematics",
    description:
      "Project one vector onto another and split off the perpendicular component.",
    keywords: ["projection", "proj b a", "component of a along b"],
    formula: {
      id: "linear_algebra.vector_projection",
      expression: "proj_b(a) = ((a · b) / (b · b)) b",
      variables: "a = vector being projected, b = direction vector (non-zero)",
      assumptions: [
        "The direction vector b must be non-zero.",
        "Both vectors must have the same number of components (2–10).",
      ],
      source: "Orthogonal projection formula",
    },
    fields: [
      {
        key: "vectorA",
        label: "Vector a",
        kind: "text",
        default: "3, 4",
        rows: 2,
        hint: VECTOR_HINT,
      },
      {
        key: "vectorB",
        label: "Direction vector b",
        kind: "text",
        default: "1, 0",
        rows: 2,
        hint: VECTOR_HINT,
      },
    ],
    outputs: [
      { key: "projection", label: "Projection of a onto b", kind: "numbers" },
      { key: "scalar", label: "Scalar component", kind: "number" },
      {
        key: "orthogonalComponent",
        label: "Perpendicular component",
        kind: "numbers",
      },
    ],
    example: { vectorA: "3, 4", vectorB: "1, 0" },
    compute: (input) => {
      const a = vectorFrom(input, "vectorA");
      const b = vectorFrom(input, "vectorB");
      requireSameLength(a, b);
      const denominator = dotProduct(b, b);
      if (denominator === 0)
        throw new Error("Cannot project onto a zero vector.");
      const scalar = dotProduct(a, b) / denominator;
      const projection = b.map((value) => scalar * value);
      return {
        projection,
        scalar,
        orthogonalComponent: a.map(
          (value, index) => value - projection[index]!,
        ),
      };
    },
  }),
];
