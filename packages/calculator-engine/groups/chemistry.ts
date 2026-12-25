/**
 * Chemistry calculators: molar mass, solution concentration, acid–base,
 * gas laws and chemical-equation balancing.
 *
 * Formula parsing supports nested parentheses/brackets, atom counts and
 * hydrate dots (CuSO4·5H2O). Atomic masses are IUPAC standard atomic weights;
 * elements without one use the mass number of their longest-lived isotope,
 * which every calculator says in its note.
 */

import { PHYSICAL_CONSTANTS } from "../constants.ts";
import { gcd } from "../core/math.ts";
import { roundTo } from "../core/precision.ts";
import {
  assertNonNegative,
  assertPositive,
  assertRange,
  defineCalculator,
  inputNumber,
  inputString,
  parseNumberList,
  type CalculatorInput,
  type CalculatorSpec,
} from "../core/spec.ts";

const n = (input: CalculatorInput, key: string) => inputNumber(input, key);
const s = (input: CalculatorInput, key: string) => inputString(input, key);

/** Ion product of water at 25 °C. */
const WATER_ION_PRODUCT = 1e-14;
const WATER_NOTE = "Assumes 25 °C, where pH + pOH = 14 (Kw = 1.0 × 10⁻¹⁴).";
const GAS_CONSTANT = PHYSICAL_CONSTANTS.gasConstant;
const AVOGADRO = PHYSICAL_CONSTANTS.avogadro;
const R_DISPLAY = "8.314462618";

/* ------------------------------ periodic table ----------------------------- */

type ChemicalElement = {
  symbol: string;
  name: string;
  atomicNumber: number;
  mass: number;
  /** False when `mass` is a longest-lived isotope mass number, not a standard weight. */
  standard: boolean;
};

/*
 * [symbol, name, atomic number, atomic mass, has standard atomic weight]
 * Standard atomic weights: IUPAC Commission on Isotopic Abundances (2021).
 * Elements with no standard atomic weight use the longest-lived isotope.
 */
const ELEMENT_ROWS: readonly (readonly [
  string,
  string,
  number,
  number,
  boolean?,
])[] = [
  ["H", "Hydrogen", 1, 1.008],
  ["He", "Helium", 2, 4.002602],
  ["Li", "Lithium", 3, 6.94],
  ["Be", "Beryllium", 4, 9.0121831],
  ["B", "Boron", 5, 10.81],
  ["C", "Carbon", 6, 12.011],
  ["N", "Nitrogen", 7, 14.007],
  ["O", "Oxygen", 8, 15.999],
  ["F", "Fluorine", 9, 18.998403163],
  ["Ne", "Neon", 10, 20.1797],
  ["Na", "Sodium", 11, 22.98976928],
  ["Mg", "Magnesium", 12, 24.305],
  ["Al", "Aluminium", 13, 26.9815384],
  ["Si", "Silicon", 14, 28.085],
  ["P", "Phosphorus", 15, 30.973761998],
  ["S", "Sulfur", 16, 32.06],
  ["Cl", "Chlorine", 17, 35.45],
  ["Ar", "Argon", 18, 39.95],
  ["K", "Potassium", 19, 39.0983],
  ["Ca", "Calcium", 20, 40.078],
  ["Sc", "Scandium", 21, 44.955908],
  ["Ti", "Titanium", 22, 47.867],
  ["V", "Vanadium", 23, 50.9415],
  ["Cr", "Chromium", 24, 51.9961],
  ["Mn", "Manganese", 25, 54.938043],
  ["Fe", "Iron", 26, 55.845],
  ["Co", "Cobalt", 27, 58.933194],
  ["Ni", "Nickel", 28, 58.6934],
  ["Cu", "Copper", 29, 63.546],
  ["Zn", "Zinc", 30, 65.38],
  ["Ga", "Gallium", 31, 69.723],
  ["Ge", "Germanium", 32, 72.63],
  ["As", "Arsenic", 33, 74.921595],
  ["Se", "Selenium", 34, 78.971],
  ["Br", "Bromine", 35, 79.904],
  ["Kr", "Krypton", 36, 83.798],
  ["Rb", "Rubidium", 37, 85.4678],
  ["Sr", "Strontium", 38, 87.62],
  ["Y", "Yttrium", 39, 88.90584],
  ["Zr", "Zirconium", 40, 91.224],
  ["Nb", "Niobium", 41, 92.90637],
  ["Mo", "Molybdenum", 42, 95.95],
  ["Tc", "Technetium", 43, 98, false],
  ["Ru", "Ruthenium", 44, 101.07],
  ["Rh", "Rhodium", 45, 102.90549],
  ["Pd", "Palladium", 46, 106.42],
  ["Ag", "Silver", 47, 107.8682],
  ["Cd", "Cadmium", 48, 112.414],
  ["In", "Indium", 49, 114.818],
  ["Sn", "Tin", 50, 118.71],
  ["Sb", "Antimony", 51, 121.76],
  ["Te", "Tellurium", 52, 127.6],
  ["I", "Iodine", 53, 126.90447],
  ["Xe", "Xenon", 54, 131.293],
  ["Cs", "Caesium", 55, 132.90545196],
  ["Ba", "Barium", 56, 137.327],
  ["La", "Lanthanum", 57, 138.90547],
  ["Ce", "Cerium", 58, 140.116],
  ["Pr", "Praseodymium", 59, 140.90766],
  ["Nd", "Neodymium", 60, 144.242],
  ["Pm", "Promethium", 61, 145, false],
  ["Sm", "Samarium", 62, 150.36],
  ["Eu", "Europium", 63, 151.964],
  ["Gd", "Gadolinium", 64, 157.25],
  ["Tb", "Terbium", 65, 158.925354],
  ["Dy", "Dysprosium", 66, 162.5],
  ["Ho", "Holmium", 67, 164.930328],
  ["Er", "Erbium", 68, 167.259],
  ["Tm", "Thulium", 69, 168.934218],
  ["Yb", "Ytterbium", 70, 173.045],
  ["Lu", "Lutetium", 71, 174.9668],
  ["Hf", "Hafnium", 72, 178.49],
  ["Ta", "Tantalum", 73, 180.94788],
  ["W", "Tungsten", 74, 183.84],
  ["Re", "Rhenium", 75, 186.207],
  ["Os", "Osmium", 76, 190.23],
  ["Ir", "Iridium", 77, 192.217],
  ["Pt", "Platinum", 78, 195.084],
  ["Au", "Gold", 79, 196.96657],
  ["Hg", "Mercury", 80, 200.592],
  ["Tl", "Thallium", 81, 204.38],
  ["Pb", "Lead", 82, 207.2],
  ["Bi", "Bismuth", 83, 208.9804],
  ["Po", "Polonium", 84, 209, false],
  ["At", "Astatine", 85, 210, false],
  ["Rn", "Radon", 86, 222, false],
  ["Fr", "Francium", 87, 223, false],
  ["Ra", "Radium", 88, 226, false],
  ["Ac", "Actinium", 89, 227, false],
  ["Th", "Thorium", 90, 232.0377],
  ["Pa", "Protactinium", 91, 231.03588],
  ["U", "Uranium", 92, 238.02891],
  ["Np", "Neptunium", 93, 237, false],
  ["Pu", "Plutonium", 94, 244, false],
  ["Am", "Americium", 95, 243, false],
  ["Cm", "Curium", 96, 247, false],
  ["Bk", "Berkelium", 97, 247, false],
  ["Cf", "Californium", 98, 251, false],
  ["Es", "Einsteinium", 99, 252, false],
  ["Fm", "Fermium", 100, 257, false],
  ["Md", "Mendelevium", 101, 258, false],
  ["No", "Nobelium", 102, 259, false],
  ["Lr", "Lawrencium", 103, 266, false],
  ["Rf", "Rutherfordium", 104, 267, false],
  ["Db", "Dubnium", 105, 268, false],
  ["Sg", "Seaborgium", 106, 269, false],
  ["Bh", "Bohrium", 107, 270, false],
  ["Hs", "Hassium", 108, 269, false],
  ["Mt", "Meitnerium", 109, 278, false],
  ["Ds", "Darmstadtium", 110, 281, false],
  ["Rg", "Roentgenium", 111, 282, false],
  ["Cn", "Copernicium", 112, 285, false],
  ["Nh", "Nihonium", 113, 286, false],
  ["Fl", "Flerovium", 114, 289, false],
  ["Mc", "Moscovium", 115, 290, false],
  ["Lv", "Livermorium", 116, 293, false],
  ["Ts", "Tennessine", 117, 294, false],
  ["Og", "Oganesson", 118, 294, false],
];

const ELEMENTS: ReadonlyMap<string, ChemicalElement> = new Map(
  ELEMENT_ROWS.map(([symbol, name, atomicNumber, mass, standard]) => [
    symbol,
    { symbol, name, atomicNumber, mass, standard: standard ?? true },
  ]),
);

/* ------------------------------ formula parsing ---------------------------- */

type FormulaMass = {
  mass: number;
  composition: string;
  totalAtoms: number;
  distinctElements: number;
  note: string;
};

/** Parse "Ca(OH)2", "K4[Fe(CN)6]" or "CuSO4·5H2O" into element counts. */
function parseFormulaCounts(raw: string): Map<string, number> {
  const text = raw.trim();
  if (!text) throw new Error("Enter a chemical formula.");
  if (text.length > 200)
    throw new Error("The formula is too long (maximum 200 characters).");
  const segments = text.split(/[·•*.]/);
  if (segments.some((segment) => !segment.trim()))
    throw new Error("The formula has an empty hydrate segment.");
  const total = new Map<string, number>();
  for (const segment of segments) {
    for (const [symbol, count] of parseSegment(segment.trim()))
      total.set(symbol, (total.get(symbol) ?? 0) + count);
  }
  if (total.size === 0)
    throw new Error("The formula does not contain any elements.");
  return total;
}

function parseSegment(segment: string): Map<string, number> {
  let index = 0;

  const readCount = (): number => {
    let digits = "";
    while (index < segment.length && /\d/.test(segment[index]!))
      digits += segment[index++];
    if (!digits) return 1;
    const value = Number(digits);
    if (!Number.isSafeInteger(value) || value <= 0)
      throw new Error(`Invalid atom count “${digits}”.`);
    return value;
  };

  const merge = (
    target: Map<string, number>,
    source: Map<string, number>,
    factor: number,
  ) => {
    for (const [symbol, count] of source)
      target.set(symbol, (target.get(symbol) ?? 0) + count * factor);
  };

  const parseGroup = (closing: string | null): Map<string, number> => {
    const counts = new Map<string, number>();
    while (index < segment.length) {
      const char = segment[index]!;
      if (closing && char === closing) {
        index++;
        return counts;
      }
      if (char === ")" || char === "]")
        throw new Error(`Unexpected “${char}” in the formula.`);
      if (char === "(" || char === "[") {
        const expected = char === "(" ? ")" : "]";
        index++;
        merge(counts, parseGroup(expected), readCount());
        continue;
      }
      if (!/[A-Z]/.test(char))
        throw new Error(`Unexpected character “${char}” in the formula.`);
      let symbol = char;
      index++;
      if (index < segment.length && /[a-z]/.test(segment[index]!)) {
        symbol += segment[index];
        index++;
      }
      if (!ELEMENTS.has(symbol))
        throw new Error(`Unknown element symbol “${symbol}”.`);
      merge(counts, new Map([[symbol, 1]]), readCount());
    }
    if (closing) throw new Error(`Missing “${closing}” in the formula.`);
    return counts;
  };

  const leading = /^(\d+)/.exec(segment);
  let multiplier = 1;
  if (leading) {
    multiplier = Number(leading[1]);
    if (!Number.isSafeInteger(multiplier) || multiplier <= 0)
      throw new Error(`Invalid formula multiplier “${leading[1]}”.`);
    index = leading[1]!.length;
  }
  const counts = parseGroup(null);
  if (counts.size === 0)
    throw new Error(`“${segment}” does not contain any elements.`);
  const result = new Map<string, number>();
  merge(result, counts, multiplier);
  return result;
}

function formulaMass(raw: string): FormulaMass {
  const counts = parseFormulaCounts(raw);
  const entries = [...counts.entries()].sort(
    (a, b) =>
      ELEMENTS.get(a[0])!.atomicNumber - ELEMENTS.get(b[0])!.atomicNumber,
  );
  let mass = 0;
  let totalAtoms = 0;
  const parts: string[] = [];
  const isotopeOnly: string[] = [];
  for (const [symbol, count] of entries) {
    const element = ELEMENTS.get(symbol)!;
    mass += element.mass * count;
    totalAtoms += count;
    if (!element.standard) isotopeOnly.push(`${symbol} (${element.mass})`);
    if (parts.length < 12)
      parts.push(
        `${symbol}: ${count} × ${element.mass} = ${roundTo(element.mass * count, 4)} g/mol`,
      );
  }
  if (entries.length > 12) parts.push(`… ${entries.length - 12} more elements`);
  if (!Number.isFinite(mass) || mass <= 0)
    throw new Error("The formula mass is out of range.");
  return {
    mass,
    composition: parts.join("; "),
    totalAtoms,
    distinctElements: entries.length,
    note: isotopeOnly.length
      ? `No standard atomic weight for ${isotopeOnly.join(", ")}; the longest-lived isotope mass number is used instead.`
      : "All elements use IUPAC standard atomic weights.",
  };
}

/* ---------------------------- equation balancing --------------------------- */

type Fraction = { numerator: bigint; denominator: bigint };

function bigGcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y) [x, y] = [y, x % y];
  return x;
}

function fraction(numerator: bigint, denominator = 1n): Fraction {
  if (denominator === 0n) throw new Error("Division by zero.");
  let top = numerator;
  let bottom = denominator;
  if (bottom < 0n) {
    top = -top;
    bottom = -bottom;
  }
  const divisor = bigGcd(top, bottom) || 1n;
  return { numerator: top / divisor, denominator: bottom / divisor };
}

const fractionSubtract = (a: Fraction, b: Fraction) =>
  fraction(
    a.numerator * b.denominator - b.numerator * a.denominator,
    a.denominator * b.denominator,
  );
const fractionMultiply = (a: Fraction, b: Fraction) =>
  fraction(a.numerator * b.numerator, a.denominator * b.denominator);
const fractionDivide = (a: Fraction, b: Fraction) =>
  fraction(a.numerator * b.denominator, a.denominator * b.numerator);
const fractionIsZero = (a: Fraction) => a.numerator === 0n;

/** Reduced row echelon form; returns a rational basis of the null space. */
function nullSpace(matrix: readonly Fraction[][]): Fraction[][] {
  const rows = matrix.length;
  const columns = rows > 0 ? matrix[0]!.length : 0;
  const work = matrix.map((row) => [...row]);
  const pivots: number[] = [];
  let rank = 0;
  for (let column = 0; column < columns && rank < rows; column++) {
    let pivot = rank;
    while (pivot < rows && fractionIsZero(work[pivot]![column]!)) pivot++;
    if (pivot === rows) continue;
    [work[rank], work[pivot]] = [work[pivot]!, work[rank]!];
    const scale = work[rank]![column]!;
    work[rank] = work[rank]!.map((value) => fractionDivide(value, scale));
    for (let row = 0; row < rows; row++) {
      if (row === rank) continue;
      const factor = work[row]![column]!;
      if (fractionIsZero(factor)) continue;
      work[row] = work[row]!.map((value, index) =>
        fractionSubtract(value, fractionMultiply(factor, work[rank]![index]!)),
      );
    }
    pivots.push(column);
    rank++;
  }
  const pivotSet = new Set(pivots);
  const freeColumns: number[] = [];
  for (let column = 0; column < columns; column++)
    if (!pivotSet.has(column)) freeColumns.push(column);
  return freeColumns.map((freeColumn) => {
    const vector: Fraction[] = Array.from({ length: columns }, () =>
      fraction(0n),
    );
    vector[freeColumn] = fraction(1n);
    pivots.forEach((pivotColumn, row) => {
      const value = work[row]![freeColumn]!;
      vector[pivotColumn] = fraction(-value.numerator, value.denominator);
    });
    return vector;
  });
}

const MAX_SAFE_BIGINT = 9007199254740991n;

function primitiveIntegerVector(vector: readonly Fraction[]): number[] {
  let common = 1n;
  for (const value of vector)
    common = (common / bigGcd(common, value.denominator)) * value.denominator;
  const integers = vector.map(
    (value) => value.numerator * (common / value.denominator),
  );
  let divisor = 0n;
  for (const value of integers) divisor = bigGcd(divisor, value);
  if (divisor === 0n) divisor = 1n;
  return integers.map((value) => {
    const reduced = value / divisor;
    if (reduced > MAX_SAFE_BIGINT || reduced < -MAX_SAFE_BIGINT)
      throw new Error(
        "The balanced coefficients are too large to represent exactly.",
      );
    return Number(reduced);
  });
}

/** Search small combinations of the basis for an all-positive integer solution. */
function findPositiveBalance(basis: readonly number[][]): number[] | null {
  const dimension = basis.length;
  const width = basis[0]!.length;
  if (dimension > 6)
    throw new Error(
      "This equation has too many independent balances to resolve.",
    );
  let best: number[] | null = null;
  let bestTotal = Infinity;
  let attempts = 0;
  const maxMultiplier = 6;
  const combination = new Array<number>(dimension).fill(0);
  const evaluate = () => {
    const vector = new Array<number>(width).fill(0);
    for (let row = 0; row < dimension; row++)
      for (let column = 0; column < width; column++)
        vector[column] =
          (vector[column] ?? 0) + combination[row]! * basis[row]![column]!;
    if (vector.some((value) => value <= 0)) return;
    const divisor = vector.reduce((total, value) => gcd(total, value), 0) || 1;
    const reduced = vector.map((value) => value / divisor);
    const total = reduced.reduce((sum, value) => sum + value, 0);
    if (total < bestTotal) {
      bestTotal = total;
      best = reduced;
    }
  };
  const search = (index: number) => {
    if (attempts > 200000) return;
    if (index === dimension) {
      if (combination.every((value) => value === 0)) return;
      attempts++;
      evaluate();
      return;
    }
    for (let value = -maxMultiplier; value <= maxMultiplier; value++) {
      combination[index] = value;
      search(index + 1);
    }
  };
  search(0);
  return best;
}

function balanceEquation(raw: string) {
  const text = raw.trim();
  if (!text) throw new Error("Enter a chemical equation.");
  if (text.length > 400)
    throw new Error("The equation is too long (maximum 400 characters).");
  const sides = text.split(/->|→|=>|=/);
  if (sides.length !== 2)
    throw new Error("Use exactly one arrow, for example: H2 + O2 -> H2O.");
  const splitSide = (side: string, label: string) => {
    const species = side
      .split("+")
      .map((item) => item.trim())
      .filter(Boolean);
    if (species.length === 0) throw new Error(`The ${label} side is empty.`);
    return species;
  };
  const reactants = splitSide(sides[0]!, "reactant");
  const products = splitSide(sides[1]!, "product");
  if (reactants.length + products.length > 12)
    throw new Error("At most 12 species are supported.");
  const species = [...reactants, ...products];
  const counts = species.map((item) => parseFormulaCounts(item));
  const signs = species.map((_, index) => (index < reactants.length ? 1 : -1));
  const elements = [
    ...new Set(counts.flatMap((count) => [...count.keys()])),
  ].sort();
  const matrix = elements.map((element) =>
    counts.map((count, index) =>
      fraction(BigInt(signs[index]! * (count.get(element) ?? 0))),
    ),
  );
  const basis = nullSpace(matrix).map(primitiveIntegerVector);
  const solution = basis.length > 0 ? findPositiveBalance(basis) : null;
  if (!solution) {
    return {
      equation:
        "Cannot be balanced: no positive whole-number coefficients satisfy the element counts.",
      coefficients: [] as number[],
      isBalanced: false,
      note: "Check each formula and make sure every element appears on both sides of the arrow.",
    };
  }
  const coefficientText = (value: number) => (value === 1 ? "" : String(value));
  const left = reactants
    .map((item, index) => `${coefficientText(solution[index]!)}${item}`)
    .join(" + ");
  const right = products
    .map(
      (item, index) =>
        `${coefficientText(solution[reactants.length + index]!)}${item}`,
    )
    .join(" + ");
  return {
    equation: `${left} → ${right}`,
    coefficients: solution,
    isBalanced: true,
    note:
      basis.length > 1
        ? "Multiple independent balances exist; the solution with the smallest coefficient total found is shown."
        : "The balance is unique up to multiplying every coefficient by the same number.",
  };
}

/* ---------------------------------- specs ---------------------------------- */

export const chemistrySpecs: CalculatorSpec[] = [
  defineCalculator({
    id: "molar_mass_calculator",
    name: "Molar Mass Calculator",
    slug: "molar-mass",
    topic: "science",
    description:
      "Calculate the molar mass of a chemical formula with nested groups, hydrate dots and standard atomic weights.",
    keywords: ["molar mass", "g/mol", "molecular mass", "CuSO4·5H2O"],
    formula: {
      id: "chemistry.molar_mass",
      expression: "M = Σ (atom count of each element × its atomic mass)",
      variables:
        "atom count = parsed from the formula, including group and hydrate multipliers",
      assumptions: [
        "Uses IUPAC standard atomic weights; elements without one use the longest-lived isotope mass number.",
        "The result is the average molar mass of the natural isotopic mixture.",
      ],
      source: "IUPAC Commission on Isotopic Abundances and Atomic Weights",
    },
    fields: [
      {
        key: "formula",
        label: "Chemical formula",
        kind: "text",
        default: "CuSO4·5H2O",
        rows: 2,
        hint: "Examples: H2O, Ca(OH)2, K4[Fe(CN)6], CuSO4·5H2O.",
      },
    ],
    outputs: [
      { key: "molarMass", label: "Molar mass", kind: "number", unit: "g/mol" },
      { key: "composition", label: "Element breakdown", kind: "text" },
      { key: "totalAtoms", label: "Atoms per formula unit", kind: "integer" },
      { key: "distinctElements", label: "Distinct elements", kind: "integer" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { formula: "CuSO4·5H2O" },
    compute: (input) => {
      const result = formulaMass(s(input, "formula"));
      return {
        molarMass: result.mass,
        composition: result.composition,
        totalAtoms: result.totalAtoms,
        distinctElements: result.distinctElements,
        note: result.note,
      };
    },
  }),

  defineCalculator({
    id: "molecular_weight_calculator",
    name: "Molecular Weight Calculator",
    slug: "molecular-weight",
    topic: "science",
    description:
      "Find the molecular weight of a formula in unified atomic mass units and the mass of one molecule.",
    keywords: ["molecular weight", "u", "dalton", "molecule mass"],
    formula: {
      id: "chemistry.molecular_weight",
      expression:
        "Mr = Σ (atom count × atomic mass) in u; m_molecule = Mr × 10⁻³ / Nₐ",
      variables: "Nₐ = Avogadro constant (6.02214076 × 10²³ mol⁻¹)",
      assumptions: [
        "The numeric value in u equals the molar mass in g/mol.",
        "Uses IUPAC standard atomic weights; elements without one use the longest-lived isotope mass number.",
      ],
      source:
        "IUPAC atomic weights and the definition of the unified atomic mass unit",
    },
    fields: [
      {
        key: "formula",
        label: "Chemical formula",
        kind: "text",
        default: "C6H12O6",
        rows: 2,
        hint: "Examples: H2O, CO2, C6H12O6.",
      },
    ],
    outputs: [
      {
        key: "molecularWeight",
        label: "Molecular weight",
        kind: "number",
        unit: "u",
      },
      {
        key: "moleculeMassKg",
        label: "Mass of one molecule",
        kind: "number",
        unit: "kg",
      },
      { key: "atomCount", label: "Atoms per molecule", kind: "integer" },
      { key: "composition", label: "Element breakdown", kind: "text" },
    ],
    example: { formula: "C6H12O6" },
    compute: (input) => {
      const result = formulaMass(s(input, "formula"));
      const moleculeMassKg = result.mass / 1000 / AVOGADRO;
      if (!Number.isFinite(moleculeMassKg) || moleculeMassKg <= 0)
        throw new Error("The molecular mass is out of range.");
      return {
        molecularWeight: result.mass,
        moleculeMassKg,
        atomCount: result.totalAtoms,
        composition: result.composition,
      };
    },
  }),

  defineCalculator({
    id: "mole_calculator",
    name: "Mole Calculator",
    slug: "mole",
    topic: "science",
    description:
      "Convert a mass of substance into moles, millimoles and number of entities.",
    keywords: ["moles", "n = m/M", "amount of substance"],
    formula: {
      id: "chemistry.mole",
      expression: "n = m / M; N = n × Nₐ",
      variables:
        "m = mass in g, M = molar mass in g/mol, Nₐ = Avogadro constant",
      assumptions: ["The substance is pure and its molar mass is known."],
      source: "IUPAC definition of the mole",
    },
    fields: [
      {
        key: "mass",
        label: "Mass (g)",
        kind: "number",
        default: 18.015,
        min: 0,
      },
      {
        key: "molarMass",
        label: "Molar mass (g/mol)",
        kind: "number",
        default: 18.015,
        min: 0,
      },
    ],
    outputs: [
      { key: "moles", label: "Amount", kind: "number", unit: "mol" },
      { key: "millimoles", label: "Amount", kind: "number", unit: "mmol" },
      { key: "entities", label: "Entities (molecules)", kind: "number" },
      { key: "formula", label: "Calculation", kind: "text" },
    ],
    example: { mass: 18.015, molarMass: 18.015 },
    compute: (input) => {
      const mass = assertNonNegative(n(input, "mass"), "Mass");
      const molarMass = assertPositive(n(input, "molarMass"), "Molar mass");
      const moles = mass / molarMass;
      const entities = moles * AVOGADRO;
      if (!Number.isFinite(entities))
        throw new Error("The number of entities is out of range.");
      return {
        moles,
        millimoles: moles * 1000,
        entities,
        formula: `n = m / M = ${mass} g ÷ ${molarMass} g/mol = ${roundTo(moles, 6)} mol`,
      };
    },
  }),

  defineCalculator({
    id: "mole_to_mass_calculator",
    name: "Mole-to-Mass Calculator",
    slug: "mole-to-mass",
    topic: "science",
    description:
      "Convert an amount in moles to a mass in grams using the molar mass.",
    keywords: ["moles to grams", "m = n × M", "mole conversion"],
    formula: {
      id: "chemistry.mole_to_mass",
      expression: "m = n × M",
      variables: "n = amount in mol, M = molar mass in g/mol",
      source: "IUPAC definition of the mole",
    },
    fields: [
      {
        key: "moles",
        label: "Amount (mol)",
        kind: "number",
        default: 2,
        min: 0,
      },
      {
        key: "molarMass",
        label: "Molar mass (g/mol)",
        kind: "number",
        default: 58.44,
        min: 0,
      },
    ],
    outputs: [
      { key: "massG", label: "Mass", kind: "number", unit: "g" },
      { key: "massMg", label: "Mass", kind: "number", unit: "mg" },
      { key: "formula", label: "Calculation", kind: "text" },
    ],
    example: { moles: 2, molarMass: 58.44 },
    compute: (input) => {
      const moles = assertNonNegative(n(input, "moles"), "Amount");
      const molarMass = assertPositive(n(input, "molarMass"), "Molar mass");
      const mass = moles * molarMass;
      if (!Number.isFinite(mass)) throw new Error("The mass is out of range.");
      return {
        massG: mass,
        massMg: mass * 1000,
        formula: `m = n × M = ${moles} mol × ${molarMass} g/mol = ${roundTo(mass, 6)} g`,
      };
    },
  }),

  defineCalculator({
    id: "mass_to_mole_calculator",
    name: "Mass-to-Mole Calculator",
    slug: "mass-to-mole",
    topic: "science",
    description: "Convert a mass in grams to moles using the molar mass.",
    keywords: ["grams to moles", "n = m / M", "mole conversion"],
    formula: {
      id: "chemistry.mass_to_mole",
      expression: "n = m / M",
      variables: "m = mass in g, M = molar mass in g/mol",
      source: "IUPAC definition of the mole",
    },
    fields: [
      {
        key: "mass",
        label: "Mass (g)",
        kind: "number",
        default: 58.44,
        min: 0,
      },
      {
        key: "molarMass",
        label: "Molar mass (g/mol)",
        kind: "number",
        default: 58.44,
        min: 0,
      },
    ],
    outputs: [
      { key: "moles", label: "Amount", kind: "number", unit: "mol" },
      { key: "millimoles", label: "Amount", kind: "number", unit: "mmol" },
      { key: "formula", label: "Calculation", kind: "text" },
    ],
    example: { mass: 58.44, molarMass: 58.44 },
    compute: (input) => {
      const mass = assertNonNegative(n(input, "mass"), "Mass");
      const molarMass = assertPositive(n(input, "molarMass"), "Molar mass");
      const moles = mass / molarMass;
      return {
        moles,
        millimoles: moles * 1000,
        formula: `n = m / M = ${mass} g ÷ ${molarMass} g/mol = ${roundTo(moles, 6)} mol`,
      };
    },
  }),

  defineCalculator({
    id: "molarity_calculator",
    name: "Molarity Calculator",
    slug: "molarity",
    topic: "science",
    description:
      "Find the molarity of a solution from moles of solute and litres of solution.",
    keywords: ["molarity", "mol/L", "M = n/V", "concentration"],
    formula: {
      id: "chemistry.molarity",
      expression: "M = n / V",
      variables: "n = moles of solute, V = volume of solution in L",
      assumptions: [
        "The volume is the final solution volume, not the solvent volume.",
      ],
      source: "IUPAC concentration definition",
    },
    fields: [
      {
        key: "moles",
        label: "Moles of solute (mol)",
        kind: "number",
        default: 0.5,
        min: 0,
      },
      {
        key: "volumeL",
        label: "Volume of solution (L)",
        kind: "number",
        default: 1,
        min: 0,
      },
    ],
    outputs: [
      { key: "molarity", label: "Molarity", kind: "number", unit: "mol/L" },
      {
        key: "millimolarity",
        label: "Millimolarity",
        kind: "number",
        unit: "mmol/L",
      },
      { key: "formula", label: "Calculation", kind: "text" },
    ],
    example: { moles: 0.5, volumeL: 1 },
    compute: (input) => {
      const moles = assertNonNegative(n(input, "moles"), "Moles");
      const volume = assertPositive(n(input, "volumeL"), "Volume");
      const molarity = moles / volume;
      return {
        molarity,
        millimolarity: molarity * 1000,
        formula: `M = n / V = ${moles} mol ÷ ${volume} L = ${roundTo(molarity, 6)} mol/L`,
      };
    },
  }),

  defineCalculator({
    id: "molality_calculator",
    name: "Molality Calculator",
    slug: "molality",
    topic: "science",
    description: "Find molality from moles of solute and kilograms of solvent.",
    keywords: ["molality", "mol/kg", "m = n/kg solvent"],
    formula: {
      id: "chemistry.molality",
      expression: "m = n / kg solvent",
      variables: "n = moles of solute, kg solvent = mass of the solvent",
      assumptions: [
        "Molality uses solvent mass, unlike molarity which uses solution volume.",
      ],
      source: "IUPAC concentration definition",
    },
    fields: [
      {
        key: "moles",
        label: "Moles of solute (mol)",
        kind: "number",
        default: 0.5,
        min: 0,
      },
      {
        key: "solventKg",
        label: "Mass of solvent (kg)",
        kind: "number",
        default: 1,
        min: 0,
      },
    ],
    outputs: [
      { key: "molality", label: "Molality", kind: "number", unit: "mol/kg" },
      { key: "formula", label: "Calculation", kind: "text" },
    ],
    example: { moles: 0.5, solventKg: 1 },
    compute: (input) => {
      const moles = assertNonNegative(n(input, "moles"), "Moles");
      const solvent = assertPositive(n(input, "solventKg"), "Solvent mass");
      const molality = moles / solvent;
      return {
        molality,
        formula: `m = n / kg solvent = ${moles} mol ÷ ${solvent} kg = ${roundTo(molality, 6)} mol/kg`,
      };
    },
  }),

  defineCalculator({
    id: "normality_calculator",
    name: "Normality Calculator",
    slug: "normality",
    topic: "science",
    description:
      "Find the normality of a solution from solute mass, molar mass, equivalents factor and volume.",
    keywords: ["normality", "equivalents", "N = eq/L", "n-factor"],
    formula: {
      id: "chemistry.normality",
      expression: "equivalents = (m / M) × n; N = equivalents / V",
      variables:
        "m = solute mass in g, M = molar mass, n = equivalents per mole, V = solution volume in L",
      assumptions: [
        "The equivalents factor depends on the reaction (for example 1 for HCl, 2 for H2SO4, 3 for H3PO4).",
        "Normality equals molarity × equivalents factor.",
      ],
      source: "IUPAC equivalent concentration definition",
    },
    fields: [
      {
        key: "mass",
        label: "Mass of solute (g)",
        kind: "number",
        default: 4,
        min: 0,
      },
      {
        key: "molarMass",
        label: "Molar mass (g/mol)",
        kind: "number",
        default: 40,
        min: 0,
      },
      {
        key: "equivalentsFactor",
        label: "Equivalents per mole (n-factor)",
        kind: "number",
        default: 1,
        min: 0,
      },
      {
        key: "volumeL",
        label: "Volume of solution (L)",
        kind: "number",
        default: 1,
        min: 0,
      },
    ],
    outputs: [
      { key: "equivalents", label: "Equivalents", kind: "number", unit: "eq" },
      { key: "normality", label: "Normality", kind: "number", unit: "eq/L" },
      { key: "molarity", label: "Molarity", kind: "number", unit: "mol/L" },
      { key: "formula", label: "Calculation", kind: "text" },
    ],
    example: { mass: 4, molarMass: 40, equivalentsFactor: 1, volumeL: 1 },
    compute: (input) => {
      const mass = assertNonNegative(n(input, "mass"), "Mass");
      const molarMass = assertPositive(n(input, "molarMass"), "Molar mass");
      const factor = assertPositive(
        n(input, "equivalentsFactor"),
        "Equivalents factor",
      );
      const volume = assertPositive(n(input, "volumeL"), "Volume");
      const moles = mass / molarMass;
      const equivalents = moles * factor;
      const normality = equivalents / volume;
      return {
        equivalents,
        normality,
        molarity: moles / volume,
        formula: `eq = (${mass} g ÷ ${molarMass} g/mol) × ${factor} = ${roundTo(equivalents, 6)}; N = ${roundTo(equivalents, 6)} ÷ ${volume} = ${roundTo(normality, 6)} eq/L`,
      };
    },
  }),

  defineCalculator({
    id: "mole_fraction_calculator",
    name: "Mole Fraction Calculator",
    slug: "mole-fraction",
    topic: "science",
    description:
      "Find the mole fraction of each component from a list of amounts in moles.",
    keywords: ["mole fraction", "X", "mixture composition"],
    formula: {
      id: "chemistry.mole_fraction",
      expression: "Xᵢ = nᵢ / (n₁ + n₂ + … + nₖ)",
      variables: "nᵢ = moles of component i",
      assumptions: ["All mole fractions in a mixture sum to 1."],
      source: "IUPAC mole fraction definition",
    },
    fields: [
      {
        key: "amounts",
        label: "Amounts (mol)",
        kind: "text",
        default: "2, 3",
        hint: "Separate components with commas, spaces or new lines (maximum 20).",
      },
    ],
    outputs: [
      { key: "moleFractions", label: "Mole fractions", kind: "numbers" },
      { key: "totalMoles", label: "Total amount", kind: "number", unit: "mol" },
      { key: "largestFraction", label: "Largest fraction", kind: "number" },
      { key: "breakdown", label: "Breakdown", kind: "text" },
    ],
    example: { amounts: "2, 3" },
    compute: (input) => {
      const amounts = parseNumberList(s(input, "amounts"));
      if (amounts.length > 20)
        throw new Error("At most 20 components are supported.");
      amounts.forEach((amount) => assertNonNegative(amount, "Every amount"));
      const total = amounts.reduce((sum, amount) => sum + amount, 0);
      if (!(total > 0))
        throw new Error("The total amount must be greater than zero.");
      const fractions = amounts.map((amount) => amount / total);
      return {
        moleFractions: fractions,
        totalMoles: total,
        largestFraction: Math.max(...fractions),
        breakdown: fractions
          .map((value, index) => `X${index + 1} = ${roundTo(value, 6)}`)
          .join(", "),
      };
    },
  }),

  defineCalculator({
    id: "solution_dilution_calculator",
    name: "Solution Dilution Calculator",
    slug: "solution-dilution",
    topic: "science",
    description:
      "Solve C1V1 = C2V2 for the missing concentration or volume when diluting a solution.",
    keywords: ["dilution", "C1V1 = C2V2", "final concentration"],
    formula: {
      id: "chemistry.dilution",
      expression: "C1 × V1 = C2 × V2",
      variables:
        "C = concentration, V = volume; units must match on both sides",
      assumptions: [
        "Concentration and volume units must be consistent within each quantity.",
      ],
      source: "Conservation of solute in dilution",
    },
    fields: [
      {
        key: "solveFor",
        label: "Solve for",
        kind: "select",
        default: "V2",
        options: ["V2", "C2", "V1", "C1"],
      },
      {
        key: "c1",
        label: "Initial concentration C1 (mol/L)",
        kind: "number",
        default: 2,
        min: 0,
      },
      {
        key: "v1",
        label: "Initial volume V1 (mL)",
        kind: "number",
        default: 50,
        min: 0,
      },
      {
        key: "c2",
        label: "Final concentration C2 (mol/L)",
        kind: "number",
        default: 0.5,
        min: 0,
      },
      {
        key: "v2",
        label: "Final volume V2 (mL)",
        kind: "number",
        default: 200,
        min: 0,
      },
    ],
    outputs: [
      { key: "result", label: "Result", kind: "number" },
      { key: "resultLabel", label: "Solved quantity", kind: "text" },
      { key: "equation", label: "Equation", kind: "text" },
    ],
    example: { solveFor: "V2", c1: 2, v1: 50, c2: 0.5, v2: 200 },
    compute: (input) => {
      const solveFor = s(input, "solveFor");
      const c1 = n(input, "c1");
      const v1 = n(input, "v1");
      const c2 = n(input, "c2");
      const v2 = n(input, "v2");
      let result: number;
      let resultLabel: string;
      let equation: string;
      if (solveFor === "V2") {
        assertPositive(c1, "C1");
        assertPositive(v1, "V1");
        assertPositive(c2, "C2");
        result = (c1 * v1) / c2;
        resultLabel = "Final volume V2";
        equation = `${c1} × ${v1} = ${c2} × V2 → V2 = ${roundTo(result, 6)}`;
      } else if (solveFor === "C2") {
        assertPositive(c1, "C1");
        assertPositive(v1, "V1");
        assertPositive(v2, "V2");
        result = (c1 * v1) / v2;
        resultLabel = "Final concentration C2";
        equation = `${c1} × ${v1} = C2 × ${v2} → C2 = ${roundTo(result, 6)}`;
      } else if (solveFor === "V1") {
        assertPositive(c1, "C1");
        assertPositive(c2, "C2");
        assertPositive(v2, "V2");
        result = (c2 * v2) / c1;
        resultLabel = "Initial volume V1";
        equation = `${c1} × V1 = ${c2} × ${v2} → V1 = ${roundTo(result, 6)}`;
      } else {
        assertPositive(v1, "V1");
        assertPositive(c2, "C2");
        assertPositive(v2, "V2");
        result = (c2 * v2) / v1;
        resultLabel = "Initial concentration C1";
        equation = `C1 × ${v1} = ${c2} × ${v2} → C1 = ${roundTo(result, 6)}`;
      }
      if (!Number.isFinite(result))
        throw new Error("The dilution result is out of range.");
      return { result, resultLabel, equation };
    },
  }),

  defineCalculator({
    id: "mass_percentage_calculator",
    name: "Mass Percentage Calculator",
    slug: "mass-percentage",
    topic: "science",
    description:
      "Find the mass percent of a solute in a solution from their masses.",
    keywords: ["mass percent", "weight percent", "w/w %"],
    formula: {
      id: "chemistry.mass_percentage",
      expression: "mass % = (mass of solute / mass of solution) × 100",
      variables: "masses in the same unit",
      assumptions: ["The solute mass is part of the solution mass."],
      source: "Definition of mass fraction",
    },
    fields: [
      {
        key: "soluteMass",
        label: "Mass of solute (g)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "solutionMass",
        label: "Mass of solution (g)",
        kind: "number",
        default: 100,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "massPercent",
        label: "Mass percentage",
        kind: "number",
        unit: "%",
      },
      { key: "massFraction", label: "Mass fraction", kind: "number" },
      {
        key: "solventMass",
        label: "Mass of solvent",
        kind: "number",
        unit: "g",
      },
    ],
    example: { soluteMass: 5, solutionMass: 100 },
    compute: (input) => {
      const solute = assertNonNegative(n(input, "soluteMass"), "Solute mass");
      const solution = assertPositive(
        n(input, "solutionMass"),
        "Solution mass",
      );
      if (solute > solution)
        throw new Error("The solute mass cannot exceed the solution mass.");
      return {
        massPercent: (solute / solution) * 100,
        massFraction: solute / solution,
        solventMass: solution - solute,
      };
    },
  }),

  defineCalculator({
    id: "volume_percentage_calculator",
    name: "Volume Percentage Calculator",
    slug: "volume-percentage",
    topic: "science",
    description:
      "Find the volume percent of a solute in a solution from their volumes.",
    keywords: ["volume percent", "v/v %", "alcohol by volume"],
    formula: {
      id: "chemistry.volume_percentage",
      expression: "volume % = (volume of solute / volume of solution) × 100",
      variables: "volumes in the same unit",
      assumptions: [
        "Assumes volumes are additive, which is approximate for many liquid mixtures.",
        "The solute volume is part of the solution volume.",
      ],
      source: "Definition of volume fraction",
    },
    fields: [
      {
        key: "soluteVolume",
        label: "Volume of solute (mL)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "solutionVolume",
        label: "Volume of solution (mL)",
        kind: "number",
        default: 100,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "volumePercent",
        label: "Volume percentage",
        kind: "number",
        unit: "%",
      },
      { key: "volumeFraction", label: "Volume fraction", kind: "number" },
      {
        key: "solventVolume",
        label: "Approximate solvent volume",
        kind: "number",
        unit: "mL",
      },
    ],
    example: { soluteVolume: 5, solutionVolume: 100 },
    compute: (input) => {
      const solute = assertNonNegative(
        n(input, "soluteVolume"),
        "Solute volume",
      );
      const solution = assertPositive(
        n(input, "solutionVolume"),
        "Solution volume",
      );
      if (solute > solution)
        throw new Error("The solute volume cannot exceed the solution volume.");
      return {
        volumePercent: (solute / solution) * 100,
        volumeFraction: solute / solution,
        solventVolume: solution - solute,
      };
    },
  }),

  defineCalculator({
    id: "parts_per_million_calculator",
    name: "Parts Per Million Calculator",
    slug: "parts-per-million",
    topic: "science",
    description:
      "Convert a solute-to-solution mass ratio into parts per million, percent and ppb.",
    keywords: ["ppm", "mg/kg", "trace concentration"],
    formula: {
      id: "chemistry.ppm",
      expression: "ppm = (mass of solute / mass of solution) × 10⁶",
      variables: "both masses in the same unit",
      assumptions: [
        "Parts per million is a mass ratio; 1 ppm = 1 mg/kg = 0.0001%.",
      ],
      source: "Definition of parts per million",
    },
    fields: [
      {
        key: "soluteMass",
        label: "Mass of solute (g)",
        kind: "number",
        default: 0.001,
        min: 0,
      },
      {
        key: "solutionMass",
        label: "Mass of solution (g)",
        kind: "number",
        default: 1,
        min: 0,
      },
    ],
    outputs: [
      { key: "ppm", label: "Parts per million", kind: "number", unit: "ppm" },
      { key: "percent", label: "Mass percentage", kind: "number", unit: "%" },
      { key: "ppb", label: "Parts per billion", kind: "number", unit: "ppb" },
    ],
    example: { soluteMass: 0.001, solutionMass: 1 },
    compute: (input) => {
      const solute = assertNonNegative(n(input, "soluteMass"), "Solute mass");
      const solution = assertPositive(
        n(input, "solutionMass"),
        "Solution mass",
      );
      if (solute > solution)
        throw new Error("The solute mass cannot exceed the solution mass.");
      const ppm = (solute / solution) * 1e6;
      return { ppm, percent: ppm / 1e4, ppb: ppm * 1000 };
    },
  }),

  defineCalculator({
    id: "parts_per_billion_calculator",
    name: "Parts Per Billion Calculator",
    slug: "parts-per-billion",
    topic: "science",
    description:
      "Convert a solute-to-solution mass ratio into parts per billion, ppm and percent.",
    keywords: ["ppb", "µg/kg", "trace concentration"],
    formula: {
      id: "chemistry.ppb",
      expression: "ppb = (mass of solute / mass of solution) × 10⁹",
      variables: "both masses in the same unit",
      assumptions: [
        "Parts per billion is a mass ratio; 1 ppb = 1 µg/kg = 0.0000001%.",
      ],
      source: "Definition of parts per billion",
    },
    fields: [
      {
        key: "soluteMass",
        label: "Mass of solute (g)",
        kind: "number",
        default: 0.000001,
        min: 0,
      },
      {
        key: "solutionMass",
        label: "Mass of solution (g)",
        kind: "number",
        default: 1,
        min: 0,
      },
    ],
    outputs: [
      { key: "ppb", label: "Parts per billion", kind: "number", unit: "ppb" },
      { key: "ppm", label: "Parts per million", kind: "number", unit: "ppm" },
      { key: "percent", label: "Mass percentage", kind: "number", unit: "%" },
    ],
    example: { soluteMass: 0.000001, solutionMass: 1 },
    compute: (input) => {
      const solute = assertNonNegative(n(input, "soluteMass"), "Solute mass");
      const solution = assertPositive(
        n(input, "solutionMass"),
        "Solution mass",
      );
      if (solute > solution)
        throw new Error("The solute mass cannot exceed the solution mass.");
      const ppb = (solute / solution) * 1e9;
      return { ppb, ppm: ppb / 1000, percent: ppb / 1e7 };
    },
  }),

  defineCalculator({
    id: "ph_calculator",
    name: "pH Calculator",
    slug: "ph",
    topic: "science",
    description:
      "Find pH, pOH and hydroxide concentration from the hydrogen ion concentration.",
    keywords: ["pH", "-log[H+]", "acidity"],
    formula: {
      id: "chemistry.ph",
      expression: "pH = −log₁₀[H+]; pOH = 14 − pH; [OH−] = Kw / [H+]",
      variables: "[H+] = hydrogen ion concentration in mol/L",
      assumptions: [WATER_NOTE],
      source: "IUPAC pH definition (Sørensen–Linderstrøm-Lang)",
    },
    fields: [
      {
        key: "hydrogenConcentration",
        label: "Hydrogen ion concentration (mol/L)",
        kind: "number",
        default: 0.01,
        min: 0,
      },
    ],
    outputs: [
      { key: "ph", label: "pH", kind: "number" },
      { key: "poh", label: "pOH", kind: "number" },
      {
        key: "hydrogenConcentration",
        label: "Hydrogen ion concentration",
        kind: "number",
        unit: "mol/L",
      },
      {
        key: "hydroxideConcentration",
        label: "Hydroxide ion concentration",
        kind: "number",
        unit: "mol/L",
      },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { hydrogenConcentration: 0.01 },
    compute: (input) => {
      const hydrogen = assertPositive(
        n(input, "hydrogenConcentration"),
        "Hydrogen ion concentration",
      );
      const ph = -Math.log10(hydrogen);
      const poh = 14 - ph;
      const hydroxide = WATER_ION_PRODUCT / hydrogen;
      if (![ph, poh, hydroxide].every(Number.isFinite))
        throw new Error("The concentration is outside the supported range.");
      return {
        ph,
        poh,
        hydrogenConcentration: hydrogen,
        hydroxideConcentration: hydroxide,
        note: WATER_NOTE,
      };
    },
  }),

  defineCalculator({
    id: "poh_calculator",
    name: "pOH Calculator",
    slug: "poh",
    topic: "science",
    description:
      "Find pOH, pH and hydrogen ion concentration from the hydroxide ion concentration.",
    keywords: ["pOH", "-log[OH-]", "basicity"],
    formula: {
      id: "chemistry.poh",
      expression: "pOH = −log₁₀[OH−]; pH = 14 − pOH; [H+] = Kw / [OH−]",
      variables: "[OH−] = hydroxide ion concentration in mol/L",
      assumptions: [WATER_NOTE],
      source: "IUPAC pH definition applied to hydroxide",
    },
    fields: [
      {
        key: "hydroxideConcentration",
        label: "Hydroxide ion concentration (mol/L)",
        kind: "number",
        default: 0.01,
        min: 0,
      },
    ],
    outputs: [
      { key: "poh", label: "pOH", kind: "number" },
      { key: "ph", label: "pH", kind: "number" },
      {
        key: "hydroxideConcentration",
        label: "Hydroxide ion concentration",
        kind: "number",
        unit: "mol/L",
      },
      {
        key: "hydrogenConcentration",
        label: "Hydrogen ion concentration",
        kind: "number",
        unit: "mol/L",
      },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { hydroxideConcentration: 0.01 },
    compute: (input) => {
      const hydroxide = assertPositive(
        n(input, "hydroxideConcentration"),
        "Hydroxide ion concentration",
      );
      const poh = -Math.log10(hydroxide);
      const ph = 14 - poh;
      const hydrogen = WATER_ION_PRODUCT / hydroxide;
      if (![poh, ph, hydrogen].every(Number.isFinite))
        throw new Error("The concentration is outside the supported range.");
      return {
        poh,
        ph,
        hydroxideConcentration: hydroxide,
        hydrogenConcentration: hydrogen,
        note: WATER_NOTE,
      };
    },
  }),

  defineCalculator({
    id: "hydrogen_ion_concentration_calculator",
    name: "Hydrogen Ion Concentration Calculator",
    slug: "hydrogen-ion-concentration",
    topic: "science",
    description:
      "Convert pH into hydrogen ion concentration, hydroxide concentration and pOH.",
    keywords: ["[H+] from pH", "10^-pH", "acidity"],
    formula: {
      id: "chemistry.hydrogen_concentration",
      expression: "[H+] = 10^(−pH); pOH = 14 − pH; [OH−] = Kw / [H+]",
      assumptions: [WATER_NOTE],
      source: "IUPAC pH definition",
    },
    fields: [
      {
        key: "ph",
        label: "pH",
        kind: "number",
        default: 7,
        min: -100,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "hydrogenConcentration",
        label: "Hydrogen ion concentration",
        kind: "number",
        unit: "mol/L",
      },
      {
        key: "hydroxideConcentration",
        label: "Hydroxide ion concentration",
        kind: "number",
        unit: "mol/L",
      },
      { key: "ph", label: "pH", kind: "number" },
      { key: "poh", label: "pOH", kind: "number" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { ph: 7 },
    compute: (input) => {
      const ph = assertRange(n(input, "ph"), -100, 100, "pH");
      const hydrogen = 10 ** -ph;
      const poh = 14 - ph;
      const hydroxide = WATER_ION_PRODUCT / hydrogen;
      if (
        ![hydrogen, hydroxide].every(
          (value) => Number.isFinite(value) && value > 0,
        )
      )
        throw new Error("The pH is outside the supported range.");
      return {
        hydrogenConcentration: hydrogen,
        hydroxideConcentration: hydroxide,
        ph,
        poh,
        note: WATER_NOTE,
      };
    },
  }),

  defineCalculator({
    id: "hydroxide_ion_concentration_calculator",
    name: "Hydroxide Ion Concentration Calculator",
    slug: "hydroxide-ion-concentration",
    topic: "science",
    description:
      "Convert pOH into hydroxide concentration, hydrogen concentration and pH.",
    keywords: ["[OH-] from pOH", "10^-pOH", "basicity"],
    formula: {
      id: "chemistry.hydroxide_concentration",
      expression: "[OH−] = 10^(−pOH); pH = 14 − pOH; [H+] = Kw / [OH−]",
      assumptions: [WATER_NOTE],
      source: "IUPAC pH definition applied to hydroxide",
    },
    fields: [
      {
        key: "poh",
        label: "pOH",
        kind: "number",
        default: 7,
        min: -100,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "hydroxideConcentration",
        label: "Hydroxide ion concentration",
        kind: "number",
        unit: "mol/L",
      },
      {
        key: "hydrogenConcentration",
        label: "Hydrogen ion concentration",
        kind: "number",
        unit: "mol/L",
      },
      { key: "poh", label: "pOH", kind: "number" },
      { key: "ph", label: "pH", kind: "number" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { poh: 7 },
    compute: (input) => {
      const poh = assertRange(n(input, "poh"), -100, 100, "pOH");
      const hydroxide = 10 ** -poh;
      const ph = 14 - poh;
      const hydrogen = WATER_ION_PRODUCT / hydroxide;
      if (
        ![hydroxide, hydrogen].every(
          (value) => Number.isFinite(value) && value > 0,
        )
      )
        throw new Error("The pOH is outside the supported range.");
      return {
        hydroxideConcentration: hydroxide,
        hydrogenConcentration: hydrogen,
        poh,
        ph,
        note: WATER_NOTE,
      };
    },
  }),

  defineCalculator({
    id: "henderson_hasselbalch_calculator",
    name: "Henderson-Hasselbalch Calculator",
    slug: "henderson-hasselbalch",
    topic: "science",
    description:
      "Estimate the pH of a buffer from pKa and the acid/base concentrations.",
    keywords: ["buffer pH", "Henderson-Hasselbalch", "pKa"],
    formula: {
      id: "chemistry.henderson_hasselbalch",
      expression: "pH = pKa + log₁₀([A−] / [HA])",
      variables:
        "[A−] = conjugate base concentration, [HA] = weak acid concentration",
      assumptions: [
        "Ideal buffer approximation; activity coefficients and temperature effects are ignored.",
        "Both concentrations must be greater than zero.",
      ],
      source: "Henderson–Hasselbalch buffer equation",
    },
    fields: [
      { key: "pka", label: "pKa", kind: "number", default: 4.76 },
      {
        key: "baseConcentration",
        label: "Conjugate base [A−] (mol/L)",
        kind: "number",
        default: 0.1,
        min: 0,
      },
      {
        key: "acidConcentration",
        label: "Weak acid [HA] (mol/L)",
        kind: "number",
        default: 0.1,
        min: 0,
      },
    ],
    outputs: [
      { key: "ph", label: "Buffer pH", kind: "number" },
      { key: "baseAcidRatio", label: "[A−] / [HA]", kind: "number" },
      {
        key: "hydrogenConcentration",
        label: "Hydrogen ion concentration",
        kind: "number",
        unit: "mol/L",
      },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { pka: 4.76, baseConcentration: 0.1, acidConcentration: 0.1 },
    compute: (input) => {
      const pka = n(input, "pka");
      const base = assertPositive(
        n(input, "baseConcentration"),
        "Conjugate base concentration",
      );
      const acid = assertPositive(
        n(input, "acidConcentration"),
        "Weak acid concentration",
      );
      const ratio = base / acid;
      const ph = pka + Math.log10(ratio);
      const hydrogen = 10 ** -ph;
      if (!Number.isFinite(ph) || !Number.isFinite(hydrogen) || hydrogen <= 0)
        throw new Error("These buffer inputs produce an out-of-range pH.");
      return {
        ph,
        baseAcidRatio: ratio,
        hydrogenConcentration: hydrogen,
        note: "Ideal buffer estimate; activity coefficients and temperature are ignored.",
      };
    },
  }),

  defineCalculator({
    id: "ideal_gas_law_calculator",
    name: "Ideal Gas Law Calculator",
    slug: "ideal-gas-law",
    topic: "science",
    description: "Solve PV = nRT for pressure, volume, moles or temperature.",
    keywords: ["ideal gas", "PV = nRT", "gas constant"],
    formula: {
      id: "chemistry.ideal_gas_law",
      expression: "P × V = n × R × T",
      variables:
        "P in kPa, V in L, n in mol, T in K, R = 8.314462618 kPa·L/(mol·K)",
      assumptions: [
        "Ideal gas behaviour; real gases deviate at high pressure or low temperature.",
        "Temperature must be in kelvin and above absolute zero.",
      ],
      source: "Ideal gas law; CODATA gas constant",
    },
    fields: [
      {
        key: "solveFor",
        label: "Solve for",
        kind: "select",
        default: "pressure",
        options: ["pressure", "volume", "moles", "temperature"],
      },
      {
        key: "pressure",
        label: "Pressure (kPa)",
        kind: "number",
        default: 101.325,
      },
      { key: "volume", label: "Volume (L)", kind: "number", default: 22.414 },
      { key: "moles", label: "Amount (mol)", kind: "number", default: 1 },
      {
        key: "temperature",
        label: "Temperature (K)",
        kind: "number",
        default: 273.15,
      },
    ],
    outputs: [
      { key: "pressure", label: "Pressure", kind: "number", unit: "kPa" },
      { key: "volume", label: "Volume", kind: "number", unit: "L" },
      { key: "moles", label: "Amount", kind: "number", unit: "mol" },
      { key: "temperature", label: "Temperature", kind: "number", unit: "K" },
      { key: "equation", label: "Equation", kind: "text" },
    ],
    example: {
      solveFor: "pressure",
      pressure: 101.325,
      volume: 22.414,
      moles: 1,
      temperature: 273.15,
    },
    compute: (input) => {
      const solveFor = s(input, "solveFor");
      let pressure = n(input, "pressure");
      let volume = n(input, "volume");
      let moles = n(input, "moles");
      let temperature = n(input, "temperature");
      let equation: string;
      if (solveFor === "pressure") {
        assertPositive(volume, "Volume");
        assertPositive(moles, "Amount");
        assertPositive(temperature, "Temperature");
        pressure = (moles * GAS_CONSTANT * temperature) / volume;
        equation = `P = nRT / V = (${moles} × ${R_DISPLAY} × ${temperature}) / ${volume} = ${roundTo(pressure, 6)} kPa`;
      } else if (solveFor === "volume") {
        assertPositive(pressure, "Pressure");
        assertPositive(moles, "Amount");
        assertPositive(temperature, "Temperature");
        volume = (moles * GAS_CONSTANT * temperature) / pressure;
        equation = `V = nRT / P = (${moles} × ${R_DISPLAY} × ${temperature}) / ${pressure} = ${roundTo(volume, 6)} L`;
      } else if (solveFor === "moles") {
        assertPositive(pressure, "Pressure");
        assertPositive(volume, "Volume");
        assertPositive(temperature, "Temperature");
        moles = (pressure * volume) / (GAS_CONSTANT * temperature);
        equation = `n = PV / (RT) = (${pressure} × ${volume}) / (${R_DISPLAY} × ${temperature}) = ${roundTo(moles, 6)} mol`;
      } else {
        assertPositive(pressure, "Pressure");
        assertPositive(volume, "Volume");
        assertPositive(moles, "Amount");
        temperature = (pressure * volume) / (moles * GAS_CONSTANT);
        equation = `T = PV / (nR) = (${pressure} × ${volume}) / (${moles} × ${R_DISPLAY}) = ${roundTo(temperature, 6)} K`;
      }
      if (![pressure, volume, moles, temperature].every(Number.isFinite))
        throw new Error(
          "The gas state is outside the supported numeric range.",
        );
      if (temperature <= 0)
        throw new Error("Temperature must be above absolute zero (0 K).");
      return { pressure, volume, moles, temperature, equation };
    },
  }),

  defineCalculator({
    id: "boyles_law_calculator",
    name: "Boyle's Law Calculator",
    slug: "boyles-law",
    topic: "science",
    description:
      "Solve P1V1 = P2V2 for the missing pressure or volume at constant temperature.",
    keywords: ["Boyle's law", "P1V1 = P2V2", "inverse pressure volume"],
    formula: {
      id: "chemistry.boyles_law",
      expression: "P1 × V1 = P2 × V2 (T and n constant)",
      assumptions: ["Ideal gas at constant temperature and amount."],
      source: "Boyle's law",
    },
    fields: [
      {
        key: "solveFor",
        label: "Solve for",
        kind: "select",
        default: "V2",
        options: ["V2", "P2", "V1", "P1"],
      },
      {
        key: "p1",
        label: "Initial pressure P1",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "v1",
        label: "Initial volume V1",
        kind: "number",
        default: 2,
        min: 0,
      },
      {
        key: "p2",
        label: "Final pressure P2",
        kind: "number",
        default: 50,
        min: 0,
      },
      {
        key: "v2",
        label: "Final volume V2",
        kind: "number",
        default: 4,
        min: 0,
      },
    ],
    outputs: [
      { key: "result", label: "Result", kind: "number" },
      { key: "resultLabel", label: "Solved quantity", kind: "text" },
      { key: "equation", label: "Equation", kind: "text" },
    ],
    example: { solveFor: "V2", p1: 100, v1: 2, p2: 50, v2: 4 },
    compute: (input) => {
      const solveFor = s(input, "solveFor");
      let p1 = n(input, "p1");
      let v1 = n(input, "v1");
      let p2 = n(input, "p2");
      let v2 = n(input, "v2");
      let result: number;
      let resultLabel: string;
      if (solveFor === "V2") {
        assertPositive(p1, "P1");
        assertPositive(v1, "V1");
        assertPositive(p2, "P2");
        result = (p1 * v1) / p2;
        v2 = result;
        resultLabel = "Final volume V2";
      } else if (solveFor === "P2") {
        assertPositive(p1, "P1");
        assertPositive(v1, "V1");
        assertPositive(v2, "V2");
        result = (p1 * v1) / v2;
        p2 = result;
        resultLabel = "Final pressure P2";
      } else if (solveFor === "V1") {
        assertPositive(p2, "P2");
        assertPositive(v2, "V2");
        assertPositive(p1, "P1");
        result = (p2 * v2) / p1;
        v1 = result;
        resultLabel = "Initial volume V1";
      } else {
        assertPositive(p2, "P2");
        assertPositive(v2, "V2");
        assertPositive(v1, "V1");
        result = (p2 * v2) / v1;
        p1 = result;
        resultLabel = "Initial pressure P1";
      }
      if (!Number.isFinite(result))
        throw new Error("The result is out of range.");
      return {
        result,
        resultLabel,
        equation: `P1 × V1 = P2 × V2 → ${roundTo(p1, 6)} × ${roundTo(v1, 6)} = ${roundTo(p2, 6)} × ${roundTo(v2, 6)}`,
      };
    },
  }),

  defineCalculator({
    id: "charless_law_calculator",
    name: "Charles's Law Calculator",
    slug: "charless-law",
    topic: "science",
    description:
      "Solve V1/T1 = V2/T2 for the missing volume or temperature at constant pressure.",
    keywords: ["Charles's law", "V/T = constant", "absolute temperature"],
    formula: {
      id: "chemistry.charless_law",
      expression: "V1 / T1 = V2 / T2 (P and n constant)",
      assumptions: [
        "Ideal gas at constant pressure; temperature must be in kelvin.",
      ],
      source: "Charles's law",
    },
    fields: [
      {
        key: "solveFor",
        label: "Solve for",
        kind: "select",
        default: "V2",
        options: ["V2", "T2", "V1", "T1"],
      },
      {
        key: "v1",
        label: "Initial volume V1",
        kind: "number",
        default: 2,
        min: 0,
      },
      {
        key: "t1",
        label: "Initial temperature T1 (K)",
        kind: "number",
        default: 300,
        min: 0,
      },
      {
        key: "v2",
        label: "Final volume V2",
        kind: "number",
        default: 4,
        min: 0,
      },
      {
        key: "t2",
        label: "Final temperature T2 (K)",
        kind: "number",
        default: 600,
        min: 0,
      },
    ],
    outputs: [
      { key: "result", label: "Result", kind: "number" },
      { key: "resultLabel", label: "Solved quantity", kind: "text" },
      { key: "equation", label: "Equation", kind: "text" },
    ],
    example: { solveFor: "V2", v1: 2, t1: 300, v2: 4, t2: 600 },
    compute: (input) => {
      const solveFor = s(input, "solveFor");
      let v1 = n(input, "v1");
      let t1 = n(input, "t1");
      let v2 = n(input, "v2");
      let t2 = n(input, "t2");
      let result: number;
      let resultLabel: string;
      if (solveFor === "V2") {
        assertPositive(v1, "V1");
        assertPositive(t1, "T1");
        assertPositive(t2, "T2");
        result = (v1 * t2) / t1;
        v2 = result;
        resultLabel = "Final volume V2";
      } else if (solveFor === "T2") {
        assertPositive(v1, "V1");
        assertPositive(t1, "T1");
        assertPositive(v2, "V2");
        result = (v2 * t1) / v1;
        t2 = result;
        resultLabel = "Final temperature T2 (K)";
      } else if (solveFor === "V1") {
        assertPositive(v2, "V2");
        assertPositive(t2, "T2");
        assertPositive(t1, "T1");
        result = (v2 * t1) / t2;
        v1 = result;
        resultLabel = "Initial volume V1";
      } else {
        assertPositive(v1, "V1");
        assertPositive(v2, "V2");
        assertPositive(t2, "T2");
        result = (v1 * t2) / v2;
        t1 = result;
        resultLabel = "Initial temperature T1 (K)";
      }
      if (!Number.isFinite(result))
        throw new Error("The result is out of range.");
      if (result <= 0)
        throw new Error("Temperature and volume must be above zero.");
      return {
        result,
        resultLabel,
        equation: `V1 / T1 = V2 / T2 → ${roundTo(v1, 6)} / ${roundTo(t1, 6)} = ${roundTo(v2, 6)} / ${roundTo(t2, 6)}`,
      };
    },
  }),

  defineCalculator({
    id: "gay_lussacs_law_calculator",
    name: "Gay-Lussac's Law Calculator",
    slug: "gay-lussacs-law",
    topic: "science",
    description:
      "Solve P1/T1 = P2/T2 for the missing pressure or temperature at constant volume.",
    keywords: ["Gay-Lussac's law", "P/T = constant", "pressure temperature"],
    formula: {
      id: "chemistry.gay_lussacs_law",
      expression: "P1 / T1 = P2 / T2 (V and n constant)",
      assumptions: [
        "Ideal gas at constant volume; temperature must be in kelvin.",
      ],
      source: "Gay-Lussac's pressure–temperature law",
    },
    fields: [
      {
        key: "solveFor",
        label: "Solve for",
        kind: "select",
        default: "P2",
        options: ["P2", "T2", "P1", "T1"],
      },
      {
        key: "p1",
        label: "Initial pressure P1",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "t1",
        label: "Initial temperature T1 (K)",
        kind: "number",
        default: 300,
        min: 0,
      },
      {
        key: "p2",
        label: "Final pressure P2",
        kind: "number",
        default: 200,
        min: 0,
      },
      {
        key: "t2",
        label: "Final temperature T2 (K)",
        kind: "number",
        default: 600,
        min: 0,
      },
    ],
    outputs: [
      { key: "result", label: "Result", kind: "number" },
      { key: "resultLabel", label: "Solved quantity", kind: "text" },
      { key: "equation", label: "Equation", kind: "text" },
    ],
    example: { solveFor: "P2", p1: 100, t1: 300, p2: 200, t2: 600 },
    compute: (input) => {
      const solveFor = s(input, "solveFor");
      let p1 = n(input, "p1");
      let t1 = n(input, "t1");
      let p2 = n(input, "p2");
      let t2 = n(input, "t2");
      let result: number;
      let resultLabel: string;
      if (solveFor === "P2") {
        assertPositive(p1, "P1");
        assertPositive(t1, "T1");
        assertPositive(t2, "T2");
        result = (p1 * t2) / t1;
        p2 = result;
        resultLabel = "Final pressure P2";
      } else if (solveFor === "T2") {
        assertPositive(p1, "P1");
        assertPositive(t1, "T1");
        assertPositive(p2, "P2");
        result = (p2 * t1) / p1;
        t2 = result;
        resultLabel = "Final temperature T2 (K)";
      } else if (solveFor === "P1") {
        assertPositive(p2, "P2");
        assertPositive(t2, "T2");
        assertPositive(t1, "T1");
        result = (p2 * t1) / t2;
        p1 = result;
        resultLabel = "Initial pressure P1";
      } else {
        assertPositive(p1, "P1");
        assertPositive(p2, "P2");
        assertPositive(t2, "T2");
        result = (p1 * t2) / p2;
        t1 = result;
        resultLabel = "Initial temperature T1 (K)";
      }
      if (!Number.isFinite(result))
        throw new Error("The result is out of range.");
      if (result <= 0)
        throw new Error("Temperature and pressure must be above zero.");
      return {
        result,
        resultLabel,
        equation: `P1 / T1 = P2 / T2 → ${roundTo(p1, 6)} / ${roundTo(t1, 6)} = ${roundTo(p2, 6)} / ${roundTo(t2, 6)}`,
      };
    },
  }),

  defineCalculator({
    id: "combined_gas_law_calculator",
    name: "Combined Gas Law Calculator",
    slug: "combined-gas-law",
    topic: "science",
    description: "Solve P1V1/T1 = P2V2/T2 for any one missing gas quantity.",
    keywords: ["combined gas law", "P1V1/T1", "pressure volume temperature"],
    formula: {
      id: "chemistry.combined_gas_law",
      expression: "P1 × V1 / T1 = P2 × V2 / T2",
      variables:
        "temperature in kelvin; pressure and volume units must be consistent",
      assumptions: [
        "Ideal gas with a fixed amount; temperature must be in kelvin.",
      ],
      source: "Combination of Boyle's, Charles's and Gay-Lussac's laws",
    },
    fields: [
      {
        key: "solveFor",
        label: "Solve for",
        kind: "select",
        default: "V2",
        options: ["V2", "P2", "T2", "V1", "P1", "T1"],
      },
      {
        key: "p1",
        label: "Initial pressure P1",
        kind: "number",
        default: 100,
        min: 0,
      },
      {
        key: "v1",
        label: "Initial volume V1",
        kind: "number",
        default: 2,
        min: 0,
      },
      {
        key: "t1",
        label: "Initial temperature T1 (K)",
        kind: "number",
        default: 300,
        min: 0,
      },
      {
        key: "p2",
        label: "Final pressure P2",
        kind: "number",
        default: 200,
        min: 0,
      },
      {
        key: "v2",
        label: "Final volume V2",
        kind: "number",
        default: 1,
        min: 0,
      },
      {
        key: "t2",
        label: "Final temperature T2 (K)",
        kind: "number",
        default: 300,
        min: 0,
      },
    ],
    outputs: [
      { key: "result", label: "Result", kind: "number" },
      { key: "resultLabel", label: "Solved quantity", kind: "text" },
      { key: "equation", label: "Equation", kind: "text" },
    ],
    example: {
      solveFor: "V2",
      p1: 100,
      v1: 2,
      t1: 300,
      p2: 200,
      v2: 1,
      t2: 300,
    },
    compute: (input) => {
      const solveFor = s(input, "solveFor");
      let p1 = n(input, "p1");
      let v1 = n(input, "v1");
      let t1 = n(input, "t1");
      let p2 = n(input, "p2");
      let v2 = n(input, "v2");
      let t2 = n(input, "t2");
      assertPositive(t1, "T1");
      assertPositive(t2, "T2");
      let result: number;
      let resultLabel: string;
      if (solveFor === "V2") {
        assertPositive(p1, "P1");
        assertPositive(v1, "V1");
        assertPositive(p2, "P2");
        result = (p1 * v1 * t2) / (t1 * p2);
        v2 = result;
        resultLabel = "Final volume V2";
      } else if (solveFor === "P2") {
        assertPositive(p1, "P1");
        assertPositive(v1, "V1");
        assertPositive(t1, "T1");
        assertPositive(v2, "V2");
        assertPositive(t2, "T2");
        result = (p1 * v1 * t2) / (t1 * v2);
        p2 = result;
        resultLabel = "Final pressure P2";
      } else if (solveFor === "T2") {
        assertPositive(p1, "P1");
        assertPositive(v1, "V1");
        assertPositive(p2, "P2");
        assertPositive(v2, "V2");
        result = (p2 * v2 * t1) / (p1 * v1);
        t2 = result;
        resultLabel = "Final temperature T2 (K)";
      } else if (solveFor === "V1") {
        assertPositive(p2, "P2");
        assertPositive(v2, "V2");
        assertPositive(t1, "T1");
        assertPositive(p1, "P1");
        assertPositive(t2, "T2");
        result = (p2 * v2 * t1) / (t2 * p1);
        v1 = result;
        resultLabel = "Initial volume V1";
      } else if (solveFor === "P1") {
        assertPositive(p2, "P2");
        assertPositive(v2, "V2");
        assertPositive(t1, "T1");
        assertPositive(v1, "V1");
        assertPositive(t2, "T2");
        result = (p2 * v2 * t1) / (t2 * v1);
        p1 = result;
        resultLabel = "Initial pressure P1";
      } else {
        assertPositive(p1, "P1");
        assertPositive(v1, "V1");
        assertPositive(p2, "P2");
        assertPositive(v2, "V2");
        result = (p1 * v1 * t2) / (p2 * v2);
        t1 = result;
        resultLabel = "Initial temperature T1 (K)";
      }
      if (!Number.isFinite(result))
        throw new Error("The result is out of range.");
      if (result <= 0)
        throw new Error("Temperature, pressure and volume must be above zero.");
      return {
        result,
        resultLabel,
        equation: `P1V1 / T1 = P2V2 / T2 → (${roundTo(p1, 6)} × ${roundTo(v1, 6)}) / ${roundTo(t1, 6)} = (${roundTo(p2, 6)} × ${roundTo(v2, 6)}) / ${roundTo(t2, 6)}`,
      };
    },
  }),

  defineCalculator({
    id: "chemical_equation_balancer",
    name: "Chemical Equation Balancer",
    slug: "chemical-equation-balancer",
    topic: "science",
    description:
      "Balance a chemical equation with exact rational linear algebra and the smallest whole-number coefficients.",
    keywords: ["balance equation", "stoichiometry", "H2 + O2 -> H2O"],
    formula: {
      id: "chemistry.balance_equation",
      expression: "Σ (coefficient × element count) is equal on both sides",
      variables:
        "coefficients = smallest positive whole numbers solving the element-count matrix",
      assumptions: [
        "Each species is a neutral formula with element symbols, counts, parentheses and hydrate dots.",
        "Charges, electrons and phases such as (aq) are not supported.",
      ],
      source: "Conservation of atoms; exact rational null-space computation",
    },
    fields: [
      {
        key: "equation",
        label: "Equation",
        kind: "text",
        default: "H2 + O2 -> H2O",
        rows: 2,
        hint: "Use + between species and -> (or =, →) between sides.",
      },
    ],
    outputs: [
      { key: "equation", label: "Balanced equation", kind: "text" },
      { key: "coefficients", label: "Coefficients", kind: "numbers" },
      { key: "isBalanced", label: "Balanced?", kind: "boolean" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { equation: "H2 + O2 -> H2O" },
    compute: (input) => balanceEquation(s(input, "equation")),
  }),
];
