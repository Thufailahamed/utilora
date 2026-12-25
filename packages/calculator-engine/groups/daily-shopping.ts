import { inputNumber, inputString } from "../core/spec.ts";
import {
  budgetProgress,
  bulkSavings,
  couponSavings,
  discountComparison,
  parseYesNo,
  productComparison,
  purchaseTco,
  round,
  shoppingTotals,
  subscriptionSummary,
  unitPriceComparison,
  SUBSCRIPTION_CYCLES,
  type SubscriptionCycle,
} from "../daily/index.ts";
import { CURRENCIES } from "../finance/types.ts";
import {
  booleanOutput,
  dailyCalculator,
  integerOutput,
  listOutput,
  moneyOutput,
  numberField,
  numberOutput,
  percentOutput,
  selectField,
  textField,
  textOutput,
} from "./daily-shared.ts";

export const dailyShoppingSpecs = [
  dailyCalculator({
    id: "shopping_list",
    name: "Shopping List",
    slug: "shopping-list",
    topic: "shopping",
    description:
      "Total a categorized shopping list, see what is left of a budget and which items are done. The page keeps lists locally.",
    keywords: ["shopping list", "groceries", "budget"],
    formula: {
      id: "daily.shopping_list",
      expression: "total = Σ quantity × price",
      assumptions: [
        "Prices are per item and entered by you.",
        "No retailer availability or prices are fetched.",
      ],
    },
    fields: [
      textField(
        "items",
        "Items",
        "Milk|2|1.8|Dairy|no\nBread|1|3.2|Bakery|yes\nApples|6|0.5|Produce|no",
        {
          hint: "One per line: item | quantity | unit price | category | done.",
        },
      ),
      numberField("budget", "Budget", 25, { min: 0, max: 1e9 }),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      moneyOutput("total", "Total"),
      moneyOutput("remaining", "Remaining budget"),
      integerOutput("itemCount", "Items"),
      integerOutput("doneCount", "Done"),
      textOutput("mostExpensive", "Most expensive"),
      listOutput("groups", "By category"),
    ],
    example: {},
    compute: (input) => {
      const items = inputString(input, "items")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, quantity, price, category, done] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!name || !quantity || !price)
            throw new Error("Each item needs “name | quantity | price”.");
          return {
            name,
            quantity: Number(quantity),
            price: Number(price),
            category: category ?? "",
            done: parseYesNo(done ?? "no"),
          };
        });
      const totals = shoppingTotals({
        items,
        budget: inputNumber(input, "budget"),
      });
      return {
        total: totals.total,
        remaining: totals.remaining ?? 0,
        itemCount: totals.itemCount,
        doneCount: totals.doneCount,
        mostExpensive: totals.mostExpensive,
        groups: totals.groups.map(
          (group) =>
            `${group.category}: ${group.total} (${group.items.join(", ")})`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "grocery_list",
    name: "Grocery List",
    slug: "grocery-list",
    topic: "shopping",
    description:
      "Consolidate duplicate groceries, estimate the basket cost and the cost per person per day.",
    keywords: ["grocery", "shopping", "meal prep"],
    formula: {
      id: "daily.grocery",
      expression: "merge same item+unit; total = Σ quantity × price",
      assumptions: [
        "Matching item and unit lines are merged.",
        "Prices are yours; no store data is used.",
      ],
    },
    fields: [
      textField(
        "items",
        "Groceries",
        "Rice|2|kg|2.5\nRice|1|kg|2.5\nTomatoes|1|kg|3\nChicken|1.5|kg|8\nMilk|2|L|1.2",
        {
          hint: "One per line: item | quantity | unit | price per unit.",
        },
      ),
      numberField("householdSize", "Household size", 3, {
        min: 1,
        max: 20,
        step: 1,
      }),
      numberField("days", "Days covered", 7, { min: 1, max: 60, step: 1 }),
    ],
    outputs: [
      integerOutput("uniqueItems", "Unique items"),
      integerOutput("mergedLines", "Merged lines"),
      moneyOutput("total", "Estimated total"),
      moneyOutput("perPerson", "Per person"),
      moneyOutput("perPersonPerDay", "Per person per day"),
      listOutput("lines", "Consolidated list"),
    ],
    example: {},
    compute: (input) => {
      const rows = inputString(input, "items")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [item, quantity, unit, price] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!item || !quantity || !unit || !price)
            throw new Error(
              "Each grocery needs “item | quantity | unit | price”.",
            );
          return {
            item: item.toLowerCase(),
            display: item,
            quantity: Number(quantity),
            unit: unit.toLowerCase(),
            price: Number(price),
          };
        });
      const merged = new Map<
        string,
        { display: string; quantity: number; unit: string; price: number }
      >();
      for (const row of rows) {
        const key = `${row.item}|${row.unit}`;
        const existing = merged.get(key);
        if (existing)
          existing.quantity = round(existing.quantity + row.quantity, 3);
        else
          merged.set(key, {
            display: row.display,
            quantity: row.quantity,
            unit: row.unit,
            price: row.price,
          });
      }
      const totals = shoppingTotals({
        items: [...merged.values()].map((entry) => ({
          name: entry.display,
          quantity: entry.quantity,
          price: entry.price,
          category: "",
        })),
      });
      const people = inputNumber(input, "householdSize");
      const days = inputNumber(input, "days");
      if (!(people > 0)) throw new Error("Household size must be positive.");
      if (!(days > 0)) throw new Error("Days covered must be positive.");
      return {
        uniqueItems: merged.size,
        mergedLines: rows.length - merged.size,
        total: totals.total,
        perPerson: round(totals.total / people, 2),
        perPersonPerDay: round(totals.total / people / days, 2),
        lines: [...merged.values()].map(
          (entry) =>
            `${entry.display}: ${entry.quantity} ${entry.unit} × ${entry.price}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "product_price_comparison",
    name: "Product Price Comparison",
    slug: "product-price-comparison",
    topic: "shopping",
    description:
      "Compare the real cost of products with different pack sizes and shipping, and weigh quality against price.",
    keywords: ["compare prices", "product", "value"],
    formula: {
      id: "daily.product_comparison",
      expression:
        "unitPrice = (price + shipping) / quantity; value = quality / unitPrice",
      assumptions: [
        "Quality is your 1–10 rating.",
        "All products must share the same unit.",
      ],
    },
    fields: [
      textField(
        "products",
        "Products",
        "Store brand|6.5|500|0|6\nName brand|8.2|600|0|8\nOnline bundle|14|1200|3|7",
        {
          hint: "One per line: name | price | quantity | shipping | quality 1–10.",
        },
      ),
      textField("unit", "Unit", "g", { rows: 1 }),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      textOutput("bestValue", "Best value"),
      textOutput("bestQuality", "Best quality"),
      listOutput("rows", "Ranked rows"),
    ],
    example: {},
    compute: (input) => {
      const products = inputString(input, "products")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, price, quantity, shipping, quality] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!name || !price || !quantity)
            throw new Error("Each product needs “name | price | quantity”.");
          return {
            name,
            price: Number(price),
            quantity: Number(quantity),
            shipping: Number(shipping ?? 0),
            quality: Number(quality ?? 5),
          };
        });
      const result = productComparison({ products });
      return {
        bestValue: result.bestValue,
        bestQuality: result.bestQuality,
        rows: [...result.rows]
          .sort((a, b) => a.unitPrice - b.unitPrice)
          .map(
            (row) =>
              `${row.name}: ${row.unitPrice} per ${inputString(input, "unit")} (total ${row.total}, value score ${row.score})`,
          ),
      };
    },
  }),

  dailyCalculator({
    id: "unit_price_comparison",
    name: "Unit Price Comparison",
    slug: "unit-price-comparison",
    topic: "shopping",
    description:
      "Normalize pack prices to a unit price and see how much the best option saves for the quantity you need.",
    keywords: ["unit price", "price per kg", "compare"],
    formula: {
      id: "daily.unit_price",
      expression: "unitPrice = (price + shipping) / quantity",
      assumptions: [
        "Same unit for all products.",
        "Shipping is included when comparing.",
      ],
    },
    fields: [
      textField(
        "products",
        "Products",
        "Small bag|2.4|500|0\nBig bag|4.2|1000|0\nOnline box|5|1200|1.5",
        {
          hint: "One per line: name | price | quantity | shipping.",
        },
      ),
      textField("unit", "Unit", "g", { rows: 1 }),
      numberField("neededQuantity", "Quantity needed", 900, {
        min: 1,
        max: 1e9,
      }),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      textOutput("best", "Best unit price"),
      textOutput("worst", "Worst unit price"),
      moneyOutput("savings", "Savings vs worst"),
      listOutput("rows", "All options"),
    ],
    example: {},
    compute: (input) => {
      const products = inputString(input, "products")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, price, quantity, shipping] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!name || !price || !quantity)
            throw new Error("Each product needs “name | price | quantity”.");
          return {
            name,
            price: Number(price),
            quantity: Number(quantity),
            unit: inputString(input, "unit"),
            shipping: Number(shipping ?? 0),
          };
        });
      const result = unitPriceComparison({
        products,
        neededQuantity: inputNumber(input, "neededQuantity"),
      });
      return {
        best: result.best,
        worst: result.worst,
        savings: result.savings,
        rows: result.rows.map(
          (row) =>
            `${row.name}: ${row.unitPrice} per ${result.unit} · ${row.packs} pack(s) for the needed amount · effective ${row.effective}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "shopping_budget_tracker",
    name: "Shopping Budget Tracker",
    slug: "shopping-budget-tracker",
    topic: "shopping",
    description:
      "Track purchases against a budget with category totals and a clear over-budget warning.",
    keywords: ["shopping budget", "spending", "tracker"],
    formula: {
      id: "daily.shopping_budget",
      expression: "spent = Σ price; remaining = budget − spent",
      assumptions: [
        "Each line is one purchase at its listed price.",
        "Categories are yours.",
      ],
    },
    fields: [
      textField(
        "items",
        "Purchases",
        "Shoes|59.99|Clothing\nSocks|9.5|Clothing\nHeadphones|79|Electronics",
        {
          hint: "One per line: item | price | category.",
        },
      ),
      numberField("budget", "Budget", 150, { min: 0, max: 1e9 }),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      moneyOutput("spent", "Spent"),
      moneyOutput("remaining", "Remaining"),
      percentOutput("pctUsed", "Budget used"),
      booleanOutput("overBudget", "Over budget"),
      listOutput("byCategory", "By category"),
    ],
    example: {},
    compute: (input) => {
      const items = inputString(input, "items")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, price, category] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!name || !price)
            throw new Error("Each purchase needs “item | price”.");
          return {
            name,
            quantity: 1,
            price: Number(price),
            category: category ?? "Other",
          };
        });
      const totals = shoppingTotals({ items });
      const progress = budgetProgress({
        budget: inputNumber(input, "budget"),
        spent: totals.total,
      });
      return {
        spent: totals.total,
        remaining: progress.remaining,
        pctUsed: progress.pctUsed,
        overBudget: progress.overBudget,
        byCategory: totals.groups.map(
          (group) => `${group.category}: ${group.total}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "discount_comparison",
    name: "Discount Comparison",
    slug: "discount-comparison",
    topic: "shopping",
    description:
      "Compare percent-off, flat-off and combined discounts on the same price to find the best deal.",
    keywords: ["discount", "sale", "coupon"],
    formula: {
      id: "daily.discount",
      expression: "final = price × (1 − percent/100) − flat",
      assumptions: [
        "The percent applies before the flat amount.",
        "Prices are yours; no store offers are fetched.",
      ],
    },
    fields: [
      numberField("price", "Original price", 120, {
        min: 0.01,
        max: 1e9,
        step: 0.01,
      }),
      textField(
        "options",
        "Discount options",
        "20% off|20|0\n15% + 10 off|15|10\nMembers only|10|25",
        {
          hint: "One per line: label | percent off | flat off.",
        },
      ),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      textOutput("best", "Best option"),
      moneyOutput("worstFinal", "Highest final price"),
      listOutput("rows", "All options"),
    ],
    example: {},
    compute: (input) => {
      const options = inputString(input, "options")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [label, percentOff, flatOff] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!label || !percentOff)
            throw new Error("Each option needs “label | percent | flat”.");
          return {
            label,
            percentOff: Number(percentOff),
            flatOff: Number(flatOff ?? 0),
          };
        });
      const result = discountComparison({
        price: inputNumber(input, "price"),
        options,
      });
      return {
        best: result.best,
        worstFinal: result.worstFinal,
        rows: result.rows.map(
          (row) =>
            `${row.label}: final ${row.finalPrice} (saved ${row.saved}, ${row.effectivePct}% off)`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "bulk_purchase_savings",
    name: "Bulk Purchase Savings Calculator",
    slug: "bulk-purchase-savings",
    topic: "shopping",
    description:
      "See whether buying in bulk pays off: unit prices, annual savings and how many months to break even.",
    keywords: ["bulk", "savings", "unit price"],
    formula: {
      id: "daily.bulk",
      expression: "annualSavings = (regularUnit − bulkUnit) × annualUsage",
      assumptions: [
        "Your annual usage is constant.",
        "Storage waste and expiry are not modelled.",
      ],
    },
    fields: [
      numberField("regularPrice", "Regular pack price", 3.5, {
        min: 0,
        max: 1e9,
        step: 0.01,
      }),
      numberField("regularQty", "Regular pack quantity", 1, {
        min: 0.01,
        max: 1e6,
      }),
      numberField("bulkPrice", "Bulk pack price", 22, {
        min: 0,
        max: 1e9,
        step: 0.01,
      }),
      numberField("bulkQty", "Bulk pack quantity", 10, { min: 0.01, max: 1e6 }),
      numberField("annualUsage", "Annual usage", 40, { min: 0, max: 1e6 }),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      moneyOutput("regularUnit", "Regular unit price"),
      moneyOutput("bulkUnit", "Bulk unit price"),
      moneyOutput("savingsPerUnit", "Savings per unit"),
      moneyOutput("annualSavings", "Estimated annual savings"),
      numberOutput("breakEvenMonths", "Break-even months", "months"),
      booleanOutput("worthIt", "Bulk is cheaper"),
    ],
    example: {},
    compute: (input) => {
      const result = bulkSavings({
        regularPrice: inputNumber(input, "regularPrice"),
        regularQty: inputNumber(input, "regularQty"),
        bulkPrice: inputNumber(input, "bulkPrice"),
        bulkQty: inputNumber(input, "bulkQty"),
        annualUsage: inputNumber(input, "annualUsage"),
      });
      return {
        regularUnit: result.regularUnit,
        bulkUnit: result.bulkUnit,
        savingsPerUnit: result.savingsPerUnit,
        annualSavings: result.annualSavings,
        breakEvenMonths: Number.isFinite(result.breakEvenMonths)
          ? result.breakEvenMonths
          : 0,
        worthIt: result.worthIt,
      };
    },
  }),

  dailyCalculator({
    id: "coupon_savings",
    name: "Coupon Savings Calculator",
    slug: "coupon-savings",
    topic: "shopping",
    description:
      "Apply coupon codes to a basket, respecting minimum spends and stacking rules, and see the final total.",
    keywords: ["coupon", "discount code", "savings"],
    formula: {
      id: "daily.coupons",
      expression: "running = running − coupon(running)",
      assumptions: [
        "Percent coupons apply to the running total.",
        "Non-stackable coupons cannot combine with others.",
      ],
    },
    fields: [
      numberField("purchaseTotal", "Basket total", 84, {
        min: 0,
        max: 1e9,
        step: 0.01,
      }),
      textField(
        "coupons",
        "Coupons",
        "SAVE20|percent|20|50|no\nFREESHIP|fixed|5|0|yes\nMIN100|fixed|10|100|yes",
        {
          hint: "One per line: code | percent or fixed | value | minimum spend | stackable (yes/no).",
        },
      ),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      moneyOutput("totalSaved", "Total saved"),
      moneyOutput("finalTotal", "Final total"),
      integerOutput("appliedCount", "Coupons applied"),
      listOutput("applied", "Applied"),
      listOutput("skipped", "Skipped"),
    ],
    example: {},
    compute: (input) => {
      const coupons = inputString(input, "coupons")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [code, type, value, minSpend, stackable] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!code || !type || !value)
            throw new Error("Each coupon needs “code | type | value”.");
          if (type !== "percent" && type !== "fixed")
            throw new Error("Coupon type must be percent or fixed.");
          return {
            code,
            type: type as "percent" | "fixed",
            value: Number(value),
            minSpend: Number(minSpend ?? 0),
            stackable: parseYesNo(stackable ?? "no"),
          };
        });
      const result = couponSavings({
        purchaseTotal: inputNumber(input, "purchaseTotal"),
        coupons,
      });
      return {
        totalSaved: result.totalSaved,
        finalTotal: result.finalTotal,
        appliedCount: result.applied.length,
        applied: result.applied.map(
          (entry) => `${entry.code}: saved ${entry.saved}`,
        ),
        skipped: result.skipped.map(
          (entry) => `${entry.code}: ${entry.reason}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "subscription_tracker",
    name: "Subscription Tracker",
    slug: "subscription-tracker",
    topic: "shopping",
    description:
      "Normalize every subscription to monthly, yearly, weekly and daily cost, and find the most expensive one.",
    keywords: ["subscriptions", "recurring costs", "cancel"],
    formula: {
      id: "daily.subscriptions",
      expression: "monthly = cost / monthsPerCycle",
      assumptions: [
        "Weekly means 52 weeks per year (12/52 months).",
        "Prices are yours; no bank data is accessed.",
      ],
    },
    fields: [
      textField(
        "subscriptions",
        "Subscriptions",
        "Streaming|15.99|monthly\nCloud storage|99|yearly\nMagazine|12|quarterly\nGym|12|weekly",
        {
          hint: `One per line: name | cost | cycle (${SUBSCRIPTION_CYCLES.join(", ")}).`,
        },
      ),
    ],
    outputs: [
      moneyOutput("monthly", "Monthly"),
      moneyOutput("yearly", "Yearly"),
      moneyOutput("weekly", "Weekly"),
      moneyOutput("daily", "Daily"),
      textOutput("top", "Most expensive"),
      listOutput("lines", "Per subscription"),
    ],
    example: {},
    compute: (input) => {
      const subscriptions = inputString(input, "subscriptions")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, cost, cycle] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!name || !cost || !cycle)
            throw new Error("Each subscription needs “name | cost | cycle”.");
          if (!(SUBSCRIPTION_CYCLES as readonly string[]).includes(cycle))
            throw new Error(`“${cycle}” is not a subscription cycle.`);
          return {
            name,
            cost: Number(cost),
            cycle: cycle as SubscriptionCycle,
          };
        });
      const result = subscriptionSummary(subscriptions);
      return {
        monthly: result.monthly,
        yearly: result.yearly,
        weekly: result.weekly,
        daily: result.daily,
        top: result.top,
        lines: result.lines.map(
          (line) => `${line.name}: ${line.monthly}/month · ${line.yearly}/year`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "purchase_decision_comparison",
    name: "Purchase Decision Comparison",
    slug: "purchase-decision-comparison",
    topic: "shopping",
    description:
      "Compare options by true cost of ownership: purchase price, running costs, years kept and resale value.",
    keywords: ["buying decision", "total cost", "ownership"],
    formula: {
      id: "daily.purchase_decision",
      expression: "total = price + annualCost × years; perYear = total / years",
      assumptions: [
        "Resale value is capped at the purchase price.",
        "Repairs and inflation are not modelled beyond the annual cost.",
      ],
    },
    fields: [
      textField(
        "options",
        "Options",
        "Budget laptop|800|5|60|150\nPremium laptop|1400|5|30|300\nRefurbished|550|3|80|80",
        {
          hint: "One per line: option | price | years kept | annual cost | resale value.",
        },
      ),
      selectField("currency", "Currency", "USD", CURRENCIES),
    ],
    outputs: [
      textOutput("best", "Lowest cost per year"),
      listOutput("lines", "Ranked by cost per year"),
    ],
    example: {},
    compute: (input) => {
      const options = inputString(input, "options")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, price, years, annualCost, resale] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!name || !price || !years)
            throw new Error("Each option needs “option | price | years”.");
          return {
            name,
            ...purchaseTco({
              price: Number(price),
              years: Number(years),
              annualCost: Number(annualCost ?? 0),
              resaleValue: Number(resale ?? 0),
            }),
          };
        })
        .sort((a, b) => a.perYear - b.perYear);
      return {
        best: options[0]?.name ?? "None",
        lines: options.map(
          (option) =>
            `${option.name}: ${option.perYear}/year · ${option.totalCost} total · ${option.netAfterResale} after resale`,
        ),
      };
    },
  }),
];
