# Formula Registry

Every published calculator formula, generated from the catalog. 508 formulas are registered and must stay unique.

Each entry records the formula identifier, the expression, its variables, assumptions and a factual source. The source names a standard result or agency method; it is never a fabricated citation.

## Time

### Online Stopwatch

- **Calculator id:** `online_stopwatch`
- **Formula id:** `daily.stopwatch`
- **Expression:** `split(n) = timestamp(n) − timestamp(n−1)`
- **Assumptions:** Lap entries are cumulative timestamps, not split durations. Browser timers are best-effort: alarms can be late or silent when the tab is closed, the device sleeps or the browser throttles background work.
- **Route:** `/calculators/online-stopwatch`

### Countdown Timer

- **Calculator id:** `countdown_timer`
- **Formula id:** `daily.countdown`
- **Expression:** `end = start + h·3600 + m·60 + s`
- **Assumptions:** Milestones fire at 75%, 50%, 25% and 10% of the time remaining. Browser timers are best-effort: alarms can be late or silent when the tab is closed, the device sleeps or the browser throttles background work.
- **Route:** `/calculators/countdown-timer`

### Online Alarm Clock

- **Calculator id:** `alarm_clock`
- **Formula id:** `daily.alarm`
- **Expression:** `next = first allowed day where alarm > now`
- **Assumptions:** Uses the date and time you enter, not your device clock. Browser timers are best-effort: alarms can be late or silent when the tab is closed, the device sleeps or the browser throttles background work.
- **Route:** `/calculators/alarm-clock`

### Pomodoro Timer

- **Calculator id:** `pomodoro_timer`
- **Formula id:** `daily.pomodoro`
- **Expression:** `total = cycles·work + shortBreaks·short + longBreaks·long`
- **Assumptions:** A long break replaces the short break after each set of cycles. Browser timers are best-effort: alarms can be late or silent when the tab is closed, the device sleeps or the browser throttles background work.
- **Route:** `/calculators/pomodoro-timer`

### Interval Timer

- **Calculator id:** `interval_timer`
- **Formula id:** `daily.interval`
- **Expression:** `total = warmup + rounds·work + (rounds−1)·rest + cooldown`
- **Assumptions:** Rest follows every round except the last. Browser timers are best-effort: alarms can be late or silent when the tab is closed, the device sleeps or the browser throttles background work.
- **Route:** `/calculators/interval-timer`

### Multiple Timers

- **Calculator id:** `multiple_timers`
- **Formula id:** `daily.multiple_timers`
- **Expression:** `total = Σ timer(n)`
- **Assumptions:** Timers run independently, so total is their sum while order is by duration. Browser timers are best-effort: alarms can be late or silent when the tab is closed, the device sleeps or the browser throttles background work.
- **Route:** `/calculators/multiple-timers`

### World Clock

- **Calculator id:** `world_clock`
- **Formula id:** `daily.world_clock`
- **Expression:** `local = instant + zoneOffset(zone, instant)`
- **Assumptions:** Offsets come from the browser's IANA time zone database and include daylight saving.
- **Route:** `/calculators/world-clock`

### Fullscreen Digital Clock

- **Calculator id:** `fullscreen_digital_clock`
- **Formula id:** `daily.digital_clock`
- **Expression:** `h:m:s from time of day; 12-hour uses ((h+11) mod 12)+1`
- **Assumptions:** The clock is a display helper; your device clock supplies the live time.
- **Route:** `/calculators/fullscreen-digital-clock`

### Analog Clock

- **Calculator id:** `analog_clock`
- **Formula id:** `daily.analog_clock`
- **Expression:** `hour = (h mod 12)·30 + m·0.5; minute = m·6; second = s·6`
- **Assumptions:** Angles are degrees clockwise from 12 o'clock.
- **Route:** `/calculators/analog-clock`

### Event Countdown

- **Calculator id:** `event_countdown`
- **Formula id:** `daily.event_countdown`
- **Expression:** `days = to − from (calendar days)`
- **Assumptions:** Working days are Monday–Friday and do not know your public holidays. Dates are calendar dates without time zones.
- **Route:** `/calculators/event-countdown`

### Time Zone Meeting Planner

- **Calculator id:** `timezone_meeting_planner`
- **Formula id:** `daily.timezone_meeting`
- **Expression:** `for each UTC hour: count zones where 9 ≤ local hour < 17`
- **Assumptions:** Business hours default to 09:00–17:00 local on a Monday–Friday-independent basis. Zones come from the IANA database.
- **Route:** `/calculators/timezone-meeting-planner`

### Working Hours Tracker

- **Calculator id:** `working_hours_tracker`
- **Formula id:** `daily.working_hours`
- **Expression:** `hours = (end − start − break) / 60`
- **Assumptions:** An end time before the start time means an overnight shift. Overtime applies beyond the weekly threshold you set.
- **Route:** `/calculators/working-hours-tracker`

### Timesheet Calculator

- **Calculator id:** `timesheet_calculator`
- **Formula id:** `daily.timesheet`
- **Expression:** `pay = regular·rate + overtime·rate·multiplier`
- **Assumptions:** Overtime is allocated in entry order after the threshold. Rates are entered by you; no employer rules are assumed.
- **Route:** `/calculators/timesheet-calculator`

### Lap Timer

- **Calculator id:** `lap_timer`
- **Formula id:** `daily.lap_timer`
- **Expression:** `pace = lapSeconds / lapDistance`
- **Assumptions:** Every lap covers the same distance. Browser timers are best-effort: alarms can be late or silent when the tab is closed, the device sleeps or the browser throttles background work.
- **Route:** `/calculators/lap-timer`

### Presentation Timer

- **Calculator id:** `presentation_timer`
- **Formula id:** `daily.presentation`
- **Expression:** `remaining = total − Σ agenda minutes`
- **Assumptions:** Each item gets the minutes you assign; the per-slide budget is an even split. Browser timers are best-effort: alarms can be late or silent when the tab is closed, the device sleeps or the browser throttles background work.
- **Route:** `/calculators/presentation-timer`

## Productivity

### Daily Planner

- **Calculator id:** `daily_planner`
- **Formula id:** `daily.daily_planner`
- **Expression:** `block(n+1).start = block(n).end`
- **Assumptions:** Blocks run in the order you list them. Generated plans are starting drafts from explicit rules, not professional advice.
- **Route:** `/calculators/daily-planner`

### Weekly Planner

- **Calculator id:** `weekly_planner`
- **Formula id:** `daily.weekly_planner`
- **Expression:** `dayLoad = Σ minutes for each weekday`
- **Assumptions:** Balance compares days against your daily target. Generated plans are starting drafts from explicit rules, not professional advice.
- **Route:** `/calculators/weekly-planner`

### Monthly Planner

- **Calculator id:** `monthly_planner`
- **Formula id:** `daily.monthly_planner`
- **Expression:** `week of a date = floor((lead + day − 1) / 7)`
- **Assumptions:** Weeks start on Monday. Generated plans are starting drafts from explicit rules, not professional advice.
- **Route:** `/calculators/monthly-planner`

### To-Do List

- **Calculator id:** `todo_list`
- **Formula id:** `daily.todo`
- **Expression:** `completion = done / total`
- **Assumptions:** Priority is 1 (low) to 3 (high). Generated plans are starting drafts from explicit rules, not professional advice.
- **Route:** `/calculators/to-do-list`

### Task Board

- **Calculator id:** `task_board`
- **Formula id:** `daily.task_board`
- **Expression:** `completion = cards in Done / total cards`
- **Assumptions:** Columns are To do, In progress and Done. The WIP limit applies to In progress.
- **Route:** `/calculators/task-board`

### Eisenhower Matrix

- **Calculator id:** `eisenhower_matrix`
- **Formula id:** `daily.eisenhower`
- **Expression:** `quadrant = f(urgent, important)`
- **Assumptions:** Urgency and importance are your own judgements. Do now: urgent + important.
- **Route:** `/calculators/eisenhower-matrix`

### Habit Tracker

- **Calculator id:** `habit_tracker`
- **Formula id:** `daily.habit`
- **Expression:** `streak = consecutive completed days ending today or yesterday`
- **Assumptions:** A streak survives today being incomplete until the day ends. Dates are YYYY-MM-DD and local to you.
- **Route:** `/calculators/habit-tracker`

### Goal Tracker

- **Calculator id:** `goal_tracker`
- **Formula id:** `daily.goal`
- **Expression:** `requiredPerWeek = (target − current) / daysLeft · 7`
- **Assumptions:** Progress is linear and the pace is a simple projection. Generated plans are starting drafts from explicit rules, not professional advice.
- **Route:** `/calculators/goal-tracker`

### Focus Session Tracker

- **Calculator id:** `focus_session_tracker`
- **Formula id:** `daily.focus`
- **Expression:** `average = total minutes / distinct days`
- **Assumptions:** Sessions are entered as date | minutes | label. A streak is consecutive days with at least one session.
- **Route:** `/calculators/focus-session-tracker`

### Time Blocking Planner

- **Calculator id:** `time_blocking_planner`
- **Formula id:** `daily.time_blocks`
- **Expression:** `start(n+1) = start(n) + minutes(n)`
- **Assumptions:** Blocks are sequential with no gaps. Generated plans are starting drafts from explicit rules, not professional advice.
- **Route:** `/calculators/time-blocking-planner`

### Personal Kanban Board

- **Calculator id:** `personal_kanban_board`
- **Formula id:** `daily.personal_kanban`
- **Expression:** `completion = done / total`
- **Assumptions:** Columns are Backlog, Next, In progress, Review and Done. WIP limits apply to In progress and Review.
- **Route:** `/calculators/personal-kanban-board`

### Quick Notes

- **Calculator id:** `quick_notes`
- **Formula id:** `daily.quick_notes`
- **Expression:** `readingMinutes = wordCount / 200`
- **Assumptions:** Reading speed is assumed at 200 words per minute.
- **Route:** `/calculators/quick-notes`

### Daily Journal

- **Calculator id:** `daily_journal`
- **Formula id:** `daily.journal`
- **Expression:** `moodScore = 1..5 by mood`
- **Assumptions:** Mood is a self-report, not a clinical measure.
- **Route:** `/calculators/daily-journal`

### Project Checklist

- **Calculator id:** `project_checklist`
- **Formula id:** `daily.project_checklist`
- **Expression:** `progress = done / items`
- **Assumptions:** An item without an owner is flagged as a blocker.
- **Route:** `/calculators/project-checklist`

### Productivity Dashboard

- **Calculator id:** `productivity_dashboard`
- **Formula id:** `daily.productivity_dashboard`
- **Expression:** `overall = (task% + focus% + habit%) / 3`
- **Assumptions:** Each area is capped at 100%. The score is a reflection aid, not a performance review.
- **Route:** `/calculators/productivity-dashboard`

## Calendar

### Interactive Calendar

- **Calculator id:** `interactive_calendar`
- **Formula id:** `daily.calendar_grid`
- **Expression:** `week = floor((lead + day − 1) / 7)`
- **Assumptions:** The grid always contains whole weeks. Events must fall inside the chosen month.
- **Route:** `/calculators/interactive-calendar`

### Birthday Tracker

- **Calculator id:** `birthday_tracker`
- **Formula id:** `daily.birthdays`
- **Expression:** `next = first birthday on or after today`
- **Assumptions:** February 29 birthdays are treated as February 28 in common years. Dates are calendar dates without time zones.
- **Route:** `/calculators/birthday-tracker`

### Anniversary Tracker

- **Calculator id:** `anniversary_tracker`
- **Formula id:** `daily.anniversaries`
- **Expression:** `years = nextYear − startYear`
- **Assumptions:** Dates are calendar dates without time zones.
- **Route:** `/calculators/anniversary-tracker`

### Event Planner

- **Calculator id:** `event_planner`
- **Formula id:** `daily.event_planner`
- **Expression:** `perGuest = budget / guests; progress = done / tasks`
- **Assumptions:** The timeline uses fixed pre-event offsets. Budgets are yours; no vendor prices are assumed.
- **Route:** `/calculators/event-planner`

### Holiday Calendar

- **Calculator id:** `holiday_calendar`
- **Formula id:** `daily.holidays`
- **Expression:** `nth weekday of month / fixed date, with observed-date shifts`
- **Assumptions:** US federal holidays follow 5 U.S.C. § 6103 rules and are computed, not fetched. Other regions are entered as custom holidays; no other country's dataset is invented.
- **Route:** `/calculators/holiday-calendar`

### Recurring Event Planner

- **Calculator id:** `recurring_event_planner`
- **Formula id:** `daily.recurrence`
- **Expression:** `date(n) = start + n·interval (by frequency)`
- **Assumptions:** Monthly repeats clamp to the last day of shorter months. At most 500 occurrences are returned.
- **Route:** `/calculators/recurring-event-planner`

### Meeting Scheduler

- **Calculator id:** `meeting_scheduler`
- **Formula id:** `daily.meeting`
- **Expression:** `shared = [max(starts), min(ends)]; slots = shared window / step`
- **Assumptions:** All times are on the same day and the same local clock. Everyone is available for their whole window.
- **Route:** `/calculators/meeting-scheduler`

### Availability Planner

- **Calculator id:** `availability_planner`
- **Formula id:** `daily.availability`
- **Expression:** `free = working hours − merged busy blocks`
- **Assumptions:** Busy blocks that overlap are merged. The work window is on one day.
- **Route:** `/calculators/availability-planner`

### Calendar Event File Builder

- **Calculator id:** `calendar_event_file_builder`
- **Formula id:** `daily.ics_event`
- **Expression:** `DTSTART = zonedWallTime → UTC; DTEND = DTSTART + duration`
- **Assumptions:** Times are converted from the chosen IANA zone to UTC, so daylight saving is handled. The file imports into any standard calendar app; this tool does not send invitations.
- **Route:** `/calculators/calendar-event-file-builder`

### Event Guest List Manager

- **Calculator id:** `event_guest_list_manager`
- **Formula id:** `daily.guest_list`
- **Expression:** `seats = Σ party size of confirmed guests`
- **Assumptions:** Only confirmed guests count toward seats. Dietary needs are user-entered, not inferred.
- **Route:** `/calculators/event-guest-list-manager`

## Travel

### Road Trip Planner

- **Calculator id:** `road_trip_planner`
- **Formula id:** `daily.road_trip`
- **Expression:** `total = Σ leg distance; fuel = total / efficiency × price`
- **Assumptions:** Distances and driving times are yours; no live traffic or routing is used. Fuel price is the one you enter.
- **Route:** `/calculators/road-trip-planner`

### Travel Packing Checklist

- **Calculator id:** `travel_packing_checklist`
- **Formula id:** `daily.packing`
- **Expression:** `outfits = min(days, laundryEvery) + 1`
- **Assumptions:** Items are a starting draft based on explicit rules. Airline limits and personal needs still apply.
- **Route:** `/calculators/travel-packing-checklist`

### Travel Budget Planner

- **Calculator id:** `travel_budget_planner`
- **Formula id:** `daily.travel_budget`
- **Expression:** `total = Σ categories × (1 + buffer%)`
- **Assumptions:** All amounts are in one currency you choose. No live prices or exchange rates are used.
- **Route:** `/calculators/travel-budget-planner`

### Trip Itinerary Builder

- **Calculator id:** `trip_itinerary_builder`
- **Formula id:** `daily.itinerary`
- **Expression:** `overlap = next.start < previous.end`
- **Assumptions:** Times are local to each day. Durations are yours; no travel time is invented.
- **Route:** `/calculators/trip-itinerary-builder`

### Travel Expense Tracker

- **Calculator id:** `travel_expense_tracker`
- **Formula id:** `daily.travel_expenses`
- **Expression:** `remaining = budget − Σ expenses`
- **Assumptions:** Dates in the log define the trip span. All amounts are in one currency.
- **Route:** `/calculators/travel-expense-tracker`

### Vehicle Mileage Tracker

- **Calculator id:** `vehicle_mileage_tracker`
- **Formula id:** `daily.mileage`
- **Expression:** `km = odometer(n) − odometer(n−1); L/100km = litres / km × 100`
- **Assumptions:** Each entry records a fill-up at the listed odometer. The first entry establishes the starting odometer.
- **Route:** `/calculators/vehicle-mileage-tracker`

### Parking Cost Calculator

- **Calculator id:** `parking_cost_calculator`
- **Formula id:** `daily.parking`
- **Expression:** `cost = min(ceil(billable minutes / 60) × hourly, dailyMax)`
- **Assumptions:** Partial hours round up to the next hour. A departure before arrival means overnight parking.
- **Route:** `/calculators/parking-cost-calculator`

### Commute Cost Calculator

- **Calculator id:** `commute_cost_calculator`
- **Formula id:** `daily.commute`
- **Expression:** `carYear = (fuel + parking) × days + fixed; transitYear = fare × days`
- **Assumptions:** Fuel economy and prices are averages you provide. Depreciation is only included if you enter fixed costs.
- **Route:** `/calculators/commute-cost-calculator`

### Luggage Weight Planner

- **Calculator id:** `luggage_weight_planner`
- **Formula id:** `daily.luggage`
- **Expression:** `total = Σ item weight × quantity`
- **Assumptions:** Airline limits vary; enter your fare's actual limit. Scale accuracy is not guaranteed.
- **Route:** `/calculators/luggage-weight-planner`

## Shopping

### Shopping List

- **Calculator id:** `shopping_list`
- **Formula id:** `daily.shopping_list`
- **Expression:** `total = Σ quantity × price`
- **Assumptions:** Prices are per item and entered by you. No retailer availability or prices are fetched.
- **Route:** `/calculators/shopping-list`

### Grocery List

- **Calculator id:** `grocery_list`
- **Formula id:** `daily.grocery`
- **Expression:** `merge same item+unit; total = Σ quantity × price`
- **Assumptions:** Matching item and unit lines are merged. Prices are yours; no store data is used.
- **Route:** `/calculators/grocery-list`

### Product Price Comparison

- **Calculator id:** `product_price_comparison`
- **Formula id:** `daily.product_comparison`
- **Expression:** `unitPrice = (price + shipping) / quantity; value = quality / unitPrice`
- **Assumptions:** Quality is your 1–10 rating. All products must share the same unit.
- **Route:** `/calculators/product-price-comparison`

### Unit Price Comparison

- **Calculator id:** `unit_price_comparison`
- **Formula id:** `daily.unit_price`
- **Expression:** `unitPrice = (price + shipping) / quantity`
- **Assumptions:** Same unit for all products. Shipping is included when comparing.
- **Route:** `/calculators/unit-price-comparison`

### Shopping Budget Tracker

- **Calculator id:** `shopping_budget_tracker`
- **Formula id:** `daily.shopping_budget`
- **Expression:** `spent = Σ price; remaining = budget − spent`
- **Assumptions:** Each line is one purchase at its listed price. Categories are yours.
- **Route:** `/calculators/shopping-budget-tracker`

### Discount Comparison

- **Calculator id:** `discount_comparison`
- **Formula id:** `daily.discount`
- **Expression:** `final = price × (1 − percent/100) − flat`
- **Assumptions:** The percent applies before the flat amount. Prices are yours; no store offers are fetched.
- **Route:** `/calculators/discount-comparison`

### Bulk Purchase Savings Calculator

- **Calculator id:** `bulk_purchase_savings`
- **Formula id:** `daily.bulk`
- **Expression:** `annualSavings = (regularUnit − bulkUnit) × annualUsage`
- **Assumptions:** Your annual usage is constant. Storage waste and expiry are not modelled.
- **Route:** `/calculators/bulk-purchase-savings`

### Coupon Savings Calculator

- **Calculator id:** `coupon_savings`
- **Formula id:** `daily.coupons`
- **Expression:** `running = running − coupon(running)`
- **Assumptions:** Percent coupons apply to the running total. Non-stackable coupons cannot combine with others.
- **Route:** `/calculators/coupon-savings`

### Subscription Tracker

- **Calculator id:** `subscription_tracker`
- **Formula id:** `daily.subscriptions`
- **Expression:** `monthly = cost / monthsPerCycle`
- **Assumptions:** Weekly means 52 weeks per year (12/52 months). Prices are yours; no bank data is accessed.
- **Route:** `/calculators/subscription-tracker`

### Purchase Decision Comparison

- **Calculator id:** `purchase_decision_comparison`
- **Formula id:** `daily.purchase_decision`
- **Expression:** `total = price + annualCost × years; perYear = total / years`
- **Assumptions:** Resale value is capped at the purchase price. Repairs and inflation are not modelled beyond the annual cost.
- **Route:** `/calculators/purchase-decision-comparison`

## Household

### Household Inventory Tracker

- **Calculator id:** `household_inventory_tracker`
- **Formula id:** `daily.household_inventory`
- **Expression:** `value = Σ quantity × unit value; coverage = value × (1 + buffer)`
- **Assumptions:** Values are replacement estimates you enter. Nothing is uploaded; the page stores lists locally.
- **Route:** `/calculators/household-inventory-tracker`

### Home Maintenance Planner

- **Calculator id:** `home_maintenance_planner`
- **Formula id:** `daily.home_maintenance`
- **Expression:** `nextDue = lastDone + frequency`
- **Assumptions:** Frequencies are yours; seasonal and safety checks still need local rules. This is an estimate based on the values you enter. Appliance ratings, tariffs and distances vary; check your bill or meter.
- **Route:** `/calculators/home-maintenance-planner`

### Cleaning Schedule Planner

- **Calculator id:** `cleaning_schedule_planner`
- **Formula id:** `daily.cleaning`
- **Expression:** `assign each room instance to the lightest day`
- **Assumptions:** Frequencies are per week. Minutes per clean are yours.
- **Route:** `/calculators/cleaning-schedule-planner`

### Moving House Checklist

- **Calculator id:** `moving_house_checklist`
- **Formula id:** `daily.moving`
- **Expression:** `due = moveDate + offsetDays`
- **Assumptions:** Tasks and offsets are a general template. Your lease, country and movers add requirements.
- **Route:** `/calculators/moving-house-checklist`

### Electricity Consumption Calculator

- **Calculator id:** `electricity_consumption_calculator`
- **Formula id:** `daily.electricity_consumption`
- **Expression:** `kWh = current − previous; monthly = daily × 30`
- **Assumptions:** Readings are cumulative kWh from your meter. Tariffs are yours; no utility data is fetched.
- **Route:** `/calculators/electricity-consumption-calculator`

### Electricity Cost Calculator

- **Calculator id:** `electricity_cost_calculator`
- **Formula id:** `daily.electricity_cost`
- **Expression:** `total = kWh·tariff + standing + tax`
- **Assumptions:** One flat tariff; time-of-use rates are not modelled. This is an estimate based on the values you enter. Appliance ratings, tariffs and distances vary; check your bill or meter.
- **Route:** `/calculators/electricity-cost-calculator`

### Water Consumption Calculator

- **Calculator id:** `water_consumption_calculator`
- **Formula id:** `daily.water`
- **Expression:** `daily litres = Σ flow × minutes; cost = m³ × tariff`
- **Assumptions:** Flow rates are typical values you can adjust. 1 m³ = 1,000 litres. This is an estimate based on the values you enter. Appliance ratings, tariffs and distances vary; check your bill or meter.
- **Route:** `/calculators/water-consumption-calculator`

### Appliance Running Cost Calculator

- **Calculator id:** `appliance_running_cost_calculator`
- **Formula id:** `daily.appliance_cost`
- **Expression:** `kWh = watts / 1000 × hours × days`
- **Assumptions:** Wattage is the appliance's rated or measured average power. Standby and duty cycles are not modelled unless you enter average wattage. This is an estimate based on the values you enter. Appliance ratings, tariffs and distances vary; check your bill or meter.
- **Route:** `/calculators/appliance-running-cost-calculator`

### Household Chore Planner

- **Calculator id:** `household_chore_planner`
- **Formula id:** `daily.chores`
- **Expression:** `assign each chore to the person with the most remaining capacity`
- **Assumptions:** Capacities and chore times are yours. Over-capacity chores are listed as unassigned.
- **Route:** `/calculators/household-chore-planner`

### Room Organization Planner

- **Calculator id:** `room_organization_planner`
- **Formula id:** `daily.room_organization`
- **Expression:** `zoneMinutes = items × minutesEach; sessions = ceil(total / available)`
- **Assumptions:** Minutes per item are estimates you set. Decluttering decisions stay yours.
- **Route:** `/calculators/room-organization-planner`

## Cooking

### Weekly Meal Planner

- **Calculator id:** `weekly_meal_planner`
- **Formula id:** `daily.meal_planner`
- **Expression:** `day meals = entries matching the weekday`
- **Assumptions:** Days are matched by their first three letters. Templates are general, not dietary advice.
- **Route:** `/calculators/weekly-meal-planner`

### Recipe Organizer

- **Calculator id:** `recipe_organizer`
- **Formula id:** `daily.recipe_organizer`
- **Expression:** `average = Σ minutes / recipes`
- **Assumptions:** Times are your estimates. Categories are yours.
- **Route:** `/calculators/recipe-organizer`

### Recipe Serving Adjuster

- **Calculator id:** `recipe_serving_adjuster`
- **Formula id:** `daily.recipe_scale`
- **Expression:** `factor = target / original; quantity × factor`
- **Assumptions:** Scaling is linear. Cook time and pan size do not scale linearly. Expiry dates and substitutions are general guidance, not a food-safety guarantee. When in doubt, throw it out.
- **Route:** `/calculators/recipe-serving-adjuster`

### Ingredient Substitution Reference

- **Calculator id:** `ingredient_substitution_reference`
- **Formula id:** `daily.substitutions`
- **Expression:** `match ingredient and reason`
- **Assumptions:** Ratios are common culinary guidance from standard recipe practice. Allergy or medical diets need label checks and professional advice.
- **Route:** `/calculators/ingredient-substitution-reference`

### Kitchen Timer

- **Calculator id:** `kitchen_timer`
- **Formula id:** `daily.kitchen_timer`
- **Expression:** `remaining = endTimestamp − now`
- **Assumptions:** Timers are timestamp-based so a background tab cannot drift them. Browser alarms are best-effort. Expiry dates and substitutions are general guidance, not a food-safety guarantee. When in doubt, throw it out.
- **Route:** `/calculators/kitchen-timer`

### Cooking Schedule Planner

- **Calculator id:** `cooking_schedule_planner`
- **Formula id:** `daily.cooking_schedule`
- **Expression:** `start = serve − (prep + cook + rest)`
- **Assumptions:** Dishes are independent; equipment conflicts are not modelled. Times are yours.
- **Route:** `/calculators/cooking-schedule-planner`

### Grocery Quantity Planner

- **Calculator id:** `grocery_quantity_planner`
- **Formula id:** `daily.grocery_quantities`
- **Expression:** `quantity = Σ servings(meal) × perServing`
- **Assumptions:** Per-serving amounts are yours. Same ingredient and unit lines are merged.
- **Route:** `/calculators/grocery-quantity-planner`

### Meal Cost Calculator

- **Calculator id:** `meal_cost_calculator`
- **Formula id:** `daily.meal_cost`
- **Expression:** `cost = packagePrice × used / packageQty`
- **Assumptions:** A line cannot use more than one package; split it instead. Prices are yours.
- **Route:** `/calculators/meal-cost-calculator`

### Pantry Inventory Tracker

- **Calculator id:** `pantry_inventory_tracker`
- **Formula id:** `daily.pantry`
- **Expression:** `low when quantity ≤ threshold`
- **Assumptions:** Dates are estimates you enter. Expiry dates and substitutions are general guidance, not a food-safety guarantee. When in doubt, throw it out.
- **Route:** `/calculators/pantry-inventory-tracker`

### Food Expiry Tracker

- **Calculator id:** `food_expiry_tracker`
- **Formula id:** `daily.expiry`
- **Expression:** `daysLeft = expires − today`
- **Assumptions:** Dates are printed or estimated dates you enter. Expiry dates and substitutions are general guidance, not a food-safety guarantee. When in doubt, throw it out.
- **Route:** `/calculators/food-expiry-tracker`

## Family

### Family Schedule Planner

- **Calculator id:** `family_schedule_planner`
- **Formula id:** `daily.family_schedule`
- **Expression:** `conflict when next.start < previous.end on the same day`
- **Assumptions:** Times are on one local clock. Events for different people never conflict with each other.
- **Route:** `/calculators/family-schedule-planner`

### Family Chore Assignment Tool

- **Calculator id:** `family_chore_assignment_tool`
- **Formula id:** `daily.family_chores`
- **Expression:** `assign to the least-loaded member with age ≥ minimum`
- **Assumptions:** Minimum ages are your household rules. Chores with no eligible member are listed separately.
- **Route:** `/calculators/family-chore-assignment-tool`

### Gift Idea Organizer

- **Calculator id:** `gift_idea_organizer`
- **Formula id:** `daily.gift_ideas`
- **Expression:** `planned = Σ idea prices`
- **Assumptions:** Prices are estimates you enter. Status like “bought” is yours.
- **Route:** `/calculators/gift-idea-organizer`

### Gift Budget Planner

- **Calculator id:** `gift_budget_planner`
- **Formula id:** `daily.gift_budget`
- **Expression:** `auto allocation = unallocated / people without an allocation`
- **Assumptions:** Spending is yours; no shops are contacted.
- **Route:** `/calculators/gift-budget-planner`

### Party Planner

- **Calculator id:** `party_planner`
- **Formula id:** `daily.party`
- **Expression:** `drinks = guests × ceil(2 + (hours − 1)); perGuest = budget / guests`
- **Assumptions:** Two drinks in the first hour, one per hour after. Portions are planning estimates, not dietary advice.
- **Route:** `/calculators/party-planner`

### Wedding Planning Checklist

- **Calculator id:** `wedding_planning_checklist`
- **Formula id:** `daily.wedding_checklist`
- **Expression:** `due = weddingDate + offsetDays`
- **Assumptions:** A general template; venues and cultures have their own requirements. No vendor is booked or contacted.
- **Route:** `/calculators/wedding-planning-checklist`

### Wedding Budget Planner

- **Calculator id:** `wedding_budget_planner`
- **Formula id:** `daily.wedding_budget`
- **Expression:** `recommended = total × category%; remaining = total − actual`
- **Assumptions:** The split is a planning heuristic, not a market quote. Actual amounts are yours.
- **Route:** `/calculators/wedding-budget-planner`

### Group Expense Organizer

- **Calculator id:** `group_expense_organizer`
- **Formula id:** `daily.group_expenses`
- **Expression:** `balance = paid − share`
- **Assumptions:** Expenses are split equally among the people sharing each one. Transfers are suggestions, not payments.
- **Route:** `/calculators/group-expense-organizer`

### Group Availability Planner

- **Calculator id:** `group_availability_planner`
- **Formula id:** `daily.group_availability`
- **Expression:** `free = candidates − union(busy)`
- **Assumptions:** Each date is either free or busy for a member. No calendars are accessed; you enter busy dates.
- **Route:** `/calculators/group-availability-planner`

### Secret Santa Assignment Tool

- **Calculator id:** `secret_santa_assignment_tool`
- **Formula id:** `daily.secret_santa`
- **Expression:** `shuffle(seed) until no giver = receiver and no exclusions`
- **Assumptions:** The shuffle is reproducible but not cryptographically secure. Exclusions are optional and mutual exclusion must be entered for both people.
- **Route:** `/calculators/secret-santa-assignment-tool`

## Decisions

### Weighted Decision Matrix

- **Calculator id:** `weighted_decision_matrix`
- **Formula id:** `daily.weighted_matrix`
- **Expression:** `total(option) = Σ score(criterion) × weight(criterion)`
- **Assumptions:** Scores are 0–10 per criterion in criteria order. Weights are relative, not percentages. Scores make your own criteria transparent; they do not make a decision objectively correct.
- **Route:** `/calculators/weighted-decision-matrix`

### Pros and Cons Analyzer

- **Calculator id:** `pros_cons_analyzer`
- **Formula id:** `daily.pros_cons`
- **Expression:** `net = Σ pros − Σ cons; balance = pros / (pros + cons)`
- **Assumptions:** Weights are your importance ratings. Scores make your own criteria transparent; they do not make a decision objectively correct.
- **Route:** `/calculators/pros-cons-analyzer`

### Random Activity Picker

- **Calculator id:** `random_activity_picker`
- **Formula id:** `daily.random_picker`
- **Expression:** `weighted draw with a seeded xorshift PRNG`
- **Assumptions:** The same seed always gives the same picks. This is a fun picker, not a secure random generator.
- **Route:** `/calculators/random-activity-picker`

### Priority Ranking Tool

- **Calculator id:** `priority_ranking_tool`
- **Formula id:** `daily.priority`
- **Expression:** `score = urgency·0.4 + importance·0.4 − effort·0.2 + 2`
- **Assumptions:** Each factor is rated 1–10. The formula is a stated heuristic, not a hidden algorithm. Scores make your own criteria transparent; they do not make a decision objectively correct.
- **Route:** `/calculators/priority-ranking-tool`

### Choice Comparison Tool

- **Calculator id:** `choice_comparison_tool`
- **Formula id:** `daily.choice_comparison`
- **Expression:** `score = wins − losses`
- **Assumptions:** Each matchup is a single win you record. Ties are reported, not broken arbitrarily. Scores make your own criteria transparent; they do not make a decision objectively correct.
- **Route:** `/calculators/choice-comparison-tool`

## Digital

### Bookmark Organizer

- **Calculator id:** `bookmark_organizer`
- **Formula id:** `daily.bookmarks`
- **Expression:** `duplicates = urls with count > 1`
- **Assumptions:** You paste bookmarks yourself; browser bookmarks are never read. Only http(s) links are accepted.
- **Route:** `/calculators/bookmark-organizer`

### Reading List Tracker

- **Calculator id:** `reading_list_tracker`
- **Formula id:** `daily.reading_list`
- **Expression:** `progress = pagesRead / pages`
- **Assumptions:** Page counts and progress are yours. No book service is contacted.
- **Route:** `/calculators/reading-list-tracker`

### Movie and TV Watchlist

- **Calculator id:** `movie_tv_watchlist`
- **Formula id:** `daily.watchlist`
- **Expression:** `series progress = watched episodes / episodes`
- **Assumptions:** Episode counts are only required for series. Ratings are your own 1–10 scores.
- **Route:** `/calculators/movie-tv-watchlist`

### Personal Collection Tracker

- **Calculator id:** `personal_collection_tracker`
- **Formula id:** `daily.collection`
- **Expression:** `value = Σ quantity × unit value`
- **Assumptions:** Values are your estimates. Stored locally on the page; nothing is uploaded.
- **Route:** `/calculators/personal-collection-tracker`

### Digital File Organization Planner

- **Calculator id:** `digital_file_organization_planner`
- **Formula id:** `daily.file_organization`
- **Expression:** `folder(file) = scheme key; cleanup = size ≥ large or age ≥ old`
- **Assumptions:** Only the file names and sizes you paste are used; no files are accessed. Suggested folders are a plan, never automatic moves.
- **Route:** `/calculators/digital-file-organization-planner`

## Mathematics

### Basic calculator

- **Calculator id:** `basic_calculator`
- **Formula id:** `basic_arithmetic_expression`
- **Expression:** `evaluate(expression) with + − × ÷ % ^ and parentheses`
- **Assumptions:** Expressions are limited to 256 characters and 256 tokens.
- **Source:** Standard arithmetic precedence rules
- **Route:** `/calculators/basic`

### Scientific calculator

- **Calculator id:** `scientific_calculator`
- **Formula id:** `scientific_expression`
- **Expression:** `evaluate(expression, angleMode)`
- **Assumptions:** Supported functions: sqrt, abs, round, floor, ceil, ln, log, exp, sin, cos, tan, asin, acos, atan, min, max, pow. Constants: pi, e, tau.
- **Source:** Standard scientific function definitions
- **Route:** `/calculators/scientific`

### Fraction calculator

- **Calculator id:** `fraction_calculator`
- **Formula id:** `fraction_arithmetic`
- **Expression:** `a/b ± c/d = (ad ± cb) / bd, reduced by the greatest common divisor`
- **Assumptions:** Denominators must be non-zero. Parts must fit exact integer arithmetic.
- **Source:** Rational number arithmetic
- **Route:** `/calculators/fractions`

### Mixed number calculator

- **Calculator id:** `mixed_number_calculator`
- **Formula id:** `mixed_number_arithmetic`
- **Expression:** `w n/d = (w·d + n)/d, then apply fraction arithmetic`
- **Assumptions:** Denominators must be positive. Each numerator must be smaller than its denominator.
- **Source:** Rational number arithmetic
- **Route:** `/calculators/mixed-numbers`

### Decimal calculator

- **Calculator id:** `decimal_calculator`
- **Formula id:** `decimal_arithmetic`
- **Expression:** `arbitrary-precision decimal operation on the input digits`
- **Assumptions:** Division is rounded to 20 decimal places (half-even).
- **Source:** IEEE 754 decimal arithmetic principles
- **Route:** `/calculators/decimals`

### Ratio calculator

- **Calculator id:** `ratio_calculator`
- **Formula id:** `ratio_simplify`
- **Expression:** `a : b = (a ÷ g) : (b ÷ g) where g = gcd(|a|, |b|)`
- **Assumptions:** The second term must not be zero.
- **Source:** Ratio and proportion definitions
- **Route:** `/calculators/ratio`

### Proportion calculator

- **Calculator id:** `proportion_calculator`
- **Formula id:** `proportion_solve`
- **Expression:** `x = (b × c) ÷ a`
- **Variables:** a, b, c known terms; x missing fourth term
- **Assumptions:** The first term must not be zero.
- **Source:** Cross multiplication
- **Route:** `/calculators/proportion`

### Average calculator

- **Calculator id:** `average_calculator`
- **Formula id:** `average_mean`
- **Expression:** `mean = Σx / n; median = middle ordered value; mode = most frequent value`
- **Source:** Descriptive statistics
- **Route:** `/calculators/average`

### Greatest common divisor calculator

- **Calculator id:** `gcd_calculator`
- **Formula id:** `gcd_euclid`
- **Expression:** `gcd(a, b) = gcd(b, a mod b), applied across the list`
- **Assumptions:** At least one number must be non-zero.
- **Source:** Euclidean algorithm
- **Route:** `/calculators/gcd`

### Least common multiple calculator

- **Calculator id:** `lcm_calculator`
- **Formula id:** `lcm_definition`
- **Expression:** `lcm(a, b) = |a × b| ÷ gcd(a, b), applied across the list`
- **Assumptions:** Numbers must be whole and within safe integer range.
- **Source:** Euclidean algorithm
- **Route:** `/calculators/lcm`

### Prime number checker

- **Calculator id:** `prime_number_checker`
- **Formula id:** `primality_trial_division`
- **Expression:** `n is prime ⇔ n > 1 and no integer d, 2 ≤ d ≤ √n, divides n`
- **Assumptions:** Numbers up to 1,000,000,000,000 are tested.
- **Source:** Definition of a prime number
- **Route:** `/calculators/prime-checker`

### Prime factorization calculator

- **Calculator id:** `prime_factorization_calculator`
- **Formula id:** `fundamental_theorem_arithmetic`
- **Expression:** `n = p₁^a₁ × p₂^a₂ × … × pₖ^aₖ`
- **Assumptions:** The number must be between 2 and 1,000,000,000,000.
- **Source:** Fundamental theorem of arithmetic
- **Route:** `/calculators/prime-factorization`

### Factor calculator

- **Calculator id:** `factor_calculator`
- **Formula id:** `divisor_enumeration`
- **Expression:** `d divides n ⇔ n mod d = 0, for 1 ≤ d ≤ √n (and n/d)`
- **Assumptions:** The number must be between 1 and 1,000,000,000,000.
- **Source:** Elementary number theory
- **Route:** `/calculators/factors`

### Multiples calculator

- **Calculator id:** `multiples_calculator`
- **Formula id:** `multiples_definition`
- **Expression:** `multiples of n: n, 2n, 3n, …`
- **Assumptions:** The count is limited to 100.
- **Source:** Multiplication
- **Route:** `/calculators/multiples`

### Exponent calculator

- **Calculator id:** `exponent_calculator`
- **Formula id:** `exponentiation`
- **Expression:** `result = base^exponent`
- **Assumptions:** A negative base with a fractional exponent has no real result. Zero to a negative power is undefined.
- **Source:** Exponentiation rules
- **Route:** `/calculators/exponent`

### Square root calculator

- **Calculator id:** `square_root_calculator`
- **Formula id:** `square_root`
- **Expression:** `√n = n^(1/2), n ≥ 0`
- **Assumptions:** The principal (non-negative) root is returned for real numbers.
- **Source:** Radical definitions
- **Route:** `/calculators/square-root`

### Cube root calculator

- **Calculator id:** `cube_root_calculator`
- **Formula id:** `cube_root`
- **Expression:** `∛n = n^(1/3) (real root, sign preserved)`
- **Source:** Radical definitions
- **Route:** `/calculators/cube-root`

### Nth root calculator

- **Calculator id:** `nth_root_calculator`
- **Formula id:** `nth_root`
- **Expression:** `ⁿ√x = x^(1/n); for even n require x ≥ 0`
- **Assumptions:** Odd indices accept negative radicands; even indices do not.
- **Source:** Radical definitions
- **Route:** `/calculators/nth-root`

### Logarithm calculator

- **Calculator id:** `logarithm_calculator`
- **Formula id:** `logarithm_change_of_base`
- **Expression:** `log_b(x) = ln(x) / ln(b)`
- **Assumptions:** x > 0 and b > 0, b ≠ 1.
- **Source:** Logarithm identities
- **Route:** `/calculators/logarithm`

### Natural logarithm calculator

- **Calculator id:** `natural_logarithm_calculator`
- **Formula id:** `natural_logarithm`
- **Expression:** `ln(x) = log_e(x), x > 0`
- **Assumptions:** x must be greater than zero.
- **Source:** Logarithm definition
- **Route:** `/calculators/natural-logarithm`

### Absolute value calculator

- **Calculator id:** `absolute_value_calculator`
- **Formula id:** `absolute_value`
- **Expression:** `|x| = x if x ≥ 0, else −x`
- **Source:** Absolute value definition
- **Route:** `/calculators/absolute-value`

### Modulo calculator

- **Calculator id:** `modulo_calculator`
- **Formula id:** `modulo_remainder`
- **Expression:** `a = q·b + r, r = a mod b`
- **Assumptions:** The divisor must not be zero.
- **Source:** Euclidean division
- **Route:** `/calculators/modulo`

### Rounding calculator

- **Calculator id:** `rounding_calculator`
- **Formula id:** `rounding`
- **Expression:** `round(x, places, mode)`
- **Assumptions:** Places are limited to 0–15.
- **Source:** Standard rounding conventions
- **Route:** `/calculators/rounding`

### Significant figures calculator

- **Calculator id:** `significant_figures_calculator`
- **Formula id:** `significant_figures`
- **Expression:** `leading zeros are not significant; interior and trailing (with a decimal) zeros are`
- **Assumptions:** Written as text so trailing zeros are preserved.
- **Source:** Standard significant-figure rules
- **Route:** `/calculators/significant-figures`

### Linear Equation Solver

- **Calculator id:** `linear_equation_solver`
- **Formula id:** `algebra.linear_equation`
- **Expression:** `a x + b = c → x = (c − b) / a`
- **Variables:** a = coefficient of x, b = constant term, c = right-hand side
- **Assumptions:** a ≠ 0 so the equation is genuinely linear.
- **Source:** Elementary algebra
- **Route:** `/calculators/linear-equation-solver`

### Quadratic Equation Solver

- **Calculator id:** `quadratic_equation_solver`
- **Formula id:** `algebra.quadratic_equation`
- **Expression:** `x = (−b ± √(b² − 4ac)) / (2a)`
- **Variables:** a, b, c = coefficients of a x² + b x + c = 0
- **Assumptions:** a ≠ 0. Complex roots are reported as text, not as numbers.
- **Source:** Quadratic formula
- **Route:** `/calculators/quadratic-equation-solver`

### Cubic Equation Solver

- **Calculator id:** `cubic_equation_solver`
- **Formula id:** `algebra.cubic_equation`
- **Expression:** `a x³ + b x² + c x + d = 0`
- **Variables:** a, b, c, d = coefficients
- **Assumptions:** a ≠ 0. Roots are isolated on monotonic intervals and refined by bisection and Newton steps, then rounded to 12 significant digits.
- **Source:** Fundamental theorem of algebra; numerical root isolation
- **Route:** `/calculators/cubic-equation-solver`

### Quartic Equation Solver

- **Calculator id:** `quartic_equation_solver`
- **Formula id:** `algebra.quartic_equation`
- **Expression:** `a x⁴ + b x³ + c x² + d x + e = 0`
- **Variables:** a, b, c, d, e = coefficients
- **Assumptions:** a ≠ 0. Real roots are isolated between the derivative's critical points and refined numerically; complex roots are not listed.
- **Source:** Fundamental theorem of algebra; numerical root isolation
- **Route:** `/calculators/quartic-equation-solver`

### Polynomial Addition Calculator

- **Calculator id:** `polynomial_addition_calculator`
- **Formula id:** `algebra.polynomial_addition`
- **Expression:** `r(x) = p(x) + q(x), adding coefficients of equal powers`
- **Variables:** p, q = input polynomials (degree ≤ 20)
- **Source:** Polynomial algebra
- **Route:** `/calculators/polynomial-addition`

### Polynomial Subtraction Calculator

- **Calculator id:** `polynomial_subtraction_calculator`
- **Formula id:** `algebra.polynomial_subtraction`
- **Expression:** `r(x) = p(x) − q(x), subtracting coefficients of equal powers`
- **Variables:** p, q = input polynomials (degree ≤ 20)
- **Source:** Polynomial algebra
- **Route:** `/calculators/polynomial-subtraction`

### Polynomial Multiplication Calculator

- **Calculator id:** `polynomial_multiplication_calculator`
- **Formula id:** `algebra.polynomial_multiplication`
- **Expression:** `r(x) = p(x) · q(x) = Σ (p_i · q_j) x^(i + j)`
- **Variables:** p, q = input polynomials
- **Assumptions:** The product degree must stay at or below 20.
- **Source:** Polynomial algebra
- **Route:** `/calculators/polynomial-multiplication`

### Polynomial Division Calculator

- **Calculator id:** `polynomial_division_calculator`
- **Formula id:** `algebra.polynomial_division`
- **Expression:** `p(x) = q(x) · d(x) + r(x), deg r < deg d`
- **Variables:** p = dividend, d = divisor, q = quotient, r = remainder
- **Assumptions:** The divisor must not be the zero polynomial. Numeric coefficients are used, so a near-zero remainder is cleaned to zero.
- **Source:** Polynomial long division
- **Route:** `/calculators/polynomial-division`

### Polynomial Evaluation Calculator

- **Calculator id:** `polynomial_evaluation_calculator`
- **Formula id:** `algebra.polynomial_evaluation`
- **Expression:** `p(x) = a_n x^n + … + a_1 x + a_0, evaluated by Horner's method`
- **Variables:** x = point of evaluation
- **Assumptions:** The polynomial degree is at most 20.
- **Source:** Horner's method
- **Route:** `/calculators/polynomial-evaluation`

### Polynomial Factorization Calculator

- **Calculator id:** `polynomial_factorization_calculator`
- **Formula id:** `algebra.polynomial_factorization`
- **Expression:** `p(x) = k · x^m · Π (q x − p) · r(x)`
- **Variables:** p/q = rational roots, r = remaining factor
- **Assumptions:** Coefficients must be integers with magnitude at most 1,000,000. The factor text is exact over the rationals; the remaining factor may be irreducible.
- **Source:** Rational root theorem; factor theorem
- **Route:** `/calculators/polynomial-factorization`

### Simplify Algebraic Expressions

- **Calculator id:** `simplify_algebraic_expressions`
- **Formula id:** `algebra.simplify_expression`
- **Expression:** `collect equal powers of x and add their coefficients`
- **Variables:** x = single variable
- **Assumptions:** Only one-variable polynomial expressions in x are supported (no division by expressions, radicals or trigonometry). Degree is limited to 20.
- **Source:** Polynomial algebra
- **Route:** `/calculators/simplify-algebraic-expressions`

### Expand Algebraic Expressions

- **Calculator id:** `expand_algebraic_expressions`
- **Formula id:** `algebra.expand_expression`
- **Expression:** `distribute products over sums and apply integer powers`
- **Variables:** x = single variable
- **Assumptions:** Only one-variable polynomial expressions in x are supported. Degree is limited to 20.
- **Source:** Distributive law
- **Route:** `/calculators/expand-algebraic-expressions`

### Two-Variable Equation System Solver

- **Calculator id:** `two_variable_equation_system_solver`
- **Formula id:** `algebra.two_variable_system`
- **Expression:** `A · [x, y]ᵀ = b solved by Gaussian elimination`
- **Variables:** one augmented row per equation: a b | c
- **Assumptions:** Exactly two equations with two unknowns. The coefficient matrix must be non-singular for a unique solution.
- **Source:** Gaussian elimination
- **Route:** `/calculators/two-variable-equation-system-solver`

### Three-Variable Equation System Solver

- **Calculator id:** `three_variable_equation_system_solver`
- **Formula id:** `algebra.three_variable_system`
- **Expression:** `A · [x, y, z]ᵀ = b solved by Gaussian elimination`
- **Variables:** one augmented row per equation: a b c | d
- **Assumptions:** Exactly three equations with three unknowns. The coefficient matrix must be non-singular for a unique solution.
- **Source:** Gaussian elimination
- **Route:** `/calculators/three-variable-equation-system-solver`

### Linear Inequality Solver

- **Calculator id:** `linear_inequality_solver`
- **Formula id:** `algebra.linear_inequality`
- **Expression:** `a x + b ⋚ c → x ⋚ (c − b) / a (direction flips when a < 0)`
- **Variables:** a = coefficient, b = constant, c = right-hand side
- **Assumptions:** a ≠ 0.
- **Source:** Elementary algebra
- **Route:** `/calculators/linear-inequality-solver`

### Quadratic Inequality Solver

- **Calculator id:** `quadratic_inequality_solver`
- **Formula id:** `algebra.quadratic_inequality`
- **Expression:** `a x² + b x + c ⋚ 0, decided by the sign of a and the real roots`
- **Variables:** a, b, c = coefficients
- **Assumptions:** a ≠ 0. The sign is analysed exactly for the reported real roots.
- **Source:** Sign analysis of quadratic functions
- **Route:** `/calculators/quadratic-inequality-solver`

### Absolute Value Equation Solver

- **Calculator id:** `absolute_value_equation_solver`
- **Formula id:** `algebra.absolute_value_equation`
- **Expression:** `|a x + b| = c → x = (−b ± c) / a, c ≥ 0`
- **Variables:** a = coefficient, b = constant, c = right-hand side
- **Assumptions:** a ≠ 0. A negative c has no solution because an absolute value is never negative.
- **Source:** Definition of absolute value
- **Route:** `/calculators/absolute-value-equation-solver`

### Exponential Equation Solver

- **Calculator id:** `exponential_equation_solver`
- **Formula id:** `algebra.exponential_equation`
- **Expression:** `a · b^x = c → x = ln(c / a) / ln(b)`
- **Variables:** a = coefficient, b = base, c = right-hand side
- **Assumptions:** a ≠ 0, b > 0 and b ≠ 1. c / a must be positive because b^x is always positive.
- **Source:** Definition of the logarithm as the inverse of exponentiation
- **Route:** `/calculators/exponential-equation-solver`

### Logarithmic Equation Solver

- **Calculator id:** `logarithmic_equation_solver`
- **Formula id:** `algebra.logarithmic_equation`
- **Expression:** `log_b(x) = c → x = b^c`
- **Variables:** b = base, c = right-hand side
- **Assumptions:** b > 0 and b ≠ 1. x must be positive, which b^c always is.
- **Source:** Definition of the logarithm
- **Route:** `/calculators/logarithmic-equation-solver`

### Arithmetic Sequence Calculator

- **Calculator id:** `arithmetic_sequence_calculator`
- **Formula id:** `algebra.arithmetic_sequence`
- **Expression:** `aₙ = a₁ + (n − 1) d`
- **Variables:** a₁ = first term, d = common difference, n = term index
- **Assumptions:** 1 ≤ n ≤ 10,000.
- **Source:** Definition of an arithmetic sequence
- **Route:** `/calculators/arithmetic-sequence`

### Geometric Sequence Calculator

- **Calculator id:** `geometric_sequence_calculator`
- **Formula id:** `algebra.geometric_sequence`
- **Expression:** `aₙ = a₁ r^(n − 1)`
- **Variables:** a₁ = first term, r = common ratio, n = term index
- **Assumptions:** 1 ≤ n ≤ 10,000. Terms must remain finite.
- **Source:** Definition of a geometric sequence
- **Route:** `/calculators/geometric-sequence`

### Arithmetic Series Calculator

- **Calculator id:** `arithmetic_series_calculator`
- **Formula id:** `algebra.arithmetic_series`
- **Expression:** `Sₙ = n (2a₁ + (n − 1) d) / 2`
- **Variables:** a₁ = first term, d = common difference, n = term count
- **Assumptions:** 1 ≤ n ≤ 10,000.
- **Source:** Sum of an arithmetic progression
- **Route:** `/calculators/arithmetic-series`

### Geometric Series Calculator

- **Calculator id:** `geometric_series_calculator`
- **Formula id:** `algebra.geometric_series`
- **Expression:** `Sₙ = a₁ (1 − rⁿ) / (1 − r) for r ≠ 1, Sₙ = n a₁ for r = 1`
- **Variables:** a₁ = first term, r = common ratio, n = term count
- **Assumptions:** 1 ≤ n ≤ 10,000. The sum must remain finite.
- **Source:** Sum of a geometric progression
- **Route:** `/calculators/geometric-series`

### Fibonacci Sequence Calculator

- **Calculator id:** `fibonacci_sequence_calculator`
- **Formula id:** `algebra.fibonacci_sequence`
- **Expression:** `F₁ = F₂ = 1, Fₙ = Fₙ₋₁ + Fₙ₋₂`
- **Variables:** n = term index
- **Assumptions:** 2 ≤ n ≤ 1474 so the value stays a finite double-precision number.
- **Source:** Definition of the Fibonacci sequence
- **Route:** `/calculators/fibonacci-sequence`

### Binomial Expansion Calculator

- **Calculator id:** `binomial_expansion_calculator`
- **Formula id:** `algebra.binomial_expansion`
- **Expression:** `(a x + b)ⁿ = Σ C(n, k) (a x)^k b^(n − k)`
- **Variables:** a = coefficient of x, b = constant, n = non-negative integer exponent
- **Assumptions:** 0 ≤ n ≤ 50. All coefficients must remain finite.
- **Source:** Binomial theorem
- **Route:** `/calculators/binomial-expansion`

### Completing the Square Calculator

- **Calculator id:** `completing_the_square_calculator`
- **Formula id:** `algebra.completing_the_square`
- **Expression:** `a x² + b x + c = a(x − h)² + k, h = −b/(2a), k = c − b²/(4a)`
- **Variables:** a, b, c = coefficients
- **Assumptions:** a ≠ 0.
- **Source:** Completing the square
- **Route:** `/calculators/completing-the-square`

### Slope-Intercept Form Calculator

- **Calculator id:** `slope_intercept_form_calculator`
- **Formula id:** `algebra.slope_intercept`
- **Expression:** `m = (y₂ − y₁) / (x₂ − x₁), b = y₁ − m x₁`
- **Variables:** (x₁, y₁), (x₂, y₂) = two points on the line
- **Assumptions:** The points must have different x-coordinates (no vertical line).
- **Source:** Analytic geometry of lines
- **Route:** `/calculators/slope-intercept-form`

### Point-Slope Form Calculator

- **Calculator id:** `point_slope_form_calculator`
- **Formula id:** `algebra.point_slope`
- **Expression:** `y − y₁ = m(x − x₁)`
- **Variables:** m = slope, (x₁, y₁) = point on the line
- **Source:** Analytic geometry of lines
- **Route:** `/calculators/point-slope-form`

### Function Evaluation Calculator

- **Calculator id:** `function_evaluation_calculator`
- **Formula id:** `algebra.function_evaluation`
- **Expression:** `f(x) = expression evaluated at x`
- **Variables:** x = input value
- **Assumptions:** Allowed functions: sqrt, abs, round, floor, ceil, ln, log, exp, sin, cos, tan, asin, acos, atan, min, max, pow. Use * for multiplication and ^ for powers; the variable is x.
- **Source:** Standard function notation
- **Route:** `/calculators/function-evaluation`

### Function Composition Calculator

- **Calculator id:** `function_composition_calculator`
- **Formula id:** `algebra.function_composition`
- **Expression:** `(f ∘ g)(x) = f(g(x))`
- **Variables:** f, g = function expressions in x, x = input value
- **Assumptions:** Allowed functions: sqrt, abs, round, floor, ceil, ln, log, exp, sin, cos, tan, asin, acos, atan, min, max, pow. The output of g must lie in the domain of f.
- **Source:** Definition of function composition
- **Route:** `/calculators/function-composition`

### Circle Area Calculator

- **Calculator id:** `circle_area_calculator`
- **Formula id:** `geometry.circle_area`
- **Expression:** `A = πr²`
- **Variables:** r = radius
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/circle-area`

### Circle Circumference Calculator

- **Calculator id:** `circle_circumference_calculator`
- **Formula id:** `geometry.circle_circumference`
- **Expression:** `C = 2πr`
- **Variables:** r = radius
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/circle-circumference`

### Circle Sector Calculator

- **Calculator id:** `circle_sector_calculator`
- **Formula id:** `geometry.circle_sector`
- **Expression:** `arc = rθ; A = ½r²θ; chord = 2r sin(θ/2)`
- **Variables:** r = radius, θ = central angle in radians
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. The central angle is measured in degrees and must be 0 < θ ≤ 360.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/circle-sector`

### Circle Segment Calculator

- **Calculator id:** `circle_segment_calculator`
- **Formula id:** `geometry.circle_segment`
- **Expression:** `A = ½r²(θ − sin θ); chord = 2r sin(θ/2); sagitta = r(1 − cos(θ/2))`
- **Variables:** r = radius, θ = central angle in radians
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. The central angle is measured in degrees and must be 0 < θ ≤ 360.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/circle-segment`

### Arc Length Calculator

- **Calculator id:** `arc_length_calculator`
- **Formula id:** `geometry.arc_length`
- **Expression:** `L = rθ`
- **Variables:** r = radius, θ = central angle in radians
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. The central angle is measured in degrees and must be 0 < θ ≤ 360.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/arc-length`

### Annulus Area Calculator

- **Calculator id:** `annulus_area_calculator`
- **Formula id:** `geometry.annulus_area`
- **Expression:** `A = π(R² − r²)`
- **Variables:** R = outer radius, r = inner radius
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. The inner radius must be smaller than the outer radius.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/annulus-area`

### Ellipse Area Calculator

- **Calculator id:** `ellipse_area_calculator`
- **Formula id:** `geometry.ellipse_area`
- **Expression:** `A = πab`
- **Variables:** a = semi-major axis, b = semi-minor axis
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. a ≥ b > 0.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/ellipse-area`

### Ellipse Perimeter Calculator

- **Calculator id:** `ellipse_perimeter_calculator`
- **Formula id:** `geometry.ellipse_perimeter`
- **Expression:** `P ≈ π(a + b)(1 + 3h/(10 + √(4 − 3h))), h = ((a − b)/(a + b))²`
- **Variables:** a = semi-major axis, b = semi-minor axis
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. a ≥ b > 0. This is Ramanujan's second approximation; the exact perimeter is a complete elliptic integral.
- **Source:** Ramanujan's approximation for the ellipse perimeter
- **Route:** `/calculators/ellipse-perimeter`

### Triangle Area Calculator

- **Calculator id:** `triangle_area_calculator`
- **Formula id:** `geometry.triangle_area`
- **Expression:** `A = √(s(s − a)(s − b)(s − c)), s = (a + b + c)/2`
- **Variables:** a, b, c = side lengths
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. The sides must satisfy the triangle inequality.
- **Source:** Heron's formula
- **Route:** `/calculators/triangle-area`

### Triangle Perimeter Calculator

- **Calculator id:** `triangle_perimeter_calculator`
- **Formula id:** `geometry.triangle_perimeter`
- **Expression:** `P = a + b + c`
- **Variables:** a, b, c = side lengths
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. The sides must satisfy the triangle inequality.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/triangle-perimeter`

### Right Triangle Calculator

- **Calculator id:** `right_triangle_calculator`
- **Formula id:** `geometry.right_triangle`
- **Expression:** `a² + b² = c²; sin α = a/c; tan α = a/b`
- **Variables:** a, b = legs, c = hypotenuse, α = acute angle opposite a
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. The acute angle α is opposite leg a. Unused fields are ignored for the selected mode.
- **Source:** Standard trigonometry
- **Route:** `/calculators/right-triangle`

### Equilateral Triangle Calculator

- **Calculator id:** `equilateral_triangle_calculator`
- **Formula id:** `geometry.equilateral_triangle`
- **Expression:** `A = (√3/4)s²; h = (√3/2)s; r = s√3/6; R = s√3/3`
- **Variables:** s = side, h = height, r = inradius, R = circumradius
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/equilateral-triangle`

### Isosceles Triangle Calculator

- **Calculator id:** `isosceles_triangle_calculator`
- **Formula id:** `geometry.isosceles_triangle`
- **Expression:** `A = (b/4)√(4a² − b²); h = √(a² − (b/2)²); apex = 2 asin(b/2a)`
- **Variables:** a = equal sides, b = base, h = height
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. The base must be shorter than twice the equal side.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/isosceles-triangle`

### Scalene Triangle Calculator

- **Calculator id:** `scalene_triangle_calculator`
- **Formula id:** `geometry.scalene_triangle`
- **Expression:** `A = √(s(s − a)(s − b)(s − c)); A = acos((b² + c² − a²)/2bc)`
- **Variables:** a, b, c = sides, s = semi-perimeter
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. The sides must satisfy the triangle inequality and all three must differ.
- **Source:** Law of cosines and Heron's formula
- **Route:** `/calculators/scalene-triangle`

### Heron's Formula Calculator

- **Calculator id:** `herons_formula_calculator`
- **Formula id:** `geometry.herons_formula`
- **Expression:** `A = √(s(s − a)(s − b)(s − c)), s = (a + b + c)/2`
- **Variables:** a, b, c = side lengths, s = semi-perimeter
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. The sides must satisfy the triangle inequality.
- **Source:** Heron's formula
- **Route:** `/calculators/herons-formula`

### Pythagorean Theorem Calculator

- **Calculator id:** `pythagorean_theorem_calculator`
- **Formula id:** `geometry.pythagorean_theorem`
- **Expression:** `c = √(a² + b²)`
- **Variables:** a, b = legs, c = hypotenuse
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Pythagorean theorem
- **Route:** `/calculators/pythagorean-theorem`

### Rectangle Area Calculator

- **Calculator id:** `rectangle_area_calculator`
- **Formula id:** `geometry.rectangle_area`
- **Expression:** `A = lw`
- **Variables:** l = length, w = width
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/rectangle-area`

### Rectangle Perimeter Calculator

- **Calculator id:** `rectangle_perimeter_calculator`
- **Formula id:** `geometry.rectangle_perimeter`
- **Expression:** `P = 2(l + w)`
- **Variables:** l = length, w = width
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/rectangle-perimeter`

### Square Area Calculator

- **Calculator id:** `square_area_calculator`
- **Formula id:** `geometry.square_area`
- **Expression:** `A = s²`
- **Variables:** s = side
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/square-area`

### Square Diagonal Calculator

- **Calculator id:** `square_diagonal_calculator`
- **Formula id:** `geometry.square_diagonal`
- **Expression:** `d = s√2`
- **Variables:** s = side, d = diagonal
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Pythagorean theorem
- **Route:** `/calculators/square-diagonal`

### Parallelogram Area Calculator

- **Calculator id:** `parallelogram_area_calculator`
- **Formula id:** `geometry.parallelogram_area`
- **Expression:** `A = bh; P = 2(b + s); sin α = h/s`
- **Variables:** b = base, h = height, s = adjacent side, α = angle between base and side
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. The side must be at least as long as the height.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/parallelogram-area`

### Rhombus Area Calculator

- **Calculator id:** `rhombus_area_calculator`
- **Formula id:** `geometry.rhombus_area`
- **Expression:** `A = ½d₁d₂; side = ½√(d₁² + d₂²)`
- **Variables:** d₁, d₂ = diagonals
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/rhombus-area`

### Trapezoid Area Calculator

- **Calculator id:** `trapezoid_area_calculator`
- **Formula id:** `geometry.trapezoid_area`
- **Expression:** `A = ½(b₁ + b₂)h; median = ½(b₁ + b₂)`
- **Variables:** b₁, b₂ = parallel bases, h = height
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. Leg lengths are not determined by the bases and height alone.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/trapezoid-area`

### Kite Area Calculator

- **Calculator id:** `kite_area_calculator`
- **Formula id:** `geometry.kite_area`
- **Expression:** `A = ½d₁d₂`
- **Variables:** d₁, d₂ = diagonals
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. The diagonals of a kite are perpendicular. Side lengths are not determined by the two diagonals alone.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/kite-area`

### Regular Polygon Calculator

- **Calculator id:** `regular_polygon_calculator`
- **Formula id:** `geometry.regular_polygon`
- **Expression:** `A = n s²/(4 tan(π/n)); apothem = s/(2 tan(π/n)); R = s/(2 sin(π/n))`
- **Variables:** n = number of sides, s = side length, R = circumradius
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. 3 ≤ n ≤ 100 and the polygon is regular (equilateral and equiangular).
- **Source:** Standard geometry formulas
- **Route:** `/calculators/regular-polygon`

### Polygon Interior Angle Calculator

- **Calculator id:** `polygon_interior_angle_calculator`
- **Formula id:** `geometry.polygon_interior_angle`
- **Expression:** `interior = (n − 2)180°/n; exterior = 360°/n; sum = (n − 2)180°`
- **Variables:** n = number of sides
- **Assumptions:** 3 ≤ n ≤ 100 and the polygon is regular.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/polygon-interior-angle`

### Cube Volume Calculator

- **Calculator id:** `cube_volume_calculator`
- **Formula id:** `geometry.cube_volume`
- **Expression:** `V = s³`
- **Variables:** s = side
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/cube-volume`

### Cube Surface Area Calculator

- **Calculator id:** `cube_surface_area_calculator`
- **Formula id:** `geometry.cube_surface_area`
- **Expression:** `A = 6s²`
- **Variables:** s = side
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/cube-surface-area`

### Rectangular Prism Calculator

- **Calculator id:** `rectangular_prism_calculator`
- **Formula id:** `geometry.rectangular_prism`
- **Expression:** `V = lwh; A = 2(lw + lh + wh); d = √(l² + w² + h²)`
- **Variables:** l = length, w = width, h = height, d = space diagonal
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/rectangular-prism`

### Sphere Volume Calculator

- **Calculator id:** `sphere_volume_calculator`
- **Formula id:** `geometry.sphere_volume`
- **Expression:** `V = 4/3 πr³`
- **Variables:** r = radius
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/sphere-volume`

### Sphere Surface Area Calculator

- **Calculator id:** `sphere_surface_area_calculator`
- **Formula id:** `geometry.sphere_surface_area`
- **Expression:** `A = 4πr²`
- **Variables:** r = radius
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/sphere-surface-area`

### Hemisphere Calculator

- **Calculator id:** `hemisphere_calculator`
- **Formula id:** `geometry.hemisphere`
- **Expression:** `curved = 2πr²; total = 3πr²; V = 2/3 πr³`
- **Variables:** r = radius
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/hemisphere`

### Cylinder Volume Calculator

- **Calculator id:** `cylinder_volume_calculator`
- **Formula id:** `geometry.cylinder_volume`
- **Expression:** `V = πr²h`
- **Variables:** r = radius, h = height
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/cylinder-volume`

### Cylinder Surface Area Calculator

- **Calculator id:** `cylinder_surface_area_calculator`
- **Formula id:** `geometry.cylinder_surface_area`
- **Expression:** `A = 2πr(r + h)`
- **Variables:** r = radius, h = height
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/cylinder-surface-area`

### Cone Volume Calculator

- **Calculator id:** `cone_volume_calculator`
- **Formula id:** `geometry.cone_volume`
- **Expression:** `V = ⅓πr²h; l = √(r² + h²)`
- **Variables:** r = radius, h = height, l = slant height
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/cone-volume`

### Cone Surface Area Calculator

- **Calculator id:** `cone_surface_area_calculator`
- **Formula id:** `geometry.cone_surface_area`
- **Expression:** `A = πr(r + l); l = √(r² + h²)`
- **Variables:** r = radius, h = height, l = slant height
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/cone-surface-area`

### Pyramid Volume Calculator

- **Calculator id:** `pyramid_volume_calculator`
- **Formula id:** `geometry.pyramid_volume`
- **Expression:** `V = ⅓s²h; l = √(h² + (s/2)²); lateral = 2sl`
- **Variables:** s = base side, h = height, l = slant height
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. The base is a square and the apex is above its centre.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/pyramid-volume`

### Frustum Volume Calculator

- **Calculator id:** `frustum_volume_calculator`
- **Formula id:** `geometry.frustum_volume`
- **Expression:** `V = πh/3 (r₁² + r₁r₂ + r₂²); l = √(h² + (r₁ − r₂)²)`
- **Variables:** r₁, r₂ = base radii, h = height, l = slant height
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. Both radii are positive; equal radii give a cylinder.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/frustum-volume`

### Torus Volume Calculator

- **Calculator id:** `torus_volume_calculator`
- **Formula id:** `geometry.torus_volume`
- **Expression:** `V = 2π²Rr²; A = 4π²Rr`
- **Variables:** R = major radius, r = minor radius
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. Ring torus with major radius R greater than minor radius r.
- **Source:** Pappus's centroid theorems
- **Route:** `/calculators/torus-volume`

### Capsule Volume Calculator

- **Calculator id:** `capsule_volume_calculator`
- **Formula id:** `geometry.capsule_volume`
- **Expression:** `V = πr²h + 4/3 πr³; A = 2πrh + 4πr²`
- **Variables:** r = radius, h = cylindrical height
- **Assumptions:** All lengths share one unit; areas are that unit squared and volumes that unit cubed. The capsule is a cylinder capped by two hemispheres; h = 0 gives a sphere.
- **Source:** Standard geometry formulas
- **Route:** `/calculators/capsule-volume`

### Sine calculator

- **Calculator id:** `sine_calculator`
- **Formula id:** `trigonometry.sine`
- **Expression:** `sin θ = opposite / hypotenuse`
- **Variables:** θ = angle in the selected unit
- **Assumptions:** The angle is converted to radians internally.
- **Source:** Right-triangle trigonometry
- **Route:** `/calculators/sine`

### Cosine calculator

- **Calculator id:** `cosine_calculator`
- **Formula id:** `trigonometry.cosine`
- **Expression:** `cos θ = adjacent / hypotenuse`
- **Variables:** θ = angle in the selected unit
- **Assumptions:** The angle is converted to radians internally.
- **Source:** Right-triangle trigonometry
- **Route:** `/calculators/cosine`

### Tangent calculator

- **Calculator id:** `tangent_calculator`
- **Formula id:** `trigonometry.tangent`
- **Expression:** `tan θ = sin θ / cos θ`
- **Variables:** θ = angle in the selected unit
- **Assumptions:** The tangent is undefined where cos θ = 0 (90° + 180°k).
- **Source:** Right-triangle trigonometry
- **Route:** `/calculators/tangent`

### Inverse sine calculator

- **Calculator id:** `inverse_sine_calculator`
- **Formula id:** `trigonometry.inverse_sine`
- **Expression:** `θ = asin(x), x ∈ [−1, 1]`
- **Variables:** x = sine value
- **Assumptions:** The principal value is returned in [−90°, 90°].
- **Source:** Inverse trigonometric functions
- **Route:** `/calculators/inverse-sine`

### Inverse cosine calculator

- **Calculator id:** `inverse_cosine_calculator`
- **Formula id:** `trigonometry.inverse_cosine`
- **Expression:** `θ = acos(x), x ∈ [−1, 1]`
- **Variables:** x = cosine value
- **Assumptions:** The principal value is returned in [0°, 180°].
- **Source:** Inverse trigonometric functions
- **Route:** `/calculators/inverse-cosine`

### Inverse tangent calculator

- **Calculator id:** `inverse_tangent_calculator`
- **Formula id:** `trigonometry.inverse_tangent`
- **Expression:** `θ = atan(x), x ∈ ℝ`
- **Variables:** x = tangent value
- **Assumptions:** The principal value is returned in (−90°, 90°).
- **Source:** Inverse trigonometric functions
- **Route:** `/calculators/inverse-tangent`

### Secant calculator

- **Calculator id:** `secant_calculator`
- **Formula id:** `trigonometry.secant`
- **Expression:** `sec θ = 1 / cos θ`
- **Variables:** θ = angle in the selected unit
- **Assumptions:** The secant is undefined where cos θ = 0.
- **Source:** Reciprocal trigonometric functions
- **Route:** `/calculators/secant`

### Cosecant calculator

- **Calculator id:** `cosecant_calculator`
- **Formula id:** `trigonometry.cosecant`
- **Expression:** `csc θ = 1 / sin θ`
- **Variables:** θ = angle in the selected unit
- **Assumptions:** The cosecant is undefined where sin θ = 0.
- **Source:** Reciprocal trigonometric functions
- **Route:** `/calculators/cosecant`

### Cotangent calculator

- **Calculator id:** `cotangent_calculator`
- **Formula id:** `trigonometry.cotangent`
- **Expression:** `cot θ = cos θ / sin θ = 1 / tan θ`
- **Variables:** θ = angle in the selected unit
- **Assumptions:** The cotangent is undefined where sin θ = 0.
- **Source:** Reciprocal trigonometric functions
- **Route:** `/calculators/cotangent`

### Degree to radian calculator

- **Calculator id:** `degree_to_radian_calculator`
- **Formula id:** `trigonometry.degree_to_radian`
- **Expression:** `radians = degrees × π / 180`
- **Variables:** degrees = angle in degrees
- **Source:** Angle unit definitions
- **Route:** `/calculators/degree-to-radian`

### Radian to degree calculator

- **Calculator id:** `radian_to_degree_calculator`
- **Formula id:** `trigonometry.radian_to_degree`
- **Expression:** `degrees = radians × 180 / π`
- **Variables:** radians = angle in radians
- **Source:** Angle unit definitions
- **Route:** `/calculators/radian-to-degree`

### Law of sines calculator

- **Calculator id:** `law_of_sines_calculator`
- **Formula id:** `trigonometry.law_of_sines`
- **Expression:** `a / sin A = b / sin B = c / sin C`
- **Variables:** a, b = sides; A, B, C = opposite angles
- **Assumptions:** Angles are in degrees. When two triangles satisfy the data, the first is reported numerically and the second in the ambiguous-case note.
- **Source:** Law of sines
- **Route:** `/calculators/law-of-sines`

### Law of cosines calculator

- **Calculator id:** `law_of_cosines_calculator`
- **Formula id:** `trigonometry.law_of_cosines`
- **Expression:** `c² = a² + b² − 2ab cos C`
- **Variables:** a, b, c = sides; C = angle between a and b
- **Assumptions:** Angles are in degrees. SAS uses sides a and b with the included angle C; SSS uses all three sides.
- **Source:** Law of cosines
- **Route:** `/calculators/law-of-cosines`

### Distance between two points calculator

- **Calculator id:** `distance_between_two_points_calculator`
- **Formula id:** `trigonometry.distance_two_points`
- **Expression:** `d = √((x₂ − x₁)² + (y₂ − y₁)²)`
- **Variables:** P₁ = (x₁, y₁), P₂ = (x₂, y₂)
- **Source:** Pythagorean theorem
- **Route:** `/calculators/distance-between-two-points`

### Midpoint calculator

- **Calculator id:** `midpoint_calculator`
- **Formula id:** `trigonometry.midpoint`
- **Expression:** `M = ((x₁ + x₂) / 2, (y₁ + y₂) / 2)`
- **Variables:** P₁ = (x₁, y₁), P₂ = (x₂, y₂)
- **Source:** Midpoint formula
- **Route:** `/calculators/midpoint`

### Line slope calculator

- **Calculator id:** `line_slope_calculator`
- **Formula id:** `trigonometry.line_slope`
- **Expression:** `m = (y₂ − y₁) / (x₂ − x₁)`
- **Variables:** m = slope; P₁ = (x₁, y₁), P₂ = (x₂, y₂)
- **Assumptions:** The slope is undefined when x₁ = x₂ (a vertical line).
- **Source:** Analytic geometry
- **Route:** `/calculators/line-slope`

### Line intersection calculator

- **Calculator id:** `line_intersection_calculator`
- **Formula id:** `trigonometry.line_intersection`
- **Expression:** `x = (b₁c₂ − b₂c₁) / D, y = (c₁a₂ − c₂a₁) / D, D = a₁b₂ − a₂b₁`
- **Variables:** a₁x + b₁y + c₁ = 0 and a₂x + b₂y + c₂ = 0
- **Assumptions:** Each line needs a non-zero a or b. Parallel lines have no unique intersection.
- **Source:** Cramer's rule for two linear equations
- **Route:** `/calculators/line-intersection`

### Point-to-line distance calculator

- **Calculator id:** `point_to_line_distance_calculator`
- **Formula id:** `trigonometry.point_line_distance`
- **Expression:** `d = |a·x₀ + b·y₀ + c| / √(a² + b²)`
- **Variables:** line a·x + b·y + c = 0; point (x₀, y₀)
- **Assumptions:** a and b must not both be zero.
- **Source:** Analytic geometry
- **Route:** `/calculators/point-to-line-distance`

### Cartesian to polar calculator

- **Calculator id:** `cartesian_to_polar_calculator`
- **Formula id:** `trigonometry.cartesian_to_polar`
- **Expression:** `r = √(x² + y²), θ = atan2(y, x)`
- **Variables:** x, y = Cartesian coordinates
- **Assumptions:** The angle is measured counter-clockwise from the positive x-axis.
- **Source:** Polar coordinate definition
- **Route:** `/calculators/cartesian-to-polar`

### Polar to Cartesian calculator

- **Calculator id:** `polar_to_cartesian_calculator`
- **Formula id:** `trigonometry.polar_to_cartesian`
- **Expression:** `x = r·cos θ, y = r·sin θ`
- **Variables:** r = radius, θ = angle
- **Assumptions:** The radius is non-negative and the angle uses the selected unit.
- **Source:** Polar coordinate definition
- **Route:** `/calculators/polar-to-cartesian`

### Derivative calculator

- **Calculator id:** `derivative_calculator`
- **Formula id:** `calculus.derivative`
- **Expression:** `d/dx f(x) using the power, product, quotient, chain and standard derivative rules`
- **Assumptions:** The symbolic engine supports polynomials, sin, cos, exp, ln, sqrt and constant powers. Unsupported terms raise an explicit error instead of an approximate answer.
- **Source:** Standard differentiation rules
- **Route:** `/calculators/derivative`

### Second derivative calculator

- **Calculator id:** `second_derivative_calculator`
- **Formula id:** `calculus.second_derivative`
- **Expression:** `f″(x) = d/dx (d/dx f(x))`
- **Assumptions:** Uses the same bounded symbolic engine as the derivative calculator. Concavity is read from the sign of the second derivative at the point.
- **Source:** Standard differentiation rules
- **Route:** `/calculators/second-derivative`

### Partial derivative calculator

- **Calculator id:** `partial_derivative_calculator`
- **Formula id:** `calculus.partial_derivative`
- **Expression:** `∂f/∂x, ∂f/∂y or ∂f/∂z with the other variables held constant`
- **Assumptions:** The symbolic engine supports polynomials, sin, cos, exp, ln, sqrt and constant powers. Other variables are treated as constants during differentiation.
- **Source:** Partial differentiation
- **Route:** `/calculators/partial-derivative`

### Indefinite integral calculator

- **Calculator id:** `indefinite_integral_calculator`
- **Formula id:** `calculus.indefinite_integral`
- **Expression:** `∫ f(x) dx = F(x) + C where F′(x) = f(x)`
- **Assumptions:** The symbolic engine supports polynomials, sin, cos, exp, ln, sqrt and 1/x (with linear arguments). Unsupported integrands raise an explicit error; the constant of integration is omitted.
- **Source:** Standard integration rules
- **Route:** `/calculators/indefinite-integral`

### Definite integral calculator

- **Calculator id:** `definite_integral_calculator`
- **Formula id:** `calculus.definite_integral`
- **Expression:** `∫ₐᵇ f(x) dx ≈ adaptive Simpson quadrature`
- **Variables:** a, b = integration bounds
- **Assumptions:** The result is a numerical approximation with a reported error estimate. The function must be finite on the interval; singularities stop the calculation.
- **Source:** Adaptive Simpson quadrature
- **Route:** `/calculators/definite-integral`

### Numerical integration calculator

- **Calculator id:** `numerical_integration_calculator`
- **Formula id:** `calculus.numerical_integration`
- **Expression:** `R(i, j) = R(i, j−1) + (R(i, j−1) − R(i−1, j−1)) / (4ʲ − 1)`
- **Variables:** R = Romberg table built from the trapezoidal rule
- **Assumptions:** The result is a numerical approximation; more levels usually improve accuracy. The function must be finite on the interval.
- **Source:** Romberg integration
- **Route:** `/calculators/numerical-integration`

### Limit calculator

- **Calculator id:** `limit_calculator`
- **Formula id:** `calculus.limit`
- **Expression:** `lim_{x→a} f(x), checked from x = a ± h for shrinking h`
- **Variables:** a = approach point
- **Assumptions:** The limit is estimated numerically by sampling halving distances; it is not a proof. When the left and right estimates disagree, both one-sided values are reported.
- **Source:** Limit definition (numerical sampling)
- **Route:** `/calculators/limit`

### Taylor series calculator

- **Calculator id:** `taylor_series_calculator`
- **Formula id:** `calculus.taylor_series`
- **Expression:** `f(x) ≈ Σₖ₌₀ⁿ f⁽ᵏ⁾(a) / k! · (x − a)ᵏ`
- **Variables:** a = center, n = order
- **Assumptions:** Coefficients are computed numerically with finite differences and factorial denominators. They are approximations, not exact symbolic coefficients.
- **Source:** Taylor's theorem
- **Route:** `/calculators/taylor-series`

### Maclaurin series calculator

- **Calculator id:** `maclaurin_series_calculator`
- **Formula id:** `calculus.maclaurin_series`
- **Expression:** `f(x) ≈ Σₖ₌₀ⁿ f⁽ᵏ⁾(0) / k! · xᵏ`
- **Variables:** n = order
- **Assumptions:** Coefficients are computed numerically with finite differences and factorial denominators. They are approximations, not exact symbolic coefficients.
- **Source:** Maclaurin series (Taylor at zero)
- **Route:** `/calculators/maclaurin-series`

### Gradient calculator

- **Calculator id:** `gradient_calculator`
- **Formula id:** `calculus.gradient`
- **Expression:** `∇f = (∂f/∂x, ∂f/∂y, ∂f/∂z)`
- **Variables:** f = scalar function of x, y, z
- **Assumptions:** Partial derivatives are computed numerically with central differences.
- **Source:** Vector calculus
- **Route:** `/calculators/gradient`

### Divergence calculator

- **Calculator id:** `divergence_calculator`
- **Formula id:** `calculus.divergence`
- **Expression:** `∇·F = ∂Fₓ/∂x + ∂F_y/∂y + ∂F_z/∂z`
- **Variables:** F = (Fₓ, F_y, F_z) at the point
- **Assumptions:** Partial derivatives are computed numerically with central differences.
- **Source:** Vector calculus
- **Route:** `/calculators/divergence`

### Curl calculator

- **Calculator id:** `curl_calculator`
- **Formula id:** `calculus.curl`
- **Expression:** `∇×F = (∂F_z/∂y − ∂F_y/∂z, ∂Fₓ/∂z − ∂F_z/∂x, ∂F_y/∂x − ∂Fₓ/∂y)`
- **Variables:** F = (Fₓ, F_y, F_z) at the point
- **Assumptions:** Partial derivatives are computed numerically with central differences.
- **Source:** Vector calculus
- **Route:** `/calculators/curl`

### Tangent line calculator

- **Calculator id:** `tangent_line_calculator`
- **Formula id:** `calculus.tangent_line`
- **Expression:** `y = f′(a)·(x − a) + f(a)`
- **Variables:** a = point of tangency
- **Assumptions:** The slope is computed numerically with central differences.
- **Source:** Point-slope form of a line
- **Route:** `/calculators/tangent-line`

### Normal line calculator

- **Calculator id:** `normal_line_calculator`
- **Formula id:** `calculus.normal_line`
- **Expression:** `y = −(x − a) / f′(a) + f(a)`
- **Variables:** a = point on the curve
- **Assumptions:** The slope is computed numerically with central differences. When the tangent is horizontal the normal line is vertical, so its slope is undefined.
- **Source:** Perpendicular lines (m₁·m₂ = −1)
- **Route:** `/calculators/normal-line`

### Critical point calculator

- **Calculator id:** `critical_point_calculator`
- **Formula id:** `calculus.critical_point`
- **Expression:** `f′(x) = 0, classified by the sign of f″(x)`
- **Variables:** x searched on [a, b]
- **Assumptions:** The search is numerical on a 400-point grid with bisection; points where f′ is undefined are not reported.
- **Source:** First and second derivative tests
- **Route:** `/calculators/critical-point`

### Local extrema calculator

- **Calculator id:** `local_extrema_calculator`
- **Formula id:** `calculus.local_extrema`
- **Expression:** `stationary points where f′ changes sign`
- **Variables:** x searched on [a, b]
- **Assumptions:** The search is numerical on a 400-point grid with bisection; global extrema are not guaranteed.
- **Source:** Second derivative test
- **Route:** `/calculators/local-extrema`

### Inflection point calculator

- **Calculator id:** `inflection_point_calculator`
- **Formula id:** `calculus.inflection_point`
- **Expression:** `f″(x) = 0 with a change of sign of f″`
- **Variables:** x searched on [a, b]
- **Assumptions:** The search is numerical on a 400-point grid with bisection; flat points without a sign change are not reported.
- **Source:** Concavity and the second derivative
- **Route:** `/calculators/inflection-point`

### Newton–Raphson calculator

- **Calculator id:** `newton_raphson_calculator`
- **Formula id:** `calculus.newton_raphson`
- **Expression:** `xₙ₊₁ = xₙ − f(xₙ) / f′(xₙ)`
- **Variables:** x₀ = initial guess
- **Assumptions:** Iterations stop at the tolerance, at the iteration cap, or when the derivative vanishes. A reported root is only as good as the convergence test; the function value is shown too.
- **Source:** Newton–Raphson method
- **Route:** `/calculators/newton-raphson`

### Bisection method calculator

- **Calculator id:** `bisection_method_calculator`
- **Formula id:** `calculus.bisection_method`
- **Expression:** `m = (a + b) / 2; keep the half where f changes sign`
- **Variables:** a, b = bracket with f(a)·f(b) < 0
- **Assumptions:** A sign change on [a, b] is required. Iterations stop at the tolerance, at the iteration cap, or when the bracket collapses.
- **Source:** Intermediate value theorem
- **Route:** `/calculators/bisection-method`

### Secant method calculator

- **Calculator id:** `secant_method_calculator`
- **Formula id:** `calculus.secant_method`
- **Expression:** `xₙ₊₁ = xₙ − f(xₙ)·(xₙ − xₙ₋₁) / (f(xₙ) − f(xₙ₋₁))`
- **Variables:** x₀, x₁ = starting points
- **Assumptions:** No derivative is needed, but a near-zero secant slope stops the iteration. Iterations are capped at 1,000.
- **Source:** Secant method
- **Route:** `/calculators/secant-method`

### Trapezoidal rule calculator

- **Calculator id:** `trapezoidal_rule_calculator`
- **Formula id:** `calculus.trapezoidal_rule`
- **Expression:** `∫ₐᵇ f(x) dx ≈ h·[f(a)/2 + f(a+h) + … + f(b)/2]`
- **Variables:** h = (b − a) / n
- **Assumptions:** The result is a numerical approximation; the error estimate compares n and 2n intervals.
- **Source:** Composite trapezoidal rule
- **Route:** `/calculators/trapezoidal-rule`

### Simpson's rule calculator

- **Calculator id:** `simpson_rule_calculator`
- **Formula id:** `calculus.simpson_rule`
- **Expression:** `∫ₐᵇ f(x) dx ≈ h/3 · [f(a) + 4f(x₁) + 2f(x₂) + … + f(b)]`
- **Variables:** h = (b − a) / n with n even
- **Assumptions:** The number of intervals must be even. The result is a numerical approximation; the error estimate compares n and 2n intervals.
- **Source:** Composite Simpson's rule
- **Route:** `/calculators/simpson-rule`

### Linear interpolation calculator

- **Calculator id:** `linear_interpolation_calculator`
- **Formula id:** `calculus.linear_interpolation`
- **Expression:** `y = y₁ + (y₂ − y₁)·(x − x₁) / (x₂ − x₁)`
- **Variables:** P₁ = (x₁, y₁), P₂ = (x₂, y₂), x = target
- **Assumptions:** The two points must have different x values. A target outside the segment is an extrapolation, which is labelled as such.
- **Source:** Linear interpolation
- **Route:** `/calculators/linear-interpolation`

### Polynomial interpolation calculator

- **Calculator id:** `polynomial_interpolation_calculator`
- **Formula id:** `calculus.polynomial_interpolation`
- **Expression:** `p(x) = Σ yᵢ·∏_{j≠i} (x − xⱼ) / (xᵢ − xⱼ)`
- **Variables:** point pairs (xᵢ, yᵢ), target x
- **Assumptions:** Requires at least two points with distinct x values; at most 50 points are accepted. High-degree interpolation can oscillate (Runge phenomenon) between points.
- **Source:** Lagrange interpolation / Newton divided differences
- **Route:** `/calculators/polynomial-interpolation`

### Euler's method calculator

- **Calculator id:** `eulers_method_calculator`
- **Formula id:** `calculus.eulers_method`
- **Expression:** `yₙ₊₁ = yₙ + h·f(xₙ, yₙ), xₙ₊₁ = xₙ + h`
- **Variables:** f = dy/dx expression, (x₀, y₀) = initial condition, h = step
- **Assumptions:** Euler's method is first order, so the result is an approximation. At most 1,000 steps are allowed; the step is adjusted to land exactly on the target x.
- **Source:** Explicit Euler method
- **Route:** `/calculators/eulers-method`

### Matrix Addition Calculator

- **Calculator id:** `matrix_addition_calculator`
- **Formula id:** `linear_algebra.matrix_addition`
- **Expression:** `C = A + B, cᵢⱼ = aᵢⱼ + bᵢⱼ`
- **Variables:** A, B = matrices with equal dimensions
- **Assumptions:** Both matrices must have the same dimensions. Matrices are limited to 8 × 8.
- **Source:** Matrix algebra definition
- **Route:** `/calculators/matrix-addition`

### Matrix Subtraction Calculator

- **Calculator id:** `matrix_subtraction_calculator`
- **Formula id:** `linear_algebra.matrix_subtraction`
- **Expression:** `C = A − B, cᵢⱼ = aᵢⱼ − bᵢⱼ`
- **Variables:** A, B = matrices with equal dimensions
- **Assumptions:** Both matrices must have the same dimensions. Matrices are limited to 8 × 8.
- **Source:** Matrix algebra definition
- **Route:** `/calculators/matrix-subtraction`

### Matrix Multiplication Calculator

- **Calculator id:** `matrix_multiplication_calculator`
- **Formula id:** `linear_algebra.matrix_multiplication`
- **Expression:** `(A·B)ᵢⱼ = Σₖ aᵢₖ · bₖⱼ`
- **Variables:** A = m × n matrix, B = n × p matrix
- **Assumptions:** The first matrix's column count must equal the second matrix's row count. Matrices are limited to 8 × 8.
- **Source:** Matrix multiplication definition
- **Route:** `/calculators/matrix-multiplication`

### Matrix Transpose Calculator

- **Calculator id:** `matrix_transpose_calculator`
- **Formula id:** `linear_algebra.matrix_transpose`
- **Expression:** `(Aᵀ)ᵢⱼ = aⱼᵢ`
- **Variables:** A = m × n matrix
- **Assumptions:** Matrices are limited to 8 × 8.
- **Source:** Matrix transpose definition
- **Route:** `/calculators/matrix-transpose`

### Matrix Determinant Calculator

- **Calculator id:** `matrix_determinant_calculator`
- **Formula id:** `linear_algebra.matrix_determinant`
- **Expression:** `det(A) = ∏ diag(U) · (−1)^swaps for the LU factorization with row swaps`
- **Variables:** A = square matrix, U = upper triangular factor
- **Assumptions:** The matrix must be square. A determinant below the 1e-12 pivot tolerance is reported as 0.
- **Source:** Determinant definition and LU factorization
- **Route:** `/calculators/matrix-determinant`

### Matrix Inverse Calculator

- **Calculator id:** `matrix_inverse_calculator`
- **Formula id:** `linear_algebra.matrix_inverse`
- **Expression:** `A · A⁻¹ = I, computed by row reducing [A | I] to [I | A⁻¹]`
- **Variables:** A = square matrix, I = identity matrix
- **Assumptions:** The matrix must be square and non-singular. Pivots below 1e-12 are treated as zero.
- **Source:** Gauss-Jordan elimination
- **Route:** `/calculators/matrix-inverse`

### Matrix Rank Calculator

- **Calculator id:** `matrix_rank_calculator`
- **Formula id:** `linear_algebra.matrix_rank`
- **Expression:** `rank(A) = number of non-zero rows in RREF(A)`
- **Variables:** A = m × n matrix
- **Assumptions:** Matrices are limited to 8 × 8. Values below the 1e-12 pivot tolerance count as zero.
- **Source:** Rank-nullity theorem
- **Route:** `/calculators/matrix-rank`

### Matrix Trace Calculator

- **Calculator id:** `matrix_trace_calculator`
- **Formula id:** `linear_algebra.matrix_trace`
- **Expression:** `tr(A) = Σᵢ aᵢᵢ`
- **Variables:** A = square matrix
- **Assumptions:** The matrix must be square. Matrices are limited to 8 × 8.
- **Source:** Matrix trace definition
- **Route:** `/calculators/matrix-trace`

### Eigenvalue Calculator

- **Calculator id:** `eigenvalue_calculator`
- **Formula id:** `linear_algebra.eigenvalues`
- **Expression:** `det(A − λI) = 0`
- **Variables:** A = square matrix, λ = eigenvalue, I = identity matrix
- **Assumptions:** Supported for matrices up to 3 × 3. Complex eigenvalues are reported honestly and only their real parts are listed.
- **Source:** Characteristic polynomial of a matrix
- **Route:** `/calculators/eigenvalue`

### Eigenvector Calculator

- **Calculator id:** `eigenvector_calculator`
- **Formula id:** `linear_algebra.eigenvectors`
- **Expression:** `(A − λI)v = 0 with v ≠ 0, then v is normalized`
- **Variables:** A = square matrix, λ = eigenvalue, v = eigenvector
- **Assumptions:** Supported for matrices up to 3 × 3. Only real eigenvectors are listed; complex eigenvalues have none.
- **Source:** Eigenvector definition and null space
- **Route:** `/calculators/eigenvector`

### Gaussian Elimination Calculator

- **Calculator id:** `gaussian_elimination_calculator`
- **Formula id:** `linear_algebra.gaussian_elimination`
- **Expression:** `[A | b] → row echelon form, then back-substitute`
- **Variables:** A = coefficient matrix, b = constants, x = unknowns
- **Assumptions:** One equation per row, with coefficients and the constant separated by |. Systems are limited to 8 equations and 8 variables.
- **Source:** Gaussian elimination
- **Route:** `/calculators/gaussian-elimination`

### Reduced Row Echelon Form Calculator

- **Calculator id:** `reduced_row_echelon_form_calculator`
- **Formula id:** `linear_algebra.rref`
- **Expression:** `RREF(A) via Gauss-Jordan elimination`
- **Variables:** A = m × n matrix
- **Assumptions:** Matrices are limited to 8 × 8. Values below the 1e-12 pivot tolerance count as zero.
- **Source:** Reduced row echelon form definition
- **Route:** `/calculators/reduced-row-echelon-form`

### LU Decomposition Calculator

- **Calculator id:** `lu_decomposition_calculator`
- **Formula id:** `linear_algebra.lu_decomposition`
- **Expression:** `P·A = L·U`
- **Variables:** P = row permutation, L = unit lower triangular, U = upper triangular
- **Assumptions:** The matrix must be square and non-singular. Pivots below 1e-12 are treated as zero.
- **Source:** LU factorization with partial pivoting
- **Route:** `/calculators/lu-decomposition`

### Vector Addition Calculator

- **Calculator id:** `vector_addition_calculator`
- **Formula id:** `linear_algebra.vector_addition`
- **Expression:** `a + b = (a₁ + b₁, a₂ + b₂, …, aₙ + bₙ)`
- **Variables:** a, b = vectors with equal dimension
- **Assumptions:** Both vectors must have the same number of components (2–10).
- **Source:** Vector addition definition
- **Route:** `/calculators/vector-addition`

### Vector Subtraction Calculator

- **Calculator id:** `vector_subtraction_calculator`
- **Formula id:** `linear_algebra.vector_subtraction`
- **Expression:** `a − b = (a₁ − b₁, a₂ − b₂, …, aₙ − bₙ)`
- **Variables:** a, b = vectors with equal dimension
- **Assumptions:** Both vectors must have the same number of components (2–10).
- **Source:** Vector subtraction definition
- **Route:** `/calculators/vector-subtraction`

### Vector Magnitude Calculator

- **Calculator id:** `vector_magnitude_calculator`
- **Formula id:** `linear_algebra.vector_magnitude`
- **Expression:** `|v| = √(v₁² + v₂² + … + vₙ²)`
- **Variables:** v = vector with 2–10 components
- **Assumptions:** Vectors have 2–10 components.
- **Source:** Euclidean norm definition
- **Route:** `/calculators/vector-magnitude`

### Vector Dot Product Calculator

- **Calculator id:** `vector_dot_product_calculator`
- **Formula id:** `linear_algebra.vector_dot_product`
- **Expression:** `a · b = Σᵢ aᵢ bᵢ = |a| |b| cos θ`
- **Variables:** a, b = vectors with equal dimension
- **Assumptions:** Both vectors must have the same number of components (2–10).
- **Source:** Dot product definition
- **Route:** `/calculators/vector-dot-product`

### Vector Cross Product Calculator

- **Calculator id:** `vector_cross_product_calculator`
- **Formula id:** `linear_algebra.vector_cross_product`
- **Expression:** `a × b = (a₂b₃ − a₃b₂, a₃b₁ − a₁b₃, a₁b₂ − a₂b₁)`
- **Variables:** a, b = 3D vectors
- **Assumptions:** Both vectors must have exactly 3 components.
- **Source:** Cross product definition
- **Route:** `/calculators/vector-cross-product`

### Angle Between Vectors Calculator

- **Calculator id:** `angle_between_vectors_calculator`
- **Formula id:** `linear_algebra.angle_between_vectors`
- **Expression:** `θ = arccos((a · b) / (|a| |b|))`
- **Variables:** a, b = non-zero vectors with equal dimension
- **Assumptions:** Zero vectors are rejected because their angle is undefined. Both vectors must have the same number of components (2–10).
- **Source:** Dot product definition
- **Route:** `/calculators/angle-between-vectors`

### Vector Projection Calculator

- **Calculator id:** `vector_projection_calculator`
- **Formula id:** `linear_algebra.vector_projection`
- **Expression:** `proj_b(a) = ((a · b) / (b · b)) b`
- **Variables:** a = vector being projected, b = direction vector (non-zero)
- **Assumptions:** The direction vector b must be non-zero. Both vectors must have the same number of components (2–10).
- **Source:** Orthogonal projection formula
- **Route:** `/calculators/vector-projection`

### GPA Calculator

- **Calculator id:** `gpa_calculator`
- **Formula id:** `academic.gpa`
- **Expression:** `GPA = Σ(grade points × credits) / Σcredits`
- **Variables:** grade = letter A–F with ± or a 0–4.0 number, credits = course credits
- **Assumptions:** Letter grades use the standard 4.0 scale with 0.3 steps for +/−. Credits must be positive and weight each course.
- **Source:** Standard 4.0 grade point average
- **Route:** `/calculators/gpa`

### CGPA Calculator

- **Calculator id:** `cgpa_calculator`
- **Formula id:** `academic.cgpa`
- **Expression:** `CGPA = Σ(semester GPA × credits) / Σcredits`
- **Variables:** semester GPA on any consistent scale, credits per semester
- **Assumptions:** Every semester GPA uses the same scale. Credits weight each semester; zero or negative credits are rejected.
- **Source:** Credit-weighted grade point average
- **Route:** `/calculators/cgpa`

### Weighted Grade Calculator

- **Calculator id:** `weighted_grade_calculator`
- **Formula id:** `academic.weighted_grade`
- **Expression:** `grade = Σ(score × weight) / Σweight`
- **Variables:** score in percent, weight in any consistent unit
- **Assumptions:** Weights are relative; they do not need to sum to 100. Letter bands: A ≥ 90, B ≥ 80, C ≥ 70, D ≥ 60, F < 60 with ±3 and A+ ≥ 97.
- **Source:** Weighted arithmetic mean
- **Route:** `/calculators/weighted-grade`

### Final Exam Grade Calculator

- **Calculator id:** `final_exam_grade_calculator`
- **Formula id:** `academic.final_exam_grade`
- **Expression:** `required = (target − current × (1 − w)) / w`
- **Variables:** w = final exam weight as a fraction
- **Assumptions:** The final exam is the only remaining graded component. Scores and weights are percentages of the course grade.
- **Source:** Final-grade algebra
- **Route:** `/calculators/final-exam-grade`

### Required Exam Score Calculator

- **Calculator id:** `required_exam_score_calculator`
- **Formula id:** `academic.required_exam_score`
- **Expression:** `required = (target − current × (1 − w)) / w; max = current × (1 − w) + 100w`
- **Variables:** w = exam weight as a fraction
- **Assumptions:** The exam is the only remaining component. The current grade already includes all completed work.
- **Source:** Weighted grade algebra
- **Route:** `/calculators/required-exam-score`

### Grade Percentage Calculator

- **Calculator id:** `grade_percentage_calculator`
- **Formula id:** `academic.grade_percentage`
- **Expression:** `percentage = points earned ÷ points possible × 100`
- **Assumptions:** Letter bands: A ≥ 90, B ≥ 80, C ≥ 70, D ≥ 60, F < 60 with ±3 and A+ ≥ 97. Earned points above the possible total are treated as bonus.
- **Source:** Percentage definition
- **Route:** `/calculators/grade-percentage`

### Marks-to-Percentage Calculator

- **Calculator id:** `marks_to_percentage_calculator`
- **Formula id:** `academic.marks_to_percentage`
- **Expression:** `percentage = marks ÷ total marks × 100`
- **Assumptions:** Marks obtained cannot exceed the total marks. Bands are generic (90/75/60/50/40); institutions may differ.
- **Source:** Percentage of total marks
- **Route:** `/calculators/marks-to-percentage`

### Percentage-to-Marks Calculator

- **Calculator id:** `percentage_to_marks_calculator`
- **Formula id:** `academic.percentage_to_marks`
- **Expression:** `marks = percentage × total marks ÷ 100`
- **Assumptions:** The percentage is between 0 and 100.
- **Source:** Percentage definition rearranged
- **Route:** `/calculators/percentage-to-marks`

### Attendance Percentage Calculator

- **Calculator id:** `attendance_percentage_calculator`
- **Formula id:** `academic.attendance_percentage`
- **Expression:** `attendance = attended ÷ held × 100; can miss = ⌊attended × 100 / target − held⌋`
- **Assumptions:** Classes are counted whole. The target is a percentage between 0 and 100 (exclusive of 0).
- **Source:** Attendance ratio
- **Route:** `/calculators/attendance-percentage`

### Required Attendance Calculator

- **Calculator id:** `required_attendance_calculator`
- **Formula id:** `academic.required_attendance`
- **Expression:** `must attend = max(0, ⌈target × (held + remaining)⌉ − attended)`
- **Assumptions:** All classes are counted whole. Remaining classes are classes not yet held.
- **Source:** Attendance target planning
- **Route:** `/calculators/required-attendance`

### Study Time Calculator

- **Calculator id:** `study_time_calculator`
- **Formula id:** `academic.study_time`
- **Expression:** `study = topics × minutes × difficulty; total = study + breaks`
- **Variables:** breaks = study / 60 × break minutes per hour
- **Assumptions:** Difficulty multipliers are planning heuristics (easy 0.8, normal 1.0, hard 1.3, very hard 1.6), not measured data. Break time is proportional to study time.
- **Source:** Study planning heuristic
- **Route:** `/calculators/study-time`

### Scale Factor Calculator

- **Calculator id:** `scale_factor_calculator`
- **Formula id:** `academic.scale_factor`
- **Expression:** `k = new ÷ original; area = k²; volume = k³`
- **Assumptions:** Both dimensions use the same unit. Area and volume factors apply to similar shapes.
- **Source:** Similarity transformation
- **Route:** `/calculators/scale-factor`

### Map Scale Calculator

- **Calculator id:** `map_scale_calculator`
- **Formula id:** `academic.map_scale`
- **Expression:** `real = map × N; map = real ÷ N`
- **Variables:** map distance in cm, real distance in km, scale 1:N
- **Assumptions:** The map uses a uniform scale with no projection distortion. 1:N means one map unit represents N real units.
- **Source:** Map scale definition
- **Route:** `/calculators/map-scale`

### Image Aspect Ratio Calculator

- **Calculator id:** `image_aspect_ratio_calculator`
- **Formula id:** `academic.image_aspect_ratio`
- **Expression:** `ratio = width : height, reduced by gcd(width, height)`
- **Assumptions:** Width and height are whole pixel counts. Preset detection allows a 0.5% tolerance.
- **Source:** Ratio simplification with the greatest common divisor
- **Route:** `/calculators/image-aspect-ratio`

### Screen Size and Dimensions Calculator

- **Calculator id:** `screen_size_calculator`
- **Formula id:** `academic.screen_size`
- **Expression:** `width = d r / √(r² + 1); height = d / √(r² + 1)`
- **Variables:** d = diagonal, r = width ÷ height
- **Assumptions:** The screen is a perfect rectangle. Aspect ratio is width : height; bezels are ignored.
- **Source:** Pythagorean theorem applied to the screen diagonal
- **Route:** `/calculators/screen-size`

## Statistics

### Weighted average calculator

- **Calculator id:** `weighted_average_calculator`
- **Formula id:** `weighted_average`
- **Expression:** `weighted mean = Σ(value × weight) / Σweight`
- **Assumptions:** Weights must be non-negative and at least one weight must be positive.
- **Source:** Weighted arithmetic mean
- **Route:** `/calculators/weighted-average`

### Mean Calculator

- **Calculator id:** `mean_calculator`
- **Formula id:** `statistics.mean`
- **Expression:** `mean = (x₁ + x₂ + … + xₙ) / n`
- **Variables:** x₁…xₙ = values, n = count
- **Assumptions:** At least one finite value is required.
- **Source:** Descriptive statistics
- **Route:** `/calculators/mean`

### Median Calculator

- **Calculator id:** `median_calculator`
- **Formula id:** `statistics.median`
- **Expression:** `median = middle ordered value; for even n, (xₙ/₂ + xₙ/₂₊₁) / 2`
- **Variables:** x = ordered values, n = count
- **Assumptions:** At least one finite value is required.
- **Source:** Descriptive statistics
- **Route:** `/calculators/median`

### Mode Calculator

- **Calculator id:** `mode_calculator`
- **Formula id:** `statistics.mode`
- **Expression:** `mode = value(s) with the highest frequency`
- **Variables:** frequency = number of occurrences of a value
- **Assumptions:** A list where every value occurs once has no mode. Several values can tie for the mode.
- **Source:** Descriptive statistics
- **Route:** `/calculators/mode`

### Range Calculator

- **Calculator id:** `range_calculator`
- **Formula id:** `statistics.range`
- **Expression:** `range = maximum − minimum`
- **Assumptions:** At least one finite value is required.
- **Source:** Descriptive statistics
- **Route:** `/calculators/range`

### Variance Calculator

- **Calculator id:** `variance_calculator`
- **Formula id:** `statistics.variance`
- **Expression:** `sample s² = Σ(x − x̄)² / (n − 1); population σ² = Σ(x − x̄)² / n`
- **Variables:** x = values, x̄ = mean, n = count
- **Assumptions:** The sample variance divides by n − 1 and needs at least two values. The population variance divides by n.
- **Source:** Descriptive statistics
- **Route:** `/calculators/variance`

### Standard Deviation Calculator

- **Calculator id:** `standard_deviation_calculator`
- **Formula id:** `statistics.standard_deviation`
- **Expression:** `sample s = √(Σ(x − x̄)² / (n − 1)); population σ = √(Σ(x − x̄)² / n)`
- **Variables:** x = values, x̄ = mean, n = count
- **Assumptions:** The sample standard deviation divides by n − 1 and needs at least two values. The population standard deviation divides by n.
- **Source:** Descriptive statistics
- **Route:** `/calculators/standard-deviation`

### Population Standard Deviation Calculator

- **Calculator id:** `population_standard_deviation_calculator`
- **Formula id:** `statistics.population_standard_deviation`
- **Expression:** `σ = √(Σ(x − μ)² / N)`
- **Variables:** x = values, μ = population mean, N = count
- **Assumptions:** Use this when the list is the entire population, not a sample.
- **Source:** Descriptive statistics
- **Route:** `/calculators/population-standard-deviation`

### Sample Standard Deviation Calculator

- **Calculator id:** `sample_standard_deviation_calculator`
- **Formula id:** `statistics.sample_standard_deviation`
- **Expression:** `s = √(Σ(x − x̄)² / (n − 1))`
- **Variables:** x = values, x̄ = sample mean, n = count
- **Assumptions:** Use this when the list is a sample of a larger population. At least two values are required.
- **Source:** Descriptive statistics
- **Route:** `/calculators/sample-standard-deviation`

### Quartile Calculator

- **Calculator id:** `quartile_calculator`
- **Formula id:** `statistics.quartile`
- **Expression:** `Q1 = P25, Q2 = P50 (median), Q3 = P75, IQR = Q3 − Q1`
- **Variables:** P = percentile of the ordered values
- **Assumptions:** Quartiles use linear interpolation between closest ranks (the R-7 / PERCENTILE.INC method).
- **Source:** Descriptive statistics
- **Route:** `/calculators/quartile`

### Interquartile Range Calculator

- **Calculator id:** `interquartile_range_calculator`
- **Formula id:** `statistics.interquartile_range`
- **Expression:** `IQR = Q3 − Q1 = P75 − P25`
- **Variables:** Q1 = first quartile, Q3 = third quartile
- **Assumptions:** Quartiles use linear interpolation between closest ranks (the R-7 / PERCENTILE.INC method).
- **Source:** Descriptive statistics
- **Route:** `/calculators/interquartile-range`

### Percentile Calculator

- **Calculator id:** `percentile_calculator`
- **Formula id:** `statistics.percentile`
- **Expression:** `Pp = value at rank (p / 100) × (n − 1), interpolated`
- **Variables:** p = percentile 0–100, n = count
- **Assumptions:** Uses linear interpolation between closest ranks (the R-7 / PERCENTILE.INC method). The 0th percentile is the minimum and the 100th is the maximum.
- **Source:** Descriptive statistics
- **Route:** `/calculators/percentile`

### Z-Score Calculator

- **Calculator id:** `z_score_calculator`
- **Formula id:** `statistics.z_score`
- **Expression:** `z = (x − μ) / σ; percentile = Φ(z) × 100`
- **Variables:** x = value, μ = mean, σ = standard deviation, Φ = standard normal CDF
- **Assumptions:** The standard deviation must be greater than zero. The percentile assumes the data are approximately normally distributed.
- **Source:** Standard score definition
- **Route:** `/calculators/z-score`

### Standard Error Calculator

- **Calculator id:** `standard_error_calculator`
- **Formula id:** `statistics.standard_error`
- **Expression:** `SE = s / √n`
- **Variables:** s = sample standard deviation, n = count
- **Assumptions:** Uses the sample standard deviation (n − 1) and needs at least two values.
- **Source:** Sampling theory
- **Route:** `/calculators/standard-error`

### Coefficient of Variation Calculator

- **Calculator id:** `coefficient_of_variation_calculator`
- **Formula id:** `statistics.coefficient_of_variation`
- **Expression:** `CV = (s / |x̄|) × 100%`
- **Variables:** s = sample standard deviation, x̄ = mean
- **Assumptions:** The mean must not be zero. Uses the sample standard deviation (n − 1) and needs at least two values.
- **Source:** Descriptive statistics
- **Route:** `/calculators/coefficient-of-variation`

### Geometric Mean Calculator

- **Calculator id:** `geometric_mean_calculator`
- **Formula id:** `statistics.geometric_mean`
- **Expression:** `GM = ⁿ√(x₁ × x₂ × … × xₙ) = exp(mean(ln x))`
- **Variables:** x = positive values, n = count
- **Assumptions:** All values must be greater than zero.
- **Source:** Means (Pythagorean means)
- **Route:** `/calculators/geometric-mean`

### Harmonic Mean Calculator

- **Calculator id:** `harmonic_mean_calculator`
- **Formula id:** `statistics.harmonic_mean`
- **Expression:** `HM = n / (1/x₁ + 1/x₂ + … + 1/xₙ)`
- **Variables:** x = positive values, n = count
- **Assumptions:** All values must be greater than zero.
- **Source:** Means (Pythagorean means)
- **Route:** `/calculators/harmonic-mean`

### Root Mean Square Calculator

- **Calculator id:** `root_mean_square_calculator`
- **Formula id:** `statistics.root_mean_square`
- **Expression:** `RMS = √((x₁² + x₂² + … + xₙ²) / n)`
- **Variables:** x = values, n = count
- **Assumptions:** At least one finite value is required.
- **Source:** Means (Pythagorean means)
- **Route:** `/calculators/root-mean-square`

### Pearson Correlation Calculator

- **Calculator id:** `pearson_correlation_calculator`
- **Formula id:** `statistics.pearson_correlation`
- **Expression:** `r = Σ((x − x̄)(y − ȳ)) / √(Σ(x − x̄)² × Σ(y − ȳ)²)`
- **Variables:** x, y = paired values of equal length
- **Assumptions:** Both lists must have the same length (at least 3) and each must vary. r measures linear association only, from −1 to 1.
- **Source:** Karl Pearson's correlation coefficient
- **Route:** `/calculators/pearson-correlation`

### Spearman Correlation Calculator

- **Calculator id:** `spearman_correlation_calculator`
- **Formula id:** `statistics.spearman_correlation`
- **Expression:** `ρ = Pearson correlation of the average ranks of x and y`
- **Variables:** x, y = paired values of equal length
- **Assumptions:** Both lists must have the same length (at least 3) and each must vary. Tied values receive their average rank.
- **Source:** Charles Spearman's rank correlation coefficient
- **Route:** `/calculators/spearman-correlation`

### Linear Regression Calculator

- **Calculator id:** `linear_regression_calculator`
- **Formula id:** `statistics.linear_regression`
- **Expression:** `slope = Σ((x − x̄)(y − ȳ)) / Σ(x − x̄)²; intercept = ȳ − slope × x̄; R² = 1 − SSres/SST`
- **Variables:** x = predictor values, y = response values
- **Assumptions:** Both lists must have the same length (at least 2) and x must vary. The y values must vary to compute R². The fit minimizes squared vertical residuals.
- **Source:** Ordinary least squares
- **Route:** `/calculators/linear-regression`

### R-Squared Calculator

- **Calculator id:** `r_squared_calculator`
- **Formula id:** `statistics.r_squared`
- **Expression:** `R² = 1 − SSres / SST; SSres = Σ(y − ŷ)²; SST = Σ(y − ȳ)²`
- **Variables:** y = observed values, ŷ = predicted values, ȳ = mean of observed
- **Assumptions:** Both lists must have the same length (at least 2). The observed values must vary (SST > 0). R² can be negative when predictions are worse than the mean.
- **Source:** Coefficient of determination
- **Route:** `/calculators/r-squared`

### Covariance Calculator

- **Calculator id:** `covariance_calculator`
- **Formula id:** `statistics.covariance`
- **Expression:** `sample cov = Σ((x − x̄)(y − ȳ)) / (n − 1); population cov = Σ((x − x̄)(y − ȳ)) / n`
- **Variables:** x, y = paired values of equal length
- **Assumptions:** Both lists must have the same length (at least 2). The sample covariance divides by n − 1; the population covariance divides by n.
- **Source:** Descriptive statistics
- **Route:** `/calculators/covariance`

### Permutation Calculator

- **Calculator id:** `permutation_calculator`
- **Formula id:** `probability.permutation`
- **Expression:** `P(n, r) = n! / (n − r)!`
- **Variables:** n = total items, r = items chosen
- **Assumptions:** Order matters and items are not repeated. Requires whole numbers with 0 ≤ r ≤ n. Very large counts may exceed exact integer precision.
- **Source:** Combinatorics
- **Route:** `/calculators/permutation`

### Combination Calculator

- **Calculator id:** `combination_calculator`
- **Formula id:** `probability.combination`
- **Expression:** `C(n, r) = n! / (r! × (n − r)!)`
- **Variables:** n = total items, r = items chosen
- **Assumptions:** Order does not matter and items are not repeated. Requires whole numbers with 0 ≤ r ≤ n. Very large counts may exceed exact integer precision.
- **Source:** Combinatorics
- **Route:** `/calculators/combination`

### Factorial Calculator

- **Calculator id:** `factorial_calculator`
- **Formula id:** `probability.factorial`
- **Expression:** `n! = n × (n − 1) × … × 2 × 1, with 0! = 1`
- **Variables:** n = whole number
- **Assumptions:** n must be a whole number from 0 to 170 (171! exceeds JavaScript's number range).
- **Source:** Combinatorics
- **Route:** `/calculators/factorial`

### Basic Probability Calculator

- **Calculator id:** `basic_probability_calculator`
- **Formula id:** `probability.basic_probability`
- **Expression:** `P(A) = favorable outcomes / total outcomes`
- **Variables:** A = event of interest
- **Assumptions:** Outcomes are equally likely and favorable outcomes cannot exceed total outcomes. The total number of outcomes must be greater than zero.
- **Source:** Classical probability
- **Route:** `/calculators/basic-probability`

### Conditional Probability Calculator

- **Calculator id:** `conditional_probability_calculator`
- **Formula id:** `probability.conditional_probability`
- **Expression:** `P(A|B) = P(A ∩ B) / P(B)`
- **Variables:** P(A ∩ B) = joint probability, P(B) = probability of the condition
- **Assumptions:** All probabilities are between 0 and 1. P(B) must be greater than zero and P(A ∩ B) cannot exceed P(B).
- **Source:** Definition of conditional probability
- **Route:** `/calculators/conditional-probability`

### Bayes' Theorem Calculator

- **Calculator id:** `bayes_theorem_calculator`
- **Formula id:** `probability.bayes_theorem`
- **Expression:** `P(A|B) = P(B|A) × P(A) / (P(B|A) × P(A) + P(B|not A) × (1 − P(A)))`
- **Variables:** P(A) = prior, P(B|A) and P(B|not A) = likelihoods
- **Assumptions:** All probabilities are between 0 and 1. The total probability of B must be greater than zero.
- **Source:** Bayes' theorem
- **Route:** `/calculators/bayes-theorem`

### Binomial Distribution Calculator

- **Calculator id:** `binomial_distribution_calculator`
- **Formula id:** `probability.binomial_distribution`
- **Expression:** `P(X = k) = C(n, k) × p^k × (1 − p)^(n − k); P(X ≤ k) = Σᵢ₌₀ᵏ P(X = i)`
- **Variables:** n = trials, k = successes, p = success probability
- **Assumptions:** Trials are independent with a constant success probability p. n is at most 1000 and 0 ≤ k ≤ n.
- **Source:** Binomial distribution
- **Route:** `/calculators/binomial-distribution`

### Normal Distribution Calculator

- **Calculator id:** `normal_distribution_calculator`
- **Formula id:** `probability.normal_distribution`
- **Expression:** `PDF = exp(−½z²) / (σ√(2π)); CDF = Φ(z); P(a ≤ X ≤ b) = Φ((b − μ)/σ) − Φ((a − μ)/σ)`
- **Variables:** x = value, μ = mean, σ = standard deviation, z = (x − μ)/σ
- **Assumptions:** The standard deviation must be greater than zero. The lower bound must not exceed the upper bound.
- **Source:** Normal (Gaussian) distribution
- **Route:** `/calculators/normal-distribution`

### Poisson Distribution Calculator

- **Calculator id:** `poisson_distribution_calculator`
- **Formula id:** `probability.poisson_distribution`
- **Expression:** `P(X = k) = e^(−λ) × λ^k / k!; P(X ≤ k) = Σᵢ₌₀ᵏ P(X = i)`
- **Variables:** λ = average rate (mean), k = event count
- **Assumptions:** Events are independent and occur at a constant average rate λ. λ must be greater than zero and k must be a non-negative whole number.
- **Source:** Poisson distribution
- **Route:** `/calculators/poisson-distribution`

### Exponential Distribution Calculator

- **Calculator id:** `exponential_distribution_calculator`
- **Formula id:** `probability.exponential_distribution`
- **Expression:** `PDF = λe^(−λx); CDF = 1 − e^(−λx); P(X > x) = e^(−λx)`
- **Variables:** λ = rate, x = value (≥ 0)
- **Assumptions:** The rate λ must be greater than zero and x must not be negative. Mean and standard deviation both equal 1 / λ.
- **Source:** Exponential distribution
- **Route:** `/calculators/exponential-distribution`

### Confidence Interval Calculator

- **Calculator id:** `confidence_interval_calculator`
- **Formula id:** `probability.confidence_interval`
- **Expression:** `x̄ ± t(1 − α/2, n − 1) × s / √n`
- **Variables:** x̄ = sample mean, s = sample standard deviation, n = sample size, α = 1 − level/100
- **Assumptions:** The sample is random and the population is approximately normal (or n is large). The population standard deviation is unknown, so the t distribution is used. Sample size must be at least 2.
- **Source:** Student's t distribution
- **Route:** `/calculators/confidence-interval`

### Sample Size Calculator

- **Calculator id:** `sample_size_calculator`
- **Formula id:** `probability.sample_size`
- **Expression:** `n = z² × p × (1 − p) / E², rounded up`
- **Variables:** z = normal critical value, p = estimated proportion, E = margin of error
- **Assumptions:** The margin of error and estimated proportion are proportions between 0 and 1. Uses the normal approximation without a finite population correction. The conservative size uses p = 0.5, the largest possible variance.
- **Source:** Normal approximation for a proportion
- **Route:** `/calculators/sample-size`

### Chi-Square Test Calculator

- **Calculator id:** `chi_square_test_calculator`
- **Formula id:** `probability.chi_square_test`
- **Expression:** `χ² = Σ((O − E)² / E); df = k − 1; p = P(χ²df ≥ χ²)`
- **Variables:** O = observed counts, E = expected counts, k = number of categories
- **Assumptions:** Observed and expected lists must have the same length (at least 2). Expected counts must be positive; observed counts must not be negative. The p-value uses the chi-square upper tail with k − 1 degrees of freedom.
- **Source:** Pearson's chi-square test
- **Route:** `/calculators/chi-square-test`

## Science

### Speed Calculator

- **Calculator id:** `speed_calculator`
- **Formula id:** `physics.speed`
- **Expression:** `v = d / t`
- **Variables:** d = distance travelled (m), t = elapsed time (s)
- **Assumptions:** Time must be greater than zero. Average speed is reported, not instantaneous speed.
- **Source:** Kinematics definition of average speed
- **Route:** `/calculators/speed`

### Velocity Calculator

- **Calculator id:** `velocity_calculator`
- **Formula id:** `physics.velocity`
- **Expression:** `v = (x₂ − x₁) / t`
- **Variables:** x₁ = initial position (m), x₂ = final position (m), t = elapsed time (s)
- **Assumptions:** Motion is along one straight axis; a negative result means motion in the negative direction. Time must be greater than zero.
- **Source:** Kinematics definition of average velocity
- **Route:** `/calculators/velocity`

### Acceleration Calculator

- **Calculator id:** `acceleration_calculator`
- **Formula id:** `physics.acceleration`
- **Expression:** `a = (v − u) / t`
- **Variables:** u = initial velocity (m/s), v = final velocity (m/s), t = time (s)
- **Assumptions:** Acceleration is constant over the interval. Time must be greater than zero.
- **Source:** Kinematics definition of average acceleration
- **Route:** `/calculators/acceleration`

### Distance-Time Calculator

- **Calculator id:** `distance_time_calculator`
- **Formula id:** `physics.distance_time`
- **Expression:** `t = d / v`
- **Variables:** d = distance (m), v = constant speed (m/s)
- **Assumptions:** Speed is constant and greater than zero. Distance must not be negative.
- **Source:** Kinematics definition of average speed
- **Route:** `/calculators/distance-time`

### Uniform Motion Calculator

- **Calculator id:** `uniform_motion_calculator`
- **Formula id:** `physics.uniform_motion`
- **Expression:** `x = x₀ + v t`
- **Variables:** x₀ = initial position (m), v = constant velocity (m/s), t = time (s)
- **Assumptions:** Velocity is constant (zero acceleration). Time and velocity may be negative to represent direction.
- **Source:** Kinematics of uniform (constant-velocity) motion
- **Route:** `/calculators/uniform-motion`

### Uniformly Accelerated Motion Calculator

- **Calculator id:** `uniformly_accelerated_motion_calculator`
- **Formula id:** `physics.uniform_acceleration`
- **Expression:** `v = u + a t;  s = u t + ½ a t²`
- **Variables:** u = initial velocity (m/s), a = acceleration (m/s²), t = time (s)
- **Assumptions:** Acceleration is constant. Motion is in a straight line. Time must be greater than zero.
- **Source:** Kinematics of uniformly accelerated motion
- **Route:** `/calculators/uniformly-accelerated-motion`

### Free Fall Calculator

- **Calculator id:** `free_fall_calculator`
- **Formula id:** `physics.free_fall`
- **Expression:** `h = ½ g t²;  v = g t`
- **Variables:** h = drop height (m), t = fall time (s), g = 9.80665 m/s²
- **Assumptions:** Vacuum conditions: air resistance and buoyancy are ignored. The object starts from rest. Initial height and time are measured from the release point.
- **Source:** Newtonian mechanics with standard gravity
- **Route:** `/calculators/free-fall`

### Projectile Motion Calculator

- **Calculator id:** `projectile_motion_calculator`
- **Formula id:** `physics.projectile_motion`
- **Expression:** `x = v₀ cos θ · t;  y = h₀ + v₀ sin θ · t − ½ g t²`
- **Variables:** v₀ = initial speed (m/s), θ = launch angle (°), h₀ = initial height (m), g = 9.80665 m/s²
- **Assumptions:** Air resistance is ignored. Gravity is constant and points downward. The ground is level at height zero and the projectile is launched from h₀ ≥ 0.
- **Source:** Newtonian projectile motion
- **Route:** `/calculators/projectile-motion`

### Force Calculator

- **Calculator id:** `force_calculator`
- **Formula id:** `physics.force`
- **Expression:** `F = m a`
- **Variables:** m = mass (kg), a = acceleration (m/s²)
- **Assumptions:** Mass must be greater than zero. The result is the net force in the direction of acceleration.
- **Source:** Newton's second law of motion
- **Route:** `/calculators/force`

### Newton's Second Law Calculator

- **Calculator id:** `newtons_second_law_calculator`
- **Formula id:** `physics.newtons_second_law`
- **Expression:** `F = m a  ⇔  m = F / a  ⇔  a = F / m`
- **Variables:** F = net force (N), m = mass (kg), a = acceleration (m/s²)
- **Assumptions:** The equation applies to a constant mass. Solving for mass requires non-zero acceleration; solving for acceleration requires positive mass.
- **Source:** Newton's second law of motion
- **Route:** `/calculators/newtons-second-law`

### Weight Force Calculator

- **Calculator id:** `weight_force_calculator`
- **Formula id:** `physics.weight`
- **Expression:** `W = m g`
- **Variables:** m = mass (kg), g = 9.80665 m/s² (standard gravity)
- **Assumptions:** Standard Earth gravity at the surface is used. Weight differs on other bodies; mass does not.
- **Source:** Newtonian mechanics with standard gravity
- **Route:** `/calculators/weight-force`

### Momentum Calculator

- **Calculator id:** `momentum_calculator`
- **Formula id:** `physics.momentum`
- **Expression:** `p = m v;  Eₖ = ½ m v²`
- **Variables:** m = mass (kg), v = velocity (m/s)
- **Assumptions:** Mass must be greater than zero. Velocity is signed along one axis; kinetic energy is always non-negative.
- **Source:** Newtonian mechanics
- **Route:** `/calculators/momentum`

### Impulse Calculator

- **Calculator id:** `impulse_calculator`
- **Formula id:** `physics.impulse`
- **Expression:** `J = F Δt = Δp;  Δv = J / m`
- **Variables:** F = average force (N), Δt = contact time (s), m = mass (kg)
- **Assumptions:** Force is averaged over the contact interval. Mass must be greater than zero; contact time must be greater than zero.
- **Source:** Impulse–momentum theorem
- **Route:** `/calculators/impulse`

### Kinetic Energy Calculator

- **Calculator id:** `kinetic_energy_calculator`
- **Formula id:** `physics.kinetic_energy`
- **Expression:** `Eₖ = ½ m v²;  p = m v`
- **Variables:** m = mass (kg), v = speed (m/s)
- **Assumptions:** Mass must be greater than zero. Classical (non-relativistic) mechanics.
- **Source:** Newtonian mechanics
- **Route:** `/calculators/kinetic-energy`

### Gravitational Potential Energy Calculator

- **Calculator id:** `gravitational_potential_energy_calculator`
- **Formula id:** `physics.gravitational_potential_energy`
- **Expression:** `Eₚ = m g h`
- **Variables:** m = mass (kg), g = 9.80665 m/s², h = height above the reference level (m)
- **Assumptions:** Constant gravity near Earth's surface. Height is measured from an arbitrary reference level and may be negative.
- **Source:** Newtonian mechanics with standard gravity
- **Route:** `/calculators/gravitational-potential-energy`

### Mechanical Work Calculator

- **Calculator id:** `mechanical_work_calculator`
- **Formula id:** `physics.mechanical_work`
- **Expression:** `W = F d cos θ`
- **Variables:** F = force (N), d = displacement (m), θ = angle between force and displacement (°)
- **Assumptions:** Force is constant. Distance must not be negative. Work is negative when the force opposes the displacement.
- **Source:** Newtonian mechanics
- **Route:** `/calculators/mechanical-work`

### Mechanical Power Calculator

- **Calculator id:** `mechanical_power_calculator`
- **Formula id:** `physics.mechanical_power`
- **Expression:** `P = W / t`
- **Variables:** W = work or energy transferred (J), t = time (s)
- **Assumptions:** Work is averaged over the time interval. Time must be greater than zero.
- **Source:** Definition of mechanical power
- **Route:** `/calculators/mechanical-power`

### Mechanical Efficiency Calculator

- **Calculator id:** `mechanical_efficiency_calculator`
- **Formula id:** `physics.mechanical_efficiency`
- **Expression:** `η = (E_useful / E_input) × 100%`
- **Variables:** E_useful = useful work output (J), E_input = total energy input (J)
- **Assumptions:** Total input must be greater than zero. Efficiency above 100% is not physical and signals a measurement error.
- **Source:** Conservation of energy and the definition of efficiency
- **Route:** `/calculators/mechanical-efficiency`

### Friction Force Calculator

- **Calculator id:** `friction_force_calculator`
- **Formula id:** `physics.friction`
- **Expression:** `N = m g cos θ;  f = μ N`
- **Variables:** m = mass (kg), θ = incline angle (°), μ = coefficient of friction
- **Assumptions:** The object rests on a flat or inclined surface with no other normal forces. μ is the kinetic coefficient of friction between the two surfaces. Mass must be greater than zero and μ must not be negative.
- **Source:** Coulomb friction model
- **Route:** `/calculators/friction-force`

### Centripetal Force Calculator

- **Calculator id:** `centripetal_force_calculator`
- **Formula id:** `physics.centripetal_force`
- **Expression:** `F = m v² / r;  a = v² / r`
- **Variables:** m = mass (kg), v = tangential speed (m/s), r = radius (m)
- **Assumptions:** Motion is uniform circular motion at constant speed. Radius must be greater than zero and mass must be greater than zero.
- **Source:** Newtonian circular motion
- **Route:** `/calculators/centripetal-force`

### Centripetal Acceleration Calculator

- **Calculator id:** `centripetal_acceleration_calculator`
- **Formula id:** `physics.centripetal_acceleration`
- **Expression:** `a = v² / r;  ω = v / r`
- **Variables:** v = tangential speed (m/s), r = radius (m)
- **Assumptions:** Uniform circular motion at constant speed. Radius must be greater than zero.
- **Source:** Newtonian circular motion
- **Route:** `/calculators/centripetal-acceleration`

### Angular Velocity Calculator

- **Calculator id:** `angular_velocity_calculator`
- **Formula id:** `physics.angular_velocity`
- **Expression:** `ω = Δθ / t;  rpm = ω × 60 / (2π);  T = 2π / ω`
- **Variables:** Δθ = angle turned (rad), t = time (s)
- **Assumptions:** Angular velocity is constant over the interval. Angle and time must be greater than zero.
- **Source:** Rotational kinematics
- **Route:** `/calculators/angular-velocity`

### Angular Acceleration Calculator

- **Calculator id:** `angular_acceleration_calculator`
- **Formula id:** `physics.angular_acceleration`
- **Expression:** `α = (ω − ω₀) / t;  θ = ω₀ t + ½ α t²`
- **Variables:** ω₀ = initial angular velocity (rad/s), ω = final angular velocity (rad/s), t = time (s)
- **Assumptions:** Angular acceleration is constant. Time must be greater than zero.
- **Source:** Rotational kinematics
- **Route:** `/calculators/angular-acceleration`

### Torque Calculator

- **Calculator id:** `torque_calculator`
- **Formula id:** `physics.torque`
- **Expression:** `τ = r F sin θ`
- **Variables:** r = lever arm (m), F = force (N), θ = angle between lever arm and force (°)
- **Assumptions:** The lever arm and force lie in one plane. Radius must be greater than zero and force must not be negative.
- **Source:** Newtonian mechanics (definition of torque)
- **Route:** `/calculators/torque`

### Moment of Inertia Calculator

- **Calculator id:** `moment_of_inertia_calculator`
- **Formula id:** `physics.moment_of_inertia`
- **Expression:** `I = k m r² (k depends on the shape)`
- **Variables:** m = mass (kg), r = radius or length (m), k = shape coefficient
- **Assumptions:** The body is uniform and rotates about the axis named by the selected shape. For rods, the second input is the rod length L, not a radius. Mass and radius must be greater than zero.
- **Source:** Standard rigid-body inertia formulas
- **Route:** `/calculators/moment-of-inertia`

### Rotational Kinetic Energy Calculator

- **Calculator id:** `rotational_kinetic_energy_calculator`
- **Formula id:** `physics.rotational_kinetic_energy`
- **Expression:** `E_rot = ½ I ω²;  L = I ω`
- **Variables:** I = moment of inertia (kg·m²), ω = angular velocity (rad/s)
- **Assumptions:** Rotation is about a fixed axis. Moment of inertia must be greater than zero.
- **Source:** Rotational mechanics
- **Route:** `/calculators/rotational-kinetic-energy`

### Hooke's Law Calculator

- **Calculator id:** `hookes_law_calculator`
- **Formula id:** `physics.hookes_law`
- **Expression:** `|F| = k |x|;  Eₚ = ½ k x²`
- **Variables:** k = spring constant (N/m), x = displacement from equilibrium (m)
- **Assumptions:** The spring is ideal and obeys Hooke's law within its elastic limit. Spring constant must be greater than zero.
- **Source:** Hooke's law
- **Route:** `/calculators/hookes-law`

### Spring Potential Energy Calculator

- **Calculator id:** `spring_potential_energy_calculator`
- **Formula id:** `physics.spring_potential_energy`
- **Expression:** `Eₚ = ½ k x²;  v = |x| √(k / m)`
- **Variables:** k = spring constant (N/m), x = displacement from equilibrium (m), m = attached mass (kg)
- **Assumptions:** All stored energy converts to kinetic energy with no losses. The spring is ideal and massless. Spring constant and mass must be greater than zero.
- **Source:** Hooke's law and conservation of energy
- **Route:** `/calculators/spring-potential-energy`

### Simple Harmonic Motion Calculator

- **Calculator id:** `simple_harmonic_motion_calculator`
- **Formula id:** `physics.simple_harmonic_motion`
- **Expression:** `ω = √(k/m);  T = 2π/ω;  f = 1/T;  v_max = Aω;  a_max = Aω²`
- **Variables:** k = spring constant (N/m), m = mass (kg), A = amplitude (m)
- **Assumptions:** The spring is ideal and obeys Hooke's law. There is no damping. Mass and spring constant must be greater than zero.
- **Source:** Simple harmonic oscillator theory
- **Route:** `/calculators/simple-harmonic-motion`

### Pendulum Period Calculator

- **Calculator id:** `pendulum_period_calculator`
- **Formula id:** `physics.pendulum_period`
- **Expression:** `T = 2π √(L / g);  f = 1 / T`
- **Variables:** L = pendulum length (m), g = gravitational acceleration (m/s²)
- **Assumptions:** Small-angle approximation (roughly below 15°): the period is independent of amplitude. The pendulum is a point mass on a massless string. Length and gravity must be greater than zero.
- **Source:** Simple pendulum theory
- **Route:** `/calculators/pendulum-period`

### Gravitational Force Calculator

- **Calculator id:** `gravitational_force_calculator`
- **Formula id:** `physics.gravitational_force`
- **Expression:** `F = G m₁ m₂ / r²`
- **Variables:** G = 6.6743×10⁻¹¹ m³ kg⁻¹ s⁻², m₁ and m₂ = masses (kg), r = separation between centers (m)
- **Assumptions:** Masses are treated as point masses or uniform spheres. No other bodies influence the pair. Masses and separation must be greater than zero.
- **Source:** Newton's law of universal gravitation (CODATA 2018 G)
- **Route:** `/calculators/gravitational-force`

### Escape Velocity Calculator

- **Calculator id:** `escape_velocity_calculator`
- **Formula id:** `physics.escape_velocity`
- **Expression:** `v_esc = √(2 G M / r)`
- **Variables:** G = 6.6743×10⁻¹¹ m³ kg⁻¹ s⁻², M = body mass (kg), r = distance from the center (m)
- **Assumptions:** The body is spherically symmetric and has no atmosphere. Launch is radial and no other body's gravity is considered. Mass and radius must be greater than zero.
- **Source:** Newtonian mechanics (energy conservation)
- **Route:** `/calculators/escape-velocity`

### Orbital Velocity Calculator

- **Calculator id:** `orbital_velocity_calculator`
- **Formula id:** `physics.orbital_velocity`
- **Expression:** `v = √(G M / r);  T = 2π r / v`
- **Variables:** G = 6.6743×10⁻¹¹ m³ kg⁻¹ s⁻², M = central body mass (kg), r = orbital radius from the center (m)
- **Assumptions:** Circular orbit with the central body treated as a point mass. The orbiting body's mass is negligible compared with M. No drag, thrust or third-body perturbations. Mass and orbital radius must be greater than zero.
- **Source:** Newtonian mechanics (circular orbit)
- **Route:** `/calculators/orbital-velocity`

### Pressure Calculator

- **Calculator id:** `pressure_calculator`
- **Formula id:** `physics.pressure`
- **Expression:** `P = F / A`
- **Variables:** F = normal force (N), A = area (m²)
- **Assumptions:** Force acts perpendicular to the area and is uniformly distributed. Area must be greater than zero.
- **Source:** Definition of pressure
- **Route:** `/calculators/pressure`

### Density Calculator

- **Calculator id:** `density_calculator`
- **Formula id:** `physics.density`
- **Expression:** `ρ = m / V`
- **Variables:** m = mass (kg), V = volume (m³)
- **Assumptions:** The material is uniform. Mass must be greater than zero and volume must be greater than zero.
- **Source:** Definition of density
- **Route:** `/calculators/density`

### Buoyancy Calculator

- **Calculator id:** `buoyancy_calculator`
- **Formula id:** `physics.buoyancy`
- **Expression:** `F_b = ρ_fluid V g;  W = m g;  F_net = F_b − W`
- **Variables:** ρ_fluid = fluid density (kg/m³), V = submerged volume (m³), m = object mass (kg), g = 9.80665 m/s²
- **Assumptions:** The object is fully submerged in a static, uniform fluid. Object volume equals the submerged volume. A positive net force means the object rises; floating equilibrium at the surface is not modelled.
- **Source:** Archimedes' principle
- **Route:** `/calculators/buoyancy`

### Hydrostatic Pressure Calculator

- **Calculator id:** `hydrostatic_pressure_calculator`
- **Formula id:** `physics.hydrostatic_pressure`
- **Expression:** `P_gauge = ρ g h;  P_abs = P_gauge + P_atm`
- **Variables:** ρ = fluid density (kg/m³), h = depth (m), P_atm = 101325 Pa
- **Assumptions:** The fluid is static and incompressible with uniform density. Standard atmospheric pressure (101325 Pa) acts on the surface. Depth is measured from the free surface and must not be negative.
- **Source:** Fluid statics with standard atmosphere
- **Route:** `/calculators/hydrostatic-pressure`

### Fluid Flow Rate Calculator

- **Calculator id:** `fluid_flow_rate_calculator`
- **Formula id:** `physics.fluid_flow_rate`
- **Expression:** `Q = A v  or  Q = V / t`
- **Variables:** A = cross-section area (m²), v = flow velocity (m/s), V = volume (m³), t = time (s)
- **Assumptions:** The fluid is incompressible and fills the pipe or channel. Flow is steady and uniform across the cross-section.
- **Source:** Continuity equation for incompressible flow
- **Route:** `/calculators/fluid-flow-rate`

### Bernoulli Equation Calculator

- **Calculator id:** `bernoulli_equation_calculator`
- **Formula id:** `physics.bernoulli`
- **Expression:** `p₁ + ½ρv₁² + ρgh₁ = p₂ + ½ρv₂² + ρgh₂`
- **Variables:** p = pressure (Pa), v = speed (m/s), h = elevation (m), ρ = fluid density (kg/m³), g = 9.80665 m/s²
- **Assumptions:** Incompressible, inviscid and steady flow along a streamline. No pumps, turbines or losses between points 1 and 2. Density must be greater than zero.
- **Source:** Bernoulli's equation for ideal fluid flow
- **Route:** `/calculators/bernoulli-equation`

### Reynolds Number Calculator

- **Calculator id:** `reynolds_number_calculator`
- **Formula id:** `physics.reynolds_number`
- **Expression:** `Re = ρ v d / μ`
- **Variables:** ρ = density (kg/m³), v = velocity (m/s), d = characteristic length or pipe diameter (m), μ = dynamic viscosity (Pa·s)
- **Assumptions:** Pipe-flow thresholds are used: laminar below 2300, transitional 2300–4000, turbulent above 4000. Other geometries have different thresholds. Water and air properties are at about 20 °C. Diameter must be greater than zero; density and viscosity must be greater than zero.
- **Source:** Definition of the Reynolds number
- **Route:** `/calculators/reynolds-number`

### Molar Mass Calculator

- **Calculator id:** `molar_mass_calculator`
- **Formula id:** `chemistry.molar_mass`
- **Expression:** `M = Σ (atom count of each element × its atomic mass)`
- **Variables:** atom count = parsed from the formula, including group and hydrate multipliers
- **Assumptions:** Uses IUPAC standard atomic weights; elements without one use the longest-lived isotope mass number. The result is the average molar mass of the natural isotopic mixture.
- **Source:** IUPAC Commission on Isotopic Abundances and Atomic Weights
- **Route:** `/calculators/molar-mass`

### Molecular Weight Calculator

- **Calculator id:** `molecular_weight_calculator`
- **Formula id:** `chemistry.molecular_weight`
- **Expression:** `Mr = Σ (atom count × atomic mass) in u; m_molecule = Mr × 10⁻³ / Nₐ`
- **Variables:** Nₐ = Avogadro constant (6.02214076 × 10²³ mol⁻¹)
- **Assumptions:** The numeric value in u equals the molar mass in g/mol. Uses IUPAC standard atomic weights; elements without one use the longest-lived isotope mass number.
- **Source:** IUPAC atomic weights and the definition of the unified atomic mass unit
- **Route:** `/calculators/molecular-weight`

### Mole Calculator

- **Calculator id:** `mole_calculator`
- **Formula id:** `chemistry.mole`
- **Expression:** `n = m / M; N = n × Nₐ`
- **Variables:** m = mass in g, M = molar mass in g/mol, Nₐ = Avogadro constant
- **Assumptions:** The substance is pure and its molar mass is known.
- **Source:** IUPAC definition of the mole
- **Route:** `/calculators/mole`

### Mole-to-Mass Calculator

- **Calculator id:** `mole_to_mass_calculator`
- **Formula id:** `chemistry.mole_to_mass`
- **Expression:** `m = n × M`
- **Variables:** n = amount in mol, M = molar mass in g/mol
- **Source:** IUPAC definition of the mole
- **Route:** `/calculators/mole-to-mass`

### Mass-to-Mole Calculator

- **Calculator id:** `mass_to_mole_calculator`
- **Formula id:** `chemistry.mass_to_mole`
- **Expression:** `n = m / M`
- **Variables:** m = mass in g, M = molar mass in g/mol
- **Source:** IUPAC definition of the mole
- **Route:** `/calculators/mass-to-mole`

### Molarity Calculator

- **Calculator id:** `molarity_calculator`
- **Formula id:** `chemistry.molarity`
- **Expression:** `M = n / V`
- **Variables:** n = moles of solute, V = volume of solution in L
- **Assumptions:** The volume is the final solution volume, not the solvent volume.
- **Source:** IUPAC concentration definition
- **Route:** `/calculators/molarity`

### Molality Calculator

- **Calculator id:** `molality_calculator`
- **Formula id:** `chemistry.molality`
- **Expression:** `m = n / kg solvent`
- **Variables:** n = moles of solute, kg solvent = mass of the solvent
- **Assumptions:** Molality uses solvent mass, unlike molarity which uses solution volume.
- **Source:** IUPAC concentration definition
- **Route:** `/calculators/molality`

### Normality Calculator

- **Calculator id:** `normality_calculator`
- **Formula id:** `chemistry.normality`
- **Expression:** `equivalents = (m / M) × n; N = equivalents / V`
- **Variables:** m = solute mass in g, M = molar mass, n = equivalents per mole, V = solution volume in L
- **Assumptions:** The equivalents factor depends on the reaction (for example 1 for HCl, 2 for H2SO4, 3 for H3PO4). Normality equals molarity × equivalents factor.
- **Source:** IUPAC equivalent concentration definition
- **Route:** `/calculators/normality`

### Mole Fraction Calculator

- **Calculator id:** `mole_fraction_calculator`
- **Formula id:** `chemistry.mole_fraction`
- **Expression:** `Xᵢ = nᵢ / (n₁ + n₂ + … + nₖ)`
- **Variables:** nᵢ = moles of component i
- **Assumptions:** All mole fractions in a mixture sum to 1.
- **Source:** IUPAC mole fraction definition
- **Route:** `/calculators/mole-fraction`

### Solution Dilution Calculator

- **Calculator id:** `solution_dilution_calculator`
- **Formula id:** `chemistry.dilution`
- **Expression:** `C1 × V1 = C2 × V2`
- **Variables:** C = concentration, V = volume; units must match on both sides
- **Assumptions:** Concentration and volume units must be consistent within each quantity.
- **Source:** Conservation of solute in dilution
- **Route:** `/calculators/solution-dilution`

### Mass Percentage Calculator

- **Calculator id:** `mass_percentage_calculator`
- **Formula id:** `chemistry.mass_percentage`
- **Expression:** `mass % = (mass of solute / mass of solution) × 100`
- **Variables:** masses in the same unit
- **Assumptions:** The solute mass is part of the solution mass.
- **Source:** Definition of mass fraction
- **Route:** `/calculators/mass-percentage`

### Volume Percentage Calculator

- **Calculator id:** `volume_percentage_calculator`
- **Formula id:** `chemistry.volume_percentage`
- **Expression:** `volume % = (volume of solute / volume of solution) × 100`
- **Variables:** volumes in the same unit
- **Assumptions:** Assumes volumes are additive, which is approximate for many liquid mixtures. The solute volume is part of the solution volume.
- **Source:** Definition of volume fraction
- **Route:** `/calculators/volume-percentage`

### Parts Per Million Calculator

- **Calculator id:** `parts_per_million_calculator`
- **Formula id:** `chemistry.ppm`
- **Expression:** `ppm = (mass of solute / mass of solution) × 10⁶`
- **Variables:** both masses in the same unit
- **Assumptions:** Parts per million is a mass ratio; 1 ppm = 1 mg/kg = 0.0001%.
- **Source:** Definition of parts per million
- **Route:** `/calculators/parts-per-million`

### Parts Per Billion Calculator

- **Calculator id:** `parts_per_billion_calculator`
- **Formula id:** `chemistry.ppb`
- **Expression:** `ppb = (mass of solute / mass of solution) × 10⁹`
- **Variables:** both masses in the same unit
- **Assumptions:** Parts per billion is a mass ratio; 1 ppb = 1 µg/kg = 0.0000001%.
- **Source:** Definition of parts per billion
- **Route:** `/calculators/parts-per-billion`

### pH Calculator

- **Calculator id:** `ph_calculator`
- **Formula id:** `chemistry.ph`
- **Expression:** `pH = −log₁₀[H+]; pOH = 14 − pH; [OH−] = Kw / [H+]`
- **Variables:** [H+] = hydrogen ion concentration in mol/L
- **Assumptions:** Assumes 25 °C, where pH + pOH = 14 (Kw = 1.0 × 10⁻¹⁴).
- **Source:** IUPAC pH definition (Sørensen–Linderstrøm-Lang)
- **Route:** `/calculators/ph`

### pOH Calculator

- **Calculator id:** `poh_calculator`
- **Formula id:** `chemistry.poh`
- **Expression:** `pOH = −log₁₀[OH−]; pH = 14 − pOH; [H+] = Kw / [OH−]`
- **Variables:** [OH−] = hydroxide ion concentration in mol/L
- **Assumptions:** Assumes 25 °C, where pH + pOH = 14 (Kw = 1.0 × 10⁻¹⁴).
- **Source:** IUPAC pH definition applied to hydroxide
- **Route:** `/calculators/poh`

### Hydrogen Ion Concentration Calculator

- **Calculator id:** `hydrogen_ion_concentration_calculator`
- **Formula id:** `chemistry.hydrogen_concentration`
- **Expression:** `[H+] = 10^(−pH); pOH = 14 − pH; [OH−] = Kw / [H+]`
- **Assumptions:** Assumes 25 °C, where pH + pOH = 14 (Kw = 1.0 × 10⁻¹⁴).
- **Source:** IUPAC pH definition
- **Route:** `/calculators/hydrogen-ion-concentration`

### Hydroxide Ion Concentration Calculator

- **Calculator id:** `hydroxide_ion_concentration_calculator`
- **Formula id:** `chemistry.hydroxide_concentration`
- **Expression:** `[OH−] = 10^(−pOH); pH = 14 − pOH; [H+] = Kw / [OH−]`
- **Assumptions:** Assumes 25 °C, where pH + pOH = 14 (Kw = 1.0 × 10⁻¹⁴).
- **Source:** IUPAC pH definition applied to hydroxide
- **Route:** `/calculators/hydroxide-ion-concentration`

### Henderson-Hasselbalch Calculator

- **Calculator id:** `henderson_hasselbalch_calculator`
- **Formula id:** `chemistry.henderson_hasselbalch`
- **Expression:** `pH = pKa + log₁₀([A−] / [HA])`
- **Variables:** [A−] = conjugate base concentration, [HA] = weak acid concentration
- **Assumptions:** Ideal buffer approximation; activity coefficients and temperature effects are ignored. Both concentrations must be greater than zero.
- **Source:** Henderson–Hasselbalch buffer equation
- **Route:** `/calculators/henderson-hasselbalch`

### Ideal Gas Law Calculator

- **Calculator id:** `ideal_gas_law_calculator`
- **Formula id:** `chemistry.ideal_gas_law`
- **Expression:** `P × V = n × R × T`
- **Variables:** P in kPa, V in L, n in mol, T in K, R = 8.314462618 kPa·L/(mol·K)
- **Assumptions:** Ideal gas behaviour; real gases deviate at high pressure or low temperature. Temperature must be in kelvin and above absolute zero.
- **Source:** Ideal gas law; CODATA gas constant
- **Route:** `/calculators/ideal-gas-law`

### Boyle's Law Calculator

- **Calculator id:** `boyles_law_calculator`
- **Formula id:** `chemistry.boyles_law`
- **Expression:** `P1 × V1 = P2 × V2 (T and n constant)`
- **Assumptions:** Ideal gas at constant temperature and amount.
- **Source:** Boyle's law
- **Route:** `/calculators/boyles-law`

### Charles's Law Calculator

- **Calculator id:** `charless_law_calculator`
- **Formula id:** `chemistry.charless_law`
- **Expression:** `V1 / T1 = V2 / T2 (P and n constant)`
- **Assumptions:** Ideal gas at constant pressure; temperature must be in kelvin.
- **Source:** Charles's law
- **Route:** `/calculators/charless-law`

### Gay-Lussac's Law Calculator

- **Calculator id:** `gay_lussacs_law_calculator`
- **Formula id:** `chemistry.gay_lussacs_law`
- **Expression:** `P1 / T1 = P2 / T2 (V and n constant)`
- **Assumptions:** Ideal gas at constant volume; temperature must be in kelvin.
- **Source:** Gay-Lussac's pressure–temperature law
- **Route:** `/calculators/gay-lussacs-law`

### Combined Gas Law Calculator

- **Calculator id:** `combined_gas_law_calculator`
- **Formula id:** `chemistry.combined_gas_law`
- **Expression:** `P1 × V1 / T1 = P2 × V2 / T2`
- **Variables:** temperature in kelvin; pressure and volume units must be consistent
- **Assumptions:** Ideal gas with a fixed amount; temperature must be in kelvin.
- **Source:** Combination of Boyle's, Charles's and Gay-Lussac's laws
- **Route:** `/calculators/combined-gas-law`

### Chemical Equation Balancer

- **Calculator id:** `chemical_equation_balancer`
- **Formula id:** `chemistry.balance_equation`
- **Expression:** `Σ (coefficient × element count) is equal on both sides`
- **Variables:** coefficients = smallest positive whole numbers solving the element-count matrix
- **Assumptions:** Each species is a neutral formula with element symbols, counts, parentheses and hydrate dots. Charges, electrons and phases such as (aq) are not supported.
- **Source:** Conservation of atoms; exact rational null-space computation
- **Route:** `/calculators/chemical-equation-balancer`

## Engineering

### Ohm's law calculator

- **Calculator id:** `ohms_law_calculator`
- **Formula id:** `electronics.ohms_law`
- **Expression:** `V = I × R,  I = V ÷ R,  R = V ÷ I,  P = V × I`
- **Variables:** V = voltage (V), I = current (A), R = resistance (Ω), P = power (W)
- **Assumptions:** The field for the quantity being solved is ignored; the other values are used. Resistance must be positive whenever it is used as a divisor. Power is derived from the resulting voltage and current.
- **Source:** Ohm's law and Joule's law
- **Route:** `/calculators/ohms-law`

### Electrical power calculator

- **Calculator id:** `electrical_power_calculator`
- **Formula id:** `electronics.electrical_power`
- **Expression:** `P = V × I`
- **Variables:** V = voltage (V), I = current (A), P = power (W)
- **Assumptions:** Valid for DC or purely resistive AC loads.
- **Source:** Joule's law
- **Route:** `/calculators/electrical-power`

### Electrical energy calculator

- **Calculator id:** `electrical_energy_calculator`
- **Formula id:** `electronics.electrical_energy`
- **Expression:** `E = P × t`
- **Variables:** P = power (W), t = time (h), E = energy (Wh); 1 Wh = 3600 J
- **Assumptions:** Power is assumed constant over the time period.
- **Source:** Definition of electrical energy
- **Route:** `/calculators/electrical-energy`

### Voltage calculator

- **Calculator id:** `voltage_calculator`
- **Formula id:** `electronics.voltage`
- **Expression:** `V = I × R`
- **Variables:** I = current (A), R = resistance (Ω), V = voltage (V)
- **Assumptions:** Resistance must not be negative.
- **Source:** Ohm's law
- **Route:** `/calculators/voltage`

### Current calculator

- **Calculator id:** `current_calculator`
- **Formula id:** `electronics.current`
- **Expression:** `I = V ÷ R`
- **Variables:** V = voltage (V), R = resistance (Ω), I = current (A)
- **Assumptions:** Resistance must be greater than zero.
- **Source:** Ohm's law
- **Route:** `/calculators/current`

### Resistance calculator

- **Calculator id:** `resistance_calculator`
- **Formula id:** `electronics.resistance`
- **Expression:** `R = V ÷ I`
- **Variables:** V = voltage (V), I = current (A), R = resistance (Ω)
- **Assumptions:** Current must not be zero. Voltage and current must have the same sign for a positive resistance.
- **Source:** Ohm's law
- **Route:** `/calculators/resistance`

### Series resistance calculator

- **Calculator id:** `series_resistance_calculator`
- **Formula id:** `electronics.series_resistance`
- **Expression:** `R_total = R₁ + R₂ + … + Rₙ`
- **Assumptions:** Up to 50 resistances per calculation. Each resistance must not be negative.
- **Source:** Series circuit rules
- **Route:** `/calculators/series-resistance`

### Parallel resistance calculator

- **Calculator id:** `parallel_resistance_calculator`
- **Formula id:** `electronics.parallel_resistance`
- **Expression:** `1/R_eq = 1/R₁ + 1/R₂ + … + 1/Rₙ`
- **Assumptions:** Up to 50 resistances per calculation. Each resistance must be greater than zero.
- **Source:** Parallel circuit rules
- **Route:** `/calculators/parallel-resistance`

### Voltage divider calculator

- **Calculator id:** `voltage_divider_calculator`
- **Formula id:** `electronics.voltage_divider`
- **Expression:** `V_out = V_in × R₂ ÷ (R₁ + R₂)`
- **Variables:** V_in = input voltage (V), R₁ and R₂ = resistances (Ω), V_out = output across R₂
- **Assumptions:** The output is unloaded (no current drawn by the load). Resistances must not be negative and must not both be zero.
- **Source:** Voltage divider rule
- **Route:** `/calculators/voltage-divider`

### Current divider calculator

- **Calculator id:** `current_divider_calculator`
- **Formula id:** `electronics.current_divider`
- **Expression:** `I₁ = I_total × R₂ ÷ (R₁ + R₂),  I₂ = I_total × R₁ ÷ (R₁ + R₂)`
- **Variables:** I_total = total current (A), R₁ and R₂ = branch resistances (Ω)
- **Assumptions:** Both resistances must be greater than zero.
- **Source:** Current divider rule
- **Route:** `/calculators/current-divider`

### Resistor color code calculator

- **Calculator id:** `resistor_color_code_calculator`
- **Formula id:** `electronics.resistor_color_code`
- **Expression:** `R = (10 × d₁ + d₂) × multiplier,  range = R × (1 ± tolerance)`
- **Variables:** d₁, d₂ = first two digit bands, multiplier = third band, tolerance = fourth band
- **Assumptions:** Four-band code: two significant digits, multiplier and tolerance. The tolerance range is the nominal value spread, not a measured value.
- **Source:** IEC 60062 resistor color code
- **Route:** `/calculators/resistor-color-code`

### LED resistor calculator

- **Calculator id:** `led_resistor_calculator`
- **Formula id:** `electronics.led_resistor`
- **Expression:** `R = (V_supply − V_forward) ÷ I_forward`
- **Variables:** V_supply = supply voltage (V), V_forward = LED forward voltage (V), I_forward = forward current (A)
- **Assumptions:** One LED driven from a DC supply; forward voltage is treated as constant. The nearest E24 value is reported together with the resulting current. Preliminary engineering estimate; have a qualified engineer verify any design, installation or safety decision.
- **Source:** Ohm's law and the IEC 60063 E24 series
- **Route:** `/calculators/led-resistor`

### Capacitor charge calculator

- **Calculator id:** `capacitor_charge_calculator`
- **Formula id:** `electronics.capacitor_charge`
- **Expression:** `Q = C × V,  E = ½ × C × V²`
- **Variables:** C = capacitance (F), V = voltage (V), Q = charge (C), E = energy (J)
- **Assumptions:** Capacitance must be greater than zero.
- **Source:** Capacitance definition and energy of a charged capacitor
- **Route:** `/calculators/capacitor-charge`

### Capacitor energy calculator

- **Calculator id:** `capacitor_energy_calculator`
- **Formula id:** `electronics.capacitor_energy`
- **Expression:** `E = ½ × C × V²`
- **Variables:** C = capacitance (F), V = voltage (V), E = energy (J)
- **Assumptions:** Capacitance must be greater than zero.
- **Source:** Energy of a charged capacitor
- **Route:** `/calculators/capacitor-energy`

### Series capacitance calculator

- **Calculator id:** `series_capacitance_calculator`
- **Formula id:** `electronics.series_capacitance`
- **Expression:** `1/C_eq = 1/C₁ + 1/C₂ + … + 1/Cₙ`
- **Assumptions:** Up to 50 capacitances per calculation. Each capacitance must be greater than zero.
- **Source:** Series circuit rules for capacitors
- **Route:** `/calculators/series-capacitance`

### Parallel capacitance calculator

- **Calculator id:** `parallel_capacitance_calculator`
- **Formula id:** `electronics.parallel_capacitance`
- **Expression:** `C_eq = C₁ + C₂ + … + Cₙ`
- **Assumptions:** Up to 50 capacitances per calculation. Each capacitance must not be negative.
- **Source:** Parallel circuit rules for capacitors
- **Route:** `/calculators/parallel-capacitance`

### RC time constant calculator

- **Calculator id:** `rc_time_constant_calculator`
- **Formula id:** `electronics.rc_time_constant`
- **Expression:** `τ = R × C,  f_c = 1 ÷ (2πτ)`
- **Variables:** R = resistance (Ω), C = capacitance (F), τ = time constant (s), f_c = cutoff frequency (Hz)
- **Assumptions:** Resistance and capacitance must be greater than zero. Time to 99% charge is approximated by 5τ.
- **Source:** First-order RC circuit theory
- **Route:** `/calculators/rc-time-constant`

### RL time constant calculator

- **Calculator id:** `rl_time_constant_calculator`
- **Formula id:** `electronics.rl_time_constant`
- **Expression:** `τ = L ÷ R,  f_c = 1 ÷ (2πτ)`
- **Variables:** L = inductance (H), R = resistance (Ω), τ = time constant (s), f_c = cutoff frequency (Hz)
- **Assumptions:** Inductance and resistance must be greater than zero. The inductor is ideal (no winding resistance or saturation).
- **Source:** First-order RL circuit theory
- **Route:** `/calculators/rl-time-constant`

### Inductive reactance calculator

- **Calculator id:** `inductive_reactance_calculator`
- **Formula id:** `electronics.inductive_reactance`
- **Expression:** `X_L = 2π × f × L`
- **Variables:** f = frequency (Hz), L = inductance (H), X_L = inductive reactance (Ω)
- **Assumptions:** Frequency and inductance must be greater than zero. The inductor is ideal.
- **Source:** AC circuit theory
- **Route:** `/calculators/inductive-reactance`

### Capacitive reactance calculator

- **Calculator id:** `capacitive_reactance_calculator`
- **Formula id:** `electronics.capacitive_reactance`
- **Expression:** `X_C = 1 ÷ (2π × f × C)`
- **Variables:** f = frequency (Hz), C = capacitance (F), X_C = capacitive reactance (Ω)
- **Assumptions:** Frequency and capacitance must be greater than zero. The capacitor is ideal.
- **Source:** AC circuit theory
- **Route:** `/calculators/capacitive-reactance`

### RLC impedance calculator

- **Calculator id:** `rlc_impedance_calculator`
- **Formula id:** `electronics.rlc_impedance`
- **Expression:** `X_L = 2πfL,  X_C = 1 ÷ (2πfC),  |Z| = √(R² + (X_L − X_C)²),  φ = atan2(X_L − X_C, R)`
- **Variables:** R = resistance (Ω), L = inductance (H), C = capacitance (F), f = frequency (Hz), φ = phase angle
- **Assumptions:** Series RLC circuit with ideal components. Resonance is reported when |X_L − X_C| is within a small relative tolerance of zero.
- **Source:** AC circuit theory
- **Route:** `/calculators/rlc-impedance`

### Resonant frequency calculator

- **Calculator id:** `resonant_frequency_calculator`
- **Formula id:** `electronics.resonant_frequency`
- **Expression:** `f = 1 ÷ (2π√(L × C))`
- **Variables:** L = inductance (H), C = capacitance (F), f = resonant frequency (Hz)
- **Assumptions:** Inductance and capacitance must be greater than zero. Ideal lossless LC circuit.
- **Source:** LC resonance condition
- **Route:** `/calculators/resonant-frequency`

### Transformer turns ratio calculator

- **Calculator id:** `transformer_turns_ratio_calculator`
- **Formula id:** `electronics.transformer_turns_ratio`
- **Expression:** `ratio = N_p ÷ N_s,  V_s = V_p × N_s ÷ N_p`
- **Variables:** N_p = primary turns, N_s = secondary turns, V_p = primary voltage (V), V_s = secondary voltage (V)
- **Assumptions:** Ideal transformer with no losses, leakage or load regulation. Turns are whole numbers greater than zero. Preliminary engineering estimate; have a qualified engineer verify any design, installation or safety decision.
- **Source:** Ideal transformer relations
- **Route:** `/calculators/transformer-turns-ratio`

### Single-phase power calculator

- **Calculator id:** `single_phase_power_calculator`
- **Formula id:** `electronics.single_phase_power`
- **Expression:** `P = V × I × cos φ,  S = V × I,  Q = S × sin φ`
- **Variables:** V = RMS voltage (V), I = RMS current (A), cos φ = power factor, P = real power (W), S = apparent power (VA), Q = reactive power (var)
- **Assumptions:** Sinusoidal AC with RMS voltage and current. Power factor is between 0 and 1. Preliminary engineering estimate; have a qualified engineer verify any design, installation or safety decision.
- **Source:** Standard AC power definitions
- **Route:** `/calculators/single-phase-power`

### Three-phase power calculator

- **Calculator id:** `three_phase_power_calculator`
- **Formula id:** `electronics.three_phase_power`
- **Expression:** `P = √3 × V_line × I_line × cos φ,  S = √3 × V_line × I_line`
- **Variables:** V_line = line-to-line RMS voltage (V), I_line = line current (A), cos φ = power factor
- **Assumptions:** Balanced three-phase load with sinusoidal waveforms. Voltage is line-to-line and current is line current. Power factor is between 0 and 1. Preliminary engineering estimate; have a qualified engineer verify any design, installation or safety decision.
- **Source:** Standard three-phase power relations
- **Route:** `/calculators/three-phase-power`

### Power factor calculator

- **Calculator id:** `power_factor_calculator`
- **Formula id:** `electronics.power_factor`
- **Expression:** `PF = P ÷ S,  φ = acos(PF),  Q = √(S² − P²)`
- **Variables:** P = real power (W), S = apparent power (VA), PF = power factor, Q = reactive power (var)
- **Assumptions:** Apparent power must be greater than zero. Real power must be between zero and apparent power. Sinusoidal waveforms.
- **Source:** Standard AC power definitions
- **Route:** `/calculators/power-factor`

### Battery runtime calculator

- **Calculator id:** `battery_runtime_calculator`
- **Formula id:** `electronics.battery_runtime`
- **Expression:** `t = (C × DoD ÷ 100) ÷ I`
- **Variables:** C = battery capacity (Ah), DoD = depth of discharge (%), I = load current (A), t = runtime (h)
- **Assumptions:** Constant load current and nominal capacity. Ignores the Peukert effect, temperature, aging and inverter losses. Preliminary engineering estimate; have a qualified engineer verify any design, installation or safety decision.
- **Source:** Battery capacity definition
- **Route:** `/calculators/battery-runtime`

### Battery capacity calculator

- **Calculator id:** `battery_capacity_calculator`
- **Formula id:** `electronics.battery_capacity`
- **Expression:** `C = I × t`
- **Variables:** I = discharge current (A), t = time (h), C = capacity (Ah); 1 Ah = 3600 C
- **Assumptions:** Constant current over the whole time period. Current and time must not be negative. Preliminary engineering estimate; have a qualified engineer verify any design, installation or safety decision.
- **Source:** Ampere-hour definition
- **Route:** `/calculators/battery-capacity`

### Electrical voltage drop calculator

- **Calculator id:** `voltage_drop_calculator`
- **Formula id:** `electronics.voltage_drop`
- **Expression:** `V_drop = 2 × I × L × R_per_length,  P_loss = I² × 2 × L × R_per_length`
- **Variables:** I = current (A), L = one-way run length (m), R_per_length = conductor resistance (Ω/km), V_drop = voltage drop (V)
- **Assumptions:** Single-phase two-wire circuit: the drop counts the outgoing and return conductors. Conductor resistance is constant (typically the 20 °C value); reactance is ignored. A drop larger than the supply voltage indicates unrealistic inputs. Preliminary engineering estimate; have a qualified engineer verify any design, installation or safety decision.
- **Source:** Ohm's law applied to a two-wire conductor run
- **Route:** `/calculators/voltage-drop`

### Solar panel energy output calculator

- **Calculator id:** `solar_panel_energy_output_calculator`
- **Formula id:** `electronics.solar_panel_energy_output`
- **Expression:** `P = G × A × η,  E_day = P × h_sun,  E_year = E_day × 365`
- **Variables:** G = irradiance (W/m²), A = panel area (m²), η = efficiency (fraction), h_sun = equivalent sun hours (h)
- **Assumptions:** Equivalent sun hours already average the irradiance over the day. Efficiency is the effective output efficiency; temperature, soiling, shading and inverter losses are not modelled separately. Preliminary engineering estimate; have a qualified engineer verify any design, installation or safety decision.
- **Source:** Standard photovoltaic energy estimate
- **Route:** `/calculators/solar-panel-energy-output`

### Gear Ratio Calculator

- **Calculator id:** `gear_ratio_calculator`
- **Formula id:** `mechanical.gear_ratio`
- **Expression:** `gear ratio = driven teeth ÷ driver teeth`
- **Variables:** driverTeeth, drivenTeeth = tooth counts
- **Assumptions:** Ideal gears with no losses. Torque and speed multipliers ignore friction.
- **Source:** Standard gear transmission relations
- **Route:** `/calculators/gear-ratio`

### Gear Speed Calculator

- **Calculator id:** `gear_speed_calculator`
- **Formula id:** `mechanical.gear_speed`
- **Expression:** `output speed = input speed × driver teeth ÷ driven teeth`
- **Variables:** inputSpeed in rpm
- **Assumptions:** Ideal meshing gears with no slip.
- **Source:** Standard gear transmission relations
- **Route:** `/calculators/gear-speed`

### Pulley Ratio Calculator

- **Calculator id:** `pulley_ratio_calculator`
- **Formula id:** `mechanical.pulley_ratio`
- **Expression:** `pulley ratio = driven diameter ÷ driver diameter`
- **Variables:** driverDiameter, drivenDiameter in the same unit
- **Assumptions:** No belt slip. Diameters are measured at the belt pitch line.
- **Source:** Standard belt-drive kinematics
- **Route:** `/calculators/pulley-ratio`

### Belt Length Calculator

- **Calculator id:** `belt_length_calculator`
- **Formula id:** `mechanical.belt_length`
- **Expression:** `L = 2C + π(D + d)/2 + (D − d)²/(4C)`
- **Variables:** d = driver diameter, D = driven diameter, C = center distance
- **Assumptions:** Open (non-crossed) belt with negligible stretch and thickness. This is the standard approximate belt-length geometry.
- **Source:** Two-pulley open-belt geometry
- **Route:** `/calculators/belt-length`

### Shaft Power Calculator

- **Calculator id:** `shaft_power_calculator`
- **Formula id:** `mechanical.shaft_power`
- **Expression:** `P = 2π N T / 60`
- **Variables:** N = speed in rpm, T = torque in N·m
- **Assumptions:** Steady rotation. Torque and power are magnitudes.
- **Source:** Newtonian rotational mechanics
- **Route:** `/calculators/shaft-power`

### Mechanical Advantage Calculator

- **Calculator id:** `mechanical_advantage_calculator`
- **Formula id:** `mechanical.mechanical_advantage`
- **Expression:** `MA = effort arm ÷ load arm; load force = effort force × MA`
- **Variables:** arms in the same unit, effort force in N
- **Assumptions:** Ideal (frictionless) lever. Distances are measured from the fulcrum.
- **Source:** Classical lever mechanics (Archimedes)
- **Route:** `/calculators/mechanical-advantage`

### Hydraulic Force Calculator

- **Calculator id:** `hydraulic_force_calculator`
- **Formula id:** `mechanical.hydraulic_force`
- **Expression:** `F = p × A`
- **Variables:** p = pressure in Pa, A = piston area in m²
- **Assumptions:** Static pressure acting uniformly on the piston area.
- **Source:** Pascal's principle
- **Route:** `/calculators/hydraulic-force`

### Hydraulic Power Calculator

- **Calculator id:** `hydraulic_power_calculator`
- **Formula id:** `mechanical.hydraulic_power`
- **Expression:** `P = p × Q`
- **Variables:** p = pressure in Pa, Q = volumetric flow in m³/s
- **Assumptions:** Steady, incompressible flow with no losses.
- **Source:** Fluid power definition
- **Route:** `/calculators/hydraulic-power`

### Pump Power Calculator

- **Calculator id:** `pump_power_calculator`
- **Formula id:** `mechanical.pump_power`
- **Expression:** `P_shaft = ρ g Q H / η`
- **Variables:** ρ = fluid density, Q = flow, H = head, η = efficiency
- **Assumptions:** Steady flow through a pump with the given total head. Efficiency is the overall pump efficiency.
- **Source:** Pump power equation
- **Route:** `/calculators/pump-power`

### Pipe Flow Velocity Calculator

- **Calculator id:** `pipe_flow_velocity_calculator`
- **Formula id:** `mechanical.pipe_velocity`
- **Expression:** `v = Q / A, A = π D² / 4`
- **Variables:** Q = flow in m³/s, D = inside diameter in m
- **Assumptions:** Incompressible fluid. The velocity is the cross-section average, not a local profile value.
- **Source:** Continuity equation
- **Route:** `/calculators/pipe-flow-velocity`

### Pipe Pressure Loss Calculator

- **Calculator id:** `pipe_pressure_loss_calculator`
- **Formula id:** `mechanical.hazen_williams`
- **Expression:** `h_f = 10.67 L Q^1.852 / (C^1.852 D^4.87)`
- **Variables:** L = length (m), Q = flow (m³/s), D = diameter (m), C = roughness coefficient
- **Assumptions:** Water at about 1000 kg/m³. Hazen–Williams is an empirical equation for turbulent water flow. Preliminary estimate only; a qualified engineer must verify design decisions.
- **Source:** Hazen–Williams empirical pipe-friction equation (SI form)
- **Route:** `/calculators/pipe-pressure-loss`

### Darcy-Weisbach Equation Calculator

- **Calculator id:** `darcy_weisbach_equation_calculator`
- **Formula id:** `mechanical.darcy_weisbach`
- **Expression:** `Δp = f (L/D) ρ v² / 2, h_f = f (L/D) v² / (2g)`
- **Variables:** f = friction factor, L = length, D = diameter, ρ = density, v = velocity
- **Assumptions:** Fully developed incompressible pipe flow. f = 64/Re for Re < 2300 and the Swamee–Jain approximation of Colebrook above it. The transition range Re ≈ 2300–4000 is approximate. Preliminary estimate only; a qualified engineer must verify design decisions.
- **Source:** Darcy–Weisbach equation with the Swamee–Jain friction factor
- **Route:** `/calculators/darcy-weisbach`

### Thermal Expansion Calculator

- **Calculator id:** `thermal_expansion_calculator`
- **Formula id:** `mechanical.thermal_expansion`
- **Expression:** `ΔL = α L ΔT; ε = α ΔT`
- **Variables:** α = linear expansion coefficient (1/K), L = length (m), ΔT = temperature change (K)
- **Assumptions:** Unconstrained, isotropic material. Material coefficients are typical values; use the manufacturer's data for design. Preliminary estimate only; a qualified engineer must verify design decisions.
- **Source:** Linear thermal expansion
- **Route:** `/calculators/thermal-expansion`

### Linear Expansion Calculator

- **Calculator id:** `linear_expansion_calculator`
- **Formula id:** `mechanical.linear_expansion`
- **Expression:** `ΔL = L₂ − L₁; ΔT = ΔL / (α L₁)`
- **Variables:** α = expansion coefficient (1/K), L₁ = initial length, L₂ = final length
- **Assumptions:** Uniform temperature through the bar. A negative result means contraction (cooling).
- **Source:** Linear thermal expansion solved for temperature change
- **Route:** `/calculators/linear-expansion`

### Volumetric Expansion Calculator

- **Calculator id:** `volumetric_expansion_calculator`
- **Formula id:** `mechanical.volumetric_expansion`
- **Expression:** `ΔV = β V ΔT`
- **Variables:** β = volumetric expansion coefficient (1/K), V = initial volume, ΔT = temperature change
- **Assumptions:** For solids β ≈ 3α when the material is isotropic. A negative result means contraction.
- **Source:** Volumetric thermal expansion
- **Route:** `/calculators/volumetric-expansion`

### Specific Heat Calculator

- **Calculator id:** `specific_heat_calculator`
- **Formula id:** `mechanical.specific_heat`
- **Expression:** `q = m c ΔT`
- **Variables:** m = mass (kg), c = specific heat (J/(kg·K)), ΔT = temperature change (K)
- **Assumptions:** No phase change during the temperature change. Positive q means heat absorbed; negative q means heat released.
- **Source:** Calorimetry definition of specific heat
- **Route:** `/calculators/specific-heat`

### Heat Transfer Calculator

- **Calculator id:** `heat_transfer_calculator`
- **Formula id:** `mechanical.overall_heat_transfer`
- **Expression:** `Q̇ = U A ΔT; E = Q̇ t`
- **Variables:** U = overall coefficient (W/(m²·K)), A = area (m²), ΔT = temperature difference (K)
- **Assumptions:** Steady state with a constant overall coefficient. The sign follows ΔT: positive means heat flows from side 1 to side 2.
- **Source:** Overall heat transfer coefficient relation
- **Route:** `/calculators/heat-transfer`

### Thermal Resistance Calculator

- **Calculator id:** `thermal_resistance_calculator`
- **Formula id:** `mechanical.thermal_resistance`
- **Expression:** `R = L / (k A); R-value = L / k`
- **Variables:** L = thickness (m), k = conductivity (W/(m·K)), A = area (m²)
- **Assumptions:** One-dimensional steady conduction through a homogeneous layer. Surface resistances are not included.
- **Source:** Fourier's law resistance form
- **Route:** `/calculators/thermal-resistance`

### Heat Conduction Calculator

- **Calculator id:** `heat_conduction_calculator`
- **Formula id:** `mechanical.heat_conduction`
- **Expression:** `Q̇ = k A ΔT / L`
- **Variables:** k = conductivity, A = area, ΔT = temperature difference, L = thickness
- **Assumptions:** Steady one-dimensional conduction. Constant conductivity and no internal heat generation.
- **Source:** Fourier's law of heat conduction
- **Route:** `/calculators/heat-conduction`

### Convection Heat Transfer Calculator

- **Calculator id:** `convection_heat_transfer_calculator`
- **Formula id:** `mechanical.convection`
- **Expression:** `Q̇ = h A ΔT`
- **Variables:** h = convection coefficient (W/(m²·K)), A = area, ΔT = surface-to-fluid difference
- **Assumptions:** Newton's law of cooling with a constant film coefficient. The coefficient must be supplied; it is not predicted here.
- **Source:** Newton's law of cooling
- **Route:** `/calculators/convection-heat-transfer`

### Radiation Heat Transfer Calculator

- **Calculator id:** `radiation_heat_transfer_calculator`
- **Formula id:** `mechanical.radiation`
- **Expression:** `Q̇ = ε σ A (T₁⁴ − T₂⁴)`
- **Variables:** ε = emissivity, σ = Stefan–Boltzmann constant, T in kelvin
- **Assumptions:** Small grey surface in a large enclosure. Temperatures are converted from °C to kelvin. Constant surface properties and no participating medium.
- **Source:** Stefan–Boltzmann law
- **Route:** `/calculators/radiation-heat-transfer`

### Heat Exchanger LMTD Calculator

- **Calculator id:** `heat_exchanger_lmtd_calculator`
- **Formula id:** `mechanical.lmtd`
- **Expression:** `LMTD = (ΔT₁ − ΔT₂) / ln(ΔT₁ / ΔT₂)`
- **Variables:** ΔT₁, ΔT₂ = terminal temperature differences
- **Assumptions:** Counter-flow: ΔT₁ = hot in − cold out, ΔT₂ = hot out − cold in. Parallel-flow: ΔT₁ = hot in − cold in, ΔT₂ = hot out − cold out. Equal terminal differences return that common value as the limit.
- **Source:** Log-mean temperature difference method
- **Route:** `/calculators/heat-exchanger-lmtd`

### Carnot Efficiency Calculator

- **Calculator id:** `carnot_efficiency_calculator`
- **Formula id:** `mechanical.carnot_efficiency`
- **Expression:** `η = 1 − T_c / T_h`
- **Variables:** T_h = hot reservoir, T_c = cold reservoir, both in kelvin
- **Assumptions:** Reversible Carnot cycle. Temperatures must be absolute (kelvin).
- **Source:** Carnot's theorem
- **Route:** `/calculators/carnot-efficiency`

### Stress-Strain Calculator

- **Calculator id:** `stress_strain_calculator`
- **Formula id:** `mechanical.stress_strain`
- **Expression:** `σ = F / A; ε = ΔL / L`
- **Variables:** F = axial force (N), A = area (mm²), ΔL = length change (mm), L = original length (mm)
- **Assumptions:** Uniform axial loading over the cross-section. Tension is positive; compression is negative. Preliminary estimate only; a qualified engineer must verify design decisions.
- **Source:** Engineering stress and strain definitions
- **Route:** `/calculators/stress-strain`

### Young's Modulus Calculator

- **Calculator id:** `youngs_modulus_calculator`
- **Formula id:** `mechanical.youngs_modulus`
- **Expression:** `E = |σ| / |ε|`
- **Variables:** σ = stress (MPa), ε = strain (dimensionless)
- **Assumptions:** Linear elastic, isotropic material. Magnitudes are used so tension or compression give a positive modulus.
- **Source:** Hooke's law in one dimension
- **Route:** `/calculators/youngs-modulus`

## Construction

### Concrete Volume Calculator

- **Calculator id:** `concrete_volume_calculator`
- **Formula id:** `civil.concrete_volume`
- **Expression:** `V = L × W × T; V_waste = V × (1 + waste / 100)`
- **Variables:** L = length, W = width, T = thickness (all in m)
- **Assumptions:** Volume is measured in place; formwork, reinforcement and embedded items are not deducted. Waste allowance is applied on top of the net volume. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Standard prism volume geometry
- **Route:** `/calculators/concrete-volume`

### Concrete Slab Calculator

- **Calculator id:** `concrete_slab_calculator`
- **Formula id:** `civil.concrete_slab`
- **Expression:** `V = L × W × (t / 1000)`
- **Variables:** L = slab length (m), W = slab width (m), t = slab thickness (mm)
- **Assumptions:** The slab is a flat rectangle of uniform thickness. Waste allowance is applied on top of the net volume. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Standard prism volume geometry
- **Route:** `/calculators/concrete-slab`

### Concrete Column Calculator

- **Calculator id:** `concrete_column_calculator`
- **Formula id:** `civil.concrete_column`
- **Expression:** `A = π d² / 4 (round) or A = a² (square); V = A × h × count`
- **Variables:** d = diameter (m), a = side (m), h = height (m)
- **Assumptions:** Columns are prismatic over their full height and have no capitals. Reinforcement and formwork are not deducted. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Standard prism volume geometry
- **Route:** `/calculators/concrete-column`

### Concrete Footing Calculator

- **Calculator id:** `concrete_footing_calculator`
- **Formula id:** `civil.concrete_footing`
- **Expression:** `V = L × W × D × count`
- **Variables:** L = footing length, W = width, D = depth (all in m)
- **Assumptions:** Footings are rectangular pads of uniform depth. The count is the number of identical footings. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Standard prism volume geometry
- **Route:** `/calculators/concrete-footing`

### Concrete Beam Volume Calculator

- **Calculator id:** `concrete_beam_volume_calculator`
- **Formula id:** `civil.concrete_beam_volume`
- **Expression:** `V = b × h × L × count`
- **Variables:** b = width (mm), h = depth (mm), L = length (m)
- **Assumptions:** The beam has a constant rectangular section. Reinforcement and embedded items are not deducted. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Standard prism volume geometry
- **Route:** `/calculators/concrete-beam-volume`

### Concrete Mix Quantity Estimator

- **Calculator id:** `concrete_mix_quantity_estimator`
- **Formula id:** `civil.concrete_mix`
- **Expression:** `V_dry = V × 1.54; part volume = V_dry × part / Σparts; cement bags = ceil(cement kg / 50)`
- **Variables:** V = concrete volume (m³), parts = mix ratio such as 1:2:3
- **Assumptions:** Nominal dry-volume factor 1.54 and cement density 1440 kg/m³ are used. This is a nominal estimate; use the approved mix design for ordering. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Common construction estimating practice
- **Route:** `/calculators/concrete-mix-quantity`

### Cement Quantity Calculator

- **Calculator id:** `cement_quantity_calculator`
- **Formula id:** `civil.cement_quantity`
- **Expression:** `V_cement = V × 1.54 × cementPart / Σparts; bags = ceil(V_cement × 1440 / 50)`
- **Variables:** V = concrete volume (m³), parts = mix ratio
- **Assumptions:** Nominal dry-volume factor 1.54 and cement density 1440 kg/m³. Bag count is rounded up to whole 50 kg bags. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Common construction estimating practice
- **Route:** `/calculators/cement-quantity`

### Sand Quantity Calculator

- **Calculator id:** `sand_quantity_calculator`
- **Formula id:** `civil.sand_quantity`
- **Expression:** `V_sand = V × 1.54 × sandPart / Σparts; mass = V_sand × bulk density`
- **Variables:** V = concrete volume (m³), parts = mix ratio
- **Assumptions:** Nominal dry-volume factor 1.54 is used. Bulk density is a supplier-dependent nominal value. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Common construction estimating practice
- **Route:** `/calculators/sand-quantity`

### Aggregate Quantity Calculator

- **Calculator id:** `aggregate_quantity_calculator`
- **Formula id:** `civil.aggregate_quantity`
- **Expression:** `V_agg = V × 1.54 × aggregatePart / Σparts; mass = V_agg × bulk density`
- **Variables:** V = concrete volume (m³), parts = mix ratio
- **Assumptions:** Nominal dry-volume factor 1.54 is used. Bulk density is a supplier-dependent nominal value. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Common construction estimating practice
- **Route:** `/calculators/aggregate-quantity`

### Brick Quantity Calculator

- **Calculator id:** `brick_quantity_calculator`
- **Formula id:** `civil.brick_quantity`
- **Expression:** `bricks/m² = 1 / ((brick length + joint) × (brick height + joint)); count = wall area × bricks/m²`
- **Variables:** Dimensions in mm; wall area in m²
- **Assumptions:** The nominal module includes one mortar joint on each face direction. For a 190 × 90 mm brick face with a 10 mm joint the module is 200 × 100 mm, or 50 bricks/m². Waste allowance covers cutting and breakage. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Common construction estimating practice
- **Route:** `/calculators/brick-quantity`

### Concrete Block Calculator

- **Calculator id:** `concrete_block_calculator`
- **Formula id:** `civil.concrete_block`
- **Expression:** `blocks/m² = 1 / ((block length + joint) × (block height + joint)); count = wall area × blocks/m²`
- **Variables:** Dimensions in mm; wall area in m²
- **Assumptions:** Blocks are laid with a uniform mortar joint on both face directions. Waste allowance covers cutting and breakage. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Common construction estimating practice
- **Route:** `/calculators/concrete-block`

### Mortar Quantity Calculator

- **Calculator id:** `mortar_quantity_calculator`
- **Formula id:** `civil.mortar_quantity`
- **Expression:** `V_mortar = V_wall − bricks × V_brick; V_dry = V_mortar × 1.33`
- **Variables:** Wall and brick dimensions in m (mm converted)
- **Assumptions:** Bricks are counted from their modular volume including joints. A 1.33 dry-volume factor is applied to the wet mortar volume. This estimates mortar only; it does not split cement and sand. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Common construction estimating practice
- **Route:** `/calculators/mortar-quantity`

### Plaster Quantity Calculator

- **Calculator id:** `plaster_quantity_calculator`
- **Formula id:** `civil.plaster_quantity`
- **Expression:** `V_wet = A × t / 1000; V_dry = V_wet × 1.33 × (1 + waste / 100)`
- **Variables:** A = plaster area (m²), t = thickness (mm)
- **Assumptions:** Nominal dry-volume factor 1.33 and cement density 1440 kg/m³. The mix ratio is cement:sand, for example 1:4. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Common construction estimating practice
- **Route:** `/calculators/plaster-quantity`

### Paint Coverage Calculator

- **Calculator id:** `paint_coverage_calculator`
- **Formula id:** `civil.paint_coverage`
- **Expression:** `litres per coat = area / coverage; total = litres per coat × coats × (1 + waste / 100)`
- **Variables:** area = painted area (m²), coverage = m² per litre
- **Assumptions:** Coverage is the manufacturer's figure for the surface and paint type. The number of coats is a whole number.
- **Source:** Common construction estimating practice
- **Route:** `/calculators/paint-coverage`

### Tile Quantity Calculator

- **Calculator id:** `tile_quantity_calculator`
- **Formula id:** `civil.tile_quantity`
- **Expression:** `tiles = ceil(area / tile area); with waste = ceil(area × (1 + waste / 100) / tile area)`
- **Variables:** Tile dimensions in mm; area in m²
- **Assumptions:** Tiles are laid in a simple grid and cut pieces are covered by the waste allowance. Grout joints are ignored.
- **Source:** Common construction estimating practice
- **Route:** `/calculators/tile-quantity`

### Flooring Calculator

- **Calculator id:** `flooring_calculator`
- **Formula id:** `civil.flooring`
- **Expression:** `A = L × W; A_waste = A × (1 + waste / 100); perimeter = 2(L + W)`
- **Variables:** L = room length, W = room width (m)
- **Assumptions:** The room is a rectangle. The waste allowance covers cuts and offcuts.
- **Source:** Standard area geometry
- **Route:** `/calculators/flooring`

### Carpet Quantity Calculator

- **Calculator id:** `carpet_quantity_calculator`
- **Formula id:** `civil.carpet_quantity`
- **Expression:** `strips = ceil(room width / roll width); roll length = strips × room length × (1 + waste / 100)`
- **Variables:** Room and roll dimensions in m
- **Assumptions:** Strips run along the room length and are seamed side by side. Pattern matching is covered only by the waste allowance.
- **Source:** Common construction estimating practice
- **Route:** `/calculators/carpet-quantity`

### Wallpaper Calculator

- **Calculator id:** `wallpaper_calculator`
- **Formula id:** `civil.wallpaper`
- **Expression:** `strip length = wall height + pattern repeat; strips per roll = floor(roll length / strip length); rolls = ceil(strips / strips per roll × waste factor)`
- **Variables:** Wall and roll dimensions in m
- **Assumptions:** Openings are subtracted as area and converted back to an equivalent wall length. Pattern repeat is the matching allowance per strip. Waste allowance adds spare rolls for damaged strips.
- **Source:** Common construction estimating practice
- **Route:** `/calculators/wallpaper`

### Roofing Area Calculator

- **Calculator id:** `roofing_area_calculator`
- **Formula id:** `civil.roofing_area`
- **Expression:** `A_roof = A_plan / cos(pitch); A_plan = (L + 2 × overhang) × (W + 2 × overhang)`
- **Variables:** L, W = building plan dimensions (m); pitch in degrees
- **Assumptions:** The pitch is measured from horizontal and is constant over the roof. The plan area includes the overhang on all sides. Hips, valleys and dormers are not modelled; the waste allowance covers them. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Standard trigonometric roof geometry
- **Route:** `/calculators/roofing-area`

### Roof Pitch Calculator

- **Calculator id:** `roof_pitch_calculator`
- **Formula id:** `civil.roof_pitch`
- **Expression:** `angle = atan(rise / run); ratio = rise / run × 12; percent = rise / run × 100`
- **Variables:** rise, run = vertical and horizontal dimensions in the same unit
- **Assumptions:** Rise and run are measured over the same horizontal span.
- **Source:** Standard trigonometric slope definitions
- **Route:** `/calculators/roof-pitch`

### Stair Geometry Calculator

- **Calculator id:** `stair_geometry_calculator`
- **Formula id:** `civil.stair_geometry`
- **Expression:** `risers = ceil(total rise / desired riser); tread = 630 mm − 2 × riser; run = (risers − 1) × tread`
- **Variables:** total rise and desired riser in m
- **Assumptions:** Blondel's rule 2R + T ≈ 630 mm sets the tread depth. The top floor level is the last riser, so there are risers − 1 treads. The stair is straight with no landing; a landing changes the run. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Blondel's rule (2R + T ≈ 630 mm)
- **Route:** `/calculators/stair-geometry`

### Excavation Volume Calculator

- **Calculator id:** `excavation_volume_calculator`
- **Formula id:** `civil.excavation_volume`
- **Expression:** `V_bank = L × W × D; V_loose = V_bank × (1 + swell / 100)`
- **Variables:** L = length, W = width, D = depth (m)
- **Assumptions:** The excavation is a rectangular prism with vertical sides. Swell (bulking) is the increase in volume when soil is excavated.
- **Source:** Standard prism volume geometry
- **Route:** `/calculators/excavation-volume`

### Backfill Volume Calculator

- **Calculator id:** `backfill_volume_calculator`
- **Formula id:** `civil.backfill_volume`
- **Expression:** `V_backfill = L × W × D − V_structure; V_waste = V_backfill × (1 + waste / 100)`
- **Variables:** L, W, D = excavation dimensions; V_structure = displaced volume
- **Assumptions:** The structure occupies a known volume inside the excavation. Compaction losses are covered by the waste allowance. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Standard prism volume geometry
- **Route:** `/calculators/backfill-volume`

### Gravel Quantity Calculator

- **Calculator id:** `gravel_quantity_calculator`
- **Formula id:** `civil.gravel_quantity`
- **Expression:** `V = L × W × (d / 1000); mass = V × 1600 kg/m³`
- **Variables:** L, W = area dimensions (m), d = layer depth (mm)
- **Assumptions:** A nominal bulk density of 1600 kg/m³ is used for loose gravel. The layer has a uniform compacted thickness.
- **Source:** Common construction estimating practice
- **Route:** `/calculators/gravel-quantity`

### Asphalt Quantity Calculator

- **Calculator id:** `asphalt_quantity_calculator`
- **Formula id:** `civil.asphalt_quantity`
- **Expression:** `V = L × W × (d / 1000); mass = V × 2300 kg/m³`
- **Variables:** L, W = area dimensions (m), d = layer depth (mm)
- **Assumptions:** A nominal compacted density of 2300 kg/m³ is used for asphalt. The layer has a uniform compacted thickness. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Common construction estimating practice
- **Route:** `/calculators/asphalt-quantity`

### Reinforcement Bar Weight Calculator

- **Calculator id:** `reinforcement_bar_weight_calculator`
- **Formula id:** `civil.rebar_weight`
- **Expression:** `weight/m = d² / 162; total = weight/m × length × count`
- **Variables:** d = bar diameter (mm), length (m), count = number of bars
- **Assumptions:** kg/m = d²/162 is a metric approximation for deformed steel bars. Density variation between bars is not modelled.
- **Source:** Common construction estimating practice
- **Route:** `/calculators/reinforcement-bar-weight`

### Steel Plate Weight Calculator

- **Calculator id:** `steel_plate_weight_calculator`
- **Formula id:** `civil.steel_plate_weight`
- **Expression:** `mass = L × W × (t / 1000) × 7850`
- **Variables:** L, W = plate dimensions (m), t = thickness (mm)
- **Assumptions:** A steel density of 7850 kg/m³ is used.
- **Source:** Standard mass-volume relation
- **Route:** `/calculators/steel-plate-weight`

### Steel Pipe Weight Calculator

- **Calculator id:** `steel_pipe_weight_calculator`
- **Formula id:** `civil.steel_pipe_weight`
- **Expression:** `mass = π × (OD − t) × t × L × 7850 (mm converted to m)`
- **Variables:** OD = outer diameter (mm), t = wall thickness (mm), L = length (m)
- **Assumptions:** The annular area is π(OD − t)t, exact for a circular pipe. A steel density of 7850 kg/m³ is used.
- **Source:** Standard mass-volume relation
- **Route:** `/calculators/steel-pipe-weight`

### Structural Section Area Calculator

- **Calculator id:** `structural_section_area_calculator`
- **Formula id:** `civil.section_area`
- **Expression:** `A = b × h (rectangle); A = π d² / 4 (circle); A = 2 b t_f + (h − 2 t_f) t_w (I-section)`
- **Variables:** Dimensions in mm
- **Assumptions:** The I-section has equal flanges and a constant web thickness. Mass per metre assumes 7850 kg/m³ steel.
- **Source:** Standard section geometry
- **Route:** `/calculators/structural-section-area`

### Beam Reaction Calculator

- **Calculator id:** `beam_reaction_calculator`
- **Formula id:** `civil.beam_reaction`
- **Expression:** `R_A = P (L − a) / L + w L / 2; R_B = P a / L + w L / 2`
- **Variables:** P = point load (kN), a = distance from A (m), w = UDL (kN/m), L = span (m)
- **Assumptions:** The beam is simply supported, weightless and in static equilibrium. The point load and UDL act downward. The maximum moment is evaluated at supports, the point load and the zero-shear positions. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Standard structural statics
- **Route:** `/calculators/beam-reaction`

### Simply Supported Beam Deflection Calculator

- **Calculator id:** `simply_supported_beam_deflection_calculator`
- **Formula id:** `civil.simply_supported_deflection`
- **Expression:** `δ = 5 w L⁴ / (384 E I) for UDL; δ = P L³ / (48 E I) for a midspan point load`
- **Variables:** w (N/m), P (N), L (m), E (Pa), I (m⁴)
- **Assumptions:** Euler–Bernoulli theory with small deflections and a uniform section. The point load acts at midspan. Inputs are converted to SI internally: E in GPa, I in cm⁴ or mm⁴. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Euler–Bernoulli beam theory
- **Route:** `/calculators/simply-supported-beam-deflection`

### Cantilever Beam Deflection Calculator

- **Calculator id:** `cantilever_beam_deflection_calculator`
- **Formula id:** `civil.cantilever_deflection`
- **Expression:** `δ = w L⁴ / (8 E I) for UDL; δ = P L³ / (3 E I) for an end point load`
- **Variables:** w (N/m), P (N), L (m), E (Pa), I (m⁴)
- **Assumptions:** Euler–Bernoulli theory with small deflections and a uniform section. The point load acts at the free end. Inputs are converted to SI internally: E in GPa, I in cm⁴ or mm⁴. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Euler–Bernoulli beam theory
- **Route:** `/calculators/cantilever-beam-deflection`

### Bending Stress Calculator

- **Calculator id:** `bending_stress_calculator`
- **Formula id:** `civil.bending_stress`
- **Expression:** `σ = M / S = M c / I`
- **Variables:** M = bending moment (kN·m), S = section modulus (cm³), I = inertia (cm⁴), c = distance (mm)
- **Assumptions:** Linear-elastic material and plane sections remain plane. The neutral axis passes through the section centroid. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Standard flexure formula
- **Route:** `/calculators/bending-stress`

### Shear Stress Calculator

- **Calculator id:** `shear_stress_calculator`
- **Formula id:** `civil.shear_stress`
- **Expression:** `τ_average = V / A; τ_transverse = V Q / (I t)`
- **Variables:** V = shear force (kN), A = area (mm²), Q = first moment (mm³), I = inertia (mm⁴), t = thickness (mm)
- **Assumptions:** The section is prismatic and the material is linear-elastic. Q is the first moment of area of the portion beyond the point considered. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Standard shear formula
- **Route:** `/calculators/shear-stress`

### Soil Bearing Pressure Calculator

- **Calculator id:** `soil_bearing_pressure_calculator`
- **Formula id:** `civil.soil_bearing_pressure`
- **Expression:** `q = P / (B × L); utilization = q / q_allow × 100`
- **Variables:** P = total load (kN), B, L = footing dimensions (m), q_allow = allowable pressure (kPa)
- **Assumptions:** The load is concentric and the pressure is uniform over the footing area. The total load must include all structural and footing self-weight. The allowable capacity must come from a geotechnical investigation. Preliminary estimate only; verify with a licensed engineer and local building codes.
- **Source:** Standard bearing pressure definition
- **Route:** `/calculators/soil-bearing-pressure`

### House Construction Cost Calculator

- **Calculator id:** `house_construction_cost_calculator`
- **Formula id:** `home.construction_cost`
- **Expression:** `build = area × rate; fees = build × fee%; contingency = (build + external works + fees) × contingency%; total = (build + external works + fees + contingency) × (1 + tax%)`
- **Variables:** Area and rate use the same area unit, m² or ft². The stage shares must add up to 100%.
- **Assumptions:** The rate per area is yours. Local builders or a quantity surveyor can give a current one. Land, finance, furniture and legal costs are not included. Default stage shares are editable starting points, not market data. This is an estimate from the values you enter, not a quote. Get written quotes before you commit money.
- **Route:** `/calculators/house-construction-cost`

### Renovation Budget Calculator

- **Calculator id:** `renovation_budget_calculator`
- **Formula id:** `home.renovation_budget`
- **Expression:** `subtotal = Σ (materials + labour); contingency = subtotal × contingency%; total = (subtotal + contingency) × (1 + tax%)`
- **Assumptions:** All prices are the ones you enter. Older buildings often hide extra work, so allow a larger contingency. This is an estimate from the values you enter, not a quote. Get written quotes before you commit money.
- **Route:** `/calculators/renovation-budget`

### Construction Contingency Calculator

- **Calculator id:** `construction_contingency_calculator`
- **Formula id:** `home.contingency`
- **Expression:** `percentage reserve = cost × %; risk reserve = Σ (probability × impact); suggested = larger of the two`
- **Assumptions:** Expected value treats every listed risk as independent. The percentage is your choice. Older buildings and unclear ground usually need more. This is an estimate from the values you enter, not a quote. Get written quotes before you commit money.
- **Route:** `/calculators/construction-contingency`

### Material Wastage Calculator

- **Calculator id:** `material_wastage_calculator`
- **Formula id:** `home.material_wastage`
- **Expression:** `order = net × (1 + waste%); packs = ceil(order / pack size); real waste = (packs × pack size − net) / net`
- **Assumptions:** Net quantity, order and pack size share one unit, such as m², metres or pieces. Waste depends on the pattern, room shape and installer. This is an estimate from the values you enter, not a quote. Get written quotes before you commit money.
- **Route:** `/calculators/material-wastage`

### Garden Soil Calculator

- **Calculator id:** `garden_soil_calculator`
- **Formula id:** `home.garden_soil`
- **Expression:** `volume = area × depth × (1 + settling%); area = length × width, or π × (diameter / 2)² for a round bed`
- **Variables:** 1 yd³ = 0.764554857984 m³
- **Assumptions:** The bed has straight sides and an even depth. Loose soil settles after watering. The allowance is yours to change. This is an estimate from the values you enter, not a quote. Get written quotes before you commit money.
- **Route:** `/calculators/garden-soil`

### Plant Spacing Calculator

- **Calculator id:** `plant_spacing_calculator`
- **Formula id:** `home.plant_spacing`
- **Expression:** `square: rows = floor(W / s) + 1, plants per row = floor(L / s) + 1; triangular: rows are s × √3 / 2 apart and every second row is shifted by s / 2`
- **Variables:** L and W are the bed size after the edge gap; s is the spacing between plants
- **Assumptions:** Use the mature spread from the plant label or a trusted plant reference. Plants are placed on a regular grid inside a rectangular bed.
- **Route:** `/calculators/plant-spacing`

### Room Dimensions Calculator

- **Calculator id:** `room_dimensions_calculator`
- **Formula id:** `home.room_dimensions`
- **Expression:** `floor = L × W − cut-out; perimeter = 2(L + W); walls = perimeter × H − openings; volume = floor × H`
- **Variables:** An L-shaped room is a rectangle with one corner cut out
- **Assumptions:** A corner cut-out does not change the perimeter of the room. The ceiling is flat.
- **Route:** `/calculators/room-dimensions`

### Furniture Spacing Calculator

- **Calculator id:** `furniture_spacing_calculator`
- **Formula id:** `home.furniture_spacing`
- **Expression:** `side gap = (room width − piece width) / 2 when centred, or room width − piece width against a wall`
- **Assumptions:** The room is rectangular and the piece is parallel to the walls. The clearance is your target. Accessibility rules differ by country.
- **Route:** `/calculators/furniture-spacing`

### Home Solar System Calculator

- **Calculator id:** `home_solar_system_calculator`
- **Formula id:** `home.solar_system`
- **Expression:** `size kW = yearly use × share / (sun hours × 365 × performance ratio); panels = ceil(size / panel power); payback = net cost / yearly saving`
- **Variables:** Sun hours are the average daily peak sun hours for your location and roof angle
- **Assumptions:** Output is the same every year. Panel ageing, shade and battery losses are not modelled. Self-used energy is valued at your tariff and the rest at the export rate. Have a licensed electrician or installer design and connect the system. This is an estimate from the values you enter, not a quote. Get written quotes before you commit money.
- **Source:** Standard photovoltaic yield relation E = P × H × PR (IEC 61724 performance ratio)
- **Route:** `/calculators/home-solar-system`

### Roofing Materials Calculator

- **Calculator id:** `roofing_materials_calculator`
- **Formula id:** `home.roofing_materials`
- **Expression:** `roof area = (length + 2 × overhang) × (width + 2 × overhang) / cos(pitch); units = ceil(area × (1 + waste%) × units per m²)`
- **Variables:** 1 roofing square = 100 ft² = 9.290304 m²
- **Assumptions:** A plain gable, hip or single-slope roof with one pitch and no dormers. Measure from the ground or a plan. Leave work at height to a trained roofer. This is an estimate from the values you enter, not a quote. Get written quotes before you commit money.
- **Route:** `/calculators/roofing-materials`

## Everyday

### Percentage increase calculator

- **Calculator id:** `percentage_increase_calculator`
- **Formula id:** `percentage_increase`
- **Expression:** `result = value × (1 + percent / 100)`
- **Variables:** value = starting amount, percent = increase
- **Source:** Percentage definition
- **Route:** `/calculators/percentage-increase`

### Percentage decrease calculator

- **Calculator id:** `percentage_decrease_calculator`
- **Formula id:** `percentage_decrease`
- **Expression:** `result = value × (1 − percent / 100)`
- **Variables:** value = starting amount, percent = decrease
- **Source:** Percentage definition
- **Route:** `/calculators/percentage-decrease`

### Reverse percentage calculator

- **Calculator id:** `reverse_percentage_calculator`
- **Formula id:** `reverse_percentage`
- **Expression:** `original = value ÷ (percent / 100)`
- **Variables:** value = known part, percent = part as a percentage
- **Assumptions:** The percentage must not be zero.
- **Source:** Percentage definition
- **Route:** `/calculators/reverse-percentage`

### Fuel Consumption Calculator

- **Calculator id:** `fuel_consumption_calculator`
- **Formula id:** `automotive.fuel_consumption`
- **Expression:** `L/100 km = fuel used ÷ distance × 100; km/L = distance ÷ fuel; mpg = 235.214583 ÷ (L/100 km) (US)`
- **Variables:** distance in km, fuel in litres
- **Assumptions:** US mpg uses the US gallon (3.785411784 L); UK mpg uses the imperial gallon (4.54609 L). Lower L/100 km is better; higher km/L or mpg is better.
- **Source:** Fuel economy definitions
- **Route:** `/calculators/fuel-consumption`

### Fuel Cost Calculator

- **Calculator id:** `fuel_cost_calculator`
- **Formula id:** `automotive.fuel_cost`
- **Expression:** `litres = distance × (L/100 km) ÷ 100; cost = litres × price per litre`
- **Variables:** distance in km, consumption in the selected unit, price per litre
- **Assumptions:** Consumption is converted to L/100 km before use; US and UK mpg differ by gallon size. Price is per litre; for per-gallon prices divide the price by 3.785 (US) or 4.546 (UK) first.
- **Source:** Fuel economy definitions
- **Route:** `/calculators/fuel-cost`

### Trip Fuel Calculator

- **Calculator id:** `trip_fuel_calculator`
- **Formula id:** `automotive.trip_fuel`
- **Expression:** `litres = distance × (L/100 km) ÷ 100; with reserve = litres × (1 + reserve % ÷ 100)`
- **Variables:** distance in km, consumption in the selected unit
- **Assumptions:** The reserve margin covers detours, traffic and refuelling gaps.
- **Source:** Fuel economy definitions
- **Route:** `/calculators/trip-fuel`

### Travel Time Calculator

- **Calculator id:** `travel_time_calculator`
- **Formula id:** `automotive.travel_time`
- **Expression:** `time = distance ÷ average speed`
- **Variables:** distance in km, speed in km/h, time in hours
- **Assumptions:** The average speed already includes stops; it is not the speed limit. Traffic, weather and breaks are not modelled separately.
- **Source:** Uniform motion definition
- **Route:** `/calculators/travel-time`

### Average Travel Speed Calculator

- **Calculator id:** `average_travel_speed_calculator`
- **Formula id:** `automotive.average_speed`
- **Expression:** `speed = distance ÷ time`
- **Variables:** distance in km, time in hours
- **Assumptions:** Average speed over the whole trip, including any stops.
- **Source:** Uniform motion definition
- **Route:** `/calculators/average-travel-speed`

### Vehicle Stopping Distance Estimator

- **Calculator id:** `vehicle_stopping_distance_estimator`
- **Formula id:** `automotive.stopping_distance`
- **Expression:** `stopping distance = v × t_reaction + v² ÷ (2 × μ × g)`
- **Variables:** v = speed in m/s, t = reaction time in s, μ = tire–road friction, g = 9.80665 m/s²
- **Assumptions:** Estimate only: depends on tires, road surface, vehicle load and the driver's reaction time. Typical friction: dry asphalt ≈ 0.7, wet asphalt ≈ 0.4, packed snow ≈ 0.2, ice ≈ 0.1. Braking is assumed at the limit of grip with no grade and no ABS-specific effects.
- **Source:** Newtonian mechanics; standard road-friction ranges
- **Route:** `/calculators/vehicle-stopping-distance`

### Vehicle Braking Distance Estimator

- **Calculator id:** `vehicle_braking_distance_estimator`
- **Formula id:** `automotive.braking_distance`
- **Expression:** `braking distance = v² ÷ (2 × μ × g)`
- **Variables:** v = speed in m/s, μ = tire–road friction, g = 9.80665 m/s²
- **Assumptions:** Estimate only, assuming braking at the limit of grip with no reaction time. μ is typically 0.7 on dry asphalt, 0.4 on wet asphalt and 0.1 on ice.
- **Source:** Newtonian mechanics; standard road-friction ranges
- **Route:** `/calculators/vehicle-braking-distance`

### Tire Size Calculator

- **Calculator id:** `tire_size_calculator`
- **Formula id:** `automotive.tire_size`
- **Expression:** `diameter = rim × 25.4 + 2 × (width × aspect ÷ 100); circumference = π × diameter`
- **Variables:** width and sidewall in mm, rim diameter in inches, diameter in mm
- **Assumptions:** Nominal tire dimensions; actual mounted dimensions vary by manufacturer, load and inflation. The rim diameter is in inches, as marked on the tire.
- **Source:** Tire size designation (width/aspectRrim)
- **Route:** `/calculators/tire-size`

### Tire Circumference Calculator

- **Calculator id:** `tire_circumference_calculator`
- **Formula id:** `automotive.tire_circumference`
- **Expression:** `circumference = π × (rim × 25.4 + 2 × width × aspect ÷ 100)`
- **Variables:** width and diameter in mm, rim in inches
- **Assumptions:** Nominal geometry; rolling circumference is slightly smaller under load. Used for speedometer and gearing estimates.
- **Source:** Tire size designation (width/aspectRrim)
- **Route:** `/calculators/tire-circumference`

### Speedometer Error Calculator

- **Calculator id:** `speedometer_error_calculator`
- **Formula id:** `automotive.speedometer_error`
- **Expression:** `actual speed = indicated speed × (new tire diameter ÷ original tire diameter)`
- **Variables:** diameters from width × aspect ÷ 100 and rim × 25.4
- **Assumptions:** The speedometer is calibrated for the original tire size. Nominal tire dimensions; actual mounted diameters vary. A larger new tire makes the actual speed higher than indicated.
- **Source:** Tire size designation and speedometer gearing
- **Route:** `/calculators/speedometer-error`

### Engine Displacement Calculator

- **Calculator id:** `engine_displacement_calculator`
- **Formula id:** `automotive.engine_displacement`
- **Expression:** `displacement = (π ÷ 4) × bore² × stroke × cylinders`
- **Variables:** bore and stroke in mm, result in mm³ then converted to cc, L and in³
- **Assumptions:** Nominal dimensions; real displacement uses the measured bore and stroke. 1 cc = 1 cm³ = 1000 mm³; 1 in³ = 16.387064 cm³.
- **Source:** Cylinder volume geometry
- **Route:** `/calculators/engine-displacement`

### Engine Compression Ratio Calculator

- **Calculator id:** `engine_compression_ratio_calculator`
- **Formula id:** `automotive.compression_ratio`
- **Expression:** `CR = (swept volume + clearance volume) ÷ clearance volume`
- **Variables:** swept volume from bore and stroke in cc; clearance volume in cc
- **Assumptions:** Static geometric ratio; it ignores valve timing and dynamic effects. Clearance volume is the combustion chamber plus gasket plus piston-top volume at TDC. Requires the real measured clearance volume for an accurate result.
- **Source:** Definition of compression ratio
- **Route:** `/calculators/engine-compression-ratio`

### Power-to-Weight Ratio Calculator

- **Calculator id:** `power_to_weight_ratio_calculator`
- **Formula id:** `automotive.power_to_weight`
- **Expression:** `W/kg = power (W) ÷ mass (kg); hp/lb = hp ÷ lb`
- **Variables:** power in kW, mass in kg; 1 hp = 0.745699872 kW, 1 lb = 0.45359237 kg
- **Assumptions:** Higher is generally quicker; it is not a lap time and ignores gearing, traction and aerodynamics.
- **Source:** Mechanical power and mass units
- **Route:** `/calculators/power-to-weight-ratio`

### EV Charging Time Calculator

- **Calculator id:** `ev_charging_time_calculator`
- **Formula id:** `automotive.ev_charging_time`
- **Expression:** `energy = battery kWh × (target − start) ÷ 100; time = energy ÷ (charger kW × efficiency)`
- **Variables:** state of charge in %, charger power in kW, efficiency as a fraction
- **Assumptions:** Charging is not perfectly flat: real cars taper above roughly 80% state of charge. Efficiency accounts for AC-to-battery losses; 90% is typical for AC charging. The estimate ignores temperature, battery limits and charger sharing.
- **Source:** Energy = power × time; battery capacity definition
- **Route:** `/calculators/ev-charging-time`

### EV Energy Consumption Calculator

- **Calculator id:** `ev_energy_consumption_calculator`
- **Formula id:** `automotive.ev_consumption`
- **Expression:** `kWh/100 km = energy ÷ distance × 100; mi/kWh = (distance ÷ 1.609344) ÷ energy`
- **Variables:** distance in km, energy in kWh
- **Assumptions:** Measured at the battery, not the wall; wall-to-battery losses are not included. Lower kWh/100 km is better; higher mi/kWh is better.
- **Source:** Energy consumption definitions
- **Route:** `/calculators/ev-energy-consumption`

### Age Calculator

- **Calculator id:** `age_calculator`
- **Formula id:** `date_time.age`
- **Expression:** `age = calendar difference between birth date and reference date`
- **Variables:** birthDate, referenceDate (YYYY-MM-DD)
- **Assumptions:** Dates use YYYY-MM-DD and are interpreted in UTC, so results do not depend on the machine time zone or daylight saving time. Months are counted on the calendar, so a month is not a fixed number of days.
- **Source:** Proleptic Gregorian calendar (ISO 8601)
- **Route:** `/calculators/age`

### Date Difference Calculator

- **Calculator id:** `date_difference_calculator`
- **Formula id:** `date_time.date_difference`
- **Expression:** `difference = end date − start date, shown in days and calendar units`
- **Variables:** startDate, endDate (YYYY-MM-DD)
- **Assumptions:** Dates use YYYY-MM-DD and are interpreted in UTC, so results do not depend on the machine time zone or daylight saving time.
- **Source:** Proleptic Gregorian calendar (ISO 8601)
- **Route:** `/calculators/date-difference`

### Days Between Dates Calculator

- **Calculator id:** `days_between_dates_calculator`
- **Formula id:** `date_time.days_between`
- **Expression:** `days = |end date − start date| (+ 1 when inclusive)`
- **Variables:** startDate, endDate, inclusive, holidays
- **Assumptions:** Dates use YYYY-MM-DD and are interpreted in UTC, so results do not depend on the machine time zone or daylight saving time. Business days are Monday–Friday and exclude weekends and any listed holidays. By default the end date is not counted; enable inclusive counting to count both endpoints.
- **Source:** Proleptic Gregorian calendar (ISO 8601)
- **Route:** `/calculators/days-between-dates`

### Add Days to Date Calculator

- **Calculator id:** `add_days_to_date_calculator`
- **Formula id:** `date_time.add_days`
- **Expression:** `result = date + days`
- **Variables:** date (YYYY-MM-DD), days (integer, may be negative)
- **Assumptions:** Dates use YYYY-MM-DD and are interpreted in UTC, so results do not depend on the machine time zone or daylight saving time. The resulting date must stay within years 1–9999.
- **Source:** Proleptic Gregorian calendar (ISO 8601)
- **Route:** `/calculators/add-days-to-date`

### Subtract Days from Date Calculator

- **Calculator id:** `subtract_days_from_date_calculator`
- **Formula id:** `date_time.subtract_days`
- **Expression:** `result = date − days`
- **Variables:** date (YYYY-MM-DD), days (integer, may be negative)
- **Assumptions:** Dates use YYYY-MM-DD and are interpreted in UTC, so results do not depend on the machine time zone or daylight saving time. The resulting date must stay within years 1–9999.
- **Source:** Proleptic Gregorian calendar (ISO 8601)
- **Route:** `/calculators/subtract-days-from-date`

### Business Days Calculator

- **Calculator id:** `business_days_calculator`
- **Formula id:** `date_time.business_days`
- **Expression:** `result = next business day after start, repeated N times`
- **Variables:** startDate, businessDays, holidays
- **Assumptions:** Dates use YYYY-MM-DD and are interpreted in UTC, so results do not depend on the machine time zone or daylight saving time. Business days are Monday–Friday and exclude weekends and listed holidays. The start date itself is not counted; N = 0 returns the start date.
- **Source:** Proleptic Gregorian calendar (ISO 8601)
- **Route:** `/calculators/business-days`

### Week Number Calculator

- **Calculator id:** `week_number_calculator`
- **Formula id:** `date_time.week_number`
- **Expression:** `ISO week = floor((Thursday of that week − January 1 of its year) / 7) + 1`
- **Variables:** date (YYYY-MM-DD)
- **Assumptions:** Dates use YYYY-MM-DD and are interpreted in UTC, so results do not depend on the machine time zone or daylight saving time. ISO weeks start on Monday and week 1 is the week containing January 4.
- **Source:** ISO 8601 week date standard
- **Route:** `/calculators/week-number`

### Day of the Week Calculator

- **Calculator id:** `day_of_the_week_calculator`
- **Formula id:** `date_time.day_of_week`
- **Expression:** `weekday = (epoch day + 4) mod 7, with 1970-01-01 as Thursday`
- **Variables:** date (YYYY-MM-DD)
- **Assumptions:** Dates use YYYY-MM-DD and are interpreted in UTC, so results do not depend on the machine time zone or daylight saving time.
- **Source:** Proleptic Gregorian calendar (ISO 8601)
- **Route:** `/calculators/day-of-the-week`

### Leap Year Checker

- **Calculator id:** `leap_year_checker`
- **Formula id:** `date_time.leap_year`
- **Expression:** `leap ⇔ (year mod 4 = 0 and year mod 100 ≠ 0) or year mod 400 = 0`
- **Variables:** year
- **Assumptions:** Years are Gregorian and limited to 1–9999.
- **Source:** Gregorian leap-year rule
- **Route:** `/calculators/leap-year`

### Time Duration Calculator

- **Calculator id:** `time_duration_calculator`
- **Formula id:** `date_time.time_duration`
- **Expression:** `duration = end time − start time (+ 24 h if it ends the next day)`
- **Variables:** startTime, endTime (HH:MM or HH:MM:SS), nextDay
- **Assumptions:** Times use a 24-hour clock and are interpreted without a time zone. Enable “ends on the next day” when the end time is earlier than the start time.
- **Source:** 24-hour clock arithmetic
- **Route:** `/calculators/time-duration`

### Hours and Minutes Calculator

- **Calculator id:** `hours_and_minutes_calculator`
- **Formula id:** `date_time.hours_minutes`
- **Expression:** `decimal hours = hours + minutes / 60; minutes = round(fraction × 60)`
- **Variables:** mode, value
- **Assumptions:** Converting decimal hours to a clock time rounds to the nearest minute. Hours are limited to 100,000.
- **Source:** Sexagesimal time arithmetic
- **Route:** `/calculators/hours-and-minutes`

### Time Addition Calculator

- **Calculator id:** `time_addition_calculator`
- **Formula id:** `date_time.time_addition`
- **Expression:** `result = first duration + second duration, normalized to HH:MM:SS`
- **Variables:** firstDuration, secondDuration (HH:MM:SS)
- **Assumptions:** Each duration is limited to 999,999 hours and 59 minutes 59 seconds.
- **Source:** Sexagesimal time arithmetic
- **Route:** `/calculators/time-addition`

### Time Subtraction Calculator

- **Calculator id:** `time_subtraction_calculator`
- **Formula id:** `date_time.time_subtraction`
- **Expression:** `result = first duration − second duration (signed HH:MM:SS)`
- **Variables:** firstDuration, secondDuration (HH:MM:SS)
- **Assumptions:** A negative result is shown with a leading minus sign. Each duration is limited to 999,999 hours and 59 minutes 59 seconds.
- **Source:** Sexagesimal time arithmetic
- **Route:** `/calculators/time-subtraction`

### Countdown Calculator

- **Calculator id:** `countdown_calculator`
- **Formula id:** `date_time.countdown`
- **Expression:** `total days = target date − start date; weeks = floor(days / 7)`
- **Variables:** startDate, targetDate (YYYY-MM-DD)
- **Assumptions:** Dates use YYYY-MM-DD and are interpreted in UTC, so results do not depend on the machine time zone or daylight saving time. Both dates are at 00:00, so the hour count is exactly 24 hours per day. A target before the start date produces negative totals.
- **Source:** Proleptic Gregorian calendar (ISO 8601)
- **Route:** `/calculators/countdown`

### Working Hours Calculator

- **Calculator id:** `working_hours_calculator`
- **Formula id:** `date_time.working_hours`
- **Expression:** `worked = (end time − start time + overnight 24 h) − break minutes`
- **Variables:** startTime, endTime, breakMinutes, overnight
- **Assumptions:** Times use a 24-hour clock and are interpreted without a time zone. The unpaid break is deducted in full and must not exceed the shift length.
- **Source:** Standard working-time arithmetic
- **Route:** `/calculators/working-hours`

### Moving Cost Calculator

- **Calculator id:** `moving_cost_calculator`
- **Formula id:** `home.moving_cost`
- **Expression:** `movers = crew × hours × rate + distance × distance rate + supplies + extras; do it yourself = van days × day rate + distance × trips × 2 × fuel rate + supplies + extras`
- **Assumptions:** Rates are the ones you enter. Movers may charge minimum hours or access fees. Each van trip is a return journey. This is an estimate from the values you enter, not a quote. Get written quotes before you commit money.
- **Route:** `/calculators/moving-cost`
