import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LandingPage } from "@/components/landing/landing-page";
import { getLandingPage, landingPageMetadata } from "@/lib/landing-pages";

const SLUG = "monthly-loan-payment-calculator";

export const metadata: Metadata = landingPageMetadata(SLUG);
export const dynamicParams = false;

export default function LandingRoute() {
  if (!getLandingPage(SLUG)) notFound();
  return <LandingPage slug={SLUG} />;
}
