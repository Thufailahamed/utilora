import type { Metadata } from "next";
import { ProfileView } from "@/components/play/profile";
import { cards } from "@/lib/play/games";

export const metadata: Metadata = {
  title: "Your play profile",
  robots: { index: false },
};

export default function ProfilePage() {
  return (
    <>
      <h1>Your profile</h1>
      <ProfileView all={cards} />
    </>
  );
}
