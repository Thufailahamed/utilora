# Financial Privacy

Financial inputs can be sensitive even when they are “just numbers”: income, debt, net worth, rent, tax and portfolio values. Utilora Finance is local-first by design.

## Where calculations run

- The calculator runs in the browser through the shared runtime.
- Pure finance tools can run in a local Web Worker.
- No financial input is uploaded during a browser calculation.
- The REST API, MCP, SDK and CLI are separate execution surfaces. They run only when the user explicitly calls them with an authorized key.

## What is stored

| Key                                   | Contents                                                          | Clear action                                                          |
| ------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------- |
| `utilora.finance.scenarios.<toolId>`  | Up to eight named scenarios: inputs and up to six summary metrics | “Clear all” in the saved-scenarios panel, or browser storage settings |
| `utilora.finance.history.<toolId>`    | Up to eight recent calculations: inputs and summary metrics       | “Clear” in Recent calculations                                        |
| `utilora.favorites`, `utilora.recent` | Tool ids only, shared with the rest of the site                   | Workspace or settings controls                                        |
| `utilora.collections`                 | User-created collections                                          | Workspace                                                             |
| Workspace saved results               | Only when the user selects “Save result”                          | Workspace                                                             |

Scenarios and history are stored in `localStorage` on this device. They are not synced, uploaded or added to analytics. The finance UI states that saved scenarios may contain income and balance figures and should be cleared when no longer needed.

## What is never collected

- Bank credentials, card numbers or account logins. There is no banking integration.
- Full financial inputs in analytics, logs or URLs.
- Financial inputs in shared previews or transfer links.
- Exchange-rate, market-price or tax data pretending to be live when it is not.

## Exports

CSV, JSON and PDF reports are generated locally and downloaded by the user. CSV exports prefix formula-leading text cells to prevent spreadsheet formula injection. PDF reports are produced by the shared PDF engine in the browser and include inputs, results, formula, assumptions and the estimate disclaimer. Once downloaded, the file is outside Utilora's control and should be handled like any other financial document.

## Charts and history

Charts are rendered from the actual calculated series as inline SVG. Each chart has a data-table alternative. Saved scenarios and history are local-only conveniences; they are not a financial record or a backup. Clearing browser storage removes them.

## API and MCP

Remote execution reuses the existing API key scopes, rate limits, credit accounting and owner-scoped file handling. The platform does not log confidential financial payloads. As with any API, the caller is responsible for the data it sends and for the security of its client.

## Threat boundaries

- Local storage is readable by scripts running on the same origin; it is not encrypted.
- A shared device can see saved scenarios/history unless they are cleared.
- Downloaded exports and PDFs are plain files.
- The calculator cannot verify the truth or completeness of user-supplied values.
- No system can promise absolute security; the goal here is to avoid unnecessary collection and transmission.

## Related documents

- [FINANCE_ARCHITECTURE.md](FINANCE_ARCHITECTURE.md)
- [FINANCIAL_DATA_PROVIDERS.md](FINANCIAL_DATA_PROVIDERS.md)
- [FINANCE_TEST_REPORT.md](FINANCE_TEST_REPORT.md)
