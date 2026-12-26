export interface Guide {
  slug: string;
  title: string;
  description: string;
  updated: string;
  sections: { heading: string; text: string[]; list?: string[] }[];
  links: { label: string; href: string }[];
}
export const GUIDES: Guide[] = [
  {
    slug: "read-a-free-trial",
    title: "How to read a free trial before you give a card number",
    description:
      "Six things to look for on a trial page, and a simple way to leave in time.",
    updated: "2026-12-25",
    sections: [
      {
        heading: "Find the first charge",
        text: [
          "A trial page has two prices: today’s price, which is zero, and the price on the day the trial ends. The second one is the real offer. Look for the words “then”, “after” or “renews at”.",
          "Check whether that price is per month or per year. A yearly plan can take twelve months of money on the first day after the trial.",
        ],
      },
      {
        heading: "Check these six points",
        text: ["Do it before you open the sign-up form."],
        list: [
          "Is a payment card needed to start?",
          "On which day does the trial end, and in which time zone?",
          "Does it renew by itself?",
          "Can you cancel on the website, or only by chat or phone?",
          "Do you keep access until the end when you cancel early?",
          "Is the trial only for new customers?",
        ],
      },
      {
        heading: "Leave in time",
        text: [
          "If you keep access after cancelling, cancel on the first day. If you do not, put a reminder two days before the end, not on the last day.",
          "Take a picture of the cancellation page or keep the email. It is the proof you need if a charge appears.",
        ],
      },
      {
        heading: "How we label trials",
        text: [
          "A trial is never listed as free on ZappyKit. Its page says whether a card is needed when the provider states it, and says “not stated” when it does not.",
        ],
      },
    ],
    links: [
      {
        label: "Free offers that need no card",
        href: "/deals/collection/no-card-needed",
      },
      { label: "All current trials", href: "/deals/browse?type=free_trial" },
    ],
  },
  {
    slug: "student-offers-in-the-right-order",
    title: "Student offers: claim them in the right order",
    description:
      "Some student programmes open many others. Start with those and prove your status once.",
    updated: "2026-12-25",
    sections: [
      {
        heading: "Get your proof ready",
        text: [
          "Most programmes accept a school email address. If your school does not give one, they ask for a dated document that shows your name, the school and the current term. A student card without a date is often refused.",
        ],
      },
      {
        heading: "Start with the pack",
        text: [
          "The GitHub Student Developer Pack checks your status once and then opens offers from many partners. Claim it first, even if you only write a little code, because it includes design, hosting and learning offers too.",
        ],
      },
      {
        heading: "Watch the clock",
        text: [
          "Some student offers run for one year from the day you claim them. Claim those when you need them, not all on the first day of term.",
          "Others can be renewed while you study. Put the renewal month in your calendar, because the check is usually repeated.",
        ],
      },
      {
        heading: "Before you graduate",
        text: [
          "Export your files while you still have the student plan. Many tools move you to the free plan afterwards, and large projects can become read-only.",
        ],
      },
    ],
    links: [
      {
        label: "Student starter kit",
        href: "/deals/collection/student-starter-kit",
      },
      { label: "All student offers", href: "/deals/browse?student=1" },
    ],
  },
  {
    slug: "startup-credits-without-regret",
    title: "Startup credits without a bill at the end",
    description:
      "When to apply, what reviewers look at, and how to avoid paying full price by surprise.",
    updated: "2026-12-25",
    sections: [
      {
        heading: "Apply before you pay",
        text: [
          "Several cloud programmes are only for companies that are new to the provider or that have not had credits before. Read the rule on earlier use before you put a card on an account.",
        ],
      },
      {
        heading: "Bring the basics",
        text: [
          "Reviewers usually look for the same things. Have them ready and the form takes minutes.",
        ],
        list: [
          "A website on your own domain that explains the product",
          "An email address on that domain",
          "The date the company was founded",
          "The funding stage, and the name of an investor or accelerator if you have one",
        ],
      },
      {
        heading: "Credits have two limits",
        text: [
          "They run out when you spend them, and they also end on a date. Large credits with a short life push you to build something bigger than you need.",
          "Set a budget alert at the price you could pay yourself. Look at it as your real bill, starting in month one.",
        ],
      },
      {
        heading: "Do not collect them all",
        text: [
          "Two providers with credits are useful for a comparison. Five make your system hard to move. Choose the one you would pay for afterwards.",
        ],
      },
    ],
    links: [
      { label: "Startup credits", href: "/deals/collection/startup-credits" },
      { label: "Cloud services", href: "/deals/category/cloud" },
    ],
  },
];
