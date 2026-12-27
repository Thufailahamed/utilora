import type { Metadata } from "next";
import { WatchHeader } from "@/components/watch/WatchHeader";
import { WatchFooter } from "@/components/watch/WatchFooter";
import { MobileBottomNav } from "@/components/watch/MobileBottomNav";
import { MainShell } from "@/components/watch/MainShell";
import "./watch-theme.css";

export const metadata: Metadata = {
  title: {
    default: "ZappyKit Watch — Global Movie, TV, Anime & Documentary Discovery",
    template: "%s | ZappyKit Watch",
  },
  description:
    "Discover movies, television series, anime, and documentaries by mood, language, runtime, and legal streaming availability.",
};

export default function WatchLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="uw-scope">
      <a href="#watch-main" className="uw-skip">
        Skip to content
      </a>
      <WatchHeader />
      <MainShell>{children}</MainShell>
      <WatchFooter />
      <MobileBottomNav />
    </div>
  );
}
