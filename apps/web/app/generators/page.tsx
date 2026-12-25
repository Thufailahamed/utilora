import Link from "next/link";
import {
  GENERATOR_CAPABILITIES,
  GENERATOR_GROUPS,
  runGeneratorCapability,
} from "@utilora/text-engine/generator";
import { WeightText } from "@/components/home/weight-text";
import type { Tone } from "@/components/hub/glyph";
import { HubPage, hubMetadata } from "@/components/hub/hub-page";
import "@/components/generators/generators-page.css";
import { MAKERS } from "@/components/generators/makers";
import {
  MakerStudio,
  type MakerInfo,
} from "@/components/generators/maker-studio";

const COUNT = GENERATOR_CAPABILITIES.length;
const DESCRIPTION = `Make QR codes, passwords, palettes, names, invoices, puzzles and test data, and see each result live. ${COUNT} generators that run on your own device.`;

export const metadata = hubMetadata(
  "generators",
  "Generators: QR codes, passwords, palettes, invoices and more",
  DESCRIPTION,
);

const TONES: Tone[] = [
  "YELLOW",
  "GREEN",
  "PINK",
  "LIME",
  "SKY",
  "AQUA",
  "ORANGE",
  "VIOLET",
];

/** Opens the tool with this generator already chosen. */
const hrefOf = (capability: { id: string; group: string }) =>
  `/generators/${GENERATOR_GROUPS.find((group) => group.id === capability.group)!.slug}#${capability.id}`;

const byId = (id: string) =>
  GENERATOR_CAPABILITIES.find((capability) => capability.id === id)!;

const INFO: Record<string, MakerInfo> = Object.fromEntries(
  MAKERS.map(({ id }) => {
    const capability = byId(id);
    return [
      id,
      {
        fields: [...capability.fields],
        toolId: capability.toolId,
        href: hrefOf(capability),
      },
    ];
  }),
);

/** Made while the page is built, by the same generators it links to. */
const WALL: [
  id: string,
  name: string,
  input: Record<string, string | number | boolean>,
][] = [
  [
    "svg_wave",
    "Waves",
    {
      width: 1200,
      height: 800,
      colors: "#c9b2ff, #8656f5, #4a22a8",
      seed: "u",
    },
  ],
  [
    "spin_wheel",
    "Prize wheel",
    { options: "Pizza, Sushi, Tacos, Salad, Curry, Ramen", seed: "7" },
  ],
  [
    "geometric_pattern",
    "Pattern",
    {
      pattern: "triangles",
      size: 640,
      foreground: "#1c2408",
      background: "#d3fa72",
    },
  ],
  ["barcode_ean13", "Barcode", { digits: "4006381333931" }],
  [
    "avatar",
    "Avatar",
    { seed: "Milo", style: "identicon", size: 640, background: "#ffb0cf" },
  ],
  [
    "abstract_background",
    "Abstract",
    {
      style: "rings",
      width: 1200,
      height: 640,
      colors: "#ff6937, #ffc82e, #171716, #ffd2b8",
      seed: "k",
    },
  ],
];

export default async function GeneratorsHome() {
  const wall = await Promise.all(
    WALL.map(async ([id, name, input]) => {
      const capability = byId(id);
      const defaults = Object.fromEntries(
        capability.fields
          .filter(
            (field) => field.default !== undefined && field.default !== "",
          )
          .map((field) => [field.key, field.default]),
      );
      const output = await runGeneratorCapability(id, {
        ...defaults,
        ...input,
      });
      return {
        id,
        name,
        href: hrefOf(capability),
        src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(output.preview?.value ?? "")}`,
      };
    }),
  );
  return (
    <HubPage
      id="generators"
      description={DESCRIPTION}
      index={{
        title: "What else can it make?",
        description: "Pick one and it opens ready to go, with every setting.",
        placeholder: "Try “barcode”, “crossword” or “receipt”",
        noun: "generators",
        groups: GENERATOR_GROUPS.map((group, i) => ({
          id: group.slug,
          title: group.name,
          description: group.description,
          tone: TONES[i % TONES.length]!,
          items: GENERATOR_CAPABILITIES.filter(
            (capability) => capability.group === group.id,
          ).map((capability) => ({
            id: capability.id,
            label: capability.label.replace(/ Generator$/, ""),
            href: hrefOf(capability),
            words: [
              capability.label,
              capability.description,
              ...capability.keywords,
            ].join(" "),
          })),
        })),
      }}
      privacy={{
        title: "Made here, for you.",
        facts: [
          [
            "Secrets stay secret",
            "Passwords, PINs, tokens and UUIDs come from your browser’s secure random source. They are never sent or saved.",
          ],
          [
            "Repeatable when you want it",
            "Puzzles, teams and test data grow from a seed. The same seed gives the same result, so do not use them for security.",
          ],
          [
            "People who do not exist",
            "Test names, emails and phone numbers are made up, on addresses reserved for examples.",
          ],
          [
            "Papers are drafts",
            "Invoices and certificates are general layouts, not legal or tax advice. Check them before you send them.",
          ],
        ],
      }}
      faqs={[
        {
          q: "How strong are the passwords?",
          a: "A 20-character password with every character type has about 126 bits of randomness, far beyond what guessing can reach. Use a different one for each account and keep them in a password manager.",
        },
        {
          q: "Do the QR codes expire?",
          a: "No. The address is stored in the code itself, with no redirect in between. It works as long as the address does.",
        },
        {
          q: "Can I use the results commercially?",
          a: "The codes, colors, patterns and layouts are yours to use. Business names are ideas only: check trademarks and domains yourself.",
        },
        {
          q: "Can I get an invoice as a PDF?",
          a: "Yes. Open All settings on the invoice, where you can also change the layout, dates and notes, then choose PDF.",
        },
        {
          q: "Are the barcodes ready for the shop?",
          a: "They scan, but a number for retail has to be registered with GS1 first.",
        },
      ]}
      also={
        <>
          Need code rather than content? Go to the{" "}
          <Link href="/developer">developer tools</Link>.
        </>
      }
    >
      <MakerStudio info={INFO} />
      <section aria-labelledby="generators-wall">
        <div className="ut-head">
          <h2 id="generators-wall">
            <WeightText>No stock photos.</WeightText>
          </h2>
          <p>
            Everything on this wall came out of the generators. Open one to make
            your own.
          </p>
        </div>
        <ul className="gn-wall">
          {wall.map(({ id, name, href, src }) => (
            <li key={id} className={`is-${id}`}>
              <Link href={href} prefetch={false}>
                <img src={src} alt="" loading="lazy" />
                <span>{name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </HubPage>
  );
}
