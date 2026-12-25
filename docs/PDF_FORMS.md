# PDF Forms and Flattening (Phase 3)

## Inspection (`inspectPdfForm`)

- Checks catalog `/AcroForm`.
- Detects **XFA** (`/AcroForm /XFA`). Dynamic XFA forms are explicitly reported as unsupported with a clear message; no fake field list is shown.
- Enumerates static AcroForm fields via `@cantoo/pdf-lib` `PDFForm`:
  - `text` (value, maxLength, required, readOnly)
  - `checkbox` (checked, required, readOnly)
  - `radio` (selected option, options)
  - `dropdown` (selected values, options)
  - `optionList` (selected values, options)
  - `button` (reported, not fillable)
- Signature field count reported; adds warning that signature fields are not cryptographic signing targets here.
- Empty/leftover AcroForm after flattening is treated as no fillable form (not a fake form).

## Filling (`fillPdfForm`)

- Input `values` JSON object maps field names to values (or UI form generated from detected fields with existing values pre-filled).
- Text: `setText`, respects `maxLength` (library enforces; violations collected into `INVALID_FORM_VALUE`).
- Checkbox: boolean or `true/1/yes/on/checked`; calls `check()`/`uncheck()`.
- Radio: validates option membership, `select()`/`clear()`.
- Dropdown: validates option membership, selects single option or clears.
- Option list: validates every value, supports multi-select (`select(array)`), clears empty.
- Unknown field names are ignored with warnings (reported in `warnings`), not silently applied.
- Buttons are ignored with warning.
- **Required-field validation:** after applying supplied values, any required non-readonly field that remains empty/unchecked/unescaped throws `REQUIRED_FIELD` listing up to 6 field names. Values are not silently invented.
- **Preservation:** fields not supplied keep their existing values; UI prefills current values and submits the whole form object.
- **Flatten option:** `flatten=yes` runs `PDFForm.flatten()` after filling; failure (unsupported field) throws `FLATTEN_FAILED` suggesting saving unflattened.
- Output includes `fieldCount`, `filledFields`, `flattened`, warnings, sizes.

## UI (`PdfForms`)

- Automatically detects fields when a PDF is selected; shows loading/error/no-form/XFA boundary states.
- Renders accessible labelled inputs: text inputs with maxLength hints, checkboxes, radio groups, dropdowns, multi-select option lists with Ctrl/Cmd hint, disabled read-only fields, required `*` markers.
- Required-field status banner lists missing fields live; engine still performs authoritative validation.
- Values JSON is hidden from the generic form and emitted to registry execution.

## Flattening (`flattenPdf`)

See `docs/PDF_EDITOR.md` for annotation flattening mechanics. Forms are flattened with vector appearances; annotation flattening draws standard appearance streams as XObjects and leaves unsupported ones untouched with counts/warnings. Neither operation implicitly rasterizes pages.

## Tests

- `tests/phase3-pdf-engine.test.ts`: creates a form PDF (required text field, maxLength 40, second text, checkbox, dropdown Basic/Pro, radio Blue/Green); verifies inspection metadata; rejects missing required fields; rejects invalid dropdown value; fills and verifies values; fills + flattens and verifies `hasForm=false` and extracted text contains field value.
- `tests/core.test.ts`: registry example uses `exampleFormPdfBytes` and fills `full_name`, `subscribe`, `plan` successfully.
- E2E `e2e/phase3.spec.ts`: form field detection, editing text/checkbox/dropdown, fill, result preview/download; axe + responsive.

## Limitations and security

- Static AcroForm only; XFA forms, push buttons, JavaScript actions, calculations and dynamic validations are not supported.
- Fill values are not logged or uploaded; processing is local-first in browser/Node/Worker-capable pure code.
- Flattening text boxes/annotations without AP streams is limited as described above; unsupported form fields cause explicit errors rather than partial silent corruption.
