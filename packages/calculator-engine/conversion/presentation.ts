/** Serializable presentation metadata for the converter workspace. */
import {
  CONVERSION_CAPABILITIES,
  capabilitiesForTool,
  type ConversionCapability,
} from "./capabilities.ts";
import { CAPABILITY_CONTEXT_DEFAULTS } from "./examples.ts";
import { INGREDIENT_DENSITIES } from "./specials.ts";
import { QUANTITIES, getQuantity, getUnit } from "./units.ts";

export type ConverterOption = {
  id: string;
  label: string;
  symbol?: string;
  system?: string;
  note?: string;
};

export type ConverterContextField = {
  key: string;
  label: string;
  kind: "number" | "text" | "select";
  options?: string[];
  default?: string | number;
  hint?: string;
  required?: boolean;
};

export type ConverterCapabilityUi = {
  id: string;
  label: string;
  description: string;
  converter: string;
  valueKind: "number" | "text";
  fromOptions: ConverterOption[];
  toOptions: ConverterOption[];
  defaultFrom: string;
  defaultTo: string;
  contextFields: ConverterContextField[];
  formula: string;
  assumptions: string[];
};

function quantityOptions(quantityId: string): ConverterOption[] {
  return getQuantity(quantityId).units.map((item) => ({
    id: item.id,
    label: item.label,
    symbol: item.symbol,
    system: item.system,
    ...(item.note ? { note: item.note } : {}),
  }));
}

function dedupe(options: ConverterOption[]): ConverterOption[] {
  return [...new Map(options.map((item) => [item.id, item])).values()];
}

function fixed(id: string, label: string, symbol = id): ConverterOption {
  return { id, label, symbol };
}

function inQuantity(quantityId: string, unitId: string | undefined): boolean {
  if (!unitId) return false;
  try {
    getUnit(quantityId, unitId);
    return true;
  } catch {
    return false;
  }
}

const CURRENCY_CODES = [
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "CHF",
  "CAD",
  "AUD",
  "NZD",
  "CNY",
  "INR",
  "SGD",
  "HKD",
  "SEK",
  "NOK",
  "DKK",
  "PLN",
  "CZK",
  "HUF",
  "RON",
  "BGN",
  "TRY",
  "ZAR",
  "BRL",
  "MXN",
  "KRW",
  "THB",
  "IDR",
  "MYR",
  "PHP",
  "VND",
  "ILS",
  "AED",
  "SAR",
  "QAR",
  "KWD",
  "BHD",
  "OMR",
  "TND",
  "CLP",
  "ISK",
].map((code) => fixed(code, code));

const TIME_ZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Madrid",
  "Europe/Istanbul",
  "Africa/Cairo",
  "Africa/Johannesburg",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Bangkok",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Sydney",
  "Pacific/Auckland",
].map((zone) => fixed(zone, zone.replaceAll("_", " ")));

const NUMBER_LOCALES = [
  "en-US",
  "en-GB",
  "de-DE",
  "fr-FR",
  "es-ES",
  "it-IT",
  "pt-BR",
  "nl-NL",
  "sv-SE",
  "pl-PL",
  "ru-RU",
  "hi-IN",
  "ja-JP",
  "zh-CN",
  "ar-EG",
].map((locale) => fixed(locale, locale));

const DATE_FORMATS = ["iso", "us", "eu", "uk"].map((id) =>
  fixed(id, id.toUpperCase()),
);

const BASE_OPTIONS = [
  fixed("binary", "Binary (base 2)"),
  fixed("octal", "Octal (base 8)"),
  fixed("decimal", "Decimal (base 10)"),
  fixed("hex", "Hexadecimal (base 16)"),
  fixed("base32", "Base 32"),
  fixed("base36", "Base 36"),
];

const INTEGER_OPTIONS = [
  "uint8",
  "int8",
  "uint16",
  "int16",
  "uint32",
  "int32",
  "uint64",
  "int64",
  "hex",
  "binary",
  "octal",
  "decimal",
].map((id) => fixed(id, id));

const TIMESTAMP_OPTIONS = [
  fixed("unix", "Unix seconds"),
  fixed("unix_ms", "Unix milliseconds"),
  fixed("iso", "ISO 8601"),
  fixed("date", "Date"),
  fixed("time", "Time"),
  fixed("rfc2822", "RFC 2822"),
];

const PAPER_OPTIONS = [
  "A0",
  "A1",
  "A2",
  "A3",
  "A4",
  "A5",
  "A6",
  "A7",
  "A8",
  "A9",
  "A10",
  "B0",
  "B1",
  "B2",
  "B3",
  "B4",
  "B5",
  "C0",
  "C1",
  "C2",
  "C3",
  "C4",
  "C5",
  "Letter",
  "Legal",
  "Tabloid",
  "Executive",
].map((id) => fixed(id, id));

const RATIO_OPTIONS = [
  "1:1",
  "4:3",
  "3:2",
  "16:9",
  "16:10",
  "21:9",
  "5:4",
  "7:5",
  "9:16",
  "2:3",
  "3:4",
].map((id) => fixed(id, id));

const RESOLUTION_OPTIONS = [
  "480p",
  "720p",
  "1080p",
  "1440p",
  "4K UHD",
  "8K UHD",
  "VGA",
  "SVGA",
  "XGA",
  "QXGA",
  "Retina 5K",
].map((id) => fixed(id, id));

const SIZE_SYSTEMS: Record<string, string[]> = {
  shoe: ["US men", "US women", "UK", "EU", "CM"],
  clothing: ["US women", "US men", "UK", "EU", "Letter"],
  ring: ["US", "UK", "EU", "Diameter"],
};

function contextDefault(
  capability: ConversionCapability,
  key: string,
): string | number | undefined {
  const value = CAPABILITY_CONTEXT_DEFAULTS[capability.id]?.[key];
  if (typeof value === "string" || typeof value === "number") return value;
  return undefined;
}

function contextField(
  capability: ConversionCapability,
  key: string,
  label: string,
  kind: ConverterContextField["kind"],
  extra: Partial<ConverterContextField> = {},
): ConverterContextField {
  const fallback = contextDefault(capability, key);
  return {
    key,
    label,
    kind,
    ...(fallback === undefined ? {} : { default: fallback }),
    ...extra,
  };
}

function specialPresentation(capability: ConversionCapability): {
  fromOptions: ConverterOption[];
  toOptions: ConverterOption[];
  contextFields: ConverterContextField[];
  valueKind: "number" | "text";
  formula: string;
  assumptions: string[];
} {
  const id = capability.converter;
  const length = quantityOptions("length");
  const frequency = quantityOptions("frequency");
  const energy = quantityOptions("energy");
  const power = quantityOptions("power");
  const volume = quantityOptions("volume");
  const mass = quantityOptions("mass");
  const amount = quantityOptions("amount_of_substance");
  const waveNumber = quantityOptions("wave_number");
  const speed = quantityOptions("speed");
  switch (id) {
    case "wavelength_frequency":
      return {
        fromOptions: dedupe([...length, ...frequency]),
        toOptions: dedupe([...frequency, ...length]),
        contextFields: [
          contextField(
            capability,
            "propagationSpeed",
            "Propagation speed (m/s)",
            "number",
            {
              hint: "Defaults to the speed of light in vacuum (299,792,458 m/s). Use 343 m/s for sound in air.",
            },
          ),
        ],
        valueKind: "number",
        formula: "λ = v ÷ f and f = v ÷ λ",
        assumptions: [
          "The default propagation speed is the speed of light in vacuum; change it for sound or another medium.",
        ],
      };
    case "photon_energy":
      return {
        fromOptions: length,
        toOptions: [...energy, fixed("kJ/mol", "Kilojoules per mole")],
        contextFields: [],
        valueKind: "number",
        formula: "E = hc ÷ λ",
        assumptions: ["Uses exact SI definitions of h and c."],
      };
    case "wave_number":
      return {
        fromOptions: dedupe([...length, ...waveNumber]),
        toOptions: dedupe([...waveNumber, ...length]),
        contextFields: [],
        valueKind: "number",
        formula: "ν̃ = 1 ÷ λ",
        assumptions: [
          "Spectroscopic wave number is the reciprocal of wavelength.",
        ],
      };
    case "dbm_power":
      return {
        fromOptions: dedupe([fixed("dBm", "dBm"), ...power]),
        toOptions: dedupe([...power, fixed("dBm", "dBm")]),
        contextFields: [],
        valueKind: "number",
        formula: "P(mW) = 10^(dBm ÷ 10)",
        assumptions: ["dBm is power relative to 1 milliwatt."],
      };
    case "material_density": {
      const sourceIsVolume = inQuantity("volume", capability.from);
      return {
        fromOptions: sourceIsVolume ? volume : mass,
        toOptions: sourceIsVolume ? mass : volume,
        contextFields: [
          contextField(capability, "density", "Density (kg/m³)", "number", {
            required: true,
          }),
        ],
        valueKind: "number",
        formula: "mass = volume × density",
        assumptions: [
          "Density must match the material and state; the supplied value is not guessed.",
        ],
      };
    }
    case "ingredient_mass": {
      const sourceIsVolume = inQuantity("volume", capability.from);
      return {
        fromOptions: sourceIsVolume ? volume : mass,
        toOptions: sourceIsVolume ? mass : volume,
        contextFields: [
          contextField(capability, "ingredient", "Ingredient", "select", {
            options: Object.keys(INGREDIENT_DENSITIES),
            default: "water",
          }),
        ],
        valueKind: "number",
        formula: "grams = milliliters × ingredient density",
        assumptions: [
          "Ingredient densities are approximate and vary with packing, moisture and brand.",
        ],
      };
    }
    case "oven_temperature":
      return {
        fromOptions: ["C", "F", "K", "gas"].map((item) =>
          fixed(item, item === "gas" ? "Gas mark" : `°${item}`),
        ),
        toOptions: ["C", "F", "K", "gas"].map((item) =>
          fixed(item, item === "gas" ? "Gas mark" : `°${item}`),
        ),
        contextFields: [],
        valueKind: "number",
        formula: "gas mark ↔ conventional oven temperature chart",
        assumptions: [
          "Gas marks are labels for approximate temperatures; fan ovens usually need a lower setting.",
        ],
      };
    case "recipe_scale":
      return {
        fromOptions: [fixed("servings", "Servings")],
        toOptions: [fixed("servings", "Servings")],
        contextFields: [
          contextField(
            capability,
            "originalServings",
            "Original servings",
            "number",
            { required: true },
          ),
          contextField(
            capability,
            "targetServings",
            "Target servings",
            "number",
            { required: true },
          ),
        ],
        valueKind: "number",
        formula: "scaled = original × target servings ÷ original servings",
        assumptions: [
          "Linear scaling only; cooking time and pan size may need separate adjustment.",
        ],
      };
    case "number_base":
      return {
        fromOptions: BASE_OPTIONS,
        toOptions: BASE_OPTIONS,
        contextFields: [
          contextField(
            capability,
            "fromBase",
            "Custom source base (2–36)",
            "number",
          ),
          contextField(
            capability,
            "toBase",
            "Custom target base (2–36)",
            "number",
          ),
        ],
        valueKind: "text",
        formula:
          "positional notation in the source base, then in the target base",
        assumptions: [
          "Digits above 9 are A–Z. Fractional results are shown to 16 target digits.",
        ],
      };
    case "integer_representation":
      return {
        fromOptions: INTEGER_OPTIONS,
        toOptions: INTEGER_OPTIONS,
        contextFields: [
          contextField(capability, "bits", "Bit width", "number"),
        ],
        valueKind: "text",
        formula: "two's-complement reinterpretation with wrapping",
        assumptions: ["Out-of-range values wrap and the wrap is reported."],
      };
    case "ieee754":
      return {
        fromOptions: [
          fixed("float32", "float32"),
          fixed("float64", "float64"),
          fixed("hex", "Hex bits"),
          fixed("binary", "Binary bits"),
        ],
        toOptions: [
          fixed("hex", "Hex bits"),
          fixed("binary", "Binary bits"),
          fixed("float32", "float32"),
          fixed("float64", "float64"),
        ],
        contextFields: [],
        valueKind: "text",
        formula: "IEEE 754 sign / exponent / fraction encoding",
        assumptions: ["Binary32 and binary64 are supported."],
      };
    case "timestamp":
      return {
        fromOptions: TIMESTAMP_OPTIONS,
        toOptions: TIMESTAMP_OPTIONS,
        contextFields: [
          contextField(capability, "timeZone", "Display time zone", "text", {
            default: "UTC",
          }),
        ],
        valueKind: "text",
        formula: "parse an instant, then format it",
        assumptions: [
          "Timezone rules come from Intl and include daylight-saving transitions.",
        ],
      };
    case "paper_size":
      return {
        fromOptions: [
          ...PAPER_OPTIONS,
          fixed("mm", "Millimeters"),
          fixed("cm", "Centimeters"),
          fixed("in", "Inches"),
        ],
        toOptions: [
          ...PAPER_OPTIONS,
          fixed("mm", "Millimeters"),
          fixed("cm", "Centimeters"),
          fixed("in", "Inches"),
        ],
        contextFields: [],
        valueKind: "number",
        formula: "nominal paper dimensions",
        assumptions: [
          "ISO sizes are nominal millimeters; North American sizes are exact inch sizes.",
        ],
      };
    case "locale_format": {
      const isDate = /date/i.test(capability.label);
      return {
        fromOptions: isDate ? DATE_FORMATS : NUMBER_LOCALES,
        toOptions: isDate ? DATE_FORMATS : NUMBER_LOCALES,
        contextFields: [
          contextField(capability, "locale", "Ambient locale", "text", {
            default: "en-US",
          }),
        ],
        valueKind: isDate ? "text" : "number",
        formula: isDate
          ? "format the same calendar date regionally"
          : "Intl.NumberFormat(target locale)",
        assumptions: [
          "Date order and decimal separators are regional conventions.",
        ],
      };
    }
    case "time_zone":
      return {
        fromOptions: TIME_ZONES,
        toOptions: TIME_ZONES,
        contextFields: [
          contextField(capability, "dateTime", "Date and time", "text", {
            default: "2024-03-10T06:30:00Z",
          }),
        ],
        valueKind: "text",
        formula: "same UTC instant, different IANA zone",
        assumptions: [
          "IANA rules include daylight-saving transitions from the runtime database.",
        ],
      };
    case "gas_volume":
      return {
        fromOptions: dedupe([...volume, fixed("mol", "Moles")]),
        toOptions: dedupe([...volume, fixed("mol", "Moles")]),
        contextFields: [
          contextField(capability, "temperature", "Temperature (K)", "number", {
            default: 273.15,
          }),
          contextField(capability, "pressure", "Pressure (Pa)", "number", {
            default: 101325,
          }),
        ],
        valueKind: "number",
        formula: "PV = nRT",
        assumptions: [
          "Ideal-gas behavior. Real gases deviate near condensation.",
        ],
      };
    case "amount_mass": {
      const sourceIsMass = inQuantity("mass", capability.from);
      return {
        fromOptions: sourceIsMass ? mass : amount,
        toOptions: sourceIsMass ? amount : mass,
        contextFields: [
          contextField(
            capability,
            "molarMass",
            "Molar mass (g/mol)",
            "number",
            { required: true },
          ),
        ],
        valueKind: "number",
        formula: "n = m ÷ M and m = n × M",
        assumptions: [
          "The molar mass is supplied, not guessed from a formula.",
        ],
      };
    }
    case "pixel_size":
      return {
        fromOptions: ["px", "cm", "mm", "in", "dpi", "ppcm"].map((item) =>
          fixed(item, item),
        ),
        toOptions: ["px", "cm", "mm", "in", "dpi", "ppcm"].map((item) =>
          fixed(item, item),
        ),
        contextFields: [
          contextField(capability, "ppi", "Pixels per inch (PPI)", "number", {
            default: 96,
          }),
        ],
        valueKind: "number",
        formula: "physical size = pixels ÷ PPI; pixels = physical size × PPI",
        assumptions: [
          "PPI relates digital pixels to physical inches; it is not the same as image quality.",
        ],
      };
    case "css_units":
      return {
        fromOptions: ["px", "rem", "em", "pt", "in", "cm", "mm", "vw"].map(
          (item) => fixed(item, item),
        ),
        toOptions: ["px", "rem", "em", "pt", "in", "cm", "mm", "vw"].map(
          (item) => fixed(item, item),
        ),
        contextFields: [
          contextField(
            capability,
            "rootFontSize",
            "Root font size (px)",
            "number",
            { default: 16 },
          ),
          contextField(
            capability,
            "viewportWidth",
            "Viewport width (px)",
            "number",
            { default: 1440 },
          ),
        ],
        valueKind: "number",
        formula: "CSS reference: 1 in = 96 px, 1 pt = 96/72 px",
        assumptions: [
          "em is treated as the root font size in this standalone converter.",
        ],
      };
    case "aspect_ratio":
      return {
        fromOptions: RATIO_OPTIONS,
        toOptions: RATIO_OPTIONS,
        contextFields: [],
        valueKind: "text",
        formula: "aspect ratio = width ÷ height",
        assumptions: ["Ratios are compared; no image is resized."],
      };
    case "resolution_reference":
      return {
        fromOptions: RESOLUTION_OPTIONS,
        toOptions: RESOLUTION_OPTIONS,
        contextFields: [],
        valueKind: "number",
        formula: "common display resolution table",
        assumptions: [
          "Marketing names are conventions; actual panels can differ.",
        ],
      };
    case "print_size":
      return {
        fromOptions: dedupe([...PAPER_OPTIONS, fixed("px", "Pixels")]),
        toOptions: dedupe([
          ...PAPER_OPTIONS,
          fixed("px", "Pixels"),
          fixed("mm", "Millimeters"),
          fixed("in", "Inches"),
          fixed("cm", "Centimeters"),
        ]),
        contextFields: [
          contextField(capability, "dpi", "DPI", "number", { default: 300 }),
        ],
        valueKind: "number",
        formula: "pixels = inches × DPI",
        assumptions: [
          "DPI describes print resolution; it does not change a paper's physical size.",
        ],
      };
    case "mach":
      return {
        fromOptions: dedupe([fixed("Mach", "Mach number"), ...speed]),
        toOptions: dedupe([...speed, fixed("Mach", "Mach number")]),
        contextFields: [
          contextField(
            capability,
            "speedOfSound",
            "Speed of sound (m/s)",
            "number",
            { default: 343 },
          ),
        ],
        valueKind: "number",
        formula: "Mach = speed ÷ speed of sound",
        assumptions: [
          "The speed of sound changes with temperature, humidity and altitude.",
        ],
      };
    case "coordinate":
      return {
        fromOptions: ["decimal", "dms", "ddm"].map((item) =>
          fixed(item, item.toUpperCase()),
        ),
        toOptions: ["decimal", "dms", "ddm"].map((item) =>
          fixed(item, item.toUpperCase()),
        ),
        contextFields: [],
        valueKind: "text",
        formula: "decimal = degrees + minutes/60 + seconds/3600",
        assumptions: [
          "A pair is latitude, longitude. Hemisphere letters set the sign.",
        ],
      };
    case "map_scale":
      return {
        fromOptions: length,
        toOptions: length,
        contextFields: [
          contextField(
            capability,
            "mapScale",
            "Map scale denominator (1:N)",
            "number",
            { default: 50000 },
          ),
        ],
        valueKind: "number",
        formula: "real distance = map distance × scale denominator",
        assumptions: [
          "The map is flat at this scale; projection distortion is not included.",
        ],
      };
    case "size_chart": {
      const chart = String(contextDefault(capability, "chart") ?? "shoe");
      return {
        fromOptions: (SIZE_SYSTEMS[chart] ?? SIZE_SYSTEMS.shoe!).map((item) =>
          fixed(item, item),
        ),
        toOptions: (SIZE_SYSTEMS[chart] ?? SIZE_SYSTEMS.shoe!).map((item) =>
          fixed(item, item),
        ),
        contextFields: [
          contextField(capability, "chart", "Size chart", "select", {
            options: Object.keys(SIZE_SYSTEMS),
            default: chart,
          }),
        ],
        valueKind: "number",
        formula: "regional size chart mapping",
        assumptions: [
          "Shoe, clothing and ring sizes vary by brand and fit; mappings are approximate.",
        ],
      };
    }
    case "currency":
      return {
        fromOptions: CURRENCY_CODES,
        toOptions: CURRENCY_CODES,
        contextFields: [
          contextField(
            capability,
            "date",
            "Historical date (YYYY-MM-DD, optional)",
            "text",
          ),
        ],
        valueKind: "number",
        formula: "amount × exchange rate",
        assumptions: [
          "Live rates require network access. Provider and rate date are always shown. No API key is bundled.",
        ],
      };
    case "currency_minor":
      return {
        fromOptions: CURRENCY_CODES,
        toOptions: CURRENCY_CODES,
        contextFields: [],
        valueKind: "number",
        formula: "minor units = major amount × 10^ISO exponent",
        assumptions: ["ISO 4217 exponents; no exchange rate is applied."],
      };
    case "currency_format":
      return {
        fromOptions: CURRENCY_CODES,
        toOptions: CURRENCY_CODES,
        contextFields: [
          contextField(capability, "locale", "Display locale", "text", {
            default: "en-US",
          }),
        ],
        valueKind: "number",
        formula: "Intl.NumberFormat(locale, currency)",
        assumptions: ["Formatting only; purchasing power is not converted."],
      };
    default:
      break;
  }
  const quantity = QUANTITIES.find((item) => item.id === id);
  if (quantity) {
    return {
      fromOptions: quantityOptions(quantity.id),
      toOptions: quantityOptions(quantity.id),
      contextFields: [],
      valueKind: "number",
      formula: quantity.formula,
      assumptions: [...quantity.assumptions],
    };
  }
  return {
    fromOptions: [
      fixed(capability.from ?? "value", capability.from ?? "value"),
    ],
    toOptions: [fixed(capability.to ?? "value", capability.to ?? "value")],
    contextFields: [],
    valueKind: "number",
    formula: "conversion",
    assumptions: [],
  };
}

export function capabilityUi(
  capability: ConversionCapability,
): ConverterCapabilityUi {
  const presentation = specialPresentation(capability);
  return {
    id: capability.id,
    label: capability.label,
    description: `${capability.label} converter in the ${capability.group} series.`,
    converter: capability.converter,
    valueKind: presentation.valueKind,
    fromOptions: presentation.fromOptions,
    toOptions: presentation.toOptions,
    defaultFrom: capability.from ?? presentation.fromOptions[0]?.id ?? "",
    defaultTo: capability.to ?? presentation.toOptions[0]?.id ?? "",
    contextFields: presentation.contextFields,
    formula: presentation.formula,
    assumptions: presentation.assumptions,
  };
}

export function converterUiForTool(toolId: string): ConverterCapabilityUi[] {
  return capabilitiesForTool(toolId).map(capabilityUi);
}

export function allCapabilityUi(): ConverterCapabilityUi[] {
  return CONVERSION_CAPABILITIES.map(capabilityUi);
}
