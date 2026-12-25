"use client";

import Link from "next/link";
import { useState } from "react";
import type { CalculatorResult } from "@utilora/calculator-engine";

/** Small front end for the shared house construction cost calculator. */
export function CostEstimate({ areaM2 }: { areaM2?: number }) {
  const [area, setArea] = useState(areaM2 ? String(areaM2) : "");
  const [rate, setRate] = useState("");
  const [result, setResult] = useState<CalculatorResult>();
  const [error, setError] = useState("");
  return (
    <section className="hom-estimate" aria-labelledby="hom-estimate">
      <h2 id="hom-estimate">What could a house this size cost?</h2>
      <p>
        {areaM2
          ? "The floor area comes from the source."
          : "The source gives no floor area, so enter the one you want."}{" "}
        Use a build rate from a local builder.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          try {
            const { homeSpecs } =
              await import("@utilora/calculator-engine/home");
            const spec = homeSpecs.find(
              (c) => c.id === "house_construction_cost_calculator",
            )!;
            setResult(
              spec.compute({
                ...spec.example,
                externalWorks: 0,
                floorArea: Number(area),
                rate: Number(rate),
              }),
            );
          } catch (cause) {
            setResult(undefined);
            setError((cause as Error).message);
          }
        }}
      >
        <label>
          Floor area (m²)
          <input
            inputMode="decimal"
            required
            value={area}
            onChange={(e) => setArea(e.target.value)}
          />
        </label>
        <label>
          Your rate per m²
          <input
            inputMode="decimal"
            required
            value={rate}
            onChange={(e) => setRate(e.target.value)}
          />
        </label>
        <button className="grad-cta">Estimate</button>
      </form>
      <p role="status">
        {error ||
          (result &&
            `About ${Number(result.total).toLocaleString("en")} in total: ${Number(result.buildCost).toLocaleString("en")} for building work, ${Number(result.fees).toLocaleString("en")} for fees (10%) and ${Number(result.contingency).toLocaleString("en")} contingency (10%). Land and tax are not included.`)}
      </p>
      <Link href="/calculators/house-construction-cost">
        Change every assumption in the full calculator
      </Link>
    </section>
  );
}
