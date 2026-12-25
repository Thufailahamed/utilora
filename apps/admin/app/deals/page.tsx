import type { Metadata } from "next";
import { DealsDesk } from "@utilora/deals-desk";
import "@utilora/deals-desk/desk.css";
import { AdminShell } from "../components/admin-shell";
import { authorized } from "../actions";
import { dealsCall } from "./actions";

export const metadata: Metadata = { title: "Deals" };
export const dynamic = "force-dynamic";

export default async function DealsAdminPage() {
  const ready = await authorized();
  return (
    <AdminShell>
      {ready ? (
        <>
          <div className="page-head">
            <div>
              <p className="eyebrow">Utilora Deals</p>
              <h1>Deals desk</h1>
              <p>
                Offers, sources, people and money. Members with a role use the
                same desk on the website.
              </p>
            </div>
          </div>
          <DealsDesk
            call={dealsCall}
            role="administrator"
            site={process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}
          />
        </>
      ) : (
        <div />
      )}
    </AdminShell>
  );
}
