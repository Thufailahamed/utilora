# Calculator Catalog

Generated from `@utilora/calculator-engine` by `scripts/generate-calculator-docs.mjs`. 508 published calculator specs across 16 calculator subcategories. The pre-existing percentage calculator adds one more published page (399 calculator tools in total); its "difference" mode covers the percentage-difference catalog entry.

## Time (15)

| Calculator | Route | Inputs | Outputs |
| --- | --- | --- | --- |
| Online Stopwatch | `/calculators/online-stopwatch` | Lap timestamps | Laps, Total time, Total time (readable), Fastest lap, Slowest lap, Average lap, Consistency, Split times |
| Countdown Timer | `/calculators/countdown-timer` | Hours, Minutes, Seconds, Start time | Countdown length, Countdown length (readable), Ends at, Crosses midnight, Milestone alerts |
| Online Alarm Clock | `/calculators/alarm-clock` | Alarm time, Current date, Current time, Repeat | Next alarm, Minutes until it rings, Days until it rings, Day, Possible sleep |
| Pomodoro Timer | `/calculators/pomodoro-timer` | Focus length (min), Short break (min), Long break (min), Cycles before a long break, Total focus cycles, Start time | Total focus, Total breaks, Session length, Ends at, Schedule |
| Interval Timer | `/calculators/interval-timer` | Rounds, Work (s), Rest (s), Warm-up (s), Cool-down (s) | Total time, Total time (readable), Total work, Total rest, Schedule |
| Multiple Timers | `/calculators/multiple-timers` | Timers | Timers, Combined time, Longest timer, Shortest timer, Finish order, Timers |
| World Clock | `/calculators/world-clock` | Date and time (UTC or ISO), Time zones | Time zones, Local times, UTC offsets, Inside 9–17 local |
| Fullscreen Digital Clock | `/calculators/fullscreen-digital-clock` | Time, Clock format, Show seconds | Clock display, Hour, Minute, Second, AM / PM |
| Analog Clock | `/calculators/analog-clock` | Time | Hour hand, Minute hand, Second hand, Time |
| Event Countdown | `/calculators/event-countdown` | Event name, Event date, Count from | Countdown, Days, Full weeks, Working days, Days after full weeks, Already passed |
| Time Zone Meeting Planner | `/calculators/timezone-meeting-planner` | Meeting date, Meeting time (UTC), Participants | Local meeting times, Outside 9–17 local, Shared business-hour windows, Best overlap |
| Working Hours Tracker | `/calculators/working-hours-tracker` | Shifts, Overtime after (hours/week) | Total hours, Regular hours, Overtime hours, Average per shift, Shifts, Per shift |
| Timesheet Calculator | `/calculators/timesheet-calculator` | Entries, Hourly rate, Currency, Overtime after (hours), Overtime multiplier | Regular hours, Overtime hours, Regular pay, Overtime pay, Total pay, Per entry |
| Lap Timer | `/calculators/lap-timer` | Lap timestamps, Distance per lap, Distance unit | Laps, Total time, Total (readable), Best pace, Average pace, Consistency, Pace per lap |
| Presentation Timer | `/calculators/presentation-timer` | Total time available, Agenda | Allocated, Time left, Over the limit, Average per item, Running order |

## Productivity (15)

| Calculator | Route | Inputs | Outputs |
| --- | --- | --- | --- |
| Daily Planner | `/calculators/daily-planner` | Date, Start time, Priorities, Buffer between blocks | Planned items, Planned minutes, Day ends at, Longest block, Schedule |
| Weekly Planner | `/calculators/weekly-planner` | Week starts, Tasks, Daily target | Total planned, Average per day, Busiest day, Days over target, Load by day |
| Monthly Planner | `/calculators/monthly-planner` | Month, Events, Monthly goal hours, Monthly flexible budget, Fixed costs share | Month, Days in the grid, Events, Busiest week, Goal hours per week, Weekly flexible budget, Events |
| To-Do List | `/calculators/to-do-list` | Tasks | Tasks, Done, Open, Completion, High-priority open, Next up |
| Task Board | `/calculators/task-board` | Tasks, WIP limit for In progress | Cards, Completion, To do, In progress, Done, Columns over WIP, Board |
| Eisenhower Matrix | `/calculators/eisenhower-matrix` | Tasks | Do now, Schedule, Delegate, Drop, Do now list, Recommended order |
| Habit Tracker | `/calculators/habit-tracker` | Habit, Completion dates, Today, Target per week | Current streak, Best streak, Last 30 days, This week, Weekly target met, Not done today |
| Goal Tracker | `/calculators/goal-tracker` | Goal, Target, Current progress, Start date, Deadline, Today | Complete, Remaining, Days left, Required per week, On track, Pace |
| Focus Session Tracker | `/calculators/focus-session-tracker` | Sessions | Sessions, Total minutes, Average per active day, Longest session, Best day, Longest day streak, By label |
| Time Blocking Planner | `/calculators/time-blocking-planner` | Start time, Blocks | Blocks, Total minutes, Ends at, Minutes by type, Timeline |
| Personal Kanban Board | `/calculators/personal-kanban-board` | Cards, WIP limit | Cards, Completion, Columns over WIP, Columns |
| Quick Notes | `/calculators/quick-notes` | Title, Note, Tags | Words, Characters, Reading time, Summary, Tags, Longer than 5 minutes |
| Daily Journal | `/calculators/daily-journal` | Date, Mood, Entry, Grateful for | Words, Reading time, Mood score, Gratitude items, Reflection prompt, Entry length |
| Project Checklist | `/calculators/project-checklist` | Project, Checklist | Progress, Done, Remaining, Items per owner, No owner, Next items |
| Productivity Dashboard | `/calculators/productivity-dashboard` | Tasks completed, Tasks planned, Focus minutes, Focus target, Habits done, Habits planned | Tasks, Focus, Habits, Overall, Score, Insight |

## Calendar (10)

| Calculator | Route | Inputs | Outputs |
| --- | --- | --- | --- |
| Interactive Calendar | `/calculators/interactive-calendar` | Month, Week starts on, Events | Month, Weeks, Events, Days with events, Weekday headers, Events by date |
| Birthday Tracker | `/calculators/birthday-tracker` | Today, People, Remind me within (days) | People, Next birthday, Upcoming within lead time, All birthdays |
| Anniversary Tracker | `/calculators/anniversary-tracker` | Today, Anniversaries | Next anniversary, Within 60 days, All anniversaries |
| Event Planner | `/calculators/event-planner` | Event name, Event date, Today, Start time, Duration (hours), Guests, Budget, Checklist | Days until the event, Budget per guest, Tasks done, Tasks left, Preparation timeline, Next tasks |
| Holiday Calendar | `/calculators/holiday-calendar` | Year, Today, Custom holidays | Holidays, Next holiday, Long weekends, Holiday list |
| Recurring Event Planner | `/calculators/recurring-event-planner` | Starts, Repeats, Every, Occurrences, Weekly on | Occurrences, First, Last, Span in days, Dates |
| Meeting Scheduler | `/calculators/meeting-scheduler` | Attendees, Meeting length, Start-time step | Shared window, Shared minutes, Possible start times, Start times |
| Availability Planner | `/calculators/availability-planner` | Date, Working from, Working until, Busy blocks | Free minutes, Busy minutes, Longest free block, Free blocks, Free windows |
| Calendar Event File Builder | `/calculators/calendar-event-file-builder` | Event title, Date, Start, End, Duration if no end, Time zone, Location, Description | Event UID, Duration, Starts (UTC), Ends (UTC), ICS file contents |
| Event Guest List Manager | `/calculators/event-guest-list-manager` | Guests, Venue capacity | Confirmed parties, Pending, Declined, Seats used, Seats left, Over capacity, Dietary needs |

## Travel (9)

| Calculator | Route | Inputs | Outputs |
| --- | --- | --- | --- |
| Road Trip Planner | `/calculators/road-trip-planner` | Stops, Start date, Start time, Fuel efficiency, Fuel price per litre | Total distance, Driving time, Stay time, Fuel needed, Estimated fuel cost, Days, Legs |
| Travel Packing Checklist | `/calculators/travel-packing-checklist` | Trip length (days), Climate, Trip type, Travellers, Laundry available, Carry-on only | Checklist items, Groups, Clothing, Extras and documents |
| Travel Budget Planner | `/calculators/travel-budget-planner` | Trip days, Travellers, Currency, Costs, Buffer | Subtotal, Total with buffer, Per traveller, Per day, Largest category, By category |
| Trip Itinerary Builder | `/calculators/trip-itinerary-builder` | Trip starts, Activities | Activities, Days, Total activity time, Conflicts, Itinerary |
| Travel Expense Tracker | `/calculators/travel-expense-tracker` | Expenses, Trip budget, Currency | Total spent, Remaining, Budget used, Over budget, Daily average, By category |
| Vehicle Mileage Tracker | `/calculators/vehicle-mileage-tracker` | Fill-ups | Total distance, Fuel used, Total cost, Cost per km, Economy, Best fill, Each fill |
| Parking Cost Calculator | `/calculators/parking-cost-calculator` | Arrival, Departure, Hourly rate, Daily maximum, Free minutes | Parked minutes, Billable hours, Cost, Effective hourly, Daily maximum applied |
| Commute Cost Calculator | `/calculators/commute-cost-calculator` | Distance one way, Commute days per week, Weeks per year, Car economy, Fuel price per litre, Parking per day, Transit per day, Car fixed costs per year | Car per year, Transit per year, Cheaper option, Difference, Car per day |
| Luggage Weight Planner | `/calculators/luggage-weight-planner` | Checked bag limit (kg), Items | Total weight, Remaining allowance, Over the limit, Overweight, Heaviest item, Weight by item |

## Shopping (10)

| Calculator | Route | Inputs | Outputs |
| --- | --- | --- | --- |
| Shopping List | `/calculators/shopping-list` | Items, Budget, Currency | Total, Remaining budget, Items, Done, Most expensive, By category |
| Grocery List | `/calculators/grocery-list` | Groceries, Household size, Days covered | Unique items, Merged lines, Estimated total, Per person, Per person per day, Consolidated list |
| Product Price Comparison | `/calculators/product-price-comparison` | Products, Unit, Currency | Best value, Best quality, Ranked rows |
| Unit Price Comparison | `/calculators/unit-price-comparison` | Products, Unit, Quantity needed, Currency | Best unit price, Worst unit price, Savings vs worst, All options |
| Shopping Budget Tracker | `/calculators/shopping-budget-tracker` | Purchases, Budget, Currency | Spent, Remaining, Budget used, Over budget, By category |
| Discount Comparison | `/calculators/discount-comparison` | Original price, Discount options, Currency | Best option, Highest final price, All options |
| Bulk Purchase Savings Calculator | `/calculators/bulk-purchase-savings` | Regular pack price, Regular pack quantity, Bulk pack price, Bulk pack quantity, Annual usage, Currency | Regular unit price, Bulk unit price, Savings per unit, Estimated annual savings, Break-even months, Bulk is cheaper |
| Coupon Savings Calculator | `/calculators/coupon-savings` | Basket total, Coupons, Currency | Total saved, Final total, Coupons applied, Applied, Skipped |
| Subscription Tracker | `/calculators/subscription-tracker` | Subscriptions | Monthly, Yearly, Weekly, Daily, Most expensive, Per subscription |
| Purchase Decision Comparison | `/calculators/purchase-decision-comparison` | Options, Currency | Lowest cost per year, Ranked by cost per year |

## Household (10)

| Calculator | Route | Inputs | Outputs |
| --- | --- | --- | --- |
| Household Inventory Tracker | `/calculators/household-inventory-tracker` | Items, Current year, Insurance buffer, Currency | Items, Total value, Coverage target, Most valuable, Average age, Value by room |
| Home Maintenance Planner | `/calculators/home-maintenance-planner` | Today, Tasks | Tasks, Overdue, Next due, Plan |
| Cleaning Schedule Planner | `/calculators/cleaning-schedule-planner` | Rooms, Cleaning days per week, Starting | Weekly minutes, Average per day, Schedule |
| Moving House Checklist | `/calculators/moving-house-checklist` | Move date, Today, Bedrooms, Distance | Weeks left, Tasks, Overdue, Boxes to buy, Next task, Mover note, Checklist |
| Electricity Consumption Calculator | `/calculators/electricity-consumption-calculator` | Previous reading (kWh), Current reading (kWh), Days between readings, Tariff per kWh, Standing charge per day, Currency | kWh used, Daily use, Projected month, Energy cost, Standing charge, Estimated bill, Projected year |
| Electricity Cost Calculator | `/calculators/electricity-cost-calculator` | Usage (kWh), Tariff per kWh, Standing charge, Tax, Currency | Energy cost, Tax, Total bill, Effective per kWh |
| Water Consumption Calculator | `/calculators/water-consumption-calculator` | Water uses, People at home, Tariff per m³, Days per month, Currency | Daily litres, Per person, Monthly volume, Monthly cost, Yearly cost |
| Appliance Running Cost Calculator | `/calculators/appliance-running-cost-calculator` | Appliances, Days, Tariff per kWh, Currency | Total kWh, Total cost, Monthly cost, Per appliance |
| Household Chore Planner | `/calculators/household-chore-planner` | People, Chores | Total minutes, Balanced, Busiest person, Lightest person, Assignments, Over capacity |
| Room Organization Planner | `/calculators/room-organization-planner` | Room, Zones, Minutes available per day | Items to sort, Total minutes, Sessions needed, Priority order, Zones |

## Cooking (10)

| Calculator | Route | Inputs | Outputs |
| --- | --- | --- | --- |
| Weekly Meal Planner | `/calculators/weekly-meal-planner` | Week starts, Servings per meal, Meals | Days planned, Empty days, Meals, Total servings, Plan |
| Recipe Organizer | `/calculators/recipe-organizer` | Recipes, Quick means under | Recipes, Average minutes, Quick recipes, Longest recipe, By category |
| Recipe Serving Adjuster | `/calculators/recipe-serving-adjuster` | Original servings, Target servings, Original cook time (min), Ingredients | Scale factor, Target servings, Cooking time, Scaled ingredients |
| Ingredient Substitution Reference | `/calculators/ingredient-substitution-reference` | Ingredient, Why, Amount, Unit | Options, Ingredient covered, Substitutions, Safety note |
| Kitchen Timer | `/calculators/kitchen-timer` | Timers | Timers, Next alert, Total kitchen time, Timers |
| Cooking Schedule Planner | `/calculators/cooking-schedule-planner` | Serve at, Dishes | Start first at, Kitchen window, Start times |
| Grocery Quantity Planner | `/calculators/grocery-quantity-planner` | Meals, Ingredient demands | Total servings, Ingredient lines, Grocery quantities |
| Meal Cost Calculator | `/calculators/meal-cost-calculator` | Servings, Ingredients, Currency | Total cost, Per serving, Ingredient costs |
| Pantry Inventory Tracker | `/calculators/pantry-inventory-tracker` | Items, Low-stock threshold, Today | Items, Low stock, Expired, Low stock, Expired |
| Food Expiry Tracker | `/calculators/food-expiry-tracker` | Today, Food, Use-soon window (days) | Expired, Use soon, Fresh, Expired, Use soon, Safety note |

## Family (10)

| Calculator | Route | Inputs | Outputs |
| --- | --- | --- | --- |
| Family Schedule Planner | `/calculators/family-schedule-planner` | Week starts, Events | Events, Conflicts, Conflicts, Busy per member |
| Family Chore Assignment Tool | `/calculators/family-chore-assignment-tool` | Members, Chores | Total minutes, Balanced, Assignments, Needs an adult |
| Gift Idea Organizer | `/calculators/gift-idea-organizer` | People, Ideas, Currency | Total planned, Total budget, Per person |
| Gift Budget Planner | `/calculators/gift-budget-planner` | Total gift budget, People, Currency | Allocated, Spent, Remaining budget, Per person |
| Party Planner | `/calculators/party-planner` | Guests, Hours, Budget, Food style, Date, Currency | Drinks, Ice, Main portions, Side portions, Dessert portions, Cost per guest, Shopping estimate |
| Wedding Planning Checklist | `/calculators/wedding-planning-checklist` | Wedding date, Today | Months left, Tasks, Overdue, Next task, Checklist |
| Wedding Budget Planner | `/calculators/wedding-budget-planner` | Total budget, Guests, Actual spending, Currency | Actual total, Remaining, Per guest, Over budget, Recommended split |
| Group Expense Organizer | `/calculators/group-expense-organizer` | Participants, Expenses, Currency | Total spent, Transfers needed, Balances, Settle up |
| Group Availability Planner | `/calculators/group-availability-planner` | Candidate dates, Members | Candidate dates, Dates everyone can make, Best dates, Free per member |
| Secret Santa Assignment Tool | `/calculators/secret-santa-assignment-tool` | Participants, Seed | Participants, Shuffle attempts, Valid assignment, Pairs |

## Decisions (5)

| Calculator | Route | Inputs | Outputs |
| --- | --- | --- | --- |
| Weighted Decision Matrix | `/calculators/weighted-decision-matrix` | Criteria, Options | Top ranked, Options, Total weight, Ranking changes with equal weights, Ranking, Equal-weight order |
| Pros and Cons Analyzer | `/calculators/pros-cons-analyzer` | Decision, Pros, Cons | Pro score, Con score, Net score, Balance toward pros, Verdict, Strongest pro, Strongest con |
| Random Activity Picker | `/calculators/random-activity-picker` | Activities, How many to pick, Seed | Activities, Picked, Note |
| Priority Ranking Tool | `/calculators/priority-ranking-tool` | Items | Top priority, Top three, Full ranking |
| Choice Comparison Tool | `/calculators/choice-comparison-tool` | Choices, Head-to-head results | Leader, Tied at the top, Ranking |

## Digital (5)

| Calculator | Route | Inputs | Outputs |
| --- | --- | --- | --- |
| Bookmark Organizer | `/calculators/bookmark-organizer` | Bookmarks, Category filter (optional) | Valid bookmarks, Invalid links, Duplicate URLs, Domains, By category |
| Reading List Tracker | `/calculators/reading-list-tracker` | Books | Books, Finished, Pages read, Pages left, Next to read, Progress by book |
| Movie and TV Watchlist | `/calculators/movie-tv-watchlist` | Watchlist | Titles, Watching, Finished, Average rating, Top rated, Series progress |
| Personal Collection Tracker | `/calculators/personal-collection-tracker` | Items | Items, Total value, Most valuable, Value by category, Duplicate names |
| Digital File Organization Planner | `/calculators/digital-file-organization-planner` | Files, Folder scheme, Today, Large file threshold, Old file threshold | Files, Total size, Suggested folders, Cleanup candidates, Plan |

## Mathematics (174)

| Calculator | Route | Inputs | Outputs |
| --- | --- | --- | --- |
| Basic calculator | `/calculators/basic` | Expression | Result, Rounded value |
| Scientific calculator | `/calculators/scientific` | Expression, Angle mode | Result, Rounded value, Functions used |
| Fraction calculator | `/calculators/fractions` | First numerator, First denominator, Operation, Second numerator, Second denominator | Result numerator, Result denominator, Decimal value, Simplified fraction, Mixed number |
| Mixed number calculator | `/calculators/mixed-numbers` | First whole number, First numerator, First denominator, Operation, Second whole number, Second numerator, Second denominator | Result numerator, Result denominator, Decimal value, Simplified fraction, Mixed number |
| Decimal calculator | `/calculators/decimals` | First decimal, Operation, Second decimal | Result, Exact decimal, Note |
| Ratio calculator | `/calculators/ratio` | First term, Second term | Simplified ratio, Decimal value, Greatest common divisor |
| Proportion calculator | `/calculators/proportion` | a, b, c | x, Proportion |
| Average calculator | `/calculators/average` | Numbers | Mean, Median, Mode, Count, Sum |
| Greatest common divisor calculator | `/calculators/gcd` | Numbers | GCD, Numbers |
| Least common multiple calculator | `/calculators/lcm` | Numbers | LCM, Numbers |
| Prime number checker | `/calculators/prime-checker` | Whole number | Prime?, Explanation, Largest divisor tested |
| Prime factorization calculator | `/calculators/prime-factorization` | Whole number | Factorization, Prime factors, Distinct primes, Prime? |
| Factor calculator | `/calculators/factors` | Whole number | Divisors, Number of divisors, Sum of divisors, Sum of proper divisors, Classification |
| Multiples calculator | `/calculators/multiples` | Number, How many multiples | Multiples, List |
| Exponent calculator | `/calculators/exponent` | Base, Exponent | Result, Reciprocal of result, Note |
| Square root calculator | `/calculators/square-root` | Number | Square root, Perfect square?, Simplified radical |
| Cube root calculator | `/calculators/cube-root` | Number | Cube root, Perfect cube? |
| Nth root calculator | `/calculators/nth-root` | Number, Root index | Root, Perfect power?, Note |
| Logarithm calculator | `/calculators/logarithm` | Value, Base | Logarithm, Natural log of value, Note |
| Natural logarithm calculator | `/calculators/natural-logarithm` | Value | ln(x), log₁₀(x), log₂(x) |
| Absolute value calculator | `/calculators/absolute-value` | Number | Absolute value, Sign of input |
| Modulo calculator | `/calculators/modulo` | Dividend, Divisor | Remainder, Truncated quotient, Non-negative modulo |
| Rounding calculator | `/calculators/rounding` | Number, Decimal places, Rounding mode | Rounded, Nearest integer, Difference from input |
| Significant figures calculator | `/calculators/significant-figures` | Number as written, Round to significant figures | Significant figures, Rounded value, Scientific notation |
| Linear Equation Solver | `/calculators/linear-equation-solver` | Coefficient a, Constant b, Right-hand side c | Solution x, Equation, Left side at the solution |
| Quadratic Equation Solver | `/calculators/quadratic-equation-solver` | Coefficient a, Coefficient b, Constant c | Real roots, Discriminant, Root type, Vertex x, Vertex y |
| Cubic Equation Solver | `/calculators/cubic-equation-solver` | Coefficient a, Coefficient b, Coefficient c, Constant d | Real roots, Real root count, Roots and multiplicity, Sum of all roots, Product of all roots |
| Quartic Equation Solver | `/calculators/quartic-equation-solver` | Coefficient a, Coefficient b, Coefficient c, Coefficient d, Constant e | Real roots, Real root count, Roots and multiplicity, Sum of all roots, Product of all roots |
| Polynomial Addition Calculator | `/calculators/polynomial-addition` | First polynomial, Second polynomial | Sum, Degree (−1 if zero), Coefficients (highest power first), Non-zero terms |
| Polynomial Subtraction Calculator | `/calculators/polynomial-subtraction` | First polynomial (minuend), Second polynomial (subtrahend) | Difference, Degree (−1 if zero), Coefficients (highest power first), Non-zero terms |
| Polynomial Multiplication Calculator | `/calculators/polynomial-multiplication` | First polynomial, Second polynomial | Product, Degree (−1 if zero), Coefficients (highest power first), Non-zero terms |
| Polynomial Division Calculator | `/calculators/polynomial-division` | Dividend, Divisor | Quotient, Remainder, Quotient degree, Division identity |
| Polynomial Evaluation Calculator | `/calculators/polynomial-evaluation` | Polynomial, Value of x | p(x), Degree, Polynomial |
| Polynomial Factorization Calculator | `/calculators/polynomial-factorization` | Polynomial | Factorization, Real roots, Degree, Leading coefficient, Note |
| Simplify Algebraic Expressions | `/calculators/simplify-algebraic-expressions` | Expression | Simplified expression, Degree (−1 if zero), Non-zero terms, Coefficients (highest power first), Leading coefficient |
| Expand Algebraic Expressions | `/calculators/expand-algebraic-expressions` | Expression | Expanded expression, Degree (−1 if zero), Non-zero terms, Coefficients (highest power first), Leading coefficient |
| Two-Variable Equation System Solver | `/calculators/two-variable-equation-system-solver` | Augmented equations | x, y, Determinant, Classification, Solution |
| Three-Variable Equation System Solver | `/calculators/three-variable-equation-system-solver` | Augmented equations | x, y, z, Determinant, Solution |
| Linear Inequality Solver | `/calculators/linear-inequality-solver` | Coefficient a, Constant b, Relation, Right-hand side c | Boundary, Solution, Interval notation |
| Quadratic Inequality Solver | `/calculators/quadratic-inequality-solver` | Coefficient a, Coefficient b, Constant c, Relation | Solution, Interval notation, Real roots, Discriminant |
| Absolute Value Equation Solver | `/calculators/absolute-value-equation-solver` | Coefficient a, Constant b, Right-hand side c | Solutions, Solution count, Solution text |
| Exponential Equation Solver | `/calculators/exponential-equation-solver` | Coefficient a, Base b, Right-hand side c | Solution x, Equation, Logarithmic form |
| Logarithmic Equation Solver | `/calculators/logarithmic-equation-solver` | Base b, Right-hand side c | Solution x, Equation, log_b(x) |
| Arithmetic Sequence Calculator | `/calculators/arithmetic-sequence` | First term a₁, Common difference d, Term index n | nth term, Formula, First terms, Common difference |
| Geometric Sequence Calculator | `/calculators/geometric-sequence` | First term a₁, Common ratio r, Term index n | nth term, Formula, First terms, Common ratio |
| Arithmetic Series Calculator | `/calculators/arithmetic-series` | First term a₁, Common difference d, Number of terms n | Sum Sₙ, Last term, Average term |
| Geometric Series Calculator | `/calculators/geometric-series` | First term a₁, Common ratio r, Number of terms n | Sum Sₙ, Last term, Infinite series |
| Fibonacci Sequence Calculator | `/calculators/fibonacci-sequence` | Term index n | F(n), F(n − 1), F(n) / F(n − 1), First terms |
| Binomial Expansion Calculator | `/calculators/binomial-expansion` | Coefficient of x (a), Constant term (b), Exponent n | Expansion, Coefficients (highest power first), Non-zero terms, Largest coefficient |
| Completing the Square Calculator | `/calculators/completing-the-square` | Coefficient a, Coefficient b, Constant c | Vertex form, h, k, Vertex, Discriminant |
| Slope-Intercept Form Calculator | `/calculators/slope-intercept-form` | x₁, y₁, x₂, y₂ | Slope m, y-intercept b, Slope-intercept form, Standard form |
| Point-Slope Form Calculator | `/calculators/point-slope-form` | x₁, y₁, Slope m | Point-slope form, Slope-intercept form, Slope, y-intercept |
| Function Evaluation Calculator | `/calculators/function-evaluation` | Function f(x), Value of x | f(x), Rounded value, Functions used, Variables used |
| Function Composition Calculator | `/calculators/function-composition` | Outer function f(x), Inner function g(x), Value of x | g(x), f(g(x)), Steps |
| Circle Area Calculator | `/calculators/circle-area` | Radius (m) | Area, Circumference, Diameter |
| Circle Circumference Calculator | `/calculators/circle-circumference` | Radius (m) | Circumference, Diameter, Area |
| Circle Sector Calculator | `/calculators/circle-sector` | Radius (m), Central angle (°) | Arc length, Sector area, Chord length, Sector perimeter |
| Circle Segment Calculator | `/calculators/circle-segment` | Radius (m), Central angle (°) | Chord length, Sagitta (height), Arc length, Segment area |
| Arc Length Calculator | `/calculators/arc-length` | Radius (m), Central angle (°) | Arc length, Chord length, Sector area |
| Annulus Area Calculator | `/calculators/annulus-area` | Outer radius (m), Inner radius (m) | Area, Ring width, Outer circumference, Inner circumference |
| Ellipse Area Calculator | `/calculators/ellipse-area` | Semi-major axis (m), Semi-minor axis (m) | Area, Eccentricity, Major axis, Minor axis |
| Ellipse Perimeter Calculator | `/calculators/ellipse-perimeter` | Semi-major axis (m), Semi-minor axis (m) | Perimeter (approximate), Ramanujan parameter h, Note |
| Triangle Area Calculator | `/calculators/triangle-area` | Side a (m), Side b (m), Side c (m) | Area, Perimeter, Semi-perimeter, Classification |
| Triangle Perimeter Calculator | `/calculators/triangle-perimeter` | Side a (m), Side b (m), Side c (m) | Perimeter, Semi-perimeter, Area |
| Right Triangle Calculator | `/calculators/right-triangle` | Solve from, Leg a (m), Leg b (m), Hypotenuse c (m), Acute angle α (°) | Leg a, Leg b, Hypotenuse c, Area, Perimeter |
| Equilateral Triangle Calculator | `/calculators/equilateral-triangle` | Side (m) | Area, Height, Perimeter, Inradius, Circumradius |
| Isosceles Triangle Calculator | `/calculators/isosceles-triangle` | Equal side (m), Base (m) | Area, Height, Perimeter, Apex angle, Base angle |
| Scalene Triangle Calculator | `/calculators/scalene-triangle` | Side a (m), Side b (m), Side c (m) | Area, Perimeter, Angle A (opposite a), Angle B (opposite b), Angle C (opposite c) |
| Heron's Formula Calculator | `/calculators/herons-formula` | Side a (m), Side b (m), Side c (m) | Area, Semi-perimeter, Inradius, Substituted formula |
| Pythagorean Theorem Calculator | `/calculators/pythagorean-theorem` | Leg a (m), Leg b (m) | Hypotenuse, Area, Perimeter |
| Rectangle Area Calculator | `/calculators/rectangle-area` | Length (m), Width (m) | Area, Perimeter, Diagonal |
| Rectangle Perimeter Calculator | `/calculators/rectangle-perimeter` | Length (m), Width (m) | Perimeter, Area, Diagonal |
| Square Area Calculator | `/calculators/square-area` | Side (m) | Area, Perimeter, Diagonal |
| Square Diagonal Calculator | `/calculators/square-diagonal` | Side (m) | Diagonal, Area, Perimeter |
| Parallelogram Area Calculator | `/calculators/parallelogram-area` | Base (m), Height (m), Adjacent side (m) | Area, Perimeter, Angle between base and side |
| Rhombus Area Calculator | `/calculators/rhombus-area` | Diagonal 1 (m), Diagonal 2 (m) | Area, Side, Perimeter |
| Trapezoid Area Calculator | `/calculators/trapezoid-area` | Parallel base 1 (m), Parallel base 2 (m), Height (m) | Area, Median, Note |
| Kite Area Calculator | `/calculators/kite-area` | Diagonal 1 (m), Diagonal 2 (m) | Area, Note |
| Regular Polygon Calculator | `/calculators/regular-polygon` | Number of sides, Side length (m) | Area, Perimeter, Apothem, Circumradius |
| Polygon Interior Angle Calculator | `/calculators/polygon-interior-angle` | Number of sides | Interior angle, Exterior angle, Sum of interior angles, Diagonals |
| Cube Volume Calculator | `/calculators/cube-volume` | Side (m) | Volume, Surface area, Space diagonal |
| Cube Surface Area Calculator | `/calculators/cube-surface-area` | Side (m) | Surface area, Volume, Face diagonal |
| Rectangular Prism Calculator | `/calculators/rectangular-prism` | Length (m), Width (m), Height (m) | Volume, Surface area, Lateral area, Space diagonal |
| Sphere Volume Calculator | `/calculators/sphere-volume` | Radius (m) | Volume, Surface area, Diameter |
| Sphere Surface Area Calculator | `/calculators/sphere-surface-area` | Radius (m) | Surface area, Volume, Diameter |
| Hemisphere Calculator | `/calculators/hemisphere` | Radius (m) | Curved surface, Total surface, Volume |
| Cylinder Volume Calculator | `/calculators/cylinder-volume` | Radius (m), Height (m) | Volume, Lateral surface, Base area |
| Cylinder Surface Area Calculator | `/calculators/cylinder-surface-area` | Radius (m), Height (m) | Total surface, Lateral surface, Volume |
| Cone Volume Calculator | `/calculators/cone-volume` | Radius (m), Height (m) | Volume, Slant height, Base area |
| Cone Surface Area Calculator | `/calculators/cone-surface-area` | Radius (m), Height (m) | Total surface, Lateral surface, Volume |
| Pyramid Volume Calculator | `/calculators/pyramid-volume` | Base side (m), Height (m) | Volume, Slant height, Lateral surface, Total surface |
| Frustum Volume Calculator | `/calculators/frustum-volume` | Bottom radius (m), Top radius (m), Height (m) | Volume, Slant height, Lateral surface, Total surface |
| Torus Volume Calculator | `/calculators/torus-volume` | Major radius R (m), Minor radius r (m) | Volume, Surface area |
| Capsule Volume Calculator | `/calculators/capsule-volume` | Radius (m), Cylinder height (m) | Volume, Surface area, Total length |
| Sine calculator | `/calculators/sine` | Angle, Angle mode | Sine, Angle in radians |
| Cosine calculator | `/calculators/cosine` | Angle, Angle mode | Cosine, Angle in radians |
| Tangent calculator | `/calculators/tangent` | Angle, Angle mode | Tangent, Angle in radians |
| Inverse sine calculator | `/calculators/inverse-sine` | Sine value | Angle (degrees), Angle (radians) |
| Inverse cosine calculator | `/calculators/inverse-cosine` | Cosine value | Angle (degrees), Angle (radians) |
| Inverse tangent calculator | `/calculators/inverse-tangent` | Tangent value | Angle (degrees), Angle (radians) |
| Secant calculator | `/calculators/secant` | Angle, Angle mode | Secant, Angle in radians |
| Cosecant calculator | `/calculators/cosecant` | Angle, Angle mode | Cosecant, Angle in radians |
| Cotangent calculator | `/calculators/cotangent` | Angle, Angle mode | Cotangent, Angle in radians |
| Degree to radian calculator | `/calculators/degree-to-radian` | Degrees (°) | Radians, Revolutions |
| Radian to degree calculator | `/calculators/radian-to-degree` | Radians (rad) | Degrees, Revolutions |
| Law of sines calculator | `/calculators/law-of-sines` | Side a (opposite angle A), Angle A (°), Side b | Angle B (°), Angle C (°), Side c, Possible triangles, Ambiguous case |
| Law of cosines calculator | `/calculators/law-of-cosines` | Known data, Side a, Side b, Side c (SSS mode), Included angle C (°, SAS mode) | Side c, Angle A (°), Angle B (°), Angle C (°), Area |
| Distance between two points calculator | `/calculators/distance-between-two-points` | x₁, y₁, x₂, y₂ | Distance, Horizontal difference, Vertical difference |
| Midpoint calculator | `/calculators/midpoint` | x₁, y₁, x₂, y₂ | Midpoint x, Midpoint y |
| Line slope calculator | `/calculators/line-slope` | x₁, y₁, x₂, y₂ | Slope, Inclination (degrees), y-intercept |
| Line intersection calculator | `/calculators/line-intersection` | Line 1: a₁, Line 1: b₁, Line 1: c₁, Line 2: a₂, Line 2: b₂, Line 2: c₂ | Intersection x, Intersection y |
| Point-to-line distance calculator | `/calculators/point-to-line-distance` | Line a, Line b, Line c, Point x₀, Point y₀ | Distance, Closest point x, Closest point y |
| Cartesian to polar calculator | `/calculators/cartesian-to-polar` | x, y | Radius r, Angle (radians), Angle (degrees) |
| Polar to Cartesian calculator | `/calculators/polar-to-cartesian` | Radius r, Angle θ, Angle mode | x, y |
| Derivative calculator | `/calculators/derivative` | Function f(x), Evaluate at x | Derivative f′(x), Value at the point |
| Second derivative calculator | `/calculators/second-derivative` | Function f(x), Evaluate at x | Second derivative f″(x), Value at the point, Concavity at the point |
| Partial derivative calculator | `/calculators/partial-derivative` | Function f(x, y, z), Differentiate with respect to, Point x, Point y, Point z | Partial derivative, Value at the point |
| Indefinite integral calculator | `/calculators/indefinite-integral` | Integrand f(x) | Antiderivative F(x), Note |
| Definite integral calculator | `/calculators/definite-integral` | Integrand f(x), Lower bound a, Upper bound b | Integral, Estimated error |
| Numerical integration calculator | `/calculators/numerical-integration` | Integrand f(x), Lower bound a, Upper bound b, Extrapolation levels | Integral, Estimated error, Levels used |
| Limit calculator | `/calculators/limit` | Function f(x), Approach x = a | Two-sided limit, Left limit, Right limit, Two-sided limit exists? |
| Taylor series calculator | `/calculators/taylor-series` | Function f(x), Center a, Order n | Coefficients c₀…cₙ, Series |
| Maclaurin series calculator | `/calculators/maclaurin-series` | Function f(x), Order n | Coefficients c₀…cₙ, Series |
| Gradient calculator | `/calculators/gradient` | Function f(x, y, z), Point x, Point y, Point z | ∂f/∂x, ∂f/∂y, ∂f/∂z, Magnitude \|∇f\| |
| Divergence calculator | `/calculators/divergence` | Fₓ(x, y, z), F_y(x, y, z), F_z(x, y, z), Point x, Point y, Point z | Divergence ∇·F, ∂Fₓ/∂x, ∂F_y/∂y, ∂F_z/∂z |
| Curl calculator | `/calculators/curl` | Fₓ(x, y, z), F_y(x, y, z), F_z(x, y, z), Point x, Point y, Point z | Curl x, Curl y, Curl z, Magnitude \|∇×F\| |
| Tangent line calculator | `/calculators/tangent-line` | Function f(x), Point a | Tangent slope, y-intercept, Tangent line |
| Normal line calculator | `/calculators/normal-line` | Function f(x), Point a | Tangent slope, Normal slope, Normal line |
| Critical point calculator | `/calculators/critical-point` | Function f(x), Range start a, Range end b | Critical points, Count, Classification |
| Local extrema calculator | `/calculators/local-extrema` | Function f(x), Range start a, Range end b | Local minima (x), Local maxima (x), Summary |
| Inflection point calculator | `/calculators/inflection-point` | Function f(x), Range start a, Range end b | Inflection points (x), Count, Summary |
| Newton–Raphson calculator | `/calculators/newton-raphson` | Function f(x), Initial guess x₀, Tolerance, Maximum iterations | Approximate root, Iterations, Converged?, f(root), Status |
| Bisection method calculator | `/calculators/bisection-method` | Function f(x), Interval start a, Interval end b, Tolerance, Maximum iterations | Approximate root, Iterations, Converged?, f(root), Status |
| Secant method calculator | `/calculators/secant-method` | Function f(x), First point x₀, Second point x₁, Tolerance, Maximum iterations | Approximate root, Iterations, Converged?, f(root), Status |
| Trapezoidal rule calculator | `/calculators/trapezoidal-rule` | Integrand f(x), Lower bound a, Upper bound b, Intervals n | Approximation, Interval width h, Intervals, Estimated error |
| Simpson's rule calculator | `/calculators/simpson-rule` | Integrand f(x), Lower bound a, Upper bound b, Even intervals n | Approximation, Interval width h, Intervals, Estimated error |
| Linear interpolation calculator | `/calculators/linear-interpolation` | x₁, y₁, x₂, y₂, Target x | Interpolated y, Slope, Note |
| Polynomial interpolation calculator | `/calculators/polynomial-interpolation` | Points (x, y per line), Evaluate at x | p(target), Polynomial degree, Divided-difference coefficients |
| Euler's method calculator | `/calculators/eulers-method` | dy/dx = f(x, y), Initial x₀, Initial y₀, Step size h, Target x | Approximate y, Steps, Final x, Note |
| Matrix Addition Calculator | `/calculators/matrix-addition` | Matrix A, Matrix B | A + B, Dimensions |
| Matrix Subtraction Calculator | `/calculators/matrix-subtraction` | Matrix A, Matrix B | A − B, Dimensions |
| Matrix Multiplication Calculator | `/calculators/matrix-multiplication` | Matrix A, Matrix B | A · B, Dimensions |
| Matrix Transpose Calculator | `/calculators/matrix-transpose` | Matrix | Transpose Aᵀ, Dimensions |
| Matrix Determinant Calculator | `/calculators/matrix-determinant` | Matrix | Determinant, Singular?, Note |
| Matrix Inverse Calculator | `/calculators/matrix-inverse` | Matrix | Inverse A⁻¹, Determinant, Note |
| Matrix Rank Calculator | `/calculators/matrix-rank` | Matrix | Rank, Pivot columns, Note |
| Matrix Trace Calculator | `/calculators/matrix-trace` | Matrix | Trace, Main diagonal, Dimensions |
| Eigenvalue Calculator | `/calculators/eigenvalue` | Matrix (1 × 1 to 3 × 3) | Eigenvalues (real parts), Classification, Note |
| Eigenvector Calculator | `/calculators/eigenvector` | Matrix (1 × 1 to 3 × 3) | Eigenvectors, Real eigenvalues, Note |
| Gaussian Elimination Calculator | `/calculators/gaussian-elimination` | Augmented system | Row echelon form, Solution, Classification, Rank |
| Reduced Row Echelon Form Calculator | `/calculators/reduced-row-echelon-form` | Matrix | RREF, Rank, Pivot columns |
| LU Decomposition Calculator | `/calculators/lu-decomposition` | Matrix | L (lower triangular), U (upper triangular), Permutation, Determinant |
| Vector Addition Calculator | `/calculators/vector-addition` | Vector a, Vector b | a + b, Dimension |
| Vector Subtraction Calculator | `/calculators/vector-subtraction` | Vector a, Vector b | a − b, Dimension |
| Vector Magnitude Calculator | `/calculators/vector-magnitude` | Vector | Magnitude \|v\|, Squared length, Manhattan length, Dimension |
| Vector Dot Product Calculator | `/calculators/vector-dot-product` | Vector a, Vector b | a · b, Dimension, Orthogonal? |
| Vector Cross Product Calculator | `/calculators/vector-cross-product` | Vector a (3D), Vector b (3D) | a × b, Magnitude, Perpendicular to both? |
| Angle Between Vectors Calculator | `/calculators/angle-between-vectors` | Vector a, Vector b | Angle (degrees), Angle (radians), Cosine of angle |
| Vector Projection Calculator | `/calculators/vector-projection` | Vector a, Direction vector b | Projection of a onto b, Scalar component, Perpendicular component |
| GPA Calculator | `/calculators/gpa` | Courses (grade, credits) | GPA, Total credits, Courses, Scale used |
| CGPA Calculator | `/calculators/cgpa` | Semesters (GPA, credits) | CGPA, Total credits, Semesters, Scale note |
| Weighted Grade Calculator | `/calculators/weighted-grade` | Scores (score, weight) | Weighted average, Letter grade, Total weight, Entries |
| Final Exam Grade Calculator | `/calculators/final-exam-grade` | Current grade (%), Target course grade (%), Final exam weight (%) | Required final score, Reachable with 100% or less, Summary |
| Required Exam Score Calculator | `/calculators/required-exam-score` | Current overall grade (%), Exam weight (%), Target overall grade (%) | Required exam score, Maximum possible overall grade, Overall points still needed, Reachable with 100% or less |
| Grade Percentage Calculator | `/calculators/grade-percentage` | Points earned, Points possible | Percentage, Letter grade, Score |
| Marks-to-Percentage Calculator | `/calculators/marks-to-percentage` | Marks obtained, Total marks | Percentage, Marks lost, Generic band |
| Percentage-to-Marks Calculator | `/calculators/percentage-to-marks` | Percentage (%), Total marks | Marks, Rounded marks, Remaining marks |
| Attendance Percentage Calculator | `/calculators/attendance-percentage` | Classes attended, Classes held, Target attendance (%) | Attendance, Classes missed, Classes you can still miss |
| Required Attendance Calculator | `/calculators/required-attendance` | Classes attended, Classes held, Target attendance (%), Remaining classes | Remaining classes you must attend, Remaining classes you can miss, Target achievable, Best possible attendance |
| Study Time Calculator | `/calculators/study-time` | Topics or chapters, Minutes per topic, Difficulty, Break minutes per study hour | Study time, Break time, Total time, Total time |
| Scale Factor Calculator | `/calculators/scale-factor` | Original dimension (any unit), New dimension (same unit) | Scale factor (new : original), Reverse factor, Area factor (k²), Volume factor (k³) |
| Map Scale Calculator | `/calculators/map-scale` | Map distance (cm), Map scale (1 : N), Real distance (km) | Real distance for the map distance, Real distance for the map distance, Map distance for the real distance, Map centimeters per real kilometer |
| Image Aspect Ratio Calculator | `/calculators/image-aspect-ratio` | Width (px), Height (px) | Simplified ratio, Decimal ratio (width ÷ height), Common preset, Orientation, Megapixels |
| Screen Size and Dimensions Calculator | `/calculators/screen-size` | Diagonal (inches), Aspect ratio, Custom ratio width, Custom ratio height | Width, Height, Width, Height, Screen area |

## Statistics (36)

| Calculator | Route | Inputs | Outputs |
| --- | --- | --- | --- |
| Weighted average calculator | `/calculators/weighted-average` | Value, weight pairs | Weighted average, Total weight, Pairs |
| Mean Calculator | `/calculators/mean` | Values | Mean, Sum, Count, Median |
| Median Calculator | `/calculators/median` | Values | Median, Sorted values, Count |
| Mode Calculator | `/calculators/mode` | Values | Mode, Modal values, Highest frequency, Count |
| Range Calculator | `/calculators/range` | Values | Range, Minimum, Maximum, Count |
| Variance Calculator | `/calculators/variance` | Values | Sample variance (n − 1), Population variance (n), Sample standard deviation, Population standard deviation, Mean |
| Standard Deviation Calculator | `/calculators/standard-deviation` | Values | Sample standard deviation (n − 1), Population standard deviation (n), Sample variance, Population variance, Mean |
| Population Standard Deviation Calculator | `/calculators/population-standard-deviation` | Values | Population standard deviation (σ), Population variance (σ²), Population mean (μ), Population size (N) |
| Sample Standard Deviation Calculator | `/calculators/sample-standard-deviation` | Values | Sample standard deviation (s), Sample variance (s²), Sample mean (x̄), Sample size (n) |
| Quartile Calculator | `/calculators/quartile` | Values | First quartile (Q1), Second quartile (Q2, median), Third quartile (Q3), Interquartile range (IQR), Count |
| Interquartile Range Calculator | `/calculators/interquartile-range` | Values | Interquartile range (IQR), First quartile (Q1), Third quartile (Q3), Count |
| Percentile Calculator | `/calculators/percentile` | Values, Percentile (%) | Value at percentile, Percentile, Count |
| Z-Score Calculator | `/calculators/z-score` | Value (x), Mean (μ), Standard deviation (σ) | Z-score, Probability below (Φ(z)), Percentile |
| Standard Error Calculator | `/calculators/standard-error` | Values | Standard error of the mean, Sample standard deviation, Mean, Sample size |
| Coefficient of Variation Calculator | `/calculators/coefficient-of-variation` | Values | Coefficient of variation, Sample standard deviation, Mean |
| Geometric Mean Calculator | `/calculators/geometric-mean` | Values | Geometric mean, Arithmetic mean, Count |
| Harmonic Mean Calculator | `/calculators/harmonic-mean` | Values | Harmonic mean, Arithmetic mean, Count |
| Root Mean Square Calculator | `/calculators/root-mean-square` | Values | Root mean square, Arithmetic mean, Count |
| Pearson Correlation Calculator | `/calculators/pearson-correlation` | X values, Y values | Pearson correlation (r), Sample covariance, Pairs |
| Spearman Correlation Calculator | `/calculators/spearman-correlation` | X values, Y values | Spearman correlation (ρ), Pairs |
| Linear Regression Calculator | `/calculators/linear-regression` | X values, Y values | Slope (m), Intercept (b), Equation, R², Pairs |
| R-Squared Calculator | `/calculators/r-squared` | Observed values, Predicted values | R², Residual sum of squares, Total sum of squares, Pairs |
| Covariance Calculator | `/calculators/covariance` | X values, Y values | Sample covariance (n − 1), Population covariance (n), Pairs |
| Permutation Calculator | `/calculators/permutation` | Total items (n), Items chosen (r) | Permutations P(n, r), Calculation |
| Combination Calculator | `/calculators/combination` | Total items (n), Items chosen (r) | Combinations C(n, r), Calculation |
| Factorial Calculator | `/calculators/factorial` | Whole number (n) | n!, Scientific notation, Digits |
| Basic Probability Calculator | `/calculators/basic-probability` | Favorable outcomes, Total outcomes | Probability P(A), Probability, Complement P(not A) |
| Conditional Probability Calculator | `/calculators/conditional-probability` | P(A and B), P(B) | P(A\|B), P(not A\|B) |
| Bayes' Theorem Calculator | `/calculators/bayes-theorem` | Prior P(A), P(B\|A), P(B\|not A) | Posterior P(A\|B), P(B), P(not A\|B) |
| Binomial Distribution Calculator | `/calculators/binomial-distribution` | Trials (n), Successes (k), Success probability (p) | P(X = k), P(X ≤ k), Mean, Standard deviation |
| Normal Distribution Calculator | `/calculators/normal-distribution` | Mean (μ), Standard deviation (σ), Value (x), Between: lower bound, Between: upper bound | PDF at x, P(X ≤ x), P(lower ≤ X ≤ upper), Z-score of x |
| Poisson Distribution Calculator | `/calculators/poisson-distribution` | Average rate (λ), Events (k) | P(X = k), P(X ≤ k), Mean, Standard deviation |
| Exponential Distribution Calculator | `/calculators/exponential-distribution` | Rate (λ), Value (x) | PDF at x, P(X ≤ x), P(X > x), Mean, Standard deviation |
| Confidence Interval Calculator | `/calculators/confidence-interval` | Sample mean (x̄), Sample standard deviation (s), Sample size (n), Confidence level (%) | Lower bound, Upper bound, Margin of error, Standard error, t critical value |
| Sample Size Calculator | `/calculators/sample-size` | Margin of error (E), Confidence level (%), Estimated proportion (p) | Required sample size, Conservative size (p = 0.5), z critical value |
| Chi-Square Test Calculator | `/calculators/chi-square-test` | Observed counts, Expected counts | Chi-square statistic (χ²), Degrees of freedom, P-value |

## Science (65)

| Calculator | Route | Inputs | Outputs |
| --- | --- | --- | --- |
| Speed Calculator | `/calculators/speed` | Distance (m), Time (s) | Speed, Speed, Speed |
| Velocity Calculator | `/calculators/velocity` | Initial position (m), Final position (m), Time (s) | Displacement, Average velocity, Average velocity |
| Acceleration Calculator | `/calculators/acceleration` | Initial velocity u (m/s), Final velocity v (m/s), Time t (s) | Acceleration, Change in velocity, Acceleration in standard gravities |
| Distance-Time Calculator | `/calculators/distance-time` | Distance (m), Speed (m/s) | Time, Time, Time |
| Uniform Motion Calculator | `/calculators/uniform-motion` | Initial position x₀ (m), Velocity v (m/s), Time t (s) | Final position, Displacement |
| Uniformly Accelerated Motion Calculator | `/calculators/uniformly-accelerated-motion` | Initial velocity u (m/s), Acceleration a (m/s²), Time t (s) | Final velocity, Displacement, Average velocity |
| Free Fall Calculator | `/calculators/free-fall` | Known quantity, Drop height (m), Fall time (s) | Fall time, Drop height, Impact speed, Impact speed |
| Projectile Motion Calculator | `/calculators/projectile-motion` | Initial speed v₀ (m/s), Launch angle θ (°), Initial height h₀ (m) | Horizontal range, Maximum height, Flight time, Final speed |
| Force Calculator | `/calculators/force` | Mass (kg), Acceleration (m/s²) | Net force, Acceleration in standard gravities |
| Newton's Second Law Calculator | `/calculators/newtons-second-law` | Solve for, Mass m (kg), Acceleration a (m/s²), Net force F (N) | Net force, Mass, Acceleration |
| Weight Force Calculator | `/calculators/weight-force` | Mass (kg) | Weight, Weight, Weight |
| Momentum Calculator | `/calculators/momentum` | Mass (kg), Velocity (m/s) | Momentum, Momentum magnitude, Kinetic energy |
| Impulse Calculator | `/calculators/impulse` | Average force (N), Contact time (s), Mass (kg) | Impulse, Momentum change, Velocity change |
| Kinetic Energy Calculator | `/calculators/kinetic-energy` | Mass (kg), Speed (m/s) | Kinetic energy, Momentum |
| Gravitational Potential Energy Calculator | `/calculators/gravitational-potential-energy` | Mass (kg), Height above reference (m) | Potential energy, Weight |
| Mechanical Work Calculator | `/calculators/mechanical-work` | Force (N), Displacement (m), Angle between force and displacement (°) | Work, Force along displacement |
| Mechanical Power Calculator | `/calculators/mechanical-power` | Work (J), Time (s) | Power, Power |
| Mechanical Efficiency Calculator | `/calculators/mechanical-efficiency` | Useful output energy (J), Total input energy (J) | Efficiency, Energy losses, Note |
| Friction Force Calculator | `/calculators/friction-force` | Mass (kg), Coefficient of friction μ, Incline angle θ (°) | Normal force, Friction force, Weight component along incline |
| Centripetal Force Calculator | `/calculators/centripetal-force` | Mass (kg), Tangential speed (m/s), Radius (m) | Centripetal force, Centripetal acceleration |
| Centripetal Acceleration Calculator | `/calculators/centripetal-acceleration` | Tangential speed (m/s), Radius (m) | Centripetal acceleration, Angular velocity |
| Angular Velocity Calculator | `/calculators/angular-velocity` | Angle turned (°), Time (s) | Angular velocity, Rotational speed, Period |
| Angular Acceleration Calculator | `/calculators/angular-acceleration` | Initial angular velocity ω₀ (rad/s), Final angular velocity ω (rad/s), Time (s) | Angular acceleration, Angular displacement, Angular displacement |
| Torque Calculator | `/calculators/torque` | Lever arm r (m), Force F (N), Angle θ (°) | Torque, Tangential force component |
| Moment of Inertia Calculator | `/calculators/moment-of-inertia` | Shape and axis, Mass (kg), Radius or rod length (m) | Moment of inertia, Shape coefficient k, Radius of gyration, Shape formula |
| Rotational Kinetic Energy Calculator | `/calculators/rotational-kinetic-energy` | Moment of inertia (kg·m²), Angular velocity (rad/s) | Rotational kinetic energy, Angular momentum |
| Hooke's Law Calculator | `/calculators/hookes-law` | Spring constant k (N/m), Displacement from equilibrium x (m) | Restoring force magnitude, Elastic potential energy |
| Spring Potential Energy Calculator | `/calculators/spring-potential-energy` | Spring constant k (N/m), Displacement from equilibrium x (m), Attached mass (kg) | Spring potential energy, Release speed |
| Simple Harmonic Motion Calculator | `/calculators/simple-harmonic-motion` | Mass (kg), Spring constant k (N/m), Amplitude A (m) | Angular frequency, Period, Frequency, Maximum speed, Maximum acceleration |
| Pendulum Period Calculator | `/calculators/pendulum-period` | Pendulum length L (m), Gravitational acceleration g (m/s²) | Period, Frequency, Angular frequency |
| Gravitational Force Calculator | `/calculators/gravitational-force` | First mass m₁ (kg), Second mass m₂ (kg), Separation r (m) | Gravitational force, Acceleration of first mass |
| Escape Velocity Calculator | `/calculators/escape-velocity` | Body mass M (kg), Radius r (m) | Escape velocity, Escape velocity |
| Orbital Velocity Calculator | `/calculators/orbital-velocity` | Central body mass M (kg), Orbital radius r from center (m) | Orbital velocity, Orbital velocity, Orbital period, Orbital period |
| Pressure Calculator | `/calculators/pressure` | Force (N), Area (m²) | Pressure, Pressure, Pressure |
| Density Calculator | `/calculators/density` | Mass (kg), Volume (m³) | Density, Density |
| Buoyancy Calculator | `/calculators/buoyancy` | Fluid density (kg/m³), Submerged volume (m³), Object mass (kg) | Buoyant force, Object weight, Net vertical force (upward positive), Behavior |
| Hydrostatic Pressure Calculator | `/calculators/hydrostatic-pressure` | Fluid density (kg/m³), Depth h (m) | Gauge pressure, Absolute pressure, Absolute pressure |
| Fluid Flow Rate Calculator | `/calculators/fluid-flow-rate` | Known quantities, Cross-section area A (m²), Flow velocity v (m/s), Volume V (m³), Time t (s) | Volumetric flow rate, Volumetric flow rate, Volumetric flow rate |
| Bernoulli Equation Calculator | `/calculators/bernoulli-equation` | Upstream pressure p₁ (Pa), Upstream speed v₁ (m/s), Upstream elevation h₁ (m), Downstream speed v₂ (m/s), Downstream elevation h₂ (m), Fluid density ρ (kg/m³) | Downstream pressure p₂, Downstream pressure p₂ |
| Reynolds Number Calculator | `/calculators/reynolds-number` | Fluid, Velocity v (m/s), Pipe diameter or length d (m), Density ρ (kg/m³), Dynamic viscosity μ (Pa·s) | Reynolds number, Flow regime (pipe flow), Kinematic viscosity |
| Molar Mass Calculator | `/calculators/molar-mass` | Chemical formula | Molar mass, Element breakdown, Atoms per formula unit, Distinct elements, Note |
| Molecular Weight Calculator | `/calculators/molecular-weight` | Chemical formula | Molecular weight, Mass of one molecule, Atoms per molecule, Element breakdown |
| Mole Calculator | `/calculators/mole` | Mass (g), Molar mass (g/mol) | Amount, Amount, Entities (molecules), Calculation |
| Mole-to-Mass Calculator | `/calculators/mole-to-mass` | Amount (mol), Molar mass (g/mol) | Mass, Mass, Calculation |
| Mass-to-Mole Calculator | `/calculators/mass-to-mole` | Mass (g), Molar mass (g/mol) | Amount, Amount, Calculation |
| Molarity Calculator | `/calculators/molarity` | Moles of solute (mol), Volume of solution (L) | Molarity, Millimolarity, Calculation |
| Molality Calculator | `/calculators/molality` | Moles of solute (mol), Mass of solvent (kg) | Molality, Calculation |
| Normality Calculator | `/calculators/normality` | Mass of solute (g), Molar mass (g/mol), Equivalents per mole (n-factor), Volume of solution (L) | Equivalents, Normality, Molarity, Calculation |
| Mole Fraction Calculator | `/calculators/mole-fraction` | Amounts (mol) | Mole fractions, Total amount, Largest fraction, Breakdown |
| Solution Dilution Calculator | `/calculators/solution-dilution` | Solve for, Initial concentration C1 (mol/L), Initial volume V1 (mL), Final concentration C2 (mol/L), Final volume V2 (mL) | Result, Solved quantity, Equation |
| Mass Percentage Calculator | `/calculators/mass-percentage` | Mass of solute (g), Mass of solution (g) | Mass percentage, Mass fraction, Mass of solvent |
| Volume Percentage Calculator | `/calculators/volume-percentage` | Volume of solute (mL), Volume of solution (mL) | Volume percentage, Volume fraction, Approximate solvent volume |
| Parts Per Million Calculator | `/calculators/parts-per-million` | Mass of solute (g), Mass of solution (g) | Parts per million, Mass percentage, Parts per billion |
| Parts Per Billion Calculator | `/calculators/parts-per-billion` | Mass of solute (g), Mass of solution (g) | Parts per billion, Parts per million, Mass percentage |
| pH Calculator | `/calculators/ph` | Hydrogen ion concentration (mol/L) | pH, pOH, Hydrogen ion concentration, Hydroxide ion concentration, Note |
| pOH Calculator | `/calculators/poh` | Hydroxide ion concentration (mol/L) | pOH, pH, Hydroxide ion concentration, Hydrogen ion concentration, Note |
| Hydrogen Ion Concentration Calculator | `/calculators/hydrogen-ion-concentration` | pH | Hydrogen ion concentration, Hydroxide ion concentration, pH, pOH, Note |
| Hydroxide Ion Concentration Calculator | `/calculators/hydroxide-ion-concentration` | pOH | Hydroxide ion concentration, Hydrogen ion concentration, pOH, pH, Note |
| Henderson-Hasselbalch Calculator | `/calculators/henderson-hasselbalch` | pKa, Conjugate base [A−] (mol/L), Weak acid [HA] (mol/L) | Buffer pH, [A−] / [HA], Hydrogen ion concentration, Note |
| Ideal Gas Law Calculator | `/calculators/ideal-gas-law` | Solve for, Pressure (kPa), Volume (L), Amount (mol), Temperature (K) | Pressure, Volume, Amount, Temperature, Equation |
| Boyle's Law Calculator | `/calculators/boyles-law` | Solve for, Initial pressure P1, Initial volume V1, Final pressure P2, Final volume V2 | Result, Solved quantity, Equation |
| Charles's Law Calculator | `/calculators/charless-law` | Solve for, Initial volume V1, Initial temperature T1 (K), Final volume V2, Final temperature T2 (K) | Result, Solved quantity, Equation |
| Gay-Lussac's Law Calculator | `/calculators/gay-lussacs-law` | Solve for, Initial pressure P1, Initial temperature T1 (K), Final pressure P2, Final temperature T2 (K) | Result, Solved quantity, Equation |
| Combined Gas Law Calculator | `/calculators/combined-gas-law` | Solve for, Initial pressure P1, Initial volume V1, Initial temperature T1 (K), Final pressure P2, Final volume V2, Final temperature T2 (K) | Result, Solved quantity, Equation |
| Chemical Equation Balancer | `/calculators/chemical-equation-balancer` | Equation | Balanced equation, Coefficients, Balanced?, Note |

## Engineering (55)

| Calculator | Route | Inputs | Outputs |
| --- | --- | --- | --- |
| Ohm's law calculator | `/calculators/ohms-law` | Solve for, Voltage (V), Current (A), Resistance (Ω) | Voltage, Current, Resistance, Power |
| Electrical power calculator | `/calculators/electrical-power` | Voltage (V), Current (A) | Power, Kilowatts, Horsepower |
| Electrical energy calculator | `/calculators/electrical-energy` | Power (W), Time (h) | Watt-hours, Kilowatt-hours, Joules |
| Voltage calculator | `/calculators/voltage` | Current (A), Resistance (Ω) | Voltage, Power |
| Current calculator | `/calculators/current` | Voltage (V), Resistance (Ω) | Current, Current, Power |
| Resistance calculator | `/calculators/resistance` | Voltage (V), Current (A) | Resistance, Kilohms, Power |
| Series resistance calculator | `/calculators/series-resistance` | Resistances (Ω) | Total resistance, Kilohms, Resistors |
| Parallel resistance calculator | `/calculators/parallel-resistance` | Resistances (Ω) | Equivalent resistance, Kilohms, Resistors |
| Voltage divider calculator | `/calculators/voltage-divider` | Input voltage (V), R₁ (Ω), R₂ (Ω) | Output voltage, Divider current, Total power, V_out ÷ V_in |
| Current divider calculator | `/calculators/current-divider` | Total current (A), R₁ (Ω), R₂ (Ω) | Current through R₁, Current through R₂, Equivalent resistance |
| Resistor color code calculator | `/calculators/resistor-color-code` | Band 1 (first digit), Band 2 (second digit), Band 3 (multiplier), Band 4 (tolerance) | Resistance, Human-readable value, Minimum, Maximum, Tolerance |
| LED resistor calculator | `/calculators/led-resistor` | Supply voltage (V), LED forward voltage (V), LED forward current (mA) | Required resistance, Nearest E24 value, Nearest E24 label, Current with E24 value, Resistor power |
| Capacitor charge calculator | `/calculators/capacitor-charge` | Capacitance (µF), Voltage (V) | Charge, Charge, Energy |
| Capacitor energy calculator | `/calculators/capacitor-energy` | Capacitance (µF), Voltage (V) | Energy, Energy, Charge |
| Series capacitance calculator | `/calculators/series-capacitance` | Capacitances (µF) | Equivalent capacitance, Equivalent capacitance, Capacitors |
| Parallel capacitance calculator | `/calculators/parallel-capacitance` | Capacitances (µF) | Equivalent capacitance, Equivalent capacitance, Capacitors |
| RC time constant calculator | `/calculators/rc-time-constant` | Resistance (Ω), Capacitance (µF) | Time constant τ, Cutoff frequency, Time to 99% charge (5τ) |
| RL time constant calculator | `/calculators/rl-time-constant` | Inductance (H), Resistance (Ω) | Time constant τ, Time constant τ, Cutoff frequency |
| Inductive reactance calculator | `/calculators/inductive-reactance` | Frequency (Hz), Inductance (H) | Inductive reactance, Angular frequency |
| Capacitive reactance calculator | `/calculators/capacitive-reactance` | Frequency (Hz), Capacitance (µF) | Capacitive reactance, Angular frequency |
| RLC impedance calculator | `/calculators/rlc-impedance` | Resistance (Ω), Inductance (H), Capacitance (µF), Frequency (Hz) | Impedance \|Z\|, Phase angle φ, Net reactance (X_L − X_C), Resonant frequency, Circuit behavior |
| Resonant frequency calculator | `/calculators/resonant-frequency` | Inductance (H), Capacitance (µF) | Resonant frequency, Angular frequency, Period |
| Transformer turns ratio calculator | `/calculators/transformer-turns-ratio` | Primary turns (N_p), Secondary turns (N_s), Primary voltage (V) | Turns ratio (N_p ÷ N_s), Secondary voltage, Volts per turn, Type |
| Single-phase power calculator | `/calculators/single-phase-power` | Voltage (V), Current (A), Power factor | Real power, Apparent power, Reactive power |
| Three-phase power calculator | `/calculators/three-phase-power` | Line voltage (V), Line current (A), Power factor | Real power, Apparent power, Reactive power |
| Power factor calculator | `/calculators/power-factor` | Real power (W), Apparent power (VA) | Power factor, Phase angle, Reactive power |
| Battery runtime calculator | `/calculators/battery-runtime` | Battery capacity (Ah), Load current (A), Depth of discharge (%) | Runtime, Runtime, Usable capacity |
| Battery capacity calculator | `/calculators/battery-capacity` | Discharge current (A), Time (h) | Capacity, Capacity, Charge |
| Electrical voltage drop calculator | `/calculators/voltage-drop` | Current (A), One-way run length (m), Conductor resistance (Ω/km), Supply voltage (V) | Voltage drop, Voltage drop, Voltage at load, Power loss |
| Solar panel energy output calculator | `/calculators/solar-panel-energy-output` | Irradiance (W/m²), Panel area (m²), Efficiency (%), Equivalent sun hours (h) | Daily energy, Daily energy, Power at given irradiance, Annual energy (365 identical days) |
| Gear Ratio Calculator | `/calculators/gear-ratio` | Driver gear teeth, Driven gear teeth | Gear ratio (driven : driver), Torque multiplier, Speed multiplier, Ratio in lowest terms |
| Gear Speed Calculator | `/calculators/gear-speed` | Input speed (rpm), Driver gear teeth, Driven gear teeth | Output speed, Gear ratio (driven : driver), Speed change |
| Pulley Ratio Calculator | `/calculators/pulley-ratio` | Driver pulley diameter (mm), Driven pulley diameter (mm) | Pulley ratio (driven : driver), Driven speed multiplier, Summary |
| Belt Length Calculator | `/calculators/belt-length` | Driver pulley diameter (mm), Driven pulley diameter (mm), Center distance (mm) | Belt length, Belt length |
| Shaft Power Calculator | `/calculators/shaft-power` | Shaft torque (N·m), Rotational speed (rpm) | Shaft power, Shaft power, Angular velocity |
| Mechanical Advantage Calculator | `/calculators/mechanical-advantage` | Effort arm (m), Load arm (m), Effort force (N) | Mechanical advantage, Load force, Effort distance per 1 m load lift |
| Hydraulic Force Calculator | `/calculators/hydraulic-force` | Hydraulic pressure (Pa), Piston area (m²) | Hydraulic force, Hydraulic force |
| Hydraulic Power Calculator | `/calculators/hydraulic-power` | Hydraulic pressure (Pa), Flow rate (m³/s) | Hydraulic power, Hydraulic power, Flow rate |
| Pump Power Calculator | `/calculators/pump-power` | Fluid density (kg/m³), Flow rate (m³/s), Pump head (m), Pump efficiency (%) | Hydraulic power, Required shaft power, Required shaft power |
| Pipe Flow Velocity Calculator | `/calculators/pipe-flow-velocity` | Flow rate (L/s), Pipe inside diameter (mm) | Average velocity, Pipe cross-sectional area, Flow rate |
| Pipe Pressure Loss Calculator | `/calculators/pipe-pressure-loss` | Pipe length (m), Flow rate (L/s), Pipe inside diameter (mm), Hazen–Williams C | Friction head loss, Pressure loss, Average velocity |
| Darcy-Weisbach Equation Calculator | `/calculators/darcy-weisbach` | Pipe length (m), Pipe inside diameter (mm), Flow rate (L/s), Absolute roughness (mm), Fluid density (kg/m³), Dynamic viscosity (Pa·s) | Darcy friction factor, Reynolds number, Average velocity, Friction head loss, Pressure drop |
| Thermal Expansion Calculator | `/calculators/thermal-expansion` | Material, Custom coefficient (1/K), Original length (m), Temperature change (K or °C) | Length change, New length, Thermal strain |
| Linear Expansion Calculator | `/calculators/linear-expansion` | Expansion coefficient (1/K), Initial length (m), Final length (m) | Length change, Length change, Temperature change, Thermal strain |
| Volumetric Expansion Calculator | `/calculators/volumetric-expansion` | Volumetric coefficient (1/K), Initial volume (L), Temperature change (K or °C) | Volume change, New volume, Volumetric strain |
| Specific Heat Calculator | `/calculators/specific-heat` | Mass (kg), Specific heat (J/(kg·K)), Temperature change (K or °C) | Heat, Heat, Heat |
| Heat Transfer Calculator | `/calculators/heat-transfer` | Overall heat transfer coefficient (W/(m²·K)), Heat transfer area (m²), Temperature difference (K), Duration (h) | Heat transfer rate, Heat transfer rate, Heat flux, Energy transferred |
| Thermal Resistance Calculator | `/calculators/thermal-resistance` | Layer thickness (m), Thermal conductivity (W/(m·K)), Area (m²) | Thermal resistance, R-value, Thermal conductance |
| Heat Conduction Calculator | `/calculators/heat-conduction` | Thermal conductivity (W/(m·K)), Area (m²), Temperature difference (K), Wall thickness (m) | Heat flow, Heat flux, Thermal resistance |
| Convection Heat Transfer Calculator | `/calculators/convection-heat-transfer` | Convection coefficient (W/(m²·K)), Surface area (m²), Surface-to-fluid temperature difference (K) | Heat transfer rate, Heat transfer rate, Heat flux |
| Radiation Heat Transfer Calculator | `/calculators/radiation-heat-transfer` | Emissivity (0–1), Surface area (m²), Surface temperature (°C), Surroundings temperature (°C) | Net heat transfer rate, Net heat flux |
| Heat Exchanger LMTD Calculator | `/calculators/heat-exchanger-lmtd` | Hot inlet (°C), Hot outlet (°C), Cold inlet (°C), Cold outlet (°C), Flow arrangement | LMTD, Terminal difference ΔT₁, Terminal difference ΔT₂ |
| Carnot Efficiency Calculator | `/calculators/carnot-efficiency` | Hot reservoir temperature (K), Cold reservoir temperature (K) | Carnot efficiency, Carnot efficiency, COP (refrigeration), COP (heat pump) |
| Stress-Strain Calculator | `/calculators/stress-strain` | Axial force (N), Cross-sectional area (mm²), Length change (mm), Original length (mm) | Engineering stress, Engineering strain, Engineering strain |
| Young's Modulus Calculator | `/calculators/youngs-modulus` | Stress (MPa), Strain (dimensionless) | Young's modulus, Young's modulus |

## Construction (45)

| Calculator | Route | Inputs | Outputs |
| --- | --- | --- | --- |
| Concrete Volume Calculator | `/calculators/concrete-volume` | Length (m), Width (m), Thickness (m), Waste allowance (%) | Concrete volume, Volume with waste, Approximate concrete mass |
| Concrete Slab Calculator | `/calculators/concrete-slab` | Slab length (m), Slab width (m), Slab thickness (mm), Waste allowance (%) | Slab area, Concrete volume, Volume with waste, Approximate concrete mass |
| Concrete Column Calculator | `/calculators/concrete-column` | Column shape, Diameter (m), Side (m), Column height (m), Number of columns, Waste allowance (%) | Cross-section area, Concrete volume, Volume with waste, Approximate concrete mass |
| Concrete Footing Calculator | `/calculators/concrete-footing` | Footing length (m), Footing width (m), Footing depth (m), Number of footings, Waste allowance (%) | Concrete volume, Volume with waste, Approximate concrete mass |
| Concrete Beam Volume Calculator | `/calculators/concrete-beam-volume` | Beam width (mm), Beam depth (mm), Beam length (m), Number of beams, Waste allowance (%) | Cross-section area, Concrete volume, Volume with waste, Approximate concrete mass |
| Concrete Mix Quantity Estimator | `/calculators/concrete-mix-quantity` | Concrete volume (m³), Mix ratio (cement:sand:aggregate), Waste allowance (%) | Dry mix volume (with waste), Cement, Cement bags (50 kg), Sand, Aggregate |
| Cement Quantity Calculator | `/calculators/cement-quantity` | Concrete volume (m³), Mix ratio (cement:sand:aggregate), Waste allowance (%) | Cement volume (net), Cement volume with waste, Cement, Cement bags (50 kg) |
| Sand Quantity Calculator | `/calculators/sand-quantity` | Concrete volume (m³), Mix ratio (cement:sand:aggregate), Sand bulk density (kg/m³), Waste allowance (%) | Sand volume (net), Sand volume with waste, Sand mass |
| Aggregate Quantity Calculator | `/calculators/aggregate-quantity` | Concrete volume (m³), Mix ratio (cement:sand:aggregate), Aggregate bulk density (kg/m³), Waste allowance (%) | Aggregate volume (net), Aggregate volume with waste, Aggregate mass |
| Brick Quantity Calculator | `/calculators/brick-quantity` | Wall length (m), Wall height (m), Brick length (mm), Brick height (mm), Mortar joint (mm), Waste allowance (%) | Wall area, Bricks per m², Bricks (net), Bricks with waste |
| Concrete Block Calculator | `/calculators/concrete-block` | Wall length (m), Wall height (m), Block length (mm), Block height (mm), Mortar joint (mm), Waste allowance (%) | Wall area, Blocks per m², Blocks (net), Blocks with waste |
| Mortar Quantity Calculator | `/calculators/mortar-quantity` | Wall length (m), Wall height (m), Wall thickness (mm), Brick length (mm), Brick width (mm), Brick height (mm), Mortar joint (mm), Waste allowance (%) | Wall volume, Bricks, Wet mortar volume, Dry mortar volume, Dry mortar with waste |
| Plaster Quantity Calculator | `/calculators/plaster-quantity` | Plaster area (m²), Plaster thickness (mm), Mix ratio (cement:sand), Waste allowance (%) | Wet plaster volume, Dry mix volume (with waste), Cement, Cement bags (50 kg), Sand |
| Paint Coverage Calculator | `/calculators/paint-coverage` | Painting area (m²), Coverage (m² per litre), Number of coats, Waste allowance (%) | Paint per coat, Paint for all coats, Paint with waste, 5 L cans |
| Tile Quantity Calculator | `/calculators/tile-quantity` | Tiled area (m²), Tile length (mm), Tile width (mm), Waste allowance (%) | Area per tile, Tiles (net), Tiles with waste |
| Flooring Calculator | `/calculators/flooring` | Room length (m), Room width (m), Waste allowance (%) | Floor area, Perimeter, Flooring to buy |
| Carpet Quantity Calculator | `/calculators/carpet-quantity` | Room length (m), Room width (m), Carpet roll width (m), Waste allowance (%) | Room area, Carpet strips, Roll length to buy, Purchased carpet area |
| Wallpaper Calculator | `/calculators/wallpaper` | Wall length (m), Wall height (m), Doors and windows area (m²), Roll width (m), Roll length (m), Pattern repeat (m), Waste allowance (%) | Net wall area, Strips needed, Strips per roll, Rolls to buy, Purchased wallpaper area |
| Roofing Area Calculator | `/calculators/roofing-area` | Building length (m), Building width (m), Roof pitch (°), Overhang (m), Waste allowance (%) | Plan area, Sloped roof area, Roof area with waste, Slope factor |
| Roof Pitch Calculator | `/calculators/roof-pitch` | Rise (m), Run (m) | Pitch angle, Pitch ratio, Slope, Rafter length factor |
| Stair Geometry Calculator | `/calculators/stair-geometry` | Total rise (m), Desired riser height (m) | Number of risers, Actual riser height, Tread depth, Total run, Stringer length |
| Excavation Volume Calculator | `/calculators/excavation-volume` | Length (m), Width (m), Depth (m), Soil swell (%) | Surface area, Excavation volume (in situ), Loose volume after swell |
| Backfill Volume Calculator | `/calculators/backfill-volume` | Excavation length (m), Excavation width (m), Excavation depth (m), Structure volume (m³), Waste allowance (%) | Excavation volume, Backfill volume, Backfill with waste |
| Gravel Quantity Calculator | `/calculators/gravel-quantity` | Length (m), Width (m), Layer depth (mm), Waste allowance (%) | Gravel volume, Volume with waste, Gravel mass, Gravel mass, Mass with waste |
| Asphalt Quantity Calculator | `/calculators/asphalt-quantity` | Length (m), Width (m), Layer depth (mm), Waste allowance (%) | Asphalt volume, Volume with waste, Asphalt mass, Asphalt mass, Mass with waste |
| Reinforcement Bar Weight Calculator | `/calculators/reinforcement-bar-weight` | Bar diameter (mm), Bar length (m), Number of bars, Waste allowance (%) | Weight per metre, Total bar length, Total weight, Weight with waste |
| Steel Plate Weight Calculator | `/calculators/steel-plate-weight` | Length (m), Width (m), Thickness (mm), Waste allowance (%) | Steel volume, Steel weight, Weight with waste, Steel weight |
| Steel Pipe Weight Calculator | `/calculators/steel-pipe-weight` | Outer diameter (mm), Wall thickness (mm), Pipe length (m), Waste allowance (%) | Inner diameter, Weight per metre, Total weight, Weight with waste |
| Structural Section Area Calculator | `/calculators/structural-section-area` | Section shape, Width b (mm), Height h (mm), Flange thickness (mm), Web thickness (mm), Diameter (mm) | Section area, Section area, Mass per metre |
| Beam Reaction Calculator | `/calculators/beam-reaction` | Span L (m), Point load P (kN), Point load distance from A (m), Uniform load w (kN/m) | Reaction at A, Reaction at B, Total load, Maximum bending moment |
| Simply Supported Beam Deflection Calculator | `/calculators/simply-supported-beam-deflection` | Span L (m), Load type, Load (kN/m for UDL, kN for point), Elastic modulus E (GPa), Second moment of area I, Inertia unit | Maximum deflection, Span / deflection, Flexural stiffness EI |
| Cantilever Beam Deflection Calculator | `/calculators/cantilever-beam-deflection` | Cantilever length L (m), Load type, Load (kN/m for UDL, kN for point), Elastic modulus E (GPa), Second moment of area I, Inertia unit | Tip deflection, Length / deflection, Flexural stiffness EI |
| Bending Stress Calculator | `/calculators/bending-stress` | Input method, Bending moment M (kN·m), Section modulus S (cm³), Second moment of area I (cm⁴), Distance from neutral axis c (mm) | Bending stress, Section modulus used |
| Shear Stress Calculator | `/calculators/shear-stress` | Shear method, Shear force V (kN), Cross-section area A (mm²), First moment of area Q (mm³), Second moment of area I (mm⁴), Section thickness t (mm) | Shear stress, Average shear stress V/A |
| Soil Bearing Pressure Calculator | `/calculators/soil-bearing-pressure` | Total load P (kN), Footing length (m), Footing width (m), Allowable bearing capacity (kPa) | Footing area, Bearing pressure, Utilization, Within allowable capacity? |
| House Construction Cost Calculator | `/calculators/house-construction-cost` | Units, Total floor area, Build rate per area unit, Foundations share (%), Walls, floors and roof share (%), Plumbing, electrical and heating share (%), Finishes and fittings share (%), External works, Design fees and permits (%), Contingency (%), Sales tax or VAT (%), Currency | Estimated total, Building work, Design fees and permits, Contingency, Tax, Total per area unit, Breakdown |
| Renovation Budget Calculator | `/calculators/renovation-budget` | Jobs, Contingency (%), Sales tax or VAT (%), Money available, Currency | Total budget, Materials, Labour, Contingency, Tax, Left after the project, Jobs, Cost by job |
| Construction Contingency Calculator | `/calculators/construction-contingency` | Project cost, Contingency (%), Known risks, Contingency already spent, Currency | Suggested contingency, By percentage, By listed risks, If every listed risk happens, Contingency left, Project budget with contingency |
| Material Wastage Calculator | `/calculators/material-wastage` | Net quantity, Waste allowance (%), Quantity in one pack, Price per pack, Currency | Packs to buy, Quantity with waste, Quantity supplied, Spare after fitting, Total cost, Cost of waste and spare, Real overage |
| Garden Soil Calculator | `/calculators/garden-soil` | Units, Bed shape, Length or diameter, Width, Depth, Number of beds, Settling allowance (%), Bag size (litres), Price per bag, Currency | Soil volume, Soil volume, Litres, Bags, Cost in bags, Bed area |
| Plant Spacing Calculator | `/calculators/plant-spacing` | Units, Pattern, Bed length, Bed width, Plant spacing, Gap to the edge, Price per plant, Currency | Plants, Rows, Plants in a full row, Gap between rows, Plants per m², Cost |
| Room Dimensions Calculator | `/calculators/room-dimensions` | Units, Length, Width, Ceiling height, Corner cut-out length, Corner cut-out width, Doors and windows area | Floor area, Floor area, Wall area, Wall area, Perimeter, Volume, Diagonal |
| Furniture Spacing Calculator | `/calculators/furniture-spacing` | Units, Room length, Room width, Piece length, Piece width, Walkway you want, Position | Fits with that walkway, Gap at the ends, Gap at the side, Longest piece that fits, Widest piece that fits, Floor covered |
| Home Solar System Calculator | `/calculators/home-solar-system` | Electricity use per year (kWh), Share to cover (%), Peak sun hours per day, Performance ratio (%), Panel power (W), Panel area (m²), Installed cost per kW, Grant or tax credit, Electricity price per kWh, Export price per kWh, Share you use yourself (%), Currency | Panels, System size, Panel area, Output per year, Net cost, Saving per year, Simple payback |
| Roofing Materials Calculator | `/calculators/roofing-materials` | Units, Building length, Building width, Overhang, Pitch (degrees), Tiles or shingles per m², Waste allowance (%), Underlay roll covers (m²), Batten spacing (cm), Price per tile or shingle, Currency | Roof area, Roofing squares, Tiles or shingles, Underlay rolls, Battens, Covering cost |

## Everyday (34)

| Calculator | Route | Inputs | Outputs |
| --- | --- | --- | --- |
| Percentage increase calculator | `/calculators/percentage-increase` | Starting value, Increase (%) | Increased value, Amount added, Calculation |
| Percentage decrease calculator | `/calculators/percentage-decrease` | Starting value, Decrease (%) | Decreased value, Amount removed, Calculation |
| Reverse percentage calculator | `/calculators/reverse-percentage` | Known value, It is (%) of the original | Original value, Calculation |
| Fuel Consumption Calculator | `/calculators/fuel-consumption` | Distance travelled (km), Fuel used (L) | Consumption (metric, Europe/Canada), Consumption (metric, Japan/LatAm), Consumption (US), Consumption (UK) |
| Fuel Cost Calculator | `/calculators/fuel-cost` | Distance (km), Fuel consumption, Consumption unit, Fuel price per litre (your currency) | Fuel used, Total fuel cost, Cost per 100 km, Cost per km |
| Trip Fuel Calculator | `/calculators/trip-fuel` | Trip distance (km), Fuel consumption, Consumption unit, Reserve (%) | Consumption in L/100 km, Fuel needed, Fuel with reserve |
| Travel Time Calculator | `/calculators/travel-time` | Distance (km), Average speed (km/h) | Time, Time, Formatted |
| Average Travel Speed Calculator | `/calculators/average-travel-speed` | Distance (km), Time (h) | Average speed, Average speed, Average speed |
| Vehicle Stopping Distance Estimator | `/calculators/vehicle-stopping-distance` | Speed (km/h), Reaction time (s), Road condition | Reaction distance, Braking distance, Total stopping distance, Note |
| Vehicle Braking Distance Estimator | `/calculators/vehicle-braking-distance` | Speed (km/h), Friction coefficient μ | Braking distance, Speed, Maximum deceleration, Note |
| Tire Size Calculator | `/calculators/tire-size` | Tire size, Width (mm), Aspect ratio (%), Rim diameter (in) | Overall diameter, Overall diameter, Sidewall height, Circumference, Revolutions per km |
| Tire Circumference Calculator | `/calculators/tire-circumference` | Width (mm), Aspect ratio (%), Rim diameter (in) | Circumference, Circumference, Overall diameter, Revolutions per km, Revolutions per mile |
| Speedometer Error Calculator | `/calculators/speedometer-error` | Indicated speed (km/h), Original tire size, New tire size | Actual speed, Speedometer error, Difference, Original diameter, New diameter |
| Engine Displacement Calculator | `/calculators/engine-displacement` | Bore (mm), Stroke (mm), Cylinders | Displacement, Displacement, Displacement, Per cylinder |
| Engine Compression Ratio Calculator | `/calculators/engine-compression-ratio` | Bore (mm), Stroke (mm), Clearance volume (cc) | Compression ratio, Swept volume (one cylinder), Clearance volume, Total volume at BDC |
| Power-to-Weight Ratio Calculator | `/calculators/power-to-weight-ratio` | Power (kW), Mass (kg) | Power-to-weight, Power-to-weight, Power-to-weight |
| EV Charging Time Calculator | `/calculators/ev-charging-time` | Battery capacity (kWh), Starting charge (%), Target charge (%), Charger power (kW), Charging efficiency (%) | Energy to add, Charging time, Charging time, Effective charger power |
| EV Energy Consumption Calculator | `/calculators/ev-energy-consumption` | Distance (km), Energy used (kWh) | Consumption, Consumption, Efficiency, Efficiency (US/UK) |
| Age Calculator | `/calculators/age` | Birth date, Reference date | Years, Months, Days, Total months, Total days |
| Date Difference Calculator | `/calculators/date-difference` | Start date, End date | Total days, Weeks, Days after weeks, Calendar difference |
| Days Between Dates Calculator | `/calculators/days-between-dates` | Start date, End date, Count both start and end date, Holidays (optional) | Days, Weeks, Days after weeks, Business days, Weekend days |
| Add Days to Date Calculator | `/calculators/add-days-to-date` | Date, Days to add | Result date, Weekday, Day of year |
| Subtract Days from Date Calculator | `/calculators/subtract-days-from-date` | Date, Days to subtract | Result date, Weekday, Day of year |
| Business Days Calculator | `/calculators/business-days` | Start date, Business days to add, Holidays (optional) | Result date, Weekday, Weekend days skipped, Holidays skipped |
| Week Number Calculator | `/calculators/week-number` | Date | ISO week number, ISO week-year, Week starts (Monday), Week ends (Sunday), Day of year |
| Day of the Week Calculator | `/calculators/day-of-the-week` | Date | Weekday, ISO day number (Monday = 1), Weekend?, Day of year |
| Leap Year Checker | `/calculators/leap-year` | Year | Leap year?, Days in year, Days in February, Explanation |
| Time Duration Calculator | `/calculators/time-duration` | Start time, End time, Ends on the next day | Hours, Minutes, Seconds, Decimal hours, Duration |
| Hours and Minutes Calculator | `/calculators/hours-and-minutes` | Mode, Value | Hours, Minutes, H:MM, Decimal hours, Total minutes |
| Time Addition Calculator | `/calculators/time-addition` | First duration, Second duration | Result, Total seconds, Decimal hours |
| Time Subtraction Calculator | `/calculators/time-subtraction` | First duration, Second duration | Signed result, Total seconds, Decimal hours, Absolute duration |
| Countdown Calculator | `/calculators/countdown` | Start date, Target date | Total days, Total hours, Weeks and days, Months and days, Direction |
| Working Hours Calculator | `/calculators/working-hours` | Shift start, Shift end, Unpaid break (minutes), Shift crosses midnight | Hours, Minutes, Seconds, Decimal hours, Worked time |
| Moving Cost Calculator | `/calculators/moving-cost` | Distance between homes, Movers, Hours, Rate per mover per hour, Movers' rate per distance unit, Van hire days, Van hire per day, Van trips, Fuel cost per distance unit, Boxes and supplies, Cleaning, storage and insurance, Currency | With movers, Moving yourself, Extra cost of movers, Lower cost |

## Platform exposure

Every calculator is pure JavaScript and is declared for the same platforms as the shared registry contract: web, iOS, Android, API, remote MCP, local MCP, CLI and SDK. Only the web surface is implemented natively in this repository; the mobile platforms are declarative until native work is authorized. No calculator reads files, the network, the clock or random numbers.
