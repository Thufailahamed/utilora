import { STORE_OFFERS } from "./stores.ts";
import type { DealType } from "../types.ts";

/**
 * Offers read on the merchant's own page. `proof` must be found in that page's
 * text each time it is checked; when it is missing the offer goes to review.
 * Leave a field out when the page does not state it.
 */
export interface OfficialOffer {
  id: string;
  merchant: string;
  url: string;
  type: DealType;
  category: string;
  title: string;
  summary: string;
  proof: string;
  price?: string;
  original?: string;
  currency?: string;
  pct?: number;
  coupon?: string;
  countries?: string[];
  expires?: string;
  card?: boolean;
  subscription?: boolean;
  renews?: boolean;
  permanent?: boolean;
  student?: boolean;
  startup?: boolean;
  redeem?: string;
  eligibility?: string;
  terms?: string;
  tags?: string[];
}
type More = Omit<
  OfficialOffer,
  | "id"
  | "merchant"
  | "url"
  | "type"
  | "category"
  | "title"
  | "summary"
  | "proof"
>;
const list: OfficialOffer[] = [];
const add = (
  id: string,
  merchant: string,
  url: string,
  type: DealType,
  category: string,
  title: string,
  summary: string,
  proof: string,
  more: More = {},
) =>
  list.push({
    id,
    merchant,
    url,
    type,
    category,
    title,
    summary,
    proof,
    ...more,
  });

const noCard = { card: false } as const;
const plan = { price: "0", currency: "USD", subscription: false } as const;
const forever = { ...plan, permanent: true } as const;
const open = { ...forever, card: false, tags: ["open source"] };
const stu = {
  student: true,
  eligibility: "Students only. Proof of enrolment is checked.",
};
const sup = { startup: true };

// Student benefits
add(
  "github-education-pack",
  "GitHub",
  "https://education.github.com/pack",
  "student",
  "students",
  "GitHub Student Developer Pack",
  "One free sign-up for verified students that opens developer tools, domains and cloud credit from GitHub and its partners, including $100 in Azure credit.",
  "Sign up for Student Developer Pack",
  {
    ...stu,
    price: "0",
    currency: "USD",
    redeem:
      "Sign in with GitHub on the pack page.\nApply with your school email or proof of enrolment.\nOpen each partner offer from the pack page once you are approved.",
    tags: ["github", "domains", "cloud credits"],
  },
);
add(
  "azure-students",
  "Microsoft Azure",
  "https://azure.microsoft.com/en-us/free/students",
  "student",
  "cloud",
  "Azure for Students",
  "Free Azure access for full-time university students, with monthly amounts of 20+ services and no credit card. It can be renewed each year while you study.",
  "No credit card required",
  {
    ...stu,
    ...noCard,
    price: "0",
    currency: "USD",
    eligibility: "Full-time university students with a school email address.",
  },
);
add(
  "framer-students",
  "Framer",
  "https://www.framer.com/students/",
  "student",
  "design",
  "Framer Basic plan free for students",
  "Students get a Framer Basic plan, which the company values at $120 a year, plus 1,000 AI credits a month. The discount can be applied for again while you study.",
  "A free Basic plan worth \\$120",
  {
    ...stu,
    price: "0",
    original: "120",
    currency: "USD",
    tags: ["website builder", "portfolio"],
  },
);
add(
  "figma-education",
  "Figma",
  "https://www.figma.com/education/",
  "student",
  "design",
  "Figma free for students and educators",
  "Verified students and educators get free access to Figma's design tools.",
  "Verified students and educators get free access to Figma",
  {
    ...stu,
    price: "0",
    currency: "USD",
    eligibility: "Verified students and educators.",
  },
);
add(
  "sketch-education",
  "Sketch",
  "https://www.sketch.com/education/",
  "student",
  "design",
  "Sketch free for students and teachers",
  "Students and teachers get a year of Sketch free after verification, renewable while the app is part of their course. Sketch asks for no card or payment details.",
  "you’ll have free access for a year",
  {
    ...stu,
    ...noCard,
    price: "0",
    currency: "USD",
    eligibility: "Students and teachers, after verification.",
    tags: ["mac"],
  },
);
add(
  "autodesk-education",
  "Autodesk",
  "https://www.autodesk.com/education/edu-software/overview",
  "student",
  "design",
  "Autodesk software free for students for one year",
  "Eligible students and educators get free, one-year, single-user access to Autodesk products through the Education plan.",
  "free, one-year, single-user access",
  {
    ...stu,
    price: "0",
    currency: "USD",
    eligibility: "Eligible students and educators.",
    tags: ["cad", "3d"],
  },
);
add(
  "unity-student",
  "Unity",
  "https://unity.com/products/unity-student",
  "student",
  "developer",
  "Unity Student plan, free licence",
  "Unity's real-time 3D engine under a free licence for students.",
  "Free License for Students",
  { ...stu, price: "0", currency: "USD", tags: ["game development"] },
);
add(
  "solidworks-students",
  "SOLIDWORKS",
  "https://www.solidworks.com/product/students",
  "student",
  "design",
  "SOLIDWORKS free for every student",
  "The SOLIDWORKS 3D CAD software is offered to students at no cost.",
  "now free for every student",
  { ...stu, price: "0", currency: "USD", tags: ["cad", "3d"] },
);
add(
  "tableau-students",
  "Tableau",
  "https://www.tableau.com/academic/students",
  "student",
  "business",
  "Tableau free for students",
  "Students can get Tableau's data visualisation software free to learn data skills.",
  "Get Tableau for Free",
  { ...stu, price: "0", currency: "USD", tags: ["data"] },
);
add(
  "mongodb-students",
  "MongoDB",
  "https://www.mongodb.com/students",
  "student",
  "developer",
  "MongoDB student benefits: $50 Atlas credit and free certification",
  "Students in the GitHub Student Developer Pack get $50 of Atlas credit and a free certification, a package MongoDB values at $200.",
  "\\$50 of Atlas Credit",
  {
    ...stu,
    redeem:
      "Join the GitHub Student Developer Pack.\nSign in with GitHub on MongoDB's student page.\nClaim the Atlas credit and certification there.",
    tags: ["database"],
  },
);
add(
  "sentry-education",
  "Sentry",
  "https://sentry.io/for/education/",
  "student",
  "developer",
  "Sentry education plan free for one year",
  "Students get a year of Sentry error monitoring free, with monthly allowances that include 500 session replays.",
  "for free for 1 year",
  { ...stu, price: "0", currency: "USD" },
);
add(
  "notion-students",
  "Notion",
  "https://www.notion.com/product/notion-for-education",
  "student",
  "productivity",
  "Notion Education plan free for students",
  "Students get Notion's Education plan free for a one-member workspace.",
  "is a free plan for a one-member workspace",
  {
    ...stu,
    price: "0",
    currency: "USD",
    eligibility:
      "Students with a school email address, one-member workspaces only.",
    tags: ["notes"],
  },
);
add(
  "miro-education",
  "Miro",
  "https://miro.com/education-whiteboard/",
  "student",
  "productivity",
  "Miro Education plans free for students and educators",
  "Miro's online whiteboard with education plans for students and teachers. The educator plan covers 100 team members and is listed as free forever.",
  "Apply as educator",
  {
    ...stu,
    price: "0",
    currency: "USD",
    eligibility: "Students and educators.",
    tags: ["whiteboard"],
  },
);
add(
  "dashlane-students",
  "Dashlane",
  "https://www.dashlane.com/students",
  "student",
  "software",
  "One year of Dashlane Premium free for students",
  "Students get one free year of the Dashlane Premium password manager.",
  "1 year of free Dashlane Premium",
  {
    ...stu,
    price: "0",
    currency: "USD",
    tags: ["security", "password manager"],
  },
);
add(
  "evernote-students",
  "Evernote",
  "https://evernote.com/students",
  "student",
  "productivity",
  "40% off Evernote Advanced for students",
  "Students who pass verification get 40% off Evernote Advanced.",
  "40% off",
  { ...stu, pct: 40, subscription: true, tags: ["notes"] },
);
add(
  "squarespace-students",
  "Squarespace",
  "https://www.squarespace.com/students",
  "student",
  "hosting",
  "50% off your first year of Squarespace for students",
  "Students get half off the first full year of a Squarespace website. Status is checked by Student Beans.",
  "offering students 50% off",
  {
    ...stu,
    pct: 50,
    subscription: true,
    redeem:
      "Verify your student status with Student Beans on the Squarespace page.\nUse the discount when you upgrade to an annual plan.",
    tags: ["website builder"],
  },
);
add(
  "slack-education",
  "Slack",
  "https://slack.com/help/articles/206646877-Apply-for-the-Slack-for-Education-discount",
  "student",
  "productivity",
  "85% off Slack for qualifying schools",
  "Educational institutions can claim an 85% discount on Slack plans.",
  "85% off",
  {
    student: true,
    pct: 85,
    subscription: true,
    card: true,
    eligibility:
      "Qualifying educational institutions, not individual students.",
    redeem:
      "In Slack, open Home and click Upgrade for 85% off.\nClick Claim Education Discount and verify your email address.\nEnter the organisation and card details, then review the order.",
  },
);
add(
  "headspace-students",
  "Headspace",
  "https://www.headspace.com/studentplan",
  "student",
  "health",
  "Headspace student plan: 85% off, $9.99 a year",
  "Verified college and university students pay $9.99 a year for Headspace meditation and sleep content, 85% less than the usual plan.",
  "85% off, just for students",
  {
    ...stu,
    price: "9.99",
    currency: "USD",
    pct: 85,
    subscription: true,
    countries: ["US", "GB", "AU", "CA", "FR", "PT", "ES"],
    tags: ["meditation"],
  },
);
add(
  "wolfram-alpha-students",
  "Wolfram|Alpha",
  "https://www.wolframalpha.com/pro/pricing/students",
  "student",
  "courses",
  "Wolfram|Alpha Pro student price: $5 a month",
  "Students pay $60 for a year of Wolfram|Alpha Pro, equal to $5 a month, for step-by-step solutions and extra computation time.",
  "\\$60\\.00 annu",
  { ...stu, price: "60", currency: "USD", subscription: true, tags: ["maths"] },
);
add(
  "dell-students",
  "Dell",
  "https://www.dell.com/en-us/lp/students",
  "student",
  "electronics",
  "Extra 10% off Dell for students and teachers",
  "Dell's US store takes an extra 10% off for students and teachers who sign in to the education programme.",
  "extra 10% off everything",
  {
    ...stu,
    pct: 10,
    countries: ["US"],
    eligibility: "US students and teachers.",
    tags: ["laptop"],
  },
);
add(
  "hp-education",
  "HP",
  "https://www.hp.com/us-en/shop/cv/hp-education",
  "student",
  "electronics",
  "HP Education Program: savings of up to 40%",
  "HP's US education store lists savings of up to 40% on laptops and other hardware for students, parents and teachers.",
  "savings of up to 40%",
  {
    student: true,
    countries: ["US"],
    eligibility: "Students, parents, teachers and faculty in the US.",
    tags: ["laptop"],
  },
);
add(
  "samsung-education",
  "Samsung",
  "https://www.samsung.com/us/shop/discount-program/education/",
  "student",
  "electronics",
  "Samsung education discounts on phones, tablets and laptops",
  "Samsung's US education store lists extra discounts on Galaxy devices, for example an extra 15% off selected tablets and laptops.",
  "extra 15% off",
  {
    student: true,
    countries: ["US"],
    eligibility: "Students and educators in the US.",
    tags: ["phone", "tablet"],
  },
);
add(
  "railcard-16-25",
  "16-25 Railcard",
  "https://www.16-25railcard.co.uk/",
  "student",
  "travel",
  "1/3 off UK rail travel with a 16-25 Railcard",
  "A one-year Railcard costs £35 and takes a third off most train tickets in Great Britain. A three-year card costs £80.",
  "Get 1/3 off rail travel",
  {
    price: "35",
    currency: "GBP",
    countries: ["GB"],
    student: true,
    eligibility:
      "Ages 16 to 25, and full-time mature students aged 26 and over.",
    terms: "Minimum fare and time restrictions apply.",
    tags: ["train"],
  },
);
add(
  "office-365-a1",
  "Microsoft",
  "https://www.microsoft.com/en-us/education/products/office",
  "student",
  "productivity",
  "Office 365 A1 free for schools and students",
  "The web versions of Word, Excel, PowerPoint and other Office apps are free for eligible schools under Office 365 A1.",
  "Office 365 A1",
  {
    student: true,
    price: "0",
    currency: "USD",
    eligibility:
      "Students and staff at eligible schools, using a school email address.",
    tags: ["office"],
  },
);
add(
  "solo-unidays",
  "UNiDAYS",
  "https://www.myunidays.com/US/en-US",
  "student",
  "students",
  "UNiDAYS: free student discount membership",
  "Free membership that gives verified US students codes for fashion, tech and food brands.",
  "exclusively for students",
  { ...stu, countries: ["US"], tags: ["fashion", "food"] },
);
add(
  "student-beans",
  "Student Beans",
  "https://www.studentbeans.com/us",
  "student",
  "students",
  "Student Beans: free student discount codes",
  "Free membership with verified student codes for brands such as FlixBus, DoorDash and Regal Cinemas.",
  "College Student Discounts",
  { ...stu, countries: ["US"], tags: ["travel", "food"] },
);
for (const [country, path, proof, price, currency, money] of [
  ["US", "us", "just \\$6\\.99/month after", "6.99", "USD", "$6.99"],
  ["GB", "uk", "Only £5\\.99/month after", "5.99", "GBP", "£5.99"],
  ["AU", "au", "Only \\$7\\.99/month after", "7.99", "AUD", "A$7.99"],
  ["CA", "ca-en", "Only \\$6\\.39/month after", "6.39", "CAD", "CA$6.39"],
  ["SG", "sg-en", "Only \\$6\\.48/month after", "6.48", "SGD", "S$6.48"],
  ["LK", "lk-en", "Only Rs 375/month after", "375", "LKR", "Rs 375"],
  ["AE", "ae-en", "Only AED 12\\.99/month after", "12.99", "AED", "AED 12.99"],
  ["SA", "sa-en", "Only SAR 12\\.99/month after", "12.99", "SAR", "SAR 12.99"],
  ["DE", "de-en", "Only €6\\.99/month after", "6.99", "EUR", "€6.99"],
] as const)
  add(
    `spotify-student-${country.toLowerCase()}`,
    "Spotify",
    `https://www.spotify.com/${path}/student/`,
    "free_trial",
    "entertainment",
    `Spotify Premium Student: first month free, then ${money} a month (${country})`,
    `Eligible students who have not used Premium get one month free. It then costs ${money} a month until cancelled.`,
    proof,
    {
      student: true,
      price,
      currency,
      subscription: true,
      renews: true,
      countries: [country],
      eligibility:
        "Students at an accredited institution who have not tried Premium before.",
      tags: ["music"],
    },
  );
add(
  "spotify-student-in",
  "Spotify",
  "https://www.spotify.com/in-en/student/",
  "student",
  "entertainment",
  "Spotify Premium Student: 2 months for ₹69 (India)",
  "Eligible students in India pay ₹69 for the first two months, then ₹69 a month until cancelled.",
  "₹69 for 2 months of Premium Student",
  {
    student: true,
    price: "69",
    currency: "INR",
    subscription: true,
    renews: true,
    countries: ["IN"],
    eligibility:
      "Students at an accredited institution who have not tried Premium before.",
    tags: ["music"],
  },
);
add(
  "spotify-student-my",
  "Spotify",
  "https://www.spotify.com/my-en/student/",
  "student",
  "entertainment",
  "Spotify Premium Student: 2 months for RM 9.50 (Malaysia)",
  "Eligible students in Malaysia pay RM 9.50 for the first two months, then RM 9.50 a month until cancelled.",
  "2 months of Premium for RM 9\\.50",
  {
    student: true,
    price: "9.50",
    currency: "MYR",
    subscription: true,
    renews: true,
    countries: ["MY"],
    eligibility: "Students at an accredited institution.",
    tags: ["music"],
  },
);

// Startup benefits
add(
  "aws-activate",
  "Amazon Web Services",
  "https://aws.amazon.com/startups/credits",
  "startup",
  "cloud",
  "AWS Activate: up to $200,000 in credits",
  "Eligible startups can apply for AWS credits worth up to $200,000.",
  "Up to \\$200K for Eligible Startups",
  {
    ...sup,
    eligibility: "Startups that meet the AWS Activate criteria.",
    tags: ["cloud credits"],
  },
);
add(
  "google-cloud-startups",
  "Google Cloud",
  "https://cloud.google.com/startup",
  "startup",
  "cloud",
  "Google for Startups Cloud Program: up to $350,000 in credits",
  "Accepted startups get Google Cloud credits of up to $350,000 plus technical support.",
  "up to \\$350,000 in credits",
  { ...sup, tags: ["cloud credits"] },
);
add(
  "microsoft-startups",
  "Microsoft",
  "https://www.microsoft.com/en-us/startups",
  "startup",
  "cloud",
  "Microsoft for Startups: up to $150,000 in Azure credits",
  "Startups can get up to $150,000 in credits to build and run on Azure.",
  "up to \\$150K USD in Startup credits",
  { ...sup, tags: ["cloud credits", "azure"] },
);
add(
  "cloudflare-startups",
  "Cloudflare",
  "https://www.cloudflare.com/forstartups/",
  "startup",
  "cloud",
  "Cloudflare for Startups: up to $350,000 in credits",
  "Early-stage companies can receive up to $350,000 in Cloudflare credits for a year. The amount depends on the programme tier.",
  "up to \\$350,000 in credits for a year",
  { ...sup, tags: ["cloud credits"] },
);
add(
  "mongodb-startups",
  "MongoDB",
  "https://www.mongodb.com/solutions/startups",
  "startup",
  "developer",
  "MongoDB for Startups: Atlas credits and support",
  "Accepted startups get MongoDB Atlas credits, Voyage AI tokens and technical help.",
  "Get started with Atlas credits",
  { ...sup, tags: ["database"] },
);
add(
  "posthog-startups",
  "PostHog",
  "https://posthog.com/startups",
  "startup",
  "developer",
  "PostHog for Startups: $50,000 in credit",
  "Early-stage teams can get $50,000 in PostHog credit for analytics, session replay and error tracking.",
  "\\$50,000 in PostHog credit",
  { ...sup, tags: ["analytics"] },
);
add(
  "mixpanel-startups",
  "Mixpanel",
  "https://mixpanel.com/startups/",
  "startup",
  "business",
  "Mixpanel free for startups for the first year",
  "Eligible startups get Mixpanel's product suite free for a year, a package the company values at $145,000.",
  "Worth \\$145,000\\. Costs \\$0",
  { ...sup, price: "0", currency: "USD", tags: ["analytics"] },
);
add(
  "amplitude-startups",
  "Amplitude",
  "https://amplitude.com/startups",
  "startup",
  "business",
  "Amplitude Growth plan free for a year",
  "Startups with fewer than 20 employees and under $10M raised get the Growth plan free for the first year, without a credit card.",
  "no credit card required for your first year",
  {
    ...sup,
    ...noCard,
    price: "0",
    currency: "USD",
    pct: 100,
    eligibility: "Fewer than 20 employees and less than $10M raised.",
    tags: ["analytics"],
  },
);
add(
  "atlassian-startups",
  "Atlassian",
  "https://www.atlassian.com/software/startups",
  "startup",
  "productivity",
  "Atlassian for Startups: Premium for $0 for 12 months",
  "Eligible startups get Premium editions of Atlassian cloud products at $0 for 12 months, for up to 50 users.",
  "\\$0 for 12 months for up to 50 users",
  {
    ...sup,
    price: "0",
    currency: "USD",
    eligibility:
      "Startups in a partner accelerator or incubator that have raised no more than US$10 million.",
    tags: ["jira", "confluence"],
  },
);
add(
  "auth0-startups",
  "Auth0",
  "https://auth0.com/startups",
  "startup",
  "developer",
  "One year of Auth0 free for startups",
  "Qualifying startups get a year of Auth0 login and identity services free.",
  "One year of Auth0, free for your startup",
  { ...sup, price: "0", currency: "USD", tags: ["authentication"] },
);
add(
  "elevenlabs-startups",
  "ElevenLabs",
  "https://elevenlabs.io/startup-grants",
  "startup",
  "ai",
  "ElevenLabs startup grant: 12 months free",
  "Selected startups get 12 months of ElevenLabs with 33 million characters, which the company values at more than $5,500.",
  "33,000,000 characters",
  { ...sup, price: "0", currency: "USD", tags: ["voice", "ai"] },
);
add(
  "anthropic-startups",
  "Claude",
  "https://claude.com/programs/startups",
  "startup",
  "ai",
  "Claude startup program: credits and partner perks",
  "Members of the Claude startup program can use API credits and partner discounts that Anthropic values at up to $45,000.",
  "worth up to \\$45,000",
  { ...sup, tags: ["ai", "api"] },
);
add(
  "nvidia-inception",
  "NVIDIA",
  "https://www.nvidia.com/en-us/startups/",
  "startup",
  "ai",
  "NVIDIA Inception: free membership for startups",
  "NVIDIA's startup programme offers preferred hardware and software pricing, partner cloud credits and technical training.",
  "preferred pricing on NVIDIA hardware|eferred pricing on NVIDIA hardware",
  { ...sup, tags: ["ai", "gpu"] },
);
add(
  "notion-startups",
  "Notion",
  "https://www.notion.com/startups",
  "startup",
  "productivity",
  "Notion for Startups: up to 6 months free",
  "Eligible startups get Notion's Business plan with AI free for up to six months.",
  "free for up to 6 months",
  { ...sup, price: "0", currency: "USD" },
);
add(
  "miro-startups",
  "Miro",
  "https://miro.com/startups/",
  "startup",
  "productivity",
  "Miro Business free for startups for 3 months",
  "Startups that do not already pay for Miro and have fewer than 100 employees get three months of Miro Business with Miro AI.",
  "3 months free Miro Business",
  {
    ...sup,
    price: "0",
    currency: "USD",
    eligibility:
      "Not a paying Miro customer, fewer than 100 employees, company email address.",
  },
);
add(
  "linear-startups",
  "Linear",
  "https://linear.app/startups",
  "startup",
  "productivity",
  "Linear Business plan free for partner startups",
  "Startups connected to one of Linear's programme partners get the Business plan free.",
  "receive free access to Linear’s Business plan",
  {
    ...sup,
    price: "0",
    currency: "USD",
    eligibility: "Startups affiliated with an official Linear partner.",
  },
);
add(
  "intercom-startups",
  "Intercom",
  "https://www.intercom.com/early-stage",
  "startup",
  "business",
  "Intercom Early Stage: 96% off and a year of Fin",
  "Early-stage startups get 96% off Intercom and a year of the Fin AI agent included.",
  "Get 96% off Intercom",
  { ...sup, pct: 96, subscription: true, tags: ["support"] },
);
add(
  "zendesk-startups",
  "Zendesk",
  "https://www.zendesk.com/startups/",
  "startup",
  "business",
  "Zendesk free for up to 2 years for qualified startups",
  "Qualified startups get up to two years of Zendesk customer service software free.",
  "up to 2 years of Zendesk free",
  { ...sup, price: "0", currency: "USD", tags: ["support"] },
);
add(
  "algolia-startups",
  "Algolia",
  "https://www.algolia.com/industries/startups",
  "startup",
  "developer",
  "Algolia for Startups: $10,000 in credits",
  "Startups can apply for $10,000 in Algolia search credits.",
  "\\$10k in credits",
  { ...sup, tags: ["search"] },
);
add(
  "gitlab-startups",
  "GitLab",
  "https://about.gitlab.com/solutions/startups/",
  "startup",
  "developer",
  "GitLab for Startups: 20 free seats for seed-stage teams",
  "Pre-seed and seed startups get GitLab free for 20 users. Series A and B companies get 50% off for the first year.",
  "Free for 20 innovators",
  {
    ...sup,
    eligibility: "New customers at pre-seed, seed, Series A or Series B stage.",
    tags: ["devops"],
  },
);
add(
  "stripe-atlas",
  "Stripe Atlas",
  "https://stripe.com/atlas",
  "startup",
  "business",
  "Stripe Atlas perks: $2,500 in Stripe credits",
  "Companies that incorporate through Stripe Atlas get $2,500 in Stripe product credits and access to partner offers.",
  "\\$2\\.5K in Stripe product credits",
  {
    ...sup,
    eligibility:
      "Companies that incorporate with Stripe Atlas, which charges a fee.",
    tags: ["incorporation"],
  },
);
add(
  "startup-school",
  "Y Combinator",
  "https://www.startupschool.org/",
  "free_course",
  "startups",
  "Startup School by Y Combinator",
  "A free online course from Y Combinator on how to start a startup.",
  "Startup School is a free online course",
  { ...plan, startup: true },
);
add(
  "digitalocean-hatch",
  "DigitalOcean",
  "https://www.digitalocean.com/hatch",
  "startup",
  "cloud",
  "DigitalOcean startup programme: cloud credits",
  "Startups accepted by DigitalOcean can use its credits for cloud and AI services. Selected companies are invited to apply for GPU credits.",
  "GPU credit packages",
  { ...sup, tags: ["cloud credits"] },
);

// AI
add(
  "chatgpt-free",
  "ChatGPT",
  "https://openai.com/chatgpt/pricing/",
  "freemium",
  "ai",
  "ChatGPT Free plan",
  "The free plan covers text chats with limits on uploads and image creation.",
  "Free Intelligence for everyday tasks \\$0",
  { ...plan, tags: ["ai assistant"] },
);
add(
  "claude-free",
  "Claude",
  "https://claude.com/pricing",
  "freemium",
  "ai",
  "Claude Free plan",
  "Use Claude on the web, desktop and mobile for $0, with a usage limit that resets every five hours and every week.",
  "Free for everyone",
  { ...plan, tags: ["ai assistant"] },
);
add(
  "openrouter-free",
  "OpenRouter",
  "https://openrouter.ai/pricing",
  "freemium",
  "ai",
  "OpenRouter free plan: 25+ free AI models",
  "The free plan gives API access to more than 25 free models with a limit of 50 requests a day.",
  "25\\+ free models",
  { ...plan, tags: ["api", "llm"] },
);
add(
  "elevenlabs-free",
  "ElevenLabs",
  "https://elevenlabs.io/pricing",
  "freemium",
  "ai",
  "ElevenLabs free plan: 10,000 credits a month",
  "Text to speech, speech to text and sound effects on a $0 plan with monthly credits.",
  "Free \\$0 /mo",
  { ...plan, tags: ["voice"] },
);
add(
  "elevenlabs-first-month",
  "ElevenLabs",
  "https://elevenlabs.io/pricing",
  "subscription_discount",
  "ai",
  "ElevenLabs: first month for $1",
  "New subscribers pay $1 for the first month of a paid plan. The page says the offer ends on 12 January.",
  "first month for only \\$1 Ends January 12",
  {
    price: "1",
    currency: "USD",
    subscription: true,
    renews: true,
    expires: "2027-01-12T23:59:59Z",
    tags: ["voice"],
  },
);
add(
  "copilot-free",
  "GitHub Copilot",
  "https://github.com/features/copilot/plans",
  "freemium",
  "ai",
  "GitHub Copilot Free: 2,000 completions a month",
  "The $0 plan includes 2,000 code completions a month and limited chat inside your editor.",
  "2,000 completions p",
  { ...plan, tags: ["coding"] },
);
add(
  "copilot-fusion",
  "GitHub Copilot",
  "https://github.com/features/copilot/plans",
  "percentage",
  "ai",
  "30% off Copilot Fusion usage until 31 December",
  "GitHub takes 30% off usage of Copilot Fusion until the end of December.",
  "30% off Copilot Fusion usage until Dec 31",
  { pct: 30, expires: "2026-12-31T23:59:59Z", tags: ["coding"] },
);
add(
  "ollama",
  "Ollama",
  "https://ollama.com/pricing",
  "free_product",
  "ai",
  "Ollama: run open AI models on your own computer",
  "Running models locally needs no subscription. Cloud models are billed separately.",
  "Run models locally No subscription",
  { ...plan, tags: ["llm", "local ai"] },
);
add(
  "replit-core-credits",
  "Replit",
  "https://replit.com/pricing",
  "subscription_discount",
  "ai",
  "Replit Core: up to 10% off with yearly billing",
  "Yearly billing lowers Replit Core from $20 to $18 a month.",
  "\\$20 \\$18 / month, billed annually",
  {
    price: "18",
    original: "20",
    currency: "USD",
    subscription: true,
    tags: ["coding"],
  },
);
add(
  "hugging-face-learn",
  "Hugging Face",
  "https://huggingface.co/learn",
  "free_course",
  "ai",
  "Hugging Face free AI courses",
  "Free hands-on courses on language models, agents, robotics and more, built on open-source libraries.",
  "Free, hands-on courses for everyone",
  { ...forever, tags: ["machine learning"] },
);
add(
  "elements-of-ai",
  "Elements of AI",
  "https://www.elementsofai.com/",
  "free_course",
  "ai",
  "Elements of AI: free introduction to AI",
  "A free online course that explains artificial intelligence to beginners.",
  "course is free for anyone to attend",
  { ...forever },
);
add(
  "google-ml-crash-course",
  "Google",
  "https://developers.google.com/machine-learning/crash-course",
  "free_course",
  "ai",
  "Google Machine Learning Crash Course",
  "Google's practical introduction to machine learning with animated videos, visualisations and hands-on practice.",
  "fast-paced, practical introduction to machine learning",
  { ...plan, tags: ["machine learning"] },
);

// Developer, cloud and hosting
add(
  "github-free",
  "GitHub",
  "https://github.com/pricing",
  "freemium",
  "developer",
  "GitHub Free plan",
  "Host code for $0 with the basics for individuals and organisations.",
  "Free The basics for individuals and organizations \\$ 0",
  { ...plan, tags: ["git"] },
);
add(
  "gitlab-free",
  "GitLab",
  "https://about.gitlab.com/pricing/",
  "freemium",
  "developer",
  "GitLab Free: 400 CI minutes a month",
  "A $0 plan for personal and open-source projects with five users per top-level group and 400 compute minutes a month.",
  "No credit card req",
  { ...plan, ...noCard, tags: ["git", "ci"] },
);
add(
  "gitlab-open-source",
  "GitLab",
  "https://about.gitlab.com/solutions/open-source/",
  "free_product",
  "developer",
  "GitLab Ultimate free for open-source projects",
  "Qualifying open-source projects get GitLab Ultimate features and 50,000 compute minutes free.",
  "50,000 compute minutes — are free to qualifying open source projects",
  {
    price: "0",
    currency: "USD",
    eligibility: "Qualifying open-source projects.",
    tags: ["open source"],
  },
);
add(
  "onepassword-open-source",
  "1Password",
  "https://github.com/1Password/for-open-source",
  "free_product",
  "developer",
  "1Password team account free for open-source projects",
  "Open-source teams can apply for a free 1Password team account.",
  "Get a 1Password team account for free",
  {
    price: "0",
    currency: "USD",
    eligibility: "Maintainers of open-source projects.",
    tags: ["open source", "password manager"],
  },
);
add(
  "bitbucket-free",
  "Bitbucket",
  "https://www.atlassian.com/software/bitbucket/pricing",
  "freemium",
  "developer",
  "Bitbucket free forever for 5 users",
  "Private code hosting at $0 for teams of up to five.",
  "Free forever for up to 5 users",
  { ...forever, tags: ["git"] },
);
add(
  "webstorm-noncommercial",
  "JetBrains",
  "https://www.jetbrains.com/webstorm/",
  "free_product",
  "developer",
  "WebStorm free for non-commercial use",
  "JetBrains' JavaScript and TypeScript editor costs nothing for non-commercial work.",
  "WebStorm is free for non-commercial use",
  { ...plan, eligibility: "Non-commercial use only.", tags: ["ide"] },
);
add(
  "rider-noncommercial",
  "JetBrains",
  "https://www.jetbrains.com/rider/",
  "free_product",
  "developer",
  "Rider free for non-commercial use",
  "JetBrains' .NET and game development editor costs nothing for non-commercial work.",
  "Rider Free for non-commercial use",
  { ...plan, eligibility: "Non-commercial use only.", tags: ["ide", ".net"] },
);
add(
  "intellij-community",
  "JetBrains",
  "https://www.jetbrains.com/idea/download/",
  "free_product",
  "developer",
  "IntelliJ IDEA core features at no cost",
  "Everything from the former Community Edition remains free for Java and Kotlin development.",
  "Community Edition continues to be available at no cost",
  { ...plan, tags: ["ide", "java"] },
);
add(
  "visual-studio-community",
  "Microsoft",
  "https://visualstudio.microsoft.com/vs/community/",
  "free_product",
  "developer",
  "Visual Studio Community",
  "A free, full-featured IDE for students, open-source work and individual developers. Larger companies have limits.",
  "Visual Studio Community Free, fully-featured ID",
  {
    ...plan,
    eligibility:
      "Enterprises with more than 250 PCs or $1 million in revenue may only use it for open source, research and classes.",
    tags: ["ide"],
  },
);
add(
  "vscode",
  "Microsoft",
  "https://code.visualstudio.com/",
  "free_product",
  "developer",
  "Visual Studio Code",
  "Microsoft's code editor for Windows, macOS and Linux, free to download.",
  "[Ff]ree|open source|Download",
  { ...open, tags: ["editor"] },
);
add(
  "supabase-free",
  "Supabase",
  "https://supabase.com/pricing",
  "freemium",
  "developer",
  "Supabase Free plan",
  "Postgres database, authentication and storage for small projects at $0.",
  "Everything in the Free Plan",
  { ...plan, tags: ["database"] },
);
add(
  "neon-free",
  "Neon",
  "https://neon.com/pricing",
  "freemium",
  "developer",
  "Neon Postgres free with no time limit",
  "Serverless Postgres at $0 for up to 100 projects, with no time limit and no credit card.",
  "free with no time limits and no credit card required",
  { ...forever, ...noCard, tags: ["database"] },
);
add(
  "turso-free",
  "Turso",
  "https://turso.tech/pricing",
  "freemium",
  "developer",
  "Turso Free: 100 databases and 5 GB",
  "SQLite databases in the cloud for $0 with 100 databases, 5 GB of storage and no credit card.",
  "Start free, no credit card required",
  { ...plan, ...noCard, tags: ["database"] },
);
add(
  "firebase-spark",
  "Firebase",
  "https://firebase.google.com/pricing",
  "freemium",
  "developer",
  "Firebase Spark plan at no cost",
  "Google's app backend with generous no-cost limits and no payment method needed.",
  "No-cost \\(Spark plan\\)",
  { ...plan, ...noCard, tags: ["backend"] },
);
add(
  "firebase-credit",
  "Firebase",
  "https://firebase.google.com/pricing",
  "limited_promotion",
  "cloud",
  "$300 credit when upgrading Firebase",
  "Eligible new customers get $300 in free credit when they move to the pay-as-you-go plan.",
  "If eligible, get \\$300 in free credit",
  { tags: ["cloud credits"] },
);
add(
  "upstash-free",
  "Upstash",
  "https://upstash.com/pricing/redis",
  "freemium",
  "developer",
  "Upstash Redis free: 500,000 commands a month",
  "Serverless Redis with 256 MB class storage for prototypes at $0.",
  "Monthly Commands 500K",
  { ...plan, tags: ["database", "redis"] },
);
add(
  "cockroach-credit",
  "CockroachDB",
  "https://www.cockroachlabs.com/pricing/",
  "free_trial",
  "developer",
  "CockroachDB Cloud: $400 trial credit",
  "New cloud organisations get a 30-day trial with $400 in credit.",
  "30-day free trial with \\$400 in credit",
  { tags: ["database"] },
);
add(
  "azure-free",
  "Microsoft Azure",
  "https://azure.microsoft.com/en-us/pricing/purchase-options/azure-account",
  "free_trial",
  "cloud",
  "Azure free account: $200 credit for 30 days",
  "New customers get $200 to spend on Azure in the first 30 days, plus free monthly amounts of some services.",
  "\\$200 credit",
  { tags: ["cloud credits"] },
);
add(
  "aws-free-tier",
  "Amazon Web Services",
  "https://aws.amazon.com/free/",
  "free_trial",
  "cloud",
  "AWS Free Tier: up to $200 in credits for new accounts",
  "New accounts start with $100 in credits and can earn $100 more by trying key services, over six months.",
  "\\$100 in credits immediately",
  { tags: ["cloud credits"] },
);
add(
  "aws-educate",
  "Amazon Web Services",
  "https://aws.amazon.com/education/awseducate/",
  "free_course",
  "cloud",
  "AWS Educate: free cloud training and labs",
  "Self-paced cloud courses and labs for beginners. No credit card is needed, and learners as young as 13 can register.",
  "No credit card needed",
  { ...plan, ...noCard, eligibility: "Ages 13 and over.", tags: ["training"] },
);
add(
  "google-cloud-credit",
  "Google Cloud",
  "https://cloud.google.com/free",
  "free_trial",
  "cloud",
  "Google Cloud: $300 in free credit",
  "New customers get $300 to try Google Cloud and are not charged until they upgrade.",
  "New customers get \\$300 in free credit",
  { tags: ["cloud credits"] },
);
add(
  "google-cloud-free-tier",
  "Google Cloud",
  "https://cloud.google.com/free",
  "freemium",
  "cloud",
  "Google Cloud free tier: 20+ products",
  "More than 20 products have a monthly allowance that costs nothing.",
  "20\\+ products with free tier|20\\+ products",
  { ...plan },
);
add(
  "oracle-free",
  "Oracle Cloud",
  "https://www.oracle.com/cloud/free/",
  "freemium",
  "cloud",
  "Oracle Cloud Free Tier: always-free services and US$300",
  "Always-free cloud services plus a US$300 credit for a limited trial.",
  "Oracle Cloud Free Tier",
  { ...plan, tags: ["cloud credits"] },
);
add(
  "ibm-cloud-free",
  "IBM Cloud",
  "https://www.ibm.com/products/cloud/free",
  "freemium",
  "cloud",
  "IBM Cloud: 40+ always-free products",
  "Create an account at no charge and use more than 40 products with no time limit.",
  "40 always-free products with no time limit",
  { ...forever },
);
add(
  "cloudflare-free",
  "Cloudflare",
  "https://www.cloudflare.com/plans/",
  "freemium",
  "hosting",
  "Cloudflare Free plan",
  "DNS, CDN and basic protection for personal and hobby sites at $0 a month.",
  "For personal or hobby projects that aren't business-critical\\. \\$0",
  { ...plan, tags: ["dns", "cdn"] },
);
add(
  "cloudflare-workers",
  "Cloudflare",
  "https://developers.cloudflare.com/workers/platform/pricing/",
  "freemium",
  "cloud",
  "Cloudflare Workers Free plan",
  "Run code at the edge with limited free usage of Workers, Pages Functions, KV and Hyperdrive.",
  "Workers Free plan includes limited usage",
  { ...plan, tags: ["serverless"] },
);
add(
  "vercel-hobby",
  "Vercel",
  "https://vercel.com/pricing",
  "freemium",
  "hosting",
  "Vercel Hobby plan",
  "Deploy personal web apps at $0 a month with automatic builds from Git.",
  "Hobby \\$0 /mo",
  {
    ...plan,
    eligibility: "Personal, non-commercial projects.",
    tags: ["hosting"],
  },
);
add(
  "netlify-free",
  "Netlify",
  "https://www.netlify.com/pricing/",
  "freemium",
  "hosting",
  "Netlify free forever plan",
  "Build and deploy sites at $0 with unlimited deploy previews, your own domain and a global CDN.",
  "Build and deploy free forever",
  { ...forever, tags: ["hosting"] },
);
add(
  "render-credit",
  "Render",
  "https://render.com/pricing",
  "limited_promotion",
  "hosting",
  "$15 in Render credits for new customers",
  "Render's holiday offer gives new customers $15 in credits.",
  "New customers get \\$15 in Render credits",
  { eligibility: "New customers.", tags: ["cloud credits"] },
);
add(
  "railway-trial",
  "Railway",
  "https://railway.com/pricing",
  "free_trial",
  "hosting",
  "Railway trial: $5 in credits for 30 days",
  "Try app hosting with $5 in credits for the first 30 days, no credit card needed.",
  "\\$ ?5 in credits for your first 30 days",
  { ...noCard, tags: ["cloud credits"] },
);
add(
  "infinityfree",
  "InfinityFree",
  "https://www.infinityfree.com/",
  "free_product",
  "hosting",
  "InfinityFree: free PHP and MySQL hosting",
  "Web hosting with SSL, no ads on your site, no credit card and no expiry date.",
  "Free forever, not a tr",
  { ...forever, ...noCard, tags: ["hosting"] },
);
add(
  "lets-encrypt",
  "Let's Encrypt",
  "https://letsencrypt.org/",
  "free_product",
  "hosting",
  "Free TLS certificates from Let's Encrypt",
  "A non-profit certificate authority that issues HTTPS certificates for any website at no cost.",
  "provides free TLS certificates",
  { ...forever, ...noCard, tags: ["ssl"] },
);
add(
  "wordpress-free",
  "WordPress.com",
  "https://wordpress.com/pricing/",
  "freemium",
  "hosting",
  "WordPress.com free plan",
  "Start a blog or site for $0. Free sites show WordPress.com ads to visitors.",
  "start with our free plan",
  { ...plan, tags: ["blog"] },
);
add(
  "wix-free",
  "Wix",
  "https://www.wix.com/premium-purchase-plan/dynamo",
  "freemium",
  "hosting",
  "Wix free plan",
  "Build a website with drag-and-drop editing and hosting for $0, no credit card needed.",
  "Free No credit card required",
  { ...plan, ...noCard, tags: ["website builder"] },
);
add(
  "sentry-free",
  "Sentry",
  "https://sentry.io/pricing/",
  "freemium",
  "developer",
  "Sentry Developer plan",
  "Error monitoring and tracing for one developer on small projects, free.",
  "Developer Free Free For solo devs",
  { ...plan, tags: ["monitoring"] },
);
add(
  "new-relic-free",
  "New Relic",
  "https://newrelic.com/pricing",
  "freemium",
  "developer",
  "New Relic free tier: 100 GB a month",
  "A perpetual free tier with 100 GB of data a month and one full user, without a credit card.",
  "perpetual free tier and 100 GB/month",
  { ...forever, ...noCard, tags: ["monitoring"] },
);
add(
  "posthog-free",
  "PostHog",
  "https://posthog.com/pricing",
  "freemium",
  "developer",
  "PostHog free allowance every month",
  "Product analytics, replays and feature flags with a free allowance that renews monthly. No credit card needed.",
  "Your free allowance renews every month",
  { ...forever, ...noCard, tags: ["analytics"] },
);
add(
  "mixpanel-free",
  "Mixpanel",
  "https://mixpanel.com/pricing/",
  "freemium",
  "business",
  "Mixpanel Free: 1 million events a month",
  "Product analytics for unlimited seats with 1 million events a month and no credit card.",
  "1M events / month",
  { ...plan, ...noCard, tags: ["analytics"] },
);
add(
  "postman-free",
  "Postman",
  "https://www.postman.com/pricing/",
  "freemium",
  "developer",
  "Postman Free plan",
  "Build and test APIs on a $0 plan for individuals.",
  "For individuals building and testing APIs \\$0",
  { ...plan, tags: ["api"] },
);
add(
  "docker-flex",
  "Docker",
  "https://www.docker.com/pricing/",
  "limited_promotion",
  "developer",
  "Docker Sandboxes: $50 compute credit to start",
  "The pay-as-you-go sandbox plan has no monthly fee and includes $50 of compute credit at the start.",
  "\\$50 compute credit to start",
  { tags: ["containers", "cloud credits"] },
);
add(
  "circleci-free",
  "CircleCI",
  "https://circleci.com/pricing/",
  "freemium",
  "developer",
  "CircleCI Free: up to 6,000 build minutes a month",
  "Continuous integration at $0 with no credit card.",
  "Up to 6,000 build minutes",
  { ...plan, ...noCard, tags: ["ci"] },
);
add(
  "algolia-free",
  "Algolia",
  "https://www.algolia.com/pricing",
  "freemium",
  "developer",
  "Algolia: 10,000 free searches a month",
  "Hosted search with 10,000 requests a month and 100,000 records included.",
  "10K search requests /month included",
  { ...plan, tags: ["search"] },
);
add(
  "auth0-free",
  "Auth0",
  "https://auth0.com/pricing",
  "freemium",
  "developer",
  "Auth0 Free: 25,000 monthly active users",
  "Login for up to 25,000 monthly active users at $0, with no credit card to sign up.",
  "Up to 25,000 monthly active users",
  { ...plan, ...noCard, tags: ["authentication"] },
);
add(
  "clerk-free",
  "Clerk",
  "https://clerk.com/pricing",
  "freemium",
  "developer",
  "Clerk free for up to 50,000 users",
  "User accounts and sign-in for apps, free on the Hobby plan without a credit card.",
  "Free Up to 50K Users",
  { ...plan, ...noCard, tags: ["authentication"] },
);
add(
  "unity-personal",
  "Unity",
  "https://unity.com/products/unity-personal",
  "free_product",
  "developer",
  "Unity Personal",
  "Unity's game engine is free for individuals and small organisations under $200,000 in revenue and funding.",
  "less than \\$200K USD of revenue",
  {
    ...plan,
    eligibility:
      "Less than US$200,000 in revenue and funds raised in the last 12 months.",
    tags: ["game development"],
  },
);
add(
  "godot",
  "Godot",
  "https://godotengine.org/license/",
  "free_product",
  "developer",
  "Godot game engine",
  "A free, open-source 2D and 3D game engine under the MIT licence, for any purpose.",
  "free and open source software released under the permissive MIT license",
  { ...open, tags: ["game development", "open source"] },
);

// Productivity and business
add(
  "notion-free",
  "Notion",
  "https://www.notion.com/pricing",
  "freemium",
  "productivity",
  "Notion Free plan",
  "Notes, documents and projects for individuals at $0.",
  "Free \\$0 per seat / month",
  { ...plan, tags: ["notes"] },
);
add(
  "trello-free",
  "Trello",
  "https://trello.com/pricing",
  "freemium",
  "productivity",
  "Trello Free plan",
  "Boards and lists for individuals and small teams at no cost.",
  "Free plan For individuals or small teams",
  { ...plan, tags: ["projects"] },
);
add(
  "jira-free",
  "Jira",
  "https://www.atlassian.com/software/jira/pricing",
  "freemium",
  "productivity",
  "Jira free forever for 10 users",
  "Project tracking with unlimited projects and tasks for teams of up to ten.",
  "Free forever for 10 users",
  { ...forever, tags: ["projects"] },
);
add(
  "asana-free",
  "Asana",
  "https://asana.com/pricing",
  "freemium",
  "productivity",
  "Asana Personal: free forever for 2 users",
  "Unlimited tasks and projects for one or two people at $0.",
  "\\$0 Free forever",
  { ...forever, tags: ["projects"] },
);
add(
  "clickup-free",
  "ClickUp",
  "https://clickup.com/pricing",
  "freemium",
  "productivity",
  "ClickUp Free Forever",
  "Unlimited tasks with 60 MB of storage at $0, no credit card needed.",
  "Free Forever \\$ 0 No credit card required",
  { ...forever, ...noCard, tags: ["projects"] },
);
add(
  "todoist-free",
  "Todoist",
  "https://www.todoist.com/pricing",
  "freemium",
  "productivity",
  "Todoist Beginner plan",
  "A to-do list with up to five projects at $0.",
  "Get things out of your head for free",
  { ...plan, tags: ["to-do"] },
);
add(
  "linear-free",
  "Linear",
  "https://linear.app/pricing",
  "freemium",
  "productivity",
  "Linear Free: unlimited members",
  "Issue tracking at $0 for unlimited members, two teams and 250 issues.",
  "Free for everyone Unlimited members",
  { ...plan, tags: ["projects"] },
);
add(
  "miro-free",
  "Miro",
  "https://miro.com/pricing/",
  "freemium",
  "productivity",
  "Miro Free: 3 editable boards",
  "An online whiteboard for small teams with three editable boards.",
  "3 editable boards",
  { ...plan, tags: ["whiteboard"] },
);
add(
  "calendly-free",
  "Calendly",
  "https://calendly.com/pricing",
  "freemium",
  "productivity",
  "Calendly always-free plan",
  "One event type and one calendar connection for booking meetings at $0.",
  "Always free",
  { ...forever, tags: ["calendar"] },
);
add(
  "airtable-free",
  "Airtable",
  "https://airtable.com/pricing",
  "freemium",
  "productivity",
  "Airtable Free plan",
  "Spreadsheet-style databases for individuals and small teams at no cost.",
  "Our Free plan is available",
  { ...plan, tags: ["database"] },
);
add(
  "slack-free",
  "Slack",
  "https://slack.com/pricing",
  "freemium",
  "productivity",
  "Slack free forever plan",
  "Team chat at $0 with 90 days of message history.",
  "\\$0 USD free forever",
  { ...forever, tags: ["chat"] },
);
add(
  "slack-pro-half",
  "Slack",
  "https://slack.com/pricing",
  "subscription_discount",
  "productivity",
  "50% off Slack Pro for 3 months",
  "Slack Pro drops from $8.75 to $4.38 per user a month for the first three months.",
  "50% off for 3 months",
  {
    price: "4.38",
    original: "8.75",
    currency: "USD",
    subscription: true,
    renews: true,
    tags: ["chat"],
  },
);
add(
  "bitwarden-free",
  "Bitwarden",
  "https://bitwarden.com/pricing/",
  "freemium",
  "software",
  "Bitwarden free password manager",
  "Store and sync passwords with a free personal account.",
  "Get basic password managem",
  { ...plan, tags: ["password manager", "security"] },
);
add(
  "proton-free",
  "Proton",
  "https://proton.me/pricing",
  "freemium",
  "software",
  "Proton Free: encrypted email, 1 GB and VPN",
  "One encrypted email address with 1 GB of storage and a VPN at $0.",
  "Start taking charge of your online privacy for free \\$0",
  { ...plan, tags: ["email", "privacy"] },
);
add(
  "proton-unlimited",
  "Proton",
  "https://proton.me/pricing",
  "subscription_discount",
  "software",
  "23% off Proton Unlimited",
  "Proton Unlimited costs $9.99 a month instead of $12.99 for the first 12 months. It then renews at $119.88 a year.",
  "23% off Unlimited",
  {
    price: "9.99",
    original: "12.99",
    currency: "USD",
    subscription: true,
    renews: true,
    tags: ["email", "privacy"],
  },
);
add(
  "proton-vpn-free",
  "Proton VPN",
  "https://protonvpn.com/free-vpn",
  "freemium",
  "software",
  "Proton VPN: unlimited and free forever",
  "A VPN for one device with no ads and no logs.",
  "No logs Unlimited and free forever",
  { ...forever, tags: ["vpn", "privacy"] },
);
add(
  "proton-vpn-dollar",
  "Proton VPN",
  "https://protonvpn.com/free-vpn",
  "subscription_discount",
  "software",
  "Proton VPN Plus: first month for $1",
  "The first month of VPN Plus costs $1 instead of $9.99, then renews at $9.99 a month.",
  "Get VPN Plus for only \\$1\\.00",
  {
    price: "1",
    original: "9.99",
    currency: "USD",
    subscription: true,
    renews: true,
    tags: ["vpn", "privacy"],
  },
);
add(
  "obsidian",
  "Obsidian",
  "https://obsidian.md/pricing",
  "free_product",
  "productivity",
  "Obsidian note app free without limits",
  "Write linked notes stored on your own device. Only sync and publishing are paid.",
  "[Ff]ree without limits|Free",
  { ...plan, tags: ["notes"] },
);
add(
  "joplin",
  "Joplin",
  "https://joplinapp.org/",
  "free_product",
  "productivity",
  "Joplin open-source notes",
  "An open-source note app with end-to-end encryption for desktop and phone.",
  "open source note-taking app",
  { ...open, tags: ["notes", "open source"] },
);
add(
  "grammarly-free",
  "Grammarly",
  "https://www.grammarly.com/plans",
  "freemium",
  "productivity",
  "Grammarly Free plan",
  "Spelling and grammar checks at $0 a month.",
  "Write without spelling and grammar mistakes",
  { ...plan, tags: ["writing"] },
);
add(
  "tally-free",
  "Tally",
  "https://tally.so/pricing",
  "freemium",
  "business",
  "Tally: free forms with unlimited responses",
  "Build forms and collect unlimited responses at no cost.",
  "Free Form Builder with Unlimited Responses",
  { ...plan, tags: ["forms"] },
);
add(
  "hubspot-free",
  "HubSpot",
  "https://www.hubspot.com/products/get-started",
  "freemium",
  "business",
  "HubSpot free tools",
  "CRM, email and marketing tools with free access that does not expire.",
  "your access never expires",
  { ...forever, tags: ["crm"] },
);
add(
  "zoho-crm-free",
  "Zoho",
  "https://www.zoho.com/crm/zohocrm-pricing.html",
  "freemium",
  "business",
  "Zoho CRM free forever for 3 users",
  "Manage contacts and deals for up to three users without a credit card.",
  "Forever free, for 3 users",
  { ...forever, ...noCard, tags: ["crm"] },
);
add(
  "wave-starter",
  "Wave",
  "https://www.waveapps.com/pricing",
  "freemium",
  "business",
  "Wave Starter: free invoicing and bookkeeping",
  "Unlimited estimates, invoices and bookkeeping records at $0. Payment processing costs extra.",
  "Create unlimited estimates, invoices, bills",
  { ...plan, tags: ["accounting"] },
);
add(
  "xero-80",
  "Xero",
  "https://www.xero.com/us/pricing-plans/",
  "subscription_discount",
  "business",
  "80% off Xero for 3 months (US)",
  "New US subscribers get 80% off any plan for the first three months, then pay the normal price.",
  "Get 80% off your plan for your first 3 months",
  {
    pct: 80,
    subscription: true,
    renews: true,
    countries: ["US"],
    tags: ["accounting"],
  },
);
add(
  "mailchimp-half",
  "Mailchimp",
  "https://mailchimp.com/pricing/marketing/",
  "subscription_discount",
  "business",
  "50% off Mailchimp Standard for 12 months",
  "New customers pay half price for the Standard plan for a year, even if they change plan.",
  "Enjoy 50% off for 12 months",
  { pct: 50, subscription: true, renews: true, tags: ["email marketing"] },
);
add(
  "brevo-free",
  "Brevo",
  "https://www.brevo.com/pricing/",
  "freemium",
  "business",
  "Brevo free forever email plan",
  "Email marketing for individuals at no cost, without a credit card.",
  "Free forever, no credit card needed",
  { ...forever, ...noCard, tags: ["email marketing"] },
);
add(
  "shopify-dollar",
  "Shopify",
  "https://www.shopify.com/free-trial",
  "free_trial",
  "business",
  "Shopify: start free, then $1 a month",
  "Open a store with a free start, then pay $1 a month for a limited period before normal pricing.",
  "keep building for \\$1/month",
  {
    price: "1",
    currency: "USD",
    subscription: true,
    renews: true,
    tags: ["online store"],
  },
);

// Creative
add(
  "figma-free",
  "Figma",
  "https://www.figma.com/pricing/",
  "freemium",
  "design",
  "Figma Starter plan",
  "Unlimited drafts, UI kits and templates plus 150 AI credits a day.",
  "Unlimited drafts",
  { ...plan },
);
add(
  "fusion-personal",
  "Autodesk",
  "https://www.autodesk.com/products/fusion-360/personal",
  "free_product",
  "design",
  "Autodesk Fusion for personal use",
  "Free 3D CAD for home projects. It is limited to people who earn less than $1,000 a year from it.",
  "Limited to individuals generating less than \\$1,000",
  {
    ...plan,
    eligibility:
      "Personal, non-commercial projects earning under US$1,000 a year.",
    tags: ["cad", "3d"],
  },
);
add(
  "davinci-resolve",
  "Blackmagic Design",
  "https://www.blackmagicdesign.com/products/davinciresolve",
  "free_product",
  "design",
  "DaVinci Resolve video editor",
  "Professional editing, colour and audio software as a free download. The Studio version costs $295.",
  "Free Download Now",
  { ...plan, tags: ["video"] },
);
add(
  "inkscape",
  "Inkscape",
  "https://inkscape.org/about/",
  "free_product",
  "design",
  "Inkscape vector editor",
  "Open-source vector drawing for Windows, macOS and Linux.",
  "Free and open source vector graphics editor",
  { ...open, tags: ["vector", "open source"] },
);
add(
  "krita",
  "Krita",
  "https://krita.org/en/",
  "free_product",
  "design",
  "Krita digital painting",
  "A professional open-source painting program made by artists.",
  "professional FREE and open source painting program",
  { ...open, tags: ["drawing", "open source"] },
);
add(
  "gimp",
  "GIMP",
  "https://www.gimp.org/",
  "free_product",
  "design",
  "GIMP image editor",
  "Open-source photo and image editing for all desktop systems.",
  "It is free software",
  { ...open, tags: ["photo", "open source"] },
);
add(
  "shotcut",
  "Shotcut",
  "https://shotcut.org/",
  "free_product",
  "design",
  "Shotcut video editor",
  "A free, open-source video editor for Windows, macOS and Linux.",
  "free, open source, cross-platform video editor",
  { ...open, tags: ["video", "open source"] },
);
add(
  "obs",
  "OBS Studio",
  "https://obsproject.com/",
  "free_product",
  "software",
  "OBS Studio recording and streaming",
  "Open-source software to record video and stream live.",
  "Free and open source software for video recording and live streaming",
  { ...open, tags: ["video", "open source"] },
);
add(
  "handbrake",
  "HandBrake",
  "https://handbrake.fr/",
  "free_product",
  "software",
  "HandBrake video converter",
  "Convert video from nearly any format on Windows, Mac and Linux.",
  "It's free!",
  { ...open, tags: ["video", "open source"] },
);
add(
  "audacity",
  "Audacity",
  "https://www.audacityteam.org/",
  "free_product",
  "software",
  "Audacity audio editor",
  "Record and edit sound with an open-source app that stays free.",
  "always been and will always remain free for everyone",
  { ...open, tags: ["audio", "open source"] },
);
add(
  "musescore",
  "MuseScore",
  "https://musescore.org/en",
  "free_product",
  "entertainment",
  "MuseScore Studio notation app",
  "Write and print sheet music with a free download.",
  "most popular notation app Free Download",
  { ...open, tags: ["music", "open source"] },
);
add(
  "musesounds-sale",
  "MuseHub",
  "https://musescore.org/en",
  "percentage",
  "entertainment",
  "Up to 25% off selected MuseSounds libraries",
  "MuseHub has a sale on selected instrument libraries for MuseScore.",
  "Get up to 25% off select MuseSounds libraries",
  { tags: ["music"] },
);
add(
  "undraw",
  "unDraw",
  "https://undraw.co/license",
  "free_product",
  "design",
  "unDraw illustrations",
  "Open illustrations you can use in personal and commercial projects without credit.",
  "You do not need to ask permission from or provide credit",
  { ...forever, tags: ["illustration"] },
);
add(
  "unsplash",
  "Unsplash",
  "https://unsplash.com/license",
  "free_product",
  "design",
  "Unsplash photos",
  "Free photos under the Unsplash licence. Images marked Unsplash+ need a subscription.",
  "Beautiful, free images",
  { ...plan, tags: ["photos"] },
);
add(
  "font-awesome-annual",
  "Font Awesome",
  "https://fontawesome.com/plans",
  "subscription_discount",
  "design",
  "Font Awesome Pro: 50% less with yearly billing",
  "Yearly billing halves the monthly price of Font Awesome plans, for example Starter at $4 a month.",
  "Pay Annually Save 50%",
  { price: "4", currency: "USD", pct: 50, subscription: true, tags: ["icons"] },
);

// Everyday software
add(
  "libreoffice",
  "LibreOffice",
  "https://www.libreoffice.org/about-us/licenses/",
  "free_product",
  "productivity",
  "LibreOffice office suite",
  "Documents, spreadsheets and slides in free software under the Mozilla Public License.",
  "LibreOffice is Free Software",
  { ...open, tags: ["office", "open source"] },
);
add(
  "vlc",
  "VLC",
  "https://www.videolan.org/vlc/",
  "free_product",
  "software",
  "VLC media player",
  "Plays almost any video or audio file on every system.",
  "VLC is a free and open source cross-platform multimedia player",
  { ...open, tags: ["video", "open source"] },
);
add(
  "seven-zip",
  "7-Zip",
  "https://www.7-zip.org/",
  "free_product",
  "software",
  "7-Zip file archiver",
  "Pack and open archives with free, open-source software for Windows.",
  "7-Zip is free software with open source",
  { ...open, tags: ["files", "open source"] },
);
add(
  "thunderbird",
  "Thunderbird",
  "https://www.thunderbird.net/en-US/",
  "free_product",
  "productivity",
  "Thunderbird email app",
  "Email, calendar and contacts in one open-source app that is free forever.",
  "Free forever",
  { ...open, tags: ["email", "open source"] },
);
add(
  "signal",
  "Signal",
  "https://signal.org/",
  "free_product",
  "mobile-apps",
  "Signal private messenger",
  "Encrypted messages and calls from an independent non-profit.",
  "Free for Everyone",
  { ...open, tags: ["privacy", "messaging"] },
);
add(
  "freecad",
  "FreeCAD",
  "https://www.freecad.org/",
  "free_product",
  "design",
  "FreeCAD 3D modeller",
  "Open-source parametric modelling for real-world parts.",
  "free and open-source parametric 3D",
  { ...open, tags: ["cad", "3d", "open source"] },
);
add(
  "qgis",
  "QGIS",
  "https://qgis.org/",
  "free_product",
  "software",
  "QGIS mapping software",
  "Open-source tools to view, edit and analyse maps.",
  "Free and Open Source",
  { ...open, tags: ["maps", "open source"] },
);
add(
  "zotero",
  "Zotero",
  "https://www.zotero.org/",
  "free_product",
  "education",
  "Zotero research library",
  "Collect, organise and cite sources with an open-source tool from a non-profit.",
  "Zotero is open source",
  { ...open, tags: ["research", "open source"] },
);
add(
  "mendeley",
  "Mendeley",
  "https://www.mendeley.com/",
  "free_product",
  "education",
  "Mendeley reference manager with 2 GB",
  "A free reference manager with 2 GB of storage for papers.",
  "The free all-in-one reference manager",
  { ...plan, tags: ["research"] },
);
add(
  "anki",
  "Anki",
  "https://apps.ankiweb.net/",
  "free_product",
  "education",
  "Anki flashcards for desktop",
  "Spaced-repetition flashcards, free on computers. The iPhone app is paid.",
  "The free computer version is available for all major platforms",
  { ...open, tags: ["study", "open source"] },
);
add(
  "overleaf-free",
  "Overleaf",
  "https://www.overleaf.com/user/subscription/plans",
  "freemium",
  "education",
  "Overleaf Free LaTeX editor",
  "Write papers online at $0 with one collaborator per project.",
  "1 collaborator per project",
  { ...plan, tags: ["writing", "research"] },
);

// Courses
add(
  "cs50x",
  "Harvard CS50",
  "https://cs50.harvard.edu/x/",
  "free_course",
  "courses",
  "CS50: Introduction to Computer Science",
  "Harvard's introductory course, free to follow through OpenCourseWare. Verified certificates cost extra.",
  "course for free via this OpenCourseWare",
  { ...forever, tags: ["programming"] },
);
add(
  "odin-project",
  "The Odin Project",
  "https://www.theodinproject.com/",
  "free_course",
  "courses",
  "The Odin Project web development curriculum",
  "A full-stack curriculum supported by an open-source community.",
  "Our full stack curriculum is free",
  { ...forever, tags: ["programming"] },
);
add(
  "full-stack-open",
  "University of Helsinki",
  "https://fullstackopen.com/en/",
  "free_course",
  "courses",
  "Full Stack Open",
  "The University of Helsinki's course on modern web applications, under an open licence.",
  "you are free to use and distribute the material",
  { ...forever, tags: ["programming"] },
);
add(
  "mit-ocw",
  "MIT OpenCourseWare",
  "https://ocw.mit.edu/",
  "free_course",
  "courses",
  "MIT OpenCourseWare",
  "Lecture notes, assignments and videos from MIT courses, free and open all year.",
  "resources free and open",
  { ...forever, tags: ["university"] },
);
add(
  "khan-academy",
  "Khan Academy",
  "https://www.khanacademy.org/about",
  "free_course",
  "courses",
  "Khan Academy lessons",
  "Maths, science and more for learners and teachers from a non-profit.",
  "tools for free|classroom tools free|[Ff]ree",
  { ...forever, tags: ["school"] },
);
add(
  "harvard-free-courses",
  "Harvard University",
  "https://pll.harvard.edu/catalog/free",
  "free_course",
  "courses",
  "Free online courses from Harvard",
  "Harvard's catalogue of courses that are free to audit.",
  "Free",
  { price: "0", currency: "USD", tags: ["university"] },
);

// Culture, travel and everyday
add(
  "librivox",
  "LibriVox",
  "https://librivox.org/",
  "free_product",
  "books",
  "LibriVox public-domain audiobooks",
  "Audiobooks read by volunteers, free to stream or download.",
  "LibriVox audiobooks are free for anyone to listen to",
  { ...forever, tags: ["audiobook"] },
);
add(
  "project-gutenberg",
  "Project Gutenberg",
  "https://www.gutenberg.org/",
  "free_product",
  "books",
  "Project Gutenberg: 79,000+ free ebooks",
  "Public-domain ebooks with no fees and no registration.",
  "is a library of [\\d,]+ free eBooks",
  { ...forever, ...noCard, tags: ["ebook"] },
);
add(
  "open-library",
  "Open Library",
  "https://openlibrary.org/",
  "free_product",
  "books",
  "Borrow ebooks from Open Library",
  "The Internet Archive's non-profit catalogue, with books to read and borrow online.",
  "Run by the Internet Archive",
  { ...plan, tags: ["ebook"] },
);
add(
  "spotify-free",
  "Spotify",
  "https://www.spotify.com/us/free/",
  "freemium",
  "entertainment",
  "Spotify Free",
  "Listen to music and podcasts with ads. No credit card needed.",
  "It's free\\. No credit card required",
  { ...plan, ...noCard, tags: ["music"] },
);
add(
  "tate-modern",
  "Tate",
  "https://www.tate.org.uk/visit/tate-modern",
  "free_product",
  "travel",
  "Free admission to Tate Modern, London",
  "The main collection is free to visit. Some exhibitions need a ticket.",
  "Tate Modern Free admission",
  {
    price: "0",
    currency: "GBP",
    permanent: true,
    countries: ["GB"],
    terms: "Closed 24, 25 and 26 December.",
    tags: ["museum"],
  },
);
add(
  "nps-fee-free",
  "US National Park Service",
  "https://www.nps.gov/planyourvisit/fee-free-parks.htm",
  "free_product",
  "travel",
  "Fee-free days at US national parks",
  "On selected dates each year the parks waive entrance fees.",
  "entrance fee-free dates",
  {
    price: "0",
    currency: "USD",
    countries: ["US"],
    terms:
      "Covers entrance fees only. Camping, tours and reservations still cost extra.",
    tags: ["outdoors"],
  },
);
add(
  "chipotle-rewards",
  "Chipotle",
  "https://www.chipotle.com/rewards",
  "free_with_purchase",
  "food",
  "Chipotle Rewards: 10 points for each $1",
  "Collect points on orders and swap them for food such as guacamole or an entrée.",
  "10 points per \\$1 spent",
  { countries: ["US"], tags: ["loyalty"] },
);
add(
  "ulta-birthday",
  "Ulta Beauty",
  "https://www.ulta.com/rewards",
  "free_with_purchase",
  "beauty",
  "Ulta Beauty Rewards: birthday gift",
  "Members of the free rewards programme get a choice of birthday gift and points on purchases.",
  "Choice of Birthday Gift",
  { countries: ["US"], tags: ["loyalty"] },
);
add(
  "apple-music-trial",
  "Apple Music",
  "https://www.apple.com/apple-music/",
  "free_trial",
  "entertainment",
  "Apple Music: 3 months free for new subscribers",
  "A limited-time offer for new individual and family subscribers. It then costs $11.99 a month for one person.",
  "3 months free for new subscribers, then \\$11\\.99",
  {
    price: "11.99",
    currency: "USD",
    subscription: true,
    renews: true,
    countries: ["US"],
    eligibility: "New subscribers.",
    tags: ["music"],
  },
);
add(
  "game-pass-dollar",
  "Xbox",
  "https://www.xbox.com/en-US/xbox-game-pass",
  "subscription_discount",
  "gaming",
  "Xbox Game Pass Essential: first month for $1",
  "New members pay $1 for the first month. The subscription then continues at the normal price until cancelled.",
  "Essential Get your first month for \\$1",
  {
    price: "1",
    currency: "USD",
    subscription: true,
    renews: true,
    eligibility: "New Game Pass members.",
    tags: ["xbox"],
  },
);

// Codes printed on the merchant's own promotion page
const snapUs = {
  currency: "USD",
  countries: ["US"],
  tags: ["photo", "gifts"],
  redeem: "Make the product on Snapfish.\nEnter the code at checkout.",
};
const snapUk = { ...snapUs, currency: "GBP", countries: ["GB"] };
add(
  "snapfish-us-cards",
  "Snapfish",
  "https://www.snapfish.com/deals",
  "coupon",
  "home-garden",
  "70% off photo cards at Snapfish",
  "The code 70CRDSANTA takes 70% off cards at the US store.",
  "Cards 70% off .{0,90}Code: 70CRDSANTA",
  { ...snapUs, pct: 70, coupon: "70CRDSANTA", expires: "2026-12-27T23:59:00Z" },
);
add(
  "snapfish-us-books",
  "Snapfish",
  "https://www.snapfish.com/deals",
  "coupon",
  "home-garden",
  "65% off photo books at Snapfish",
  "The code 65BKSANTA takes 65% off photo books at the US store.",
  "Photo books 65% off .{0,110}Code: 65BKSANTA",
  { ...snapUs, pct: 65, coupon: "65BKSANTA", expires: "2026-12-27T23:59:00Z" },
);
add(
  "snapfish-us-calendars",
  "Snapfish",
  "https://www.snapfish.com/deals",
  "coupon",
  "home-garden",
  "65% off photo calendars at Snapfish",
  "The code 65CALSANTA takes 65% off calendars at the US store. The page gives no end date.",
  "65% off calendars Code: 65CALSANTA",
  { ...snapUs, pct: 65, coupon: "65CALSANTA" },
);
add(
  "snapfish-us-ornaments",
  "Snapfish",
  "https://www.snapfish.com/deals",
  "coupon",
  "home-garden",
  "70% off photo ornaments at Snapfish",
  "The code 70ORNSANTA takes 70% off ornaments at the US store. The page gives no end date.",
  "70% off ornaments Code: 70ORNSANTA",
  { ...snapUs, pct: 70, coupon: "70ORNSANTA" },
);
add(
  "snapfish-uk-books",
  "Snapfish",
  "https://www.snapfish.co.uk/offers",
  "coupon",
  "home-garden",
  "60% off photo books at Snapfish UK",
  "The code WSBK27 takes 60% off photo books at the UK store. Extra pages are not included.",
  "60% off Photo Books .{0,60}Code: WSBK27",
  {
    ...snapUk,
    pct: 60,
    coupon: "WSBK27",
    expires: "2026-12-30T23:59:00Z",
    terms: "Extra pages are excluded.",
  },
);
add(
  "snapfish-uk-prints",
  "Snapfish",
  "https://www.snapfish.co.uk/offers",
  "coupon",
  "home-garden",
  "60% off 6x4 photo prints at Snapfish UK",
  "The code WSPR27 takes 60% off 6x4 inch prints at the UK store.",
  "60% off 6x4. prints Code: WSPR27",
  { ...snapUk, pct: 60, coupon: "WSPR27", expires: "2026-12-30T23:59:00Z" },
);
add(
  "snapfish-uk-canvas",
  "Snapfish",
  "https://www.snapfish.co.uk/offers",
  "coupon",
  "home-garden",
  "60% off photo canvas at Snapfish UK",
  "The code WSCV27 takes 60% off canvas prints at the UK store. The page gives no end date.",
  "60% off Canvas Code: WSCV27",
  { ...snapUk, pct: 60, coupon: "WSCV27" },
);
add(
  "snapfish-uk-calendars",
  "Snapfish",
  "https://www.snapfish.co.uk/offers",
  "coupon",
  "home-garden",
  "60% off photo calendars at Snapfish UK",
  "The code WSCL27 takes 60% off calendars at the UK store. The page gives no end date.",
  "60% off Calendars Code: WSCL27",
  { ...snapUk, pct: 60, coupon: "WSCL27" },
);
add(
  "snapfish-uk-cards",
  "Snapfish",
  "https://www.snapfish.co.uk/offers",
  "coupon",
  "home-garden",
  "60% off cards at Snapfish UK",
  "The code WSGC27 takes 60% off cards at the UK store. The page gives no end date.",
  "60% off Cards Code: WSGC27",
  { ...snapUk, pct: 60, coupon: "WSGC27" },
);
const walgreens = {
  currency: "USD",
  countries: ["US"],
  expires: "2026-12-27T05:59:00Z",
  tags: ["photo", "gifts"],
  eligibility: "A free Walgreens photo account is needed online.",
  redeem:
    "Sign in on the Walgreens photo site, the app or a store kiosk.\nEnter the code at checkout.",
};
const photoDeals = "https://photo.walgreens.com/store/deals";
add(
  "walgreens-photo-prints",
  "Walgreens Photo",
  photoDeals,
  "coupon",
  "home-garden",
  "4x6 prints for 12 cents at Walgreens Photo",
  "The code SNOW12 lowers 4x6 prints to 12 cents each when you order 100 or more.",
  "12¢ 4x6 Prints 100\\+ .{0,50}Coupon code: SNOW12",
  {
    ...walgreens,
    price: "0.12",
    coupon: "SNOW12",
    terms: "At least 100 prints in one order. Tax and delivery are extra.",
  },
);
add(
  "walgreens-photo-cards",
  "Walgreens Photo",
  photoDeals,
  "coupon",
  "home-garden",
  "50% off photo cards at Walgreens Photo",
  "The code BYE26 takes 50% off photo cards and premium stationery.",
  "50% OFF All Photo Cards .{0,75}Coupon code: BYE26",
  { ...walgreens, pct: 50, coupon: "BYE26" },
);
add(
  "walgreens-photo-decor",
  "Walgreens Photo",
  photoDeals,
  "coupon",
  "home-garden",
  "60% off wall décor at Walgreens Photo",
  "The code ADORN12 takes 60% off wall décor, canvas and metal or wood panels.",
  "60% OFF Wall Décor .{0,50}Coupon code: ADORN12",
  { ...walgreens, pct: 60, coupon: "ADORN12" },
);
add(
  "walgreens-photo-calendars",
  "Walgreens Photo",
  photoDeals,
  "coupon",
  "home-garden",
  "60% off photo calendars at Walgreens Photo",
  "The code NEW27 takes 60% off photo calendars.",
  "60% OFF Photo Calendars .{0,50}Coupon code: NEW27",
  { ...walgreens, pct: 60, coupon: "NEW27" },
);
add(
  "walgreens-photo-books",
  "Walgreens Photo",
  photoDeals,
  "coupon",
  "home-garden",
  "40% off photo books at Walgreens Photo",
  "The code GOOD26 takes 40% off photo books, and also puzzles, magnets, mouse pads and ornaments.",
  "40% OFF Photo Books .{0,50}Coupon code: GOOD26",
  { ...walgreens, pct: 40, coupon: "GOOD26" },
);
add(
  "racknerd-dedicated",
  "RackNerd",
  "https://www.racknerd.com/",
  "coupon",
  "hosting",
  "15% off dedicated servers for life at RackNerd",
  "The code 15OFFDEDI takes 15% off every dedicated server for as long as you keep it.",
  "15% off for life on all dedicated servers using promo code: 15OFFDEDI",
  {
    currency: "USD",
    pct: 15,
    coupon: "15OFFDEDI",
    subscription: true,
    tags: ["server"],
    redeem: "Choose a dedicated server.\nEnter the code at checkout.",
  },
);

export const OFFICIAL_OFFERS: readonly OfficialOffer[] = [
  ...list,
  ...STORE_OFFERS,
];
