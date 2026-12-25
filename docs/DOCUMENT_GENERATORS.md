# Document Generators

Fifteen document capabilities share one calculation and rendering core:

- Commercial: invoice, quotation, receipt, purchase order, delivery note, packing slip, proforma invoice, credit note, debit note.
- Correspondence and planning: business letter, meeting agenda, meeting minutes, project proposal.
- Recognition and print: certificate, business card.

Commercial documents accept company and client details, document number, issue/due dates, currency, line items (`description|qty|unit price`), tax rate, percentage or amount discount, shipping, notes, terms, accent colour, page size (A4/US Letter), a draft marker and a template variant (classic, modern, minimal).

Totals are computed as `subtotal = Σ(qty × unit price)`, `discount` (percent or capped amount), `taxable = subtotal − discount`, `tax = taxable × rate`, `total = taxable + tax + shipping`, rounded to cents. Currency formatting uses `Intl.NumberFormat` with a three-letter ISO code and falls back safely for unknown codes.

Outputs: a print-ready HTML document with `@page` rules and responsive print CSS, a plain-text version, a JSON totals/items artifact and, when `export=pdf` is selected, a PDF rendered by the shared PDF engine. The workspace also prints the preview directly.

Every document is editable and marked DRAFT by default. Templates are general business formats, not legal, tax or accounting advice; local rules differ and totals are arithmetic on the inputs. Nothing is filed automatically, and sensitive business details stay in the browser unless the caller explicitly sends them through the authenticated API/MCP surfaces.
