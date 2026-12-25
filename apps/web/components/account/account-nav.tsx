"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Laptop,
  Receipt,
  Settings2,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";

const links = [
  { href: "/account", label: "Overview", Icon: UserRound },
  { href: "/account/profile", label: "Profile", Icon: UserRound },
  { href: "/account/security", label: "Security", Icon: ShieldCheck },
  { href: "/account/devices", label: "Devices", Icon: Laptop },
  { href: "/account/preferences", label: "Preferences", Icon: Settings2 },
  { href: "/account/privacy", label: "Privacy", Icon: ShieldCheck },
  { href: "/account/notifications", label: "Notifications", Icon: Bell },
  { href: "/account/subscription", label: "Subscription", Icon: Receipt },
  { href: "/account/delete", label: "Delete account", Icon: Trash2 },
];

export function AccountNav() {
  const pathname = usePathname();
  return (
    <nav className="workspace-sidebar" aria-label="Account sections">
      <span className="workspace-sidebar-title">Account · guest mode</span>
      {links.map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          className="workspace-nav-link"
          aria-current={pathname === href ? "page" : undefined}
        >
          <Icon size={17} aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
