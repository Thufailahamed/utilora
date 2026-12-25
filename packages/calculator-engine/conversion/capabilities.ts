/**
 * The 150 Phase 7 conversion capabilities. Multiple capabilities may share one
 * canonical conversion function; the UI and reports count both separately.
 */

export type ConverterGroupId =
  "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J" | "K" | "L";

export type CapabilitySeed = readonly [
  label: string,
  converter: string,
  from?: string,
  to?: string,
  context?: readonly string[],
];

export type ConverterGroup = {
  id: ConverterGroupId;
  name: string;
  shortName: string;
  toolId: string;
  slug: string;
  description: string;
  seeds: readonly CapabilitySeed[];
};

const A: readonly CapabilitySeed[] = [
  ["Length", "length", "m", "ft"],
  ["Distance", "length", "km", "mi"],
  ["Area", "area", "m2", "ft2"],
  ["Volume", "volume", "L", "galUS"],
  ["Mass", "mass", "kg", "lb"],
  ["Temperature", "temperature", "C", "F"],
  ["Temperature difference", "temperature_difference", "C", "F"],
  ["Time", "time", "h", "min"],
  ["Speed", "speed", "km/h", "mph"],
  ["Acceleration", "acceleration", "m/s2", "ft/s2"],
  ["Angle", "angle", "deg", "rad"],
  ["Angular velocity", "angular_velocity", "rpm", "rad/s"],
  ["Frequency", "frequency", "Hz", "kHz"],
  ["Pressure", "pressure", "bar", "psi"],
  ["Density", "density", "kg/m3", "g/cm3"],
  ["Force", "force", "N", "lbf"],
  ["Energy", "energy", "kJ", "kcal"],
  ["Power", "power", "kW", "hp"],
  ["Torque", "torque", "N.m", "lbf.ft"],
  ["Momentum", "momentum", "kg.m/s", "lb.ft/s"],
];

const B: readonly CapabilitySeed[] = [
  ["Wavelength", "wavelength_frequency", "nm", "THz", ["propagationSpeed"]],
  [
    "Frequency to wavelength",
    "wavelength_frequency",
    "THz",
    "nm",
    ["propagationSpeed"],
  ],
  ["Photon energy", "photon_energy", "nm", "eV", []],
  ["Wave number", "wave_number", "1/cm", "1/m", []],
  ["Magnetic flux", "magnetic_flux", "Wb", "Mx"],
  ["Magnetic flux density", "magnetic_flux_density", "T", "G"],
  ["Magnetic field strength", "magnetic_field_strength", "A/m", "Oe"],
  ["Radioactivity", "radioactivity", "Bq", "Ci"],
  ["Absorbed radiation dose", "absorbed_dose", "Gy", "rad"],
  ["Equivalent radiation dose units", "equivalent_dose", "Sv", "rem"],
  ["Dynamic viscosity", "dynamic_viscosity", "Pa.s", "cP"],
  ["Kinematic viscosity", "kinematic_viscosity", "m2/s", "cSt"],
  ["Surface tension", "surface_tension", "N/m", "dyn/cm"],
  ["Moment of inertia", "moment_of_inertia", "kg.m2", "lb.ft2"],
  ["Angular momentum", "angular_momentum", "kg.m2/s", "N.m.s"],
];

const C: readonly CapabilitySeed[] = [
  ["Current", "electric_current", "A", "mA"],
  ["Voltage", "voltage", "V", "mV"],
  ["Resistance", "electrical_resistance", "ohm", "kohm"],
  ["Conductance", "electrical_resistance", "S", "mS"],
  ["Charge", "electric_charge", "C", "mAh"],
  ["Capacitance", "capacitance", "uF", "nF"],
  ["Inductance", "inductance", "mH", "uH"],
  ["Resistivity", "resistivity", "ohm.m", "ohm.cm"],
  ["Conductivity", "resistivity", "S/m", "mS/cm"],
  ["Electric field strength", "electric_field", "V/m", "kV/m"],
  ["Potential gradient", "electric_field", "V/cm", "V/m"],
  ["Current density", "current_density", "A/mm2", "A/m2"],
  ["Ampere-hour to coulomb", "electric_charge", "Ah", "C"],
  ["Watt-hour to joule", "energy", "Wh", "J"],
  ["dBm to power", "dbm_power", "dBm", "mW", []],
];

const D: readonly CapabilitySeed[] = [
  ["Volumetric flow", "volumetric_flow", "L/min", "galUS/min"],
  ["Mass flow", "mass_flow", "kg/h", "lb/h"],
  ["Thermal conductivity", "thermal_conductivity", "W/(m.K)", "BTU/(h.ft.F)"],
  ["Thermal resistance", "thermal_resistance", "K/W", "F.h/BTU"],
  ["Thermal resistivity", "thermal_resistivity", "m.K/W", "ft.h.F/BTU"],
  [
    "Heat transfer coefficient",
    "heat_transfer_coefficient",
    "W/(m2.K)",
    "BTU/(h.ft2.F)",
  ],
  [
    "Specific heat capacity",
    "specific_heat_capacity",
    "J/(kg.K)",
    "BTU/(lb.F)",
  ],
  ["Heat capacity", "heat_capacity", "kJ/K", "BTU/F"],
  ["Heat flux", "heat_flux", "W/m2", "BTU/(h.ft2)"],
  ["Specific energy", "specific_energy", "MJ/kg", "kWh/kg"],
  ["Specific volume", "specific_volume", "m3/kg", "ft3/lb"],
  ["Thermal diffusivity", "thermal_diffusivity", "m2/s", "ft2/s"],
  ["Permeability", "permeability", "H/m", "uH/m"],
  ["Fuel economy", "fuel_economy", "L/100km", "mpgUS"],
  ["Heating/cooling capacity", "power", "kW", "BTU/h"],
];

const E: readonly CapabilitySeed[] = [
  ["Land area", "area", "acre", "ha"],
  ["Square feet to square metres", "area", "ft2", "m2"],
  ["Acres to hectares", "area", "acre", "ha"],
  ["Perches to acres", "area", "perch", "acre"],
  ["Roods to perches", "area", "rood", "perch"],
  ["Cubic feet to cubic metres", "volume", "ft3", "m3"],
  ["Cubic yards to cubic metres", "volume", "yd3", "m3"],
  ["Material volume-to-mass", "material_density", "m3", "kg", ["density"]],
  ["Material mass-to-volume", "material_density", "kg", "m3", ["density"]],
  ["Stress units", "pressure", "MPa", "ksi"],
  ["Section modulus", "section_modulus", "cm3", "in3"],
  ["Second moment of area", "second_moment_of_area", "cm4", "in4"],
  ["Rainfall depth", "length", "mm", "in"],
  ["Agricultural yield", "yield_per_area", "t/ha", "lb/acre"],
  ["Seed application rate", "yield_per_area", "kg/ha", "lb/acre"],
];

const F: readonly CapabilitySeed[] = [
  ["Digital storage", "data_storage", "GB", "GiB"],
  ["Bits to bytes", "data_storage", "bit", "B"],
  ["Decimal/binary storage units", "data_storage", "MB", "MiB"],
  ["Data transfer rate", "data_rate", "Mbit/s", "MB/s"],
  ["Bandwidth", "data_rate", "Gbit/s", "MiB/s"],
  ["Binary", "number_base", "binary", "decimal"],
  ["Decimal", "number_base", "decimal", "binary"],
  ["Octal", "number_base", "octal", "decimal"],
  ["Hexadecimal", "number_base", "hex", "decimal"],
  [
    "Universal number base",
    "number_base",
    "base36",
    "decimal",
    ["fromBase", "toBase"],
  ],
  [
    "Integer representation",
    "integer_representation",
    "uint8",
    "hex",
    ["bits"],
  ],
  [
    "Signed/unsigned integers",
    "integer_representation",
    "int16",
    "uint16",
    ["bits"],
  ],
  ["IEEE 754 floating-point representation", "ieee754", "float32", "hex"],
  ["Unix timestamps", "timestamp", "unix", "iso"],
  ["ISO 8601", "timestamp", "iso", "unix"],
];

const G: readonly CapabilitySeed[] = [
  ["Cooking volume", "volume", "cupUS", "mL"],
  ["Cooking weight", "mass", "oz", "g"],
  ["Cups to grams", "ingredient_mass", "cupUS", "g", ["ingredient"]],
  ["Grams to cups", "ingredient_mass", "g", "cupUS", ["ingredient"]],
  ["Tablespoons to millilitres", "volume", "tbspUS", "mL"],
  ["Teaspoons to millilitres", "volume", "tspUS", "mL"],
  ["Oven temperature", "oven_temperature", "C", "F"],
  [
    "Recipe serving scaling",
    "recipe_scale",
    "servings",
    "servings",
    ["originalServings", "targetServings"],
  ],
  ["Butter measurements", "ingredient_mass", "tbspUS", "g", ["ingredient"]],
  [
    "Ingredient volume-to-weight",
    "ingredient_mass",
    "cupUS",
    "g",
    ["ingredient"],
  ],
];

const H: readonly CapabilitySeed[] = [
  ["Metric to imperial", "length", "cm", "in"],
  ["Imperial to metric", "length", "ft", "m"],
  ["US customary to metric", "volume", "galUS", "L"],
  ["Shoe sizes", "size_chart", "US men", "EU", ["chart"]],
  ["Clothing sizes", "size_chart", "US women", "EU", ["chart"]],
  ["Ring sizes", "size_chart", "US", "EU", ["chart"]],
  ["Paper sizes", "paper_size", "A4", "Letter"],
  ["International date formats", "locale_format", "iso", "us", ["locale"]],
  [
    "International number formats",
    "locale_format",
    "en-US",
    "de-DE",
    ["locale"],
  ],
  ["Time zones", "time_zone", "UTC", "America/New_York", ["dateTime"]],
];

const I: readonly CapabilitySeed[] = [
  ["Molar concentration", "molar_concentration", "M", "mmol/L"],
  ["Mass concentration", "mass_concentration", "g/L", "mg/L"],
  ["Molality units", "molality", "mol/kg", "mmol/kg"],
  ["ppm", "concentration_ratio", "ppm", "percent"],
  ["ppb", "concentration_ratio", "ppb", "ppm"],
  ["Percentage concentration", "concentration_ratio", "percent", "ppm"],
  ["Mole fraction", "mole_fraction", "1", "percent"],
  [
    "Gas volume reference conditions",
    "gas_volume",
    "m3_STP",
    "mol",
    ["temperature", "pressure"],
  ],
  ["Mass-to-mole", "amount_mass", "g", "mol", ["molarMass"]],
  ["Mole-to-mass", "amount_mass", "mol", "g", ["molarMass"]],
];

const J: readonly CapabilitySeed[] = [
  ["Pixels to centimetres", "pixel_size", "px", "cm", ["ppi"]],
  ["Pixels to inches", "pixel_size", "px", "in", ["ppi"]],
  ["Centimetres to pixels", "pixel_size", "cm", "px", ["ppi"]],
  ["Inches to pixels", "pixel_size", "in", "px", ["ppi"]],
  ["DPI/PPI", "pixel_size", "dpi", "ppcm", ["ppi"]],
  ["Typography units", "typography", "pt", "px"],
  ["CSS units", "css_units", "px", "rem", ["rootFontSize", "viewportWidth"]],
  ["Aspect ratios", "aspect_ratio", "16:9", "4:3", []],
  [
    "Screen resolution references",
    "resolution_reference",
    "1080p",
    "1440p",
    [],
  ],
  ["Print dimensions", "print_size", "A4", "px", ["dpi"]],
];

const K: readonly CapabilitySeed[] = [
  ["Nautical miles", "length", "nmi", "km"],
  ["Knots", "speed", "kn", "km/h"],
  ["Altitude units", "length", "ft", "m"],
  ["Flight speed units", "speed", "kn", "mph"],
  ["Mach number", "mach", "Mach 1", "km/h", ["speedOfSound"]],
  ["Geographic coordinate formats", "coordinate", "decimal", "dms", []],
  ["Decimal degrees to DMS", "coordinate", "decimal", "dms", []],
  ["DMS to decimal degrees", "coordinate", "dms", "decimal", []],
  ["Map distance", "map_scale", "cm", "km", ["mapScale"]],
  ["Geographic distance units", "length", "km", "nmi"],
];

const L: readonly CapabilitySeed[] = [
  ["Currency converter", "currency", "USD", "EUR", ["amount"]],
  ["Multi-currency converter", "currency", "USD", "EUR,GBP,JPY", ["amount"]],
  [
    "Historical currency converter",
    "currency",
    "USD",
    "EUR",
    ["amount", "date"],
  ],
  ["Currency minor units", "currency_minor", "USD", "JPY", []],
  [
    "International currency formatting",
    "currency_format",
    "USD",
    "EUR",
    ["locale"],
  ],
];

export const CONVERTER_GROUPS: readonly ConverterGroup[] = [
  {
    id: "A",
    name: "Everyday measurements",
    shortName: "Everyday",
    toolId: "unit_converter",
    slug: "length",
    description:
      "Length, area, volume, mass, temperature, speed and everyday physical quantities.",
    seeds: A,
  },
  {
    id: "B",
    name: "Scientific conversions",
    shortName: "Science",
    toolId: "scientific_converter",
    slug: "scientific",
    description:
      "Spectroscopy, electromagnetism, radiation, viscosity and other scientific quantities.",
    seeds: B,
  },
  {
    id: "C",
    name: "Electrical and electronics",
    shortName: "Electronics",
    toolId: "electronics_converter",
    slug: "electronics",
    description:
      "Current, voltage, resistance, charge, capacitance, inductance and field quantities.",
    seeds: C,
  },
  {
    id: "D",
    name: "Mechanical and thermal engineering",
    shortName: "Engineering",
    toolId: "engineering_converter",
    slug: "engineering",
    description:
      "Flow, heat transfer, material properties, fuel economy and power.",
    seeds: D,
  },
  {
    id: "E",
    name: "Construction and agriculture",
    shortName: "Construction",
    toolId: "construction_converter",
    slug: "construction",
    description:
      "Land area, material quantities, structural section properties, rainfall and application rates.",
    seeds: E,
  },
  {
    id: "F",
    name: "Digital and computing",
    shortName: "Digital",
    toolId: "digital_converter",
    slug: "digital",
    description:
      "Storage, transfer rates, number bases, integer and floating-point representations, and timestamps.",
    seeds: F,
  },
  {
    id: "G",
    name: "Cooking and household",
    shortName: "Cooking",
    toolId: "cooking_converter",
    slug: "cooking",
    description:
      "Cooking volumes and weights, ingredient densities, oven temperatures and recipe scaling.",
    seeds: G,
  },
  {
    id: "H",
    name: "International and regional",
    shortName: "Regional",
    toolId: "regional_converter",
    slug: "international",
    description:
      "Measurement systems, sizes, paper, dates, numbers and time zones.",
    seeds: H,
  },
  {
    id: "I",
    name: "Chemistry",
    shortName: "Chemistry",
    toolId: "chemistry_converter",
    slug: "chemistry",
    description:
      "Concentrations, fractions, gas reference conditions and mass–mole conversions.",
    seeds: I,
  },
  {
    id: "J",
    name: "Design and printing",
    shortName: "Design",
    toolId: "design_converter",
    slug: "design",
    description:
      "Pixels and physical sizes, DPI, typography, CSS units, aspect ratios and print dimensions.",
    seeds: J,
  },
  {
    id: "K",
    name: "Aviation and geography",
    shortName: "Aviation",
    toolId: "aviation_converter",
    slug: "aviation",
    description:
      "Nautical and flight units, Mach number, coordinates, map scale and geographic distance.",
    seeds: K,
  },
  {
    id: "L",
    name: "Currency",
    shortName: "Currency",
    toolId: "currency_converter",
    slug: "currency",
    description:
      "Exchange-rate conversion, multiple currencies, historical rates, minor units and formatting.",
    seeds: L,
  },
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export type ConversionCapability = {
  id: string;
  group: ConverterGroupId;
  label: string;
  converter: string;
  from?: string;
  to?: string;
  context: readonly string[];
  toolId: string;
  groupSlug: string;
};

export const CONVERSION_CAPABILITIES: readonly ConversionCapability[] =
  CONVERTER_GROUPS.flatMap((group) =>
    group.seeds.map(([label, converter, from, to, context]) => ({
      id: `${group.id.toLowerCase()}_${slugify(label)}`,
      group: group.id,
      label,
      converter,
      ...(from === undefined ? {} : { from }),
      ...(to === undefined ? {} : { to }),
      context: context ?? [],
      toolId: group.toolId,
      groupSlug: group.slug,
    })),
  );

if (
  new Set(CONVERSION_CAPABILITIES.map((item) => item.id)).size !==
  CONVERSION_CAPABILITIES.length
)
  throw new Error("Conversion capability ids must be unique.");
if (CONVERSION_CAPABILITIES.length !== 150)
  throw new Error(
    `The Phase 7 catalog must contain 150 capabilities, found ${CONVERSION_CAPABILITIES.length}.`,
  );

export const CAPABILITY_BY_ID: ReadonlyMap<string, ConversionCapability> =
  new Map(CONVERSION_CAPABILITIES.map((item) => [item.id, item]));

export function getCapability(id: string): ConversionCapability {
  const found = CAPABILITY_BY_ID.get(id);
  if (!found) throw new Error(`Unknown conversion capability “${id}”.`);
  return found;
}

export function capabilitiesForTool(toolId: string): ConversionCapability[] {
  return CONVERSION_CAPABILITIES.filter((item) => item.toolId === toolId);
}

export function getConverterGroup(id: ConverterGroupId): ConverterGroup {
  const found = CONVERTER_GROUPS.find((group) => group.id === id);
  if (!found) throw new Error(`Unknown converter group “${id}”.`);
  return found;
}

/** Unique conversion functions, excluding repeated capability aliases. */
export const UNIQUE_CONVERTER_IDS: readonly string[] = [
  ...new Set(CONVERSION_CAPABILITIES.map((item) => item.converter)),
].sort();
