# Daily Workflows

Eight connected workflows chain Daily utilities (and two Finance calculators) through the shared workflow engine. Every step is a real published tool with typed bindings, budgets and permission allow-lists.

| #   | Workflow id                   | Chain                                              | Outputs                                                                |
| --- | ----------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------- |
| 1   | `daily-appliance-electricity` | Appliance Running Cost → Electricity Cost          | kWh, appliance cost, bill total, effective per kWh                     |
| 2   | `daily-commute-cost`          | Fuel Cost → Commute Cost                           | trip fuel, car/year, transit/year, cheaper option, difference          |
| 3   | `daily-salary-budget-savings` | Salary → Monthly Budget → Savings Goal             | monthly income, surplus, savings rate, months to goal, reached         |
| 4   | `daily-event-plan`            | Event Planner → Guest List → Party Planner         | days until, seats, drinks, mains, cost per guest                       |
| 5   | `daily-wedding-plan`          | Guest List → Wedding Budget → Wedding Checklist    | seats, cost per guest, remaining, months left, next task               |
| 6   | `daily-trip-packing`          | Packing Checklist → Travel Budget → Luggage Weight | items, trip total, per day, bag kg, over limit                         |
| 7   | `daily-meal-cost`             | Grocery Quantities → Meal Cost → Shopping Budget   | servings, meal total, per serving, budget used                         |
| 8   | `daily-focus-report`          | Daily Planner → Pomodoro → Productivity Dashboard  | planned minutes, day end, focus minutes, focus end, overall %, insight |

## Contracts

- Inputs are declared with defaults; each binding is `literal`, `input` or `step` output path.
- The engine validates that every bound output path exists in the source tool's output schema before running.
- Each workflow declares `maxSteps`, `maxParallel`, `maxDurationMs` and an `allowedToolIds` allow-list.
- Results are validated by the tool runtime, and only completed dependencies feed later steps.

## Runner

The website lists these on `/workflows/templates` and runs them from `/workflows/run/<workflowId>` with the shared workflow runner and Daily UI metadata (`apps/web/lib/daily-workflow-ui.ts`). Run metadata (not inputs or outputs) can be recorded in local workflow history.

## Boundaries

Workflows run locally in the browser. They do not call paid APIs, do not use AI, and do not upload personal data. A workflow that needs a network-backed step would say so; none of the eight do.
