export type ConverterPair = {
  slug: string;
  capability: string;
  from: string;
  to: string;
  title: string;
  description: string;
  context?: Record<string, string>;
};

export const CONVERTER_PAIRS: readonly ConverterPair[] = [
  {
    slug: "inches-to-centimeters",
    capability: "a_length",
    from: "in",
    to: "cm",
    title: "Inches to centimeters converter",
    description:
      "Convert inches to centimeters exactly: 1 inch is 2.54 centimeters.",
  },
  {
    slug: "kilograms-to-pounds",
    capability: "a_mass",
    from: "kg",
    to: "lb",
    title: "Kilograms to pounds converter",
    description:
      "Convert kilograms to pounds using the international avoirdupois pound.",
  },
  {
    slug: "celsius-to-fahrenheit",
    capability: "a_temperature",
    from: "C",
    to: "F",
    title: "Celsius to Fahrenheit converter",
    description:
      "Convert Celsius to Fahrenheit with the correct temperature offset.",
  },
  {
    slug: "acres-to-perches",
    capability: "a_area",
    from: "acre",
    to: "perch",
    title: "Acres to perches converter",
    description:
      "Convert acres to perches of area using the international yard.",
  },
  {
    slug: "square-feet-to-square-meters",
    capability: "a_area",
    from: "ft2",
    to: "m2",
    title: "Square feet to square meters converter",
    description: "Convert square feet to square meters exactly.",
  },
  {
    slug: "cups-to-grams",
    capability: "g_cups_to_grams",
    from: "cupUS",
    to: "g",
    title: "Cups to grams converter",
    description: "Convert US cups to grams using an ingredient density.",
    context: { ingredient: "flour" },
  },
  {
    slug: "megabytes-to-gigabytes",
    capability: "f_digital_storage",
    from: "MB",
    to: "GB",
    title: "Megabytes to gigabytes converter",
    description:
      "Convert decimal megabytes to gigabytes, with binary MiB/GiB kept distinct.",
  },
  {
    slug: "binary-to-decimal",
    capability: "f_binary",
    from: "binary",
    to: "decimal",
    title: "Binary to decimal converter",
    description:
      "Convert a binary number to decimal and back in the same converter.",
  },
];
