import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, Callout, PageHeader } from "@/components/ui/primitives";
import { ConsentCenter } from "@/components/ads/consent-ui";

export const metadata: Metadata = {
  title: "Privacy choices",
  description:
    "Manage analytics and advertising consent for ZappyKit. Choices are stored on this device and can be withdrawn at any time.",
  alternates: { canonical: "/privacy-choices" },
};

export default function PrivacyChoicesPage() {
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Legal" },
          { label: "Privacy choices" },
        ]}
      />
      <PageHeader
        eyebrow="Privacy controls"
        title="Your privacy choices, in one place."
        description="Choose whether ZappyKit may load optional analytics or Google AdSense. Tools stay free and fully functional whichever option you choose."
      />
      <ConsentCenter />
      <div className="card-grid" style={{ marginTop: 20 }}>
        <section className="panel panel-flat">
          <p className="eyebrow">How it works</p>
          <h2 style={{ marginTop: 6, fontSize: 22 }}>Consent-aware loading</h2>
          <p className="muted" style={{ marginTop: 10 }}>
            Google Consent Mode v2 defaults are set to denied before any ad
            script can load. When you accept all or save custom preferences, the
            matching consent signals are updated and only then can the AdSense
            loader initialize. Rejecting or withdrawing consent unmounts ad
            slots, stops first-party analytics collection and updates Consent
            Mode to denied.
          </p>
        </section>
        <section className="panel panel-flat">
          <p className="eyebrow">Regional requirements</p>
          <h2 style={{ marginTop: 6, fontSize: 22 }}>
            Certified CMP in Europe
          </h2>
          <p className="muted" style={{ marginTop: 10 }}>
            Google requires publishers serving ads in the EEA, UK and
            Switzerland to use a Google-certified consent management platform
            integrated with IAB TCF. The built-in preferences above are useful
            everywhere, but they are not presented as a certified CMP. AdSense
            remains disabled in those regions until an operator configures a
            certified CMP and validates its TCF signals.
          </p>
        </section>
        <section className="panel panel-flat">
          <p className="eyebrow">Tool privacy</p>
          <h2 style={{ marginTop: 6, fontSize: 22 }}>
            Tool data never goes to ad providers
          </h2>
          <p className="muted" style={{ marginTop: 10 }}>
            Tool inputs, uploaded files, OCR text, passwords, signatures,
            financial values, source code and local workspace contents are never
            attached to advertising or analytics events. Tool execution stays
            independent of ads and works normally when ads are blocked or
            unavailable.
          </p>
        </section>
      </div>
      <div style={{ marginTop: 20 }}>
        <Callout title="More detail" tone="neutral">
          Read the{" "}
          <Link href="/cookies" style={{ textDecoration: "underline" }}>
            cookie policy draft
          </Link>
          ,{" "}
          <Link href="/privacy" style={{ textDecoration: "underline" }}>
            privacy policy draft
          </Link>{" "}
          and{" "}
          <Link href="/terms" style={{ textDecoration: "underline" }}>
            terms draft
          </Link>
          . You can also change advertising consent in{" "}
          <Link
            href="/settings#settings-advertising"
            style={{ textDecoration: "underline" }}
          >
            Settings → Advertising
          </Link>
          .
        </Callout>
      </div>
    </div>
  );
}
