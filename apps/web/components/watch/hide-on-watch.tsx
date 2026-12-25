"use client";

import { usePathname } from "next/navigation";

export function HideOnWatch({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/watch")) {
    return null;
  }
  return <>{children}</>;
}
