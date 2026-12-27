"use client";

import { usePathname } from "next/navigation";

export function MainShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isHome = pathname === "/watch";

  return (
    <main
      id="main"
      tabIndex={-1}
      className={
        isHome
          ? "min-h-[80vh] outline-none"
          : "uw-sub min-h-[80vh] outline-none"
      }
    >
      {children}
    </main>
  );
}
