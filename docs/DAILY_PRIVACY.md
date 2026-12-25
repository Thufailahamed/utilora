# Daily Privacy

Everyday utilities hold some of the most personal data people have: family schedules, journals, budgets, gift lists, health habits. Utilora treats that accordingly.

## Principles

1. **Local by default.** Workspace lists, calendars, budgets, journals, dashboard data and preferences live in this browser only. No account is required.
2. **No upload.** The Daily calculators are pure and the workspaces never send personal data to a server. There is no sync, no analytics of list contents and no third-party script in the workspace.
3. **Explicit actions only.** Nothing is shared, published or exported unless the user clicks export. Browser bookmarks and files are never read automatically.
4. **Deletable.** Every workspace has "Clear all" with confirmation; the dashboard only clears its own keys.
5. **Minimal collection.** No name, email, location or contact information is required or stored by the workspace.

## What the server sees

Opening a page is an ordinary web request (IP, user agent, path) like any website. Tool execution in the browser sends nothing. If a user explicitly calls the REST API or remote MCP, the existing API authentication, rate limits and payload-free metrics apply, and confidential inputs are never logged.

## Sensitive data handling

- Passwords, secrets and API keys are never requested by Daily tools.
- Group expenses and budgets contain only what the user types.
- Exports are generated in the browser; CSV text is neutralized against spreadsheet formula injection.
- ICS files contain only the event fields the user entered.
- Printed reports are escaped HTML.

## Data users should think twice about

- Sharing a device browser profile exposes local lists to anyone using that profile.
- Exporting a JSON backup puts the data in the downloads folder, outside Utilora's control.
- Browser extensions can read page data; Utilora cannot prevent that.

## Deletion

- Per tool: "Clear all" in the workspace, or clear the app's site data in browser settings.
- Dashboard: "Clear dashboard data" deletes its task and note lists only.
- Settings: the shared workspace settings page also documents local storage controls.

## What is not claimed

Utilora does not claim end-to-end encryption of local storage, does not claim anonymity from the network operator, and does not claim that physical devices were audited. Those boundaries are stated rather than hidden.
