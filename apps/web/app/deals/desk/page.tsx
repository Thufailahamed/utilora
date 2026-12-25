import type { Metadata } from "next";
import { Desk } from "@/components/deals/desk";
import "@utilora/deals-desk/desk.css";

export const metadata: Metadata = {
  title: "Staff desk",
  robots: { index: false, follow: false },
};
export default function DeskPage() {
  return <Desk />;
}
