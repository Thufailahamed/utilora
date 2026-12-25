import Link from "next/link";
import {
  DEVELOPER_CAPABILITIES,
  DEVELOPER_GROUPS,
} from "@utilora/text-engine/developer";
import { Decoder } from "@/components/developer/decoder";
import "@/components/developer/developer-page.css";
import { RightNow } from "@/components/developer/right-now";
import { WeightText } from "@/components/home/weight-text";
import { HubPage, hubMetadata } from "@/components/hub/hub-page";

const COUNT = DEVELOPER_CAPABILITIES.length;
const DESCRIPTION = `Paste JSON, a JWT, cURL, cron, a stack trace or Base64. The page recognizes it and shows what it means. ${COUNT} developer tools that run on your device.`;

export const metadata = hubMetadata(
  "developer",
  "Developer tools: decode, format, convert and inspect",
  DESCRIPTION,
);

/** Opens the tool with this one already chosen. */
const hrefOf = (capability: { id: string; group: string }) =>
  `/developer/${DEVELOPER_GROUPS.find((group) => group.id === capability.group)!.slug}#${capability.id}`;

const LINKS = Object.fromEntries(
  DEVELOPER_CAPABILITIES.map((capability) => [
    capability.id,
    hrefOf(capability),
  ]),
);

export default function DeveloperHome() {
  return (
    <HubPage
      id="developer"
      description={DESCRIPTION}
      index={{
        title: "The full toolbox.",
        description: "Pick one and it opens ready to go, with every setting.",
        placeholder: "Try “subnet”, “regex” or “docker”",
        noun: "developer tools",
        groups: DEVELOPER_GROUPS.map((group) => ({
          id: group.slug,
          title: group.name,
          description: group.description,
          tone: "LIME" as const,
          items: DEVELOPER_CAPABILITIES.filter(
            (capability) => capability.group === group.id,
          ).map((capability) => ({
            id: capability.id,
            label: capability.label,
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
        title: "Safe to paste.",
        facts: [
          [
            "It never leaves the tab",
            "Recognizing and decoding happen in your browser. Snippets are not sent, logged or kept.",
          ],
          [
            "Decoded is not verified",
            "Reading a token does not prove it is real. Only your server can check its signature.",
          ],
          [
            "Known cryptography only",
            "Hashes and ciphers use established libraries. MD5 and SHA-1 are there for old systems and are marked insecure.",
          ],
          [
            "Network when you ask",
            "Only the HTTP, DNS and WebSocket testers go online, from your browser, when you press the button.",
          ],
        ],
      }}
      faqs={[
        {
          q: "How does it know what I pasted?",
          a: "By its shape. A token has three parts split by dots, a cron schedule has five fields, JSON has to parse. The rules are fixed and run in order, without AI, so an unusual snippet can be read as something else. The full tools let you choose.",
        },
        {
          q: "Can I paste a production token?",
          a: "The page does not send it anywhere. Still, treat a live token like a password: anybody who sees your screen or clipboard history can use it until it expires.",
        },
        {
          q: "In which time zone are cron times?",
          a: "UTC, counted from this moment. Your server may use its local time instead.",
        },
        {
          q: "Can I use these from code or an agent?",
          a: "Yes. The same tools are available through the API, the command line, the SDKs and MCP. See the developer portal.",
        },
      ]}
      also={
        <>
          Building with these? Read the <Link href="/developers">API docs</Link>{" "}
          or connect <Link href="/agents">an agent</Link>.
        </>
      }
    >
      <Decoder links={LINKS} />
      <section aria-labelledby="developer-now">
        <div className="ut-head">
          <h2 id="developer-now">
            <WeightText>Right now.</WeightText>
          </h2>
          <p>
            The time, an ID and a token, fresh from your browser. Press one to
            copy it.
          </p>
        </div>
        <RightNow />
      </section>
    </HubPage>
  );
}
