import type { Metadata } from "next";
import { Daily } from "@/components/play/daily";
import { cards } from "@/lib/play/games";

export const metadata: Metadata = {
  title: "Daily challenges and brain training",
  description:
    "New daily puzzle boards and a short training set every day, with your history kept on your device.",
  alternates: { canonical: "/play/daily" },
};

export default function DailyPage() {
  return (
    <>
      <h1>Daily challenges</h1>
      <p className="pl-lead">
        A fresh set every day, for fun and practice. No streak pressure.
      </p>
      <Daily all={cards} />
    </>
  );
}
