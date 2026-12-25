# Daily Utilities Catalog

Generated from the canonical Daily catalog by `scripts/generate-daily-docs.mjs`. **100 capabilities** across **10 groups**: 99 new published tools plus 1 reused existing tool.

Every capability has a dedicated workspace page under `/daily/<slug>` unless it reuses an already-published tool elsewhere. The same contracts power the website, REST API, MCP servers, SDKs and CLI.

## Groups

| Group | Name                            | Capabilities | New specs | Reused |
| ----- | ------------------------------- | -----------: | --------: | -----: |
| A     | Time and clock utilities        |           15 |        15 |      0 |
| B     | Productivity and organization   |           15 |        15 |      0 |
| C     | Calendar and event planning     |           10 |        10 |      0 |
| D     | Travel and transportation       |           10 |         9 |      1 |
| E     | Shopping and consumer utilities |           10 |        10 |      0 |
| F     | Household and home management   |           10 |        10 |      0 |
| G     | Cooking and food planning       |           10 |        10 |      0 |
| H     | Family and social organization  |           10 |        10 |      0 |
| I     | Decision-making utilities       |            5 |         5 |      0 |
| J     | Personal digital organization   |            5 |         5 |      0 |
|       | **Total**                       |      **100** |    **99** |  **1** |

## A. Time and clock utilities (15)

Stopwatches, timers, alarms, clocks and work-time math.

| #   | Utility                   | Route                             | Topic | Inputs                                                                                                              | Outputs                                                                                                  |
| --- | ------------------------- | --------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| A1  | Online Stopwatch          | `/daily/online-stopwatch`         | time  | Lap timestamps                                                                                                      | Laps, Total time, Total time (readable), Fastest lap, Slowest lap, Average lap, Consistency, Split times |
| A2  | Countdown Timer           | `/daily/countdown-timer`          | time  | Hours, Minutes, Seconds, Start time                                                                                 | Countdown length, Countdown length (readable), Ends at, Crosses midnight, Milestone alerts               |
| A3  | Online Alarm Clock        | `/daily/alarm-clock`              | time  | Alarm time, Current date, Current time, Repeat                                                                      | Next alarm, Minutes until it rings, Days until it rings, Day, Possible sleep                             |
| A4  | Pomodoro Timer            | `/daily/pomodoro-timer`           | time  | Focus length (min), Short break (min), Long break (min), Cycles before a long break, Total focus cycles, Start time | Total focus, Total breaks, Session length, Ends at, Schedule                                             |
| A5  | Interval Timer            | `/daily/interval-timer`           | time  | Rounds, Work (s), Rest (s), Warm-up (s), Cool-down (s)                                                              | Total time, Total time (readable), Total work, Total rest, Schedule                                      |
| A6  | Multiple Timers           | `/daily/multiple-timers`          | time  | Timers                                                                                                              | Timers, Combined time, Longest timer, Shortest timer, Finish order, Timers                               |
| A7  | World Clock               | `/daily/world-clock`              | time  | Date and time (UTC or ISO), Time zones                                                                              | Time zones, Local times, UTC offsets, Inside 9–17 local                                                  |
| A8  | Fullscreen Digital Clock  | `/daily/fullscreen-digital-clock` | time  | Time, Clock format, Show seconds                                                                                    | Clock display, Hour, Minute, Second, AM / PM                                                             |
| A9  | Analog Clock              | `/daily/analog-clock`             | time  | Time                                                                                                                | Hour hand, Minute hand, Second hand, Time                                                                |
| A10 | Event Countdown           | `/daily/event-countdown`          | time  | Event name, Event date, Count from                                                                                  | Countdown, Days, Full weeks, Working days, Days after full weeks, Already passed                         |
| A11 | Time Zone Meeting Planner | `/daily/timezone-meeting-planner` | time  | Meeting date, Meeting time (UTC), Participants                                                                      | Local meeting times, Outside 9–17 local, Shared business-hour windows, Best overlap                      |
| A12 | Working Hours Tracker     | `/daily/working-hours-tracker`    | time  | Shifts, Overtime after (hours/week)                                                                                 | Total hours, Regular hours, Overtime hours, Average per shift, Shifts, Per shift                         |
| A13 | Timesheet Calculator      | `/daily/timesheet-calculator`     | time  | Entries, Hourly rate, Currency, Overtime after (hours), Overtime multiplier                                         | Regular hours, Overtime hours, Regular pay, Overtime pay, Total pay, Per entry                           |
| A14 | Lap Timer                 | `/daily/lap-timer`                | time  | Lap timestamps, Distance per lap, Distance unit                                                                     | Laps, Total time, Total (readable), Best pace, Average pace, Consistency, Pace per lap                   |
| A15 | Presentation Timer        | `/daily/presentation-timer`       | time  | Total time available, Agenda                                                                                        | Allocated, Time left, Over the limit, Average per item, Running order                                    |

## B. Productivity and organization (15)

Planners, boards, habits, goals, focus and dashboards.

| #   | Utility                | Route                           | Topic        | Inputs                                                                                   | Outputs                                                                                                  |
| --- | ---------------------- | ------------------------------- | ------------ | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| B1  | Daily Planner          | `/daily/daily-planner`          | productivity | Date, Start time, Priorities, Buffer between blocks                                      | Planned items, Planned minutes, Day ends at, Longest block, Schedule                                     |
| B2  | Weekly Planner         | `/daily/weekly-planner`         | productivity | Week starts, Tasks, Daily target                                                         | Total planned, Average per day, Busiest day, Days over target, Load by day                               |
| B3  | Monthly Planner        | `/daily/monthly-planner`        | productivity | Month, Events, Monthly goal hours, Monthly flexible budget, Fixed costs share            | Month, Days in the grid, Events, Busiest week, Goal hours per week, Weekly flexible budget, Events       |
| B4  | To-Do List             | `/daily/to-do-list`             | productivity | Tasks                                                                                    | Tasks, Done, Open, Completion, High-priority open, Next up                                               |
| B5  | Task Board             | `/daily/task-board`             | productivity | Tasks, WIP limit for In progress                                                         | Cards, Completion, To do, In progress, Done, Columns over WIP, Board                                     |
| B6  | Eisenhower Matrix      | `/daily/eisenhower-matrix`      | productivity | Tasks                                                                                    | Do now, Schedule, Delegate, Drop, Do now list, Recommended order                                         |
| B7  | Habit Tracker          | `/daily/habit-tracker`          | productivity | Habit, Completion dates, Today, Target per week                                          | Current streak, Best streak, Last 30 days, This week, Weekly target met, Not done today                  |
| B8  | Goal Tracker           | `/daily/goal-tracker`           | productivity | Goal, Target, Current progress, Start date, Deadline, Today                              | Complete, Remaining, Days left, Required per week, On track, Pace                                        |
| B9  | Focus Session Tracker  | `/daily/focus-session-tracker`  | productivity | Sessions                                                                                 | Sessions, Total minutes, Average per active day, Longest session, Best day, Longest day streak, By label |
| B10 | Time Blocking Planner  | `/daily/time-blocking-planner`  | productivity | Start time, Blocks                                                                       | Blocks, Total minutes, Ends at, Minutes by type, Timeline                                                |
| B11 | Personal Kanban Board  | `/daily/personal-kanban-board`  | productivity | Cards, WIP limit                                                                         | Cards, Completion, Columns over WIP, Columns                                                             |
| B12 | Quick Notes            | `/daily/quick-notes`            | productivity | Title, Note, Tags                                                                        | Words, Characters, Reading time, Summary, Tags, Longer than 5 minutes                                    |
| B13 | Daily Journal          | `/daily/daily-journal`          | productivity | Date, Mood, Entry, Grateful for                                                          | Words, Reading time, Mood score, Gratitude items, Reflection prompt, Entry length                        |
| B14 | Project Checklist      | `/daily/project-checklist`      | productivity | Project, Checklist                                                                       | Progress, Done, Remaining, Items per owner, No owner, Next items                                         |
| B15 | Productivity Dashboard | `/daily/productivity-dashboard` | productivity | Tasks completed, Tasks planned, Focus minutes, Focus target, Habits done, Habits planned | Tasks, Focus, Habits, Overall, Score, Insight                                                            |

## C. Calendar and event planning (10)

Calendars, birthdays, events, holidays, recurrence and ICS.

| #   | Utility                     | Route                                | Topic    | Inputs                                                                                 | Outputs                                                                                          |
| --- | --------------------------- | ------------------------------------ | -------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| C1  | Interactive Calendar        | `/daily/interactive-calendar`        | calendar | Month, Week starts on, Events                                                          | Month, Weeks, Events, Days with events, Weekday headers, Events by date                          |
| C2  | Birthday Tracker            | `/daily/birthday-tracker`            | calendar | Today, People, Remind me within (days)                                                 | People, Next birthday, Upcoming within lead time, All birthdays                                  |
| C3  | Anniversary Tracker         | `/daily/anniversary-tracker`         | calendar | Today, Anniversaries                                                                   | Next anniversary, Within 60 days, All anniversaries                                              |
| C4  | Event Planner               | `/daily/event-planner`               | calendar | Event name, Event date, Today, Start time, Duration (hours), Guests, Budget, Checklist | Days until the event, Budget per guest, Tasks done, Tasks left, Preparation timeline, Next tasks |
| C5  | Holiday Calendar            | `/daily/holiday-calendar`            | calendar | Year, Today, Custom holidays                                                           | Holidays, Next holiday, Long weekends, Holiday list                                              |
| C6  | Recurring Event Planner     | `/daily/recurring-event-planner`     | calendar | Starts, Repeats, Every, Occurrences, Weekly on                                         | Occurrences, First, Last, Span in days, Dates                                                    |
| C7  | Meeting Scheduler           | `/daily/meeting-scheduler`           | calendar | Attendees, Meeting length, Start-time step                                             | Shared window, Shared minutes, Possible start times, Start times                                 |
| C8  | Availability Planner        | `/daily/availability-planner`        | calendar | Date, Working from, Working until, Busy blocks                                         | Free minutes, Busy minutes, Longest free block, Free blocks, Free windows                        |
| C9  | Calendar Event File Builder | `/daily/calendar-event-file-builder` | calendar | Event title, Date, Start, End, Duration if no end, Time zone, Location, Description    | Event UID, Duration, Starts (UTC), Ends (UTC), ICS file contents                                 |
| C10 | Event Guest List Manager    | `/daily/event-guest-list-manager`    | calendar | Guests, Venue capacity                                                                 | Confirmed parties, Pending, Declined, Seats used, Seats left, Over capacity, Dietary needs       |

## D. Travel and transportation (10)

Trips, packing, budgets, fuel, mileage, parking and luggage.

| #   | Utility                  | Route                             | Topic  | Inputs                                                                                                                                                 | Outputs                                                                                      |
| --- | ------------------------ | --------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| D1  | Road Trip Planner        | `/daily/road-trip-planner`        | travel | Stops, Start date, Start time, Fuel efficiency, Fuel price per litre                                                                                   | Total distance, Driving time, Stay time, Fuel needed, Estimated fuel cost, Days, Legs        |
| D2  | Travel Packing Checklist | `/daily/travel-packing-checklist` | travel | Trip length (days), Climate, Trip type, Travellers, Laundry available, Carry-on only                                                                   | Checklist items, Groups, Clothing, Extras and documents                                      |
| D3  | Travel Budget Planner    | `/daily/travel-budget-planner`    | travel | Trip days, Travellers, Currency, Costs, Buffer                                                                                                         | Subtotal, Total with buffer, Per traveller, Per day, Largest category, By category           |
| D4  | Trip Itinerary Builder   | `/daily/trip-itinerary-builder`   | travel | Trip starts, Activities                                                                                                                                | Activities, Days, Total activity time, Conflicts, Itinerary                                  |
| D5  | Fuel Cost Calculator     | `/calculators/fuel-cost`          | travel | Reuses the published calculator                                                                                                                        | Its existing outputs                                                                         |
| D6  | Travel Expense Tracker   | `/daily/travel-expense-tracker`   | travel | Expenses, Trip budget, Currency                                                                                                                        | Total spent, Remaining, Budget used, Over budget, Daily average, By category                 |
| D7  | Vehicle Mileage Tracker  | `/daily/vehicle-mileage-tracker`  | travel | Fill-ups                                                                                                                                               | Total distance, Fuel used, Total cost, Cost per km, Economy, Best fill, Each fill            |
| D8  | Parking Cost Calculator  | `/daily/parking-cost-calculator`  | travel | Arrival, Departure, Hourly rate, Daily maximum, Free minutes                                                                                           | Parked minutes, Billable hours, Cost, Effective hourly, Daily maximum applied                |
| D9  | Commute Cost Calculator  | `/daily/commute-cost-calculator`  | travel | Distance one way, Commute days per week, Weeks per year, Car economy, Fuel price per litre, Parking per day, Transit per day, Car fixed costs per year | Car per year, Transit per year, Cheaper option, Difference, Car per day                      |
| D10 | Luggage Weight Planner   | `/daily/luggage-weight-planner`   | travel | Checked bag limit (kg), Items                                                                                                                          | Total weight, Remaining allowance, Over the limit, Overweight, Heaviest item, Weight by item |

## E. Shopping and consumer utilities (10)

Lists, unit prices, discounts, coupons, subscriptions and TCO.

| #   | Utility                          | Route                                 | Topic    | Inputs                                                                                                 | Outputs                                                                                                             |
| --- | -------------------------------- | ------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| E1  | Shopping List                    | `/daily/shopping-list`                | shopping | Items, Budget, Currency                                                                                | Total, Remaining budget, Items, Done, Most expensive, By category                                                   |
| E2  | Grocery List                     | `/daily/grocery-list`                 | shopping | Groceries, Household size, Days covered                                                                | Unique items, Merged lines, Estimated total, Per person, Per person per day, Consolidated list                      |
| E3  | Product Price Comparison         | `/daily/product-price-comparison`     | shopping | Products, Unit, Currency                                                                               | Best value, Best quality, Ranked rows                                                                               |
| E4  | Unit Price Comparison            | `/daily/unit-price-comparison`        | shopping | Products, Unit, Quantity needed, Currency                                                              | Best unit price, Worst unit price, Savings vs worst, All options                                                    |
| E5  | Shopping Budget Tracker          | `/daily/shopping-budget-tracker`      | shopping | Purchases, Budget, Currency                                                                            | Spent, Remaining, Budget used, Over budget, By category                                                             |
| E6  | Discount Comparison              | `/daily/discount-comparison`          | shopping | Original price, Discount options, Currency                                                             | Best option, Highest final price, All options                                                                       |
| E7  | Bulk Purchase Savings Calculator | `/daily/bulk-purchase-savings`        | shopping | Regular pack price, Regular pack quantity, Bulk pack price, Bulk pack quantity, Annual usage, Currency | Regular unit price, Bulk unit price, Savings per unit, Estimated annual savings, Break-even months, Bulk is cheaper |
| E8  | Coupon Savings Calculator        | `/daily/coupon-savings`               | shopping | Basket total, Coupons, Currency                                                                        | Total saved, Final total, Coupons applied, Applied, Skipped                                                         |
| E9  | Subscription Tracker             | `/daily/subscription-tracker`         | shopping | Subscriptions                                                                                          | Monthly, Yearly, Weekly, Daily, Most expensive, Per subscription                                                    |
| E10 | Purchase Decision Comparison     | `/daily/purchase-decision-comparison` | shopping | Options, Currency                                                                                      | Lowest cost per year, Ranked by cost per year                                                                       |

## F. Household and home management (10)

Inventory, maintenance, cleaning, moving and utility costs.

| #   | Utility                            | Route                                       | Topic     | Inputs                                                                                                                  | Outputs                                                                                            |
| --- | ---------------------------------- | ------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| F1  | Household Inventory Tracker        | `/daily/household-inventory-tracker`        | household | Items, Current year, Insurance buffer, Currency                                                                         | Items, Total value, Coverage target, Most valuable, Average age, Value by room                     |
| F2  | Home Maintenance Planner           | `/daily/home-maintenance-planner`           | household | Today, Tasks                                                                                                            | Tasks, Overdue, Next due, Plan                                                                     |
| F3  | Cleaning Schedule Planner          | `/daily/cleaning-schedule-planner`          | household | Rooms, Cleaning days per week, Starting                                                                                 | Weekly minutes, Average per day, Schedule                                                          |
| F4  | Moving House Checklist             | `/daily/moving-house-checklist`             | household | Move date, Today, Bedrooms, Distance                                                                                    | Weeks left, Tasks, Overdue, Boxes to buy, Next task, Mover note, Checklist                         |
| F5  | Electricity Consumption Calculator | `/daily/electricity-consumption-calculator` | household | Previous reading (kWh), Current reading (kWh), Days between readings, Tariff per kWh, Standing charge per day, Currency | kWh used, Daily use, Projected month, Energy cost, Standing charge, Estimated bill, Projected year |
| F6  | Electricity Cost Calculator        | `/daily/electricity-cost-calculator`        | household | Usage (kWh), Tariff per kWh, Standing charge, Tax, Currency                                                             | Energy cost, Tax, Total bill, Effective per kWh                                                    |
| F7  | Water Consumption Calculator       | `/daily/water-consumption-calculator`       | household | Water uses, People at home, Tariff per m³, Days per month, Currency                                                     | Daily litres, Per person, Monthly volume, Monthly cost, Yearly cost                                |
| F8  | Appliance Running Cost Calculator  | `/daily/appliance-running-cost-calculator`  | household | Appliances, Days, Tariff per kWh, Currency                                                                              | Total kWh, Total cost, Monthly cost, Per appliance                                                 |
| F9  | Household Chore Planner            | `/daily/household-chore-planner`            | household | People, Chores                                                                                                          | Total minutes, Balanced, Busiest person, Lightest person, Assignments, Over capacity               |
| F10 | Room Organization Planner          | `/daily/room-organization-planner`          | household | Room, Zones, Minutes available per day                                                                                  | Items to sort, Total minutes, Sessions needed, Priority order, Zones                               |

## G. Cooking and food planning (10)

Meal plans, recipes, substitutions, groceries, pantry and expiry.

| #   | Utility                           | Route                                      | Topic   | Inputs                                                                    | Outputs                                                              |
| --- | --------------------------------- | ------------------------------------------ | ------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| G1  | Weekly Meal Planner               | `/daily/weekly-meal-planner`               | cooking | Week starts, Servings per meal, Meals                                     | Days planned, Empty days, Meals, Total servings, Plan                |
| G2  | Recipe Organizer                  | `/daily/recipe-organizer`                  | cooking | Recipes, Quick means under                                                | Recipes, Average minutes, Quick recipes, Longest recipe, By category |
| G3  | Recipe Serving Adjuster           | `/daily/recipe-serving-adjuster`           | cooking | Original servings, Target servings, Original cook time (min), Ingredients | Scale factor, Target servings, Cooking time, Scaled ingredients      |
| G4  | Ingredient Substitution Reference | `/daily/ingredient-substitution-reference` | cooking | Ingredient, Why, Amount, Unit                                             | Options, Ingredient covered, Substitutions, Safety note              |
| G5  | Kitchen Timer                     | `/daily/kitchen-timer`                     | cooking | Timers                                                                    | Timers, Next alert, Total kitchen time, Timers                       |
| G6  | Cooking Schedule Planner          | `/daily/cooking-schedule-planner`          | cooking | Serve at, Dishes                                                          | Start first at, Kitchen window, Start times                          |
| G7  | Grocery Quantity Planner          | `/daily/grocery-quantity-planner`          | cooking | Meals, Ingredient demands                                                 | Total servings, Ingredient lines, Grocery quantities                 |
| G8  | Meal Cost Calculator              | `/daily/meal-cost-calculator`              | cooking | Servings, Ingredients, Currency                                           | Total cost, Per serving, Ingredient costs                            |
| G9  | Pantry Inventory Tracker          | `/daily/pantry-inventory-tracker`          | cooking | Items, Low-stock threshold, Today                                         | Items, Low stock, Expired, Low stock, Expired                        |
| G10 | Food Expiry Tracker               | `/daily/food-expiry-tracker`               | cooking | Today, Food, Use-soon window (days)                                       | Expired, Use soon, Fresh, Expired, Use soon, Safety note             |

## H. Family and social organization (10)

Schedules, chores, gifts, parties, weddings and group money.

| #   | Utility                      | Route                                 | Topic  | Inputs                                            | Outputs                                                                                        |
| --- | ---------------------------- | ------------------------------------- | ------ | ------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| H1  | Family Schedule Planner      | `/daily/family-schedule-planner`      | family | Week starts, Events                               | Events, Conflicts, Conflicts, Busy per member                                                  |
| H2  | Family Chore Assignment Tool | `/daily/family-chore-assignment-tool` | family | Members, Chores                                   | Total minutes, Balanced, Assignments, Needs an adult                                           |
| H3  | Gift Idea Organizer          | `/daily/gift-idea-organizer`          | family | People, Ideas, Currency                           | Total planned, Total budget, Per person                                                        |
| H4  | Gift Budget Planner          | `/daily/gift-budget-planner`          | family | Total gift budget, People, Currency               | Allocated, Spent, Remaining budget, Per person                                                 |
| H5  | Party Planner                | `/daily/party-planner`                | family | Guests, Hours, Budget, Food style, Date, Currency | Drinks, Ice, Main portions, Side portions, Dessert portions, Cost per guest, Shopping estimate |
| H6  | Wedding Planning Checklist   | `/daily/wedding-planning-checklist`   | family | Wedding date, Today                               | Months left, Tasks, Overdue, Next task, Checklist                                              |
| H7  | Wedding Budget Planner       | `/daily/wedding-budget-planner`       | family | Total budget, Guests, Actual spending, Currency   | Actual total, Remaining, Per guest, Over budget, Recommended split                             |
| H8  | Group Expense Organizer      | `/daily/group-expense-organizer`      | family | Participants, Expenses, Currency                  | Total spent, Transfers needed, Balances, Settle up                                             |
| H9  | Group Availability Planner   | `/daily/group-availability-planner`   | family | Candidate dates, Members                          | Candidate dates, Dates everyone can make, Best dates, Free per member                          |
| H10 | Secret Santa Assignment Tool | `/daily/secret-santa-assignment-tool` | family | Participants, Seed                                | Participants, Shuffle attempts, Valid assignment, Pairs                                        |

## I. Decision-making utilities (5)

Weighted matrices, pros and cons, pickers and rankings.

| #   | Utility                  | Route                             | Topic     | Inputs                             | Outputs                                                                                            |
| --- | ------------------------ | --------------------------------- | --------- | ---------------------------------- | -------------------------------------------------------------------------------------------------- |
| I1  | Weighted Decision Matrix | `/daily/weighted-decision-matrix` | decisions | Criteria, Options                  | Top ranked, Options, Total weight, Ranking changes with equal weights, Ranking, Equal-weight order |
| I2  | Pros and Cons Analyzer   | `/daily/pros-cons-analyzer`       | decisions | Decision, Pros, Cons               | Pro score, Con score, Net score, Balance toward pros, Verdict, Strongest pro, Strongest con        |
| I3  | Random Activity Picker   | `/daily/random-activity-picker`   | decisions | Activities, How many to pick, Seed | Activities, Picked, Note                                                                           |
| I4  | Priority Ranking Tool    | `/daily/priority-ranking-tool`    | decisions | Items                              | Top priority, Top three, Full ranking                                                              |
| I5  | Choice Comparison Tool   | `/daily/choice-comparison-tool`   | decisions | Choices, Head-to-head results      | Leader, Tied at the top, Ranking                                                                   |

## J. Personal digital organization (5)

Bookmarks, reading, watchlists, collections and file plans.

| #   | Utility                           | Route                                      | Topic   | Inputs                                                                | Outputs                                                                 |
| --- | --------------------------------- | ------------------------------------------ | ------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| J1  | Bookmark Organizer                | `/daily/bookmark-organizer`                | digital | Bookmarks, Category filter (optional)                                 | Valid bookmarks, Invalid links, Duplicate URLs, Domains, By category    |
| J2  | Reading List Tracker              | `/daily/reading-list-tracker`              | digital | Books                                                                 | Books, Finished, Pages read, Pages left, Next to read, Progress by book |
| J3  | Movie and TV Watchlist            | `/daily/movie-tv-watchlist`                | digital | Watchlist                                                             | Titles, Watching, Finished, Average rating, Top rated, Series progress  |
| J4  | Personal Collection Tracker       | `/daily/personal-collection-tracker`       | digital | Items                                                                 | Items, Total value, Most valuable, Value by category, Duplicate names   |
| J5  | Digital File Organization Planner | `/daily/digital-file-organization-planner` | digital | Files, Folder scheme, Today, Large file threshold, Old file threshold | Files, Total size, Suggested folders, Cleanup candidates, Plan          |
