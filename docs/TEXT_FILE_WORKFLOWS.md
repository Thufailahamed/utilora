# Text and File Workflows

## Status

Connected workflow templates for the eight Phase 5 scenarios are **not
implemented yet**. The workflow engine (`@utilora/workflow-engine`) and the
existing image/reference workflows are preserved and unchanged; no text or file
workflow was published without a working runner.

The eight requested workflows:

1. Clean text: remove extra spaces → remove empty lines → remove duplicate lines → export.
2. Content analysis: word counter → keyword frequency → readability → report.
3. Developer data preparation: CSV to JSON → JSON formatter → SHA-256.
4. File organization: find duplicates → bulk rename → create ZIP.
5. Document preparation: extract DOCX text → clean text → create PDF.
6. File integrity: split → checksums → join → verify.
7. Image archive preparation: compress images → rename → create ZIP.
8. Markdown publishing: clean text → Markdown preview → HTML.

Every constituent tool exists today except the automatic step chaining and a
multi-step runner UI for text/file tools. The engine supports DAG steps, typed
bindings, budgets and partial results; the missing pieces are:

- workflow template definitions for these chains;
- a runner page that renders text/file inputs and intermediate results;
- transfer bindings between text and file outputs (the local transfer store
  already supports compatible tool handoff);
- E2E coverage per workflow.

Until then, tools can be used one at a time or chained manually through the
result transfer menu, which is fully functional.
