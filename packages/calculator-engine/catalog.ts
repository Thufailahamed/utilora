import { assertCalculatorSpecs, type CalculatorSpec } from "./core/spec.ts";
import { arithmeticSpecs } from "./groups/arithmetic.ts";
import { algebraSpecs } from "./groups/algebra.ts";
import { geometrySpecs } from "./groups/geometry.ts";
import { trigonometrySpecs } from "./groups/trigonometry.ts";
import { calculusSpecs } from "./groups/calculus.ts";
import { linearAlgebraSpecs } from "./groups/linear-algebra.ts";
import { statisticsSpecs } from "./groups/statistics.ts";
import { probabilitySpecs } from "./groups/probability.ts";
import { physicsSpecs } from "./groups/physics.ts";
import { electronicsSpecs } from "./groups/electronics.ts";
import { chemistrySpecs } from "./groups/chemistry.ts";
import { civilSpecs } from "./groups/civil.ts";
import { mechanicalSpecs } from "./groups/mechanical.ts";
import { automotiveSpecs } from "./groups/automotive.ts";
import { dateTimeSpecs } from "./groups/date-time.ts";
import { academicSpecs } from "./groups/academic.ts";
import { homeSpecs } from "./groups/home.ts";
import { FINANCE_SPECS } from "./finance/catalog.ts";
import { DAILY_SPECS } from "./daily/catalog.ts";

/*
 * The calculator catalog. Group modules are added here once their specs pass
 * `validateCalculatorCatalog()`; nothing is published from a draft group.
 */
const groups: readonly (readonly CalculatorSpec[])[] = [
  arithmeticSpecs,
  algebraSpecs,
  geometrySpecs,
  trigonometrySpecs,
  calculusSpecs,
  linearAlgebraSpecs,
  statisticsSpecs,
  probabilitySpecs,
  physicsSpecs,
  electronicsSpecs,
  chemistrySpecs,
  civilSpecs,
  mechanicalSpecs,
  automotiveSpecs,
  dateTimeSpecs,
  academicSpecs,
  homeSpecs,
  FINANCE_SPECS,
  DAILY_SPECS,
];

export const CALCULATORS: readonly CalculatorSpec[] = groups.flat();

export const CALCULATOR_BY_ID: ReadonlyMap<string, CalculatorSpec> = new Map(
  CALCULATORS.map((spec) => [spec.id, spec]),
);

export const CALCULATOR_BY_SLUG: ReadonlyMap<string, CalculatorSpec> = new Map(
  CALCULATORS.map((spec) => [spec.slug, spec]),
);

export type FormulaRegistryEntry = CalculatorSpec["formula"] & {
  calculatorId: string;
  calculatorName: string;
  group: string;
};

export const FORMULA_REGISTRY: ReadonlyMap<string, FormulaRegistryEntry> =
  new Map(
    CALCULATORS.map((spec) => [
      spec.formula.id,
      {
        ...spec.formula,
        calculatorId: spec.id,
        calculatorName: spec.name,
        group: spec.formula.id.split(".")[0] ?? "general",
      },
    ]),
  );

export function getCalculator(id: string): CalculatorSpec | undefined {
  return CALCULATOR_BY_ID.get(id);
}

/** Validate ids, slugs, formulas, examples and output contracts. */
export function validateCalculatorCatalog(): number {
  return assertCalculatorSpecs(CALCULATORS);
}

export {
  arithmeticSpecs,
  algebraSpecs,
  geometrySpecs,
  trigonometrySpecs,
  calculusSpecs,
  linearAlgebraSpecs,
  statisticsSpecs,
  probabilitySpecs,
  physicsSpecs,
  electronicsSpecs,
  chemistrySpecs,
  civilSpecs,
  mechanicalSpecs,
  automotiveSpecs,
  dateTimeSpecs,
  academicSpecs,
  homeSpecs,
};

export { DAILY_SPECS } from "./daily/catalog.ts";
