# Daily MCP and API Integration

The 99 new Daily calculators are published through the same canonical registry as every other tool, so they are available on every surface automatically.

## Surfaces

| Surface                 | How Daily tools appear                                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Website                 | `/daily/<slug>` workspace pages and the `/daily` hub.                                                            |
| REST API                | `POST /api/v1/tools/<id>/execute` with the canonical schema, API-key scopes, rate limits, quota and idempotency. |
| Remote MCP              | The same contracts through the MCP server backed by the REST API.                                                |
| Local MCP               | The full registry, including Daily.                                                                              |
| SDK (TypeScript/Python) | Typed clients over the REST API.                                                                                 |
| CLI                     | `node packages/cli/index.ts tools execute <id> --input input.json`, locally or with `--remote`.                  |
| Workflows               | Eight Daily workflows in the shared workflow engine.                                                             |

## Examples that work

- `calculate_working_hours` → `working_hours_tracker`
- `calculate_timesheet_pay` → `timesheet_calculator`
- `generate_weekly_planner` → `weekly_planner`
- `generate_packing_checklist` → `travel_packing_checklist`
- `calculate_travel_budget` → `travel_budget_planner`
- `compare_unit_prices` → `unit_price_comparison`
- `calculate_appliance_running_cost` → `appliance_running_cost_calculator`
- `generate_meal_plan_template` → `weekly_meal_planner`
- `scale_recipe` → `recipe_serving_adjuster`
- `generate_calendar_event` → `calendar_event_file_builder`
- `calculate_decision_matrix` → `weighted_decision_matrix`
- `generate_secret_santa_assignments` → `secret_santa_assignment_tool`

(The ids are the canonical tool ids; marketing names map to them.)

## Personal workspace operations

Interactive lists, timers and the dashboard are browser features, not remote tools. An AI agent cannot read a user's notes, schedules, inventories or budgets: that data never leaves the browser, and there is no MCP tool that reads local storage. Authorized workspace operations remain the existing authenticated account surfaces, not the Daily local workspace.

## Execution environments

Pure JavaScript, so all Daily calculators declare browser, native, node and worker environments and are exposed on API, remote MCP, local MCP, SDK and CLI. File storage, R2 and jobs are not involved because Daily tools have no file inputs.

## Privacy

Remote calls use the existing API-key authentication and payload-free metrics. Confidential financial or family inputs are never logged by the runtime. Local execution sends nothing at all.
