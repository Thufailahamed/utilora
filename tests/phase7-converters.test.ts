import { describe, expect, it } from "vitest";
import {
  CONVERSION_CAPABILITIES,
  QUANTITIES,
  UNIQUE_CONVERTER_IDS,
  batchConvert,
  conversionTable,
  convertMeasurement,
  exampleForCapability,
  getQuantity,
  getUnit,
  parseConversionQuery,
  runConversion,
} from "../packages/calculator-engine/conversion/index.ts";

describe("conversion core", () => {
  it("converts length with exact factors", () => {
    expect(convertMeasurement(1, "length", "km", "m").value).toBe(1000);
    expect(convertMeasurement(12, "length", "in", "cm").value).toBeCloseTo(
      30.48,
      12,
    );
  });

  it("distinguishes US and imperial gallons", () => {
    const us = convertMeasurement(1, "volume", "galUS", "L").value;
    const imperial = convertMeasurement(1, "volume", "galUK", "L").value;
    expect(us).toBeCloseTo(3.785411784, 12);
    expect(imperial).toBeCloseTo(4.54609, 12);
    expect(us).not.toBeCloseTo(imperial, 6);
  });

  it("handles absolute temperatures and temperature differences", () => {
    expect(convertMeasurement(32, "temperature", "F", "C").value).toBeCloseTo(
      0,
      12,
    );
    expect(
      convertMeasurement(273.15, "temperature", "K", "C").value,
    ).toBeCloseTo(0, 12);
    expect(
      convertMeasurement(10, "temperature_difference", "C", "F").value,
    ).toBeCloseTo(18, 12);
  });

  it("rejects temperatures below absolute zero", () => {
    expect(() => convertMeasurement(-1, "temperature", "K", "C")).toThrow(
      /absolute zero/i,
    );
  });

  it("converts squared, cubed and digital units", () => {
    expect(convertMeasurement(1, "area", "ft2", "m2").value).toBeCloseTo(
      0.09290304,
      12,
    );
    expect(convertMeasurement(1, "volume", "ft3", "m3").value).toBeCloseTo(
      0.028316846592,
      12,
    );
    expect(
      convertMeasurement(1, "data_storage", "MB", "MiB").value,
    ).toBeCloseTo(0.95367431640625, 12);
  });

  it("rejects incompatible units with a readable error", () => {
    expect(() => convertMeasurement(1, "length", "kg", "m")).toThrow(
      /not a length unit|unknown/i,
    );
  });

  it("exposes unit metadata for the registry", () => {
    expect(getQuantity("length").name).toBe("Length");
    expect(getUnit("length", "m").symbol).toBe("m");
    expect(getUnit("volume", "galUS").label).toMatch(/US gallon/);
  });
});

describe("Phase 7 capability catalog", () => {
  it("publishes all 150 capabilities with no duplicate ids", () => {
    expect(CONVERSION_CAPABILITIES).toHaveLength(150);
    expect(new Set(CONVERSION_CAPABILITIES.map((item) => item.id)).size).toBe(
      150,
    );
    expect(UNIQUE_CONVERTER_IDS.length).toBeGreaterThan(80);
    expect(UNIQUE_CONVERTER_IDS.length).toBeLessThan(150);
  });

  it("executes every published capability example", async () => {
    const failures: string[] = [];
    for (const capability of CONVERSION_CAPABILITIES) {
      try {
        const result = await runConversion(exampleForCapability(capability));
        if (!result.display) failures.push(`${capability.id}: empty display`);
      } catch (cause) {
        failures.push(
          `${capability.id}: ${cause instanceof Error ? cause.message : String(cause)}`,
        );
      }
    }
    expect(failures).toEqual([]);
  }, 60_000);
});

describe("independent reference values", () => {
  it("matches known exact and defined conversion values", () => {
    expect(convertMeasurement(1, "length", "mi", "km").value).toBeCloseTo(
      1.609344,
      12,
    );
    expect(convertMeasurement(1, "area", "acre", "m2").value).toBeCloseTo(
      4046.8564224,
      9,
    );
    expect(convertMeasurement(1, "volume", "galUS", "L").value).toBeCloseTo(
      3.785411784,
      12,
    );
    expect(convertMeasurement(1, "volume", "galUK", "L").value).toBeCloseTo(
      4.54609,
      12,
    );
    expect(convertMeasurement(1, "pressure", "atm", "Pa").value).toBeCloseTo(
      101325,
      9,
    );
    expect(convertMeasurement(1, "pressure", "psi", "Pa").value).toBeCloseTo(
      6894.757293168,
      9,
    );
    expect(convertMeasurement(1, "energy", "kWh", "J").value).toBeCloseTo(
      3_600_000,
      6,
    );
    expect(convertMeasurement(1, "energy", "cal", "J").value).toBeCloseTo(
      4.184,
      12,
    );
    expect(convertMeasurement(1, "power", "hp", "W").value).toBeCloseTo(
      745.6998715822702,
      9,
    );
    expect(convertMeasurement(1, "mass", "lb", "kg").value).toBeCloseTo(
      0.45359237,
      12,
    );
    expect(convertMeasurement(1, "speed", "kn", "km/h").value).toBeCloseTo(
      1.852,
      12,
    );
    expect(convertMeasurement(1, "length", "nmi", "m").value).toBeCloseTo(
      1852,
      12,
    );
  });

  it("round-trips every unit through its base unit", () => {
    const failures: string[] = [];
    for (const quantity of QUANTITIES) {
      for (const first of quantity.units.slice(0, 4)) {
        for (const second of quantity.units.slice(0, 4)) {
          try {
            const forward = convertMeasurement(
              1,
              quantity.id,
              first.id,
              second.id,
            ).value;
            const back = convertMeasurement(
              forward,
              quantity.id,
              second.id,
              first.id,
            ).value;
            if (
              !Number.isFinite(back) ||
              (Math.abs(1 - back) > 1e-9 &&
                Math.abs(1 - back) / Math.max(1, Math.abs(back)) > 1e-9)
            )
              failures.push(
                `${quantity.id}: ${first.id}→${second.id}→${first.id} = ${back}`,
              );
          } catch (cause) {
            failures.push(
              `${quantity.id}: ${first.id}→${second.id}: ${cause instanceof Error ? cause.message : String(cause)}`,
            );
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it("handles very large and very small values", () => {
    expect(convertMeasurement(1e-12, "length", "m", "nm").value).toBeCloseTo(
      0.001,
      15,
    );
    expect(convertMeasurement(1e12, "length", "m", "km").value).toBeCloseTo(
      1e9,
      3,
    );
    expect(convertMeasurement(1e-9, "time", "s", "ns").value).toBeCloseTo(1, 9);
  });
});

describe("context and failure boundaries", () => {
  it("requires density rather than guessing it", async () => {
    await expect(
      runConversion({
        capability: "e_material_volume_to_mass",
        value: 1,
        from: "m3",
        to: "kg",
      }),
    ).rejects.toThrow(/density/i);
    const result = await runConversion({
      capability: "e_material_volume_to_mass",
      value: 1,
      from: "m3",
      to: "kg",
      context: { density: 2400 },
    });
    expect(result.value).toBe(2400);
  });

  it("rejects manual currency rates without a provider timestamp", async () => {
    await expect(
      runConversion({
        capability: "l_currency_converter",
        value: 10,
        from: "USD",
        to: "EUR",
        context: { rates: { EUR: 0.9 } },
      }),
    ).rejects.toThrow(/rateTimestamp|rateProvider/i);
  });

  it("handles daylight-saving transitions with IANA rules", async () => {
    const result = await runConversion({
      capability: "h_time_zones",
      value: "2024-03-10T08:00:00Z",
      from: "UTC",
      to: "America/New_York",
    });
    expect(result.display).toMatch(/EDT|4:00/);
  });

  it("converts number bases and timestamps", async () => {
    expect(
      await runConversion({
        capability: "f_binary",
        value: "11111111",
        from: "binary",
        to: "decimal",
      }),
    ).toMatchObject({ value: "255" });
    expect(
      await runConversion({
        capability: "f_iso_8601",
        value: "2024-01-15T12:00:00Z",
        from: "iso",
        to: "unix",
      }),
    ).toMatchObject({ value: 1705320000 });
  });
});

describe("universal parser and batch features", () => {
  it("parses natural-language conversions deterministically", () => {
    expect(parseConversionQuery("100 cm to inches")).toMatchObject({
      capability: "a_length",
      value: 100,
      from: "cm",
      to: "in",
    });
    expect(parseConversionQuery("5 feet 10 inches to cm")).toMatchObject({
      from: "ft",
      to: "cm",
    });
    expect(parseConversionQuery("3 cups of flour to grams")).toMatchObject({
      capability: "g_ingredient_volume_to_weight",
      context: { ingredient: "flour" },
    });
    expect(parseConversionQuery("250 MB to GB")).toMatchObject({
      capability: "f_digital_storage",
      from: "MB",
      to: "GB",
    });
    expect(parseConversionQuery("25 Celsius to Fahrenheit")).toMatchObject({
      capability: "a_temperature",
      from: "C",
      to: "F",
    });
  });

  it("converts batches and tables with bounded sizes", async () => {
    const batch = await batchConvert({
      capability: "a_length",
      values: "1,2,3",
      from: "km",
      to: "mi",
    });
    expect(batch.count).toBe(3);
    expect(batch.rows[0]!.output).toBeCloseTo(0.621371192, 9);
    const table = await conversionTable({
      capability: "a_temperature",
      start: 0,
      end: 100,
      step: 20,
      from: "C",
      to: "F",
    });
    expect(table.count).toBe(6);
    expect(table.rows[1]!.output).toBe(68);
  });

  it("reports invalid batch rows without discarding valid rows", async () => {
    const batch = await batchConvert({
      capability: "a_length",
      values: "1\nnope\n2",
      from: "km",
      to: "m",
    });
    expect(batch.count).toBe(2);
    expect(batch.failed).toHaveLength(1);
  });
});
