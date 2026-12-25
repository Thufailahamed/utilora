"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminNav } from "../../lib/sections";
import { AdminBrand } from "./brand";

export function AdminSidebar() {
  const pathname = usePathname();
  return (
    <aside className="admin-sidebar" aria-label="Administration navigation">
      <div className="admin-sidebar-head">
        <Link href="/" aria-label="Utilora administration home">
          <AdminBrand />
        </Link>
        <span className="badge badge-accent">Admin</span>
      </div>
      <nav aria-label="Admin sections">
        {adminNav.map((group) => (
          <div key={group.title}>
            <div className="admin-sidebar-label">{group.title}</div>
            {group.items.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href ||
                    (item.href === "/tools" && pathname.startsWith("/tools/"));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="admin-nav-link"
                  aria-current={active ? "page" : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </aside>
  );
}
