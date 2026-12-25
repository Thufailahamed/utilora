/** Deterministic examples for every Phase 7 capability. */
import type { ConversionCapability } from "./capabilities.ts";
import type { ConversionRequest } from "./run.ts";

const CONTEXT_BY_CAPABILITY: Record<string, Record<string, unknown>> = {
  b_wavelength: { propagationSpeed: 299792458 },
  b_frequency_to_wavelength: { propagationSpeed: 299792458 },
  e_material_volume_to_mass: { density: 2400 },
  e_material_mass_to_volume: { density: 2400 },
  f_universal_number_base: { fromBase: 36, toBase: 10 },
  f_integer_representation: { bits: 8 },
  f_signed_unsigned_integers: { bits: 16 },
  g_cups_to_grams: { ingredient: "flour" },
  g_grams_to_cups: { ingredient: "flour" },
  g_recipe_serving_scaling: { originalServings: 4, targetServings: 6 },
  g_butter_measurements: { ingredient: "butter" },
  g_ingredient_volume_to_weight: { ingredient: "sugar" },
  h_shoe_sizes: { chart: "shoe" },
  h_clothing_sizes: { chart: "clothing" },
  h_ring_sizes: { chart: "ring" },
  h_international_date_formats: { locale: "en-US" },
  h_international_number_formats: { locale: "de-DE" },
  h_time_zones: { dateTime: "2024-03-10T06:30:00Z" },
  i_gas_volume_reference_conditions: { temperature: 273.15, pressure: 101325 },
  i_mass_to_mole: { molarMass: 18.01528 },
  i_mole_to_mass: { molarMass: 18.01528 },
  j_pixels_to_centimetres: { ppi: 96 },
  j_pixels_to_inches: { ppi: 96 },
  j_centimetres_to_pixels: { ppi: 96 },
  j_inches_to_pixels: { ppi: 96 },
  j_dpi_ppi: { ppi: 96 },
  j_css_units: { rootFontSize: 16, viewportWidth: 1440 },
  j_print_dimensions: { dpi: 300 },
  k_mach_number: { speedOfSound: 343 },
  k_map_distance: { mapScale: 50000 },
  l_currency_converter: {
    rates: { EUR: 0.92, GBP: 0.79, JPY: 157 },
    rateTimestamp: "2024-01-15T00:00:00Z",
    rateProvider: "Example fixture (not live)",
  },
  l_multi_currency_converter: {
    rates: { EUR: 0.92, GBP: 0.79, JPY: 157 },
    rateTimestamp: "2024-01-15T00:00:00Z",
    rateProvider: "Example fixture (not live)",
  },
  l_historical_currency_converter: {
    rates: { EUR: 0.91 },
    rateTimestamp: "2020-01-15T00:00:00Z",
    rateProvider: "Example fixture (not live)",
    date: "2020-01-15",
  },
  l_international_currency_formatting: { locale: "de-DE" },
};

const VALUE_BY_CAPABILITY: Record<string, number | string> = {
  f_binary: "11111111",
  f_decimal: "255",
  f_octal: "377",
  f_hexadecimal: "FF",
  f_universal_number_base: "ZZ",
  f_integer_representation: 255,
  f_signed_unsigned_integers: -1,
  f_ieee754_floating_point_representation: 1.5,
  f_unix_timestamps: 1705320000,
  f_iso_8601: "2024-01-15T12:00:00Z",
  h_international_date_formats: "2024-01-15",
  h_international_number_formats: 1234567.89,
  h_time_zones: "2024-03-10T06:30:00Z",
  k_geographic_coordinate_formats: "40.7128,-74.006",
  k_decimal_degrees_to_dms: "40.7128",
  k_dms_to_decimal_degrees: "40° 42′ 46.08″ N",
  k_mach_number: "Mach 1",
  g_recipe_serving_scaling: 2,
  l_currency_converter: 100,
  l_multi_currency_converter: 100,
  l_historical_currency_converter: 100,
  l_currency_minor_units: 100,
  l_international_currency_formatting: 1234.5,
};

export function exampleForCapability(
  capability: ConversionCapability,
): ConversionRequest {
  const value =
    VALUE_BY_CAPABILITY[capability.id] ??
    (capability.converter === "wavelength_frequency" &&
    capability.from === "THz"
      ? 500
      : capability.converter === "pixel_size" && capability.from === "dpi"
        ? 96
        : capability.converter === "aspect_ratio"
          ? "16:9"
          : capability.converter === "resolution_reference"
            ? 1
            : capability.converter === "paper_size"
              ? 1
              : capability.converter === "coordinate"
                ? "40.7128"
                : 1);
  return {
    capability: capability.id,
    value,
    ...(capability.from ? { from: capability.from } : {}),
    ...(capability.to ? { to: capability.to } : {}),
    precision: 6,
    ...(CONTEXT_BY_CAPABILITY[capability.id]
      ? { context: CONTEXT_BY_CAPABILITY[capability.id] }
      : {}),
  };
}

export const CAPABILITY_CONTEXT_DEFAULTS = CONTEXT_BY_CAPABILITY;
