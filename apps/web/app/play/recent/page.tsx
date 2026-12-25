import type { Metadata } from "next";
import { Saved } from "@/components/play/library";
import { cards } from "@/lib/play/games";

export const metadata: Metadata = {
  title: "Recently played",
  robots: { index: false },
};

export default function Page() {
  return (
    <>
      <h1>Recently played</h1>
      <Saved all={cards} kind="recent" />
    </>
  );
}
