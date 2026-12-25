# Converter MCP, API, SDK and CLI Integration

All converter tools are canonical registry entries. They reach the REST API,
local MCP, remote MCP, TypeScript/Python SDKs and CLI through the existing
registry derivation, authentication, quota and credit system. No separate
conversion server was created.

## Published converter tools (17)

| Tool id                  | Kind             | What it does                                                                            |
| ------------------------ | ---------------- | --------------------------------------------------------------------------------------- |
| `unit_converter`         | Everyday group A | 20 everyday capabilities; preserves the original tool id and `/converters/length` route |
| `scientific_converter`   | Group B          | 15 scientific capabilities                                                              |
| `electronics_converter`  | Group C          | 15 electrical/electronic capabilities                                                   |
| `engineering_converter`  | Group D          | 15 mechanical/thermal capabilities                                                      |
| `construction_converter` | Group E          | 15 construction/agriculture capabilities                                                |
| `digital_converter`      | Group F          | 15 digital/computing capabilities                                                       |
| `cooking_converter`      | Group G          | 10 cooking/household capabilities                                                       |
| `regional_converter`     | Group H          | 10 international/regional capabilities                                                  |
| `chemistry_converter`    | Group I          | 10 chemistry capabilities                                                               |
| `design_converter`       | Group J          | 10 design/printing capabilities                                                         |
| `aviation_converter`     | Group K          | 10 aviation/geography capabilities                                                      |
| `currency_converter`     | Group L          | 5 currency capabilities                                                                 |
| `convert_units`          | Universal        | Deterministic natural-language conversion search                                        |
| `convert_multiple_units` | Universal        | One value to several compatible units                                                   |
| `batch_convert_units`    | Universal        | Convert a list and export CSV                                                           |
| `conversion_table`       | Universal        | Generate a range table and export CSV                                                   |
| `unit_registry`          | Universal        | List units, read a definition or get a factor                                           |

The 150 capabilities are modes inside these tools. The engine has **93 unique
conversion functions**; aliases such as length/distance and reversed directions
share a function and are not counted twice.

## Shared category input

Category tools (`unit_converter` through `currency_converter`) use:

```json
{
  "capability": "a_length",
  "value": 100,
  "from": "cm",
  "to": "in",
  "precision": 6,
  "significantFigures": 12,
  "notation": "auto",
  "locale": "en-US",
  "context": {}
}
```

- `capability` is required on the new tools. On the legacy `unit_converter` it is optional: an old `{value, from, to}` call still works, and the capability is inferred from the units.
- `value` is a finite number or bounded text (for bases, timestamps and coordinates).
- `from` and `to` are unit ids from the unit registry. They default to the capability's documented pair.
- `context` carries only capability-specific values such as `density`, `molarMass`, `ppi`, `ingredient`, `propagationSpeed`, `mapScale`, `temperature`, `pressure`, `date`, `rates`, `rateTimestamp` and `rateProvider`.
- Precision is bounded to 0–15 decimal places and 1–15 significant figures.

## Shared output

Every category conversion and the universal converter return:

```json
{
  "value": 39.3700787402,
  "display": "39.3700787402 in",
  "unit": "in",
  "formula": "in = cm × 0.01 ÷ 0.0254",
  "steps": ["Start with 100 cm.", "..."],
  "assumptions": ["..."],
  "warnings": [],
  "alternatives": [
    { "unit": "ft", "label": "Feet", "value": 3.2808, "display": "3.2808 ft" }
  ],
  "table": [{ "input": 1, "output": 0.3937, "display": "1 cm = 0.3937 in" }]
}
```

`batch_convert_units` and `conversion_table` return `rows`, `count` and
`csv`; batch also returns `failed` rows. `unit_registry` returns `definition`,
`factor` or a unit list depending on its mode.

## Agent guidance

Prefer `convert_units` for a one-off question. Use a category tool when the
agent already knows the capability and needs structured units. Use
`convert_multiple_units` when one value should be shown in several units, and
`batch_convert_units` or `conversion_table` for datasets. Context-dependent
conversions fail rather than assume a density, molar mass, PPI or speed.

## Examples

```json
{ "name": "convert_units", "arguments": { "query": "100 cm to inches" } }
```

```json
{
  "name": "cooking_converter",
  "arguments": {
    "capability": "g_cups_to_grams",
    "value": 1,
    "from": "cupUS",
    "to": "g",
    "context": { "ingredient": "flour" }
  }
}
```

```json
{
  "name": "unit_registry",
  "arguments": { "mode": "define", "quantity": "length", "unit": "mi" }
}
```

Remote calls require the normal bearer key and `tools:execute` scope. Local MCP
and local CLI execution do not need a network key. Usage is metered by the same
runtime as every other tool.
