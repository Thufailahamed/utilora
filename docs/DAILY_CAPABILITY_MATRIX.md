# Daily Capability Matrix

Generated from the catalog (100 capabilities, 99 new specs). Every Daily calculator is pure and deterministic: no file input, no network, no clock, no randomness and no storage. The interactive workspaces add local storage and timers in the browser only.

## Platforms and environments

| Capability           | Value                                                                              |
| -------------------- | ---------------------------------------------------------------------------------- |
| Registry category    | `daily`                                                                            |
| Registry platforms   | web, iOS, Android, API, remote MCP, local MCP, CLI, SDK                            |
| Runtime environments | browser, native, node, worker                                                      |
| Side effects         | pure                                                                               |
| Network access       | none in the calculator; the workspace never uploads personal data                  |
| File access          | none                                                                               |
| Timeout              | 10 seconds per execution                                                           |
| Input size           | bounded numeric fields and text lists (20,000 characters per text field, 200 rows) |
| Worker compatible    | yes                                                                                |
| Offline              | pages cached by the PWA service worker; personal data in local storage             |

## Per-capability contract

| ID  | Utility                            | Topic        |   Inputs |  Outputs | Formats           | Charts |
| --- | ---------------------------------- | ------------ | -------: | -------: | ----------------- | ------ |
| A1  | Online Stopwatch                   | time         |        1 |        8 | percent           | —      |
| A2  | Countdown Timer                    | time         |        4 |        5 | plain             | —      |
| A3  | Online Alarm Clock                 | time         |        4 |        5 | plain             | —      |
| A4  | Pomodoro Timer                     | time         |        6 |        5 | plain             | —      |
| A5  | Interval Timer                     | time         |        5 |        5 | plain             | —      |
| A6  | Multiple Timers                    | time         |        1 |        6 | plain             | —      |
| A7  | World Clock                        | time         |        2 |        4 | plain             | —      |
| A8  | Fullscreen Digital Clock           | time         |        3 |        5 | plain             | —      |
| A9  | Analog Clock                       | time         |        1 |        4 | plain             | —      |
| A10 | Event Countdown                    | time         |        3 |        6 | plain             | —      |
| A11 | Time Zone Meeting Planner          | time         |        3 |        4 | plain             | —      |
| A12 | Working Hours Tracker              | time         |        2 |        6 | plain             | —      |
| A13 | Timesheet Calculator               | time         |        5 |        6 | currency          | —      |
| A14 | Lap Timer                          | time         |        3 |        7 | percent           | —      |
| A15 | Presentation Timer                 | time         |        2 |        5 | plain             | —      |
| B1  | Daily Planner                      | productivity |        4 |        5 | plain             | —      |
| B2  | Weekly Planner                     | productivity |        3 |        5 | plain             | —      |
| B3  | Monthly Planner                    | productivity |        5 |        7 | plain             | —      |
| B4  | To-Do List                         | productivity |        1 |        6 | percent           | —      |
| B5  | Task Board                         | productivity |        2 |        7 | percent           | —      |
| B6  | Eisenhower Matrix                  | productivity |        1 |        6 | plain             | —      |
| B7  | Habit Tracker                      | productivity |        4 |        6 | percent           | —      |
| B8  | Goal Tracker                       | productivity |        6 |        6 | percent           | —      |
| B9  | Focus Session Tracker              | productivity |        1 |        7 | plain             | —      |
| B10 | Time Blocking Planner              | productivity |        2 |        5 | plain             | —      |
| B11 | Personal Kanban Board              | productivity |        2 |        4 | percent           | —      |
| B12 | Quick Notes                        | productivity |        3 |        6 | plain             | —      |
| B13 | Daily Journal                      | productivity |        4 |        6 | plain             | —      |
| B14 | Project Checklist                  | productivity |        2 |        6 | percent           | —      |
| B15 | Productivity Dashboard             | productivity |        6 |        6 | percent           | —      |
| C1  | Interactive Calendar               | calendar     |        3 |        6 | plain             | —      |
| C2  | Birthday Tracker                   | calendar     |        3 |        4 | plain             | —      |
| C3  | Anniversary Tracker                | calendar     |        2 |        3 | plain             | —      |
| C4  | Event Planner                      | calendar     |        8 |        6 | plain             | —      |
| C5  | Holiday Calendar                   | calendar     |        3 |        4 | plain             | —      |
| C6  | Recurring Event Planner            | calendar     |        5 |        5 | plain             | —      |
| C7  | Meeting Scheduler                  | calendar     |        3 |        4 | plain             | —      |
| C8  | Availability Planner               | calendar     |        4 |        5 | plain             | —      |
| C9  | Calendar Event File Builder        | calendar     |        8 |        5 | plain             | —      |
| C10 | Event Guest List Manager           | calendar     |        2 |        7 | plain             | —      |
| D1  | Road Trip Planner                  | travel       |        5 |        7 | currency          | —      |
| D2  | Travel Packing Checklist           | travel       |        6 |        4 | plain             | —      |
| D3  | Travel Budget Planner              | travel       |        5 |        6 | currency          | —      |
| D4  | Trip Itinerary Builder             | travel       |        2 |        5 | plain             | —      |
| D5  | Fuel Cost Calculator               | travel       | existing | existing | plain             | —      |
| D6  | Travel Expense Tracker             | travel       |        3 |        6 | currency, percent | —      |
| D7  | Vehicle Mileage Tracker            | travel       |        1 |        7 | currency          | —      |
| D8  | Parking Cost Calculator            | travel       |        5 |        5 | currency          | —      |
| D9  | Commute Cost Calculator            | travel       |        8 |        5 | currency          | —      |
| D10 | Luggage Weight Planner             | travel       |        2 |        6 | plain             | —      |
| E1  | Shopping List                      | shopping     |        3 |        6 | currency          | —      |
| E2  | Grocery List                       | shopping     |        3 |        6 | currency          | —      |
| E3  | Product Price Comparison           | shopping     |        3 |        3 | plain             | —      |
| E4  | Unit Price Comparison              | shopping     |        4 |        4 | currency          | —      |
| E5  | Shopping Budget Tracker            | shopping     |        3 |        5 | currency, percent | —      |
| E6  | Discount Comparison                | shopping     |        3 |        3 | currency          | —      |
| E7  | Bulk Purchase Savings Calculator   | shopping     |        6 |        6 | currency          | —      |
| E8  | Coupon Savings Calculator          | shopping     |        3 |        5 | currency          | —      |
| E9  | Subscription Tracker               | shopping     |        1 |        6 | currency          | —      |
| E10 | Purchase Decision Comparison       | shopping     |        2 |        2 | plain             | —      |
| F1  | Household Inventory Tracker        | household    |        4 |        6 | currency          | —      |
| F2  | Home Maintenance Planner           | household    |        2 |        4 | plain             | —      |
| F3  | Cleaning Schedule Planner          | household    |        3 |        3 | plain             | —      |
| F4  | Moving House Checklist             | household    |        4 |        7 | plain             | —      |
| F5  | Electricity Consumption Calculator | household    |        6 |        7 | currency          | —      |
| F6  | Electricity Cost Calculator        | household    |        5 |        4 | currency          | —      |
| F7  | Water Consumption Calculator       | household    |        5 |        5 | currency          | —      |
| F8  | Appliance Running Cost Calculator  | household    |        4 |        4 | currency          | —      |
| F9  | Household Chore Planner            | household    |        2 |        6 | plain             | —      |
| F10 | Room Organization Planner          | household    |        3 |        5 | plain             | —      |
| G1  | Weekly Meal Planner                | cooking      |        3 |        5 | plain             | —      |
| G2  | Recipe Organizer                   | cooking      |        2 |        5 | plain             | —      |
| G3  | Recipe Serving Adjuster            | cooking      |        4 |        4 | plain             | —      |
| G4  | Ingredient Substitution Reference  | cooking      |        4 |        4 | plain             | —      |
| G5  | Kitchen Timer                      | cooking      |        1 |        4 | plain             | —      |
| G6  | Cooking Schedule Planner           | cooking      |        2 |        3 | plain             | —      |
| G7  | Grocery Quantity Planner           | cooking      |        2 |        3 | plain             | —      |
| G8  | Meal Cost Calculator               | cooking      |        3 |        3 | currency          | —      |
| G9  | Pantry Inventory Tracker           | cooking      |        3 |        5 | plain             | —      |
| G10 | Food Expiry Tracker                | cooking      |        3 |        6 | plain             | —      |
| H1  | Family Schedule Planner            | family       |        2 |        4 | plain             | —      |
| H2  | Family Chore Assignment Tool       | family       |        2 |        4 | plain             | —      |
| H3  | Gift Idea Organizer                | family       |        3 |        3 | currency          | —      |
| H4  | Gift Budget Planner                | family       |        3 |        4 | currency          | —      |
| H5  | Party Planner                      | family       |        6 |        7 | currency          | —      |
| H6  | Wedding Planning Checklist         | family       |        2 |        5 | plain             | —      |
| H7  | Wedding Budget Planner             | family       |        4 |        5 | currency          | —      |
| H8  | Group Expense Organizer            | family       |        3 |        4 | currency          | —      |
| H9  | Group Availability Planner         | family       |        2 |        4 | plain             | —      |
| H10 | Secret Santa Assignment Tool       | family       |        2 |        4 | plain             | —      |
| I1  | Weighted Decision Matrix           | decisions    |        2 |        6 | plain             | —      |
| I2  | Pros and Cons Analyzer             | decisions    |        3 |        7 | plain             | —      |
| I3  | Random Activity Picker             | decisions    |        3 |        3 | plain             | —      |
| I4  | Priority Ranking Tool              | decisions    |        1 |        3 | plain             | —      |
| I5  | Choice Comparison Tool             | decisions    |        2 |        3 | plain             | —      |
| J1  | Bookmark Organizer                 | digital      |        2 |        5 | plain             | —      |
| J2  | Reading List Tracker               | digital      |        1 |        6 | plain             | —      |
| J3  | Movie and TV Watchlist             | digital      |        1 |        6 | plain             | —      |
| J4  | Personal Collection Tracker        | digital      |        1 |        5 | plain             | —      |
| J5  | Digital File Organization Planner  | digital      |        5 |        5 | plain             | —      |

## Known boundaries

- Timers are timestamp based, but browsers can still delay alarms in background tabs and cannot ring when closed.
- Electricity, water and fuel results are estimates from user-supplied ratings and tariffs.
- Expiry dates and ingredient substitutions are guidance, not food-safety or medical advice.
- Holiday rules are United States federal statutory rules; other regions use custom entries.
- Seeded pickers and Secret Santa draws are reproducible but not cryptographically secure.
- Weighted scores reflect the user's own weights and are never presented as objectively correct.
- Personal lists, budgets and journals stay in the browser's local storage and are deletable.
