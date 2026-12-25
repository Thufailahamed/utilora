import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "../components/admin-shell";
import { ApiKeysTable, type ApiKeyRow } from "../components/api-keys-table";
import { api, authorized } from "../actions";

export const metadata: Metadata = { title: "API key metadata" };
export const dynamic = "force-dynamic";

export default async function ApiKeysPage() {
  if (!(await authorized())) {
    return (
      <AdminShell>
        <div />
      </AdminShell>
    );
  }
  let keys: ApiKeyRow[] = [];
  let available = true;
  try {
    keys = await api<ApiKeyRow[]>("api-keys");
  } catch {
    available = false;
  }
  return (
    <AdminShell>
      <div className="page-head">
        <div>
          <p className="eyebrow">Developer & agents</p>
          <h1>API key metadata</h1>
          <p>
            Inspect account-bound keys and revoke access. Raw secrets are never
            returned by the listing endpoint and are never displayed here.
          </p>
        </div>
        <div className="toolbar" style={{ margin: 0 }}>
          <Link
            href="/developers"
            className="button button-secondary button-small"
          >
            Developer account notes
          </Link>
          <Link href="/api-usage" className="button button-ghost button-small">
            Usage endpoint notes
          </Link>
        </div>
      </div>
      {available ? (
        <ApiKeysTable keys={keys} />
      ) : (
        <div className="callout callout-warning">
          <div>
            <strong>Operator API unavailable.</strong> API key metadata could
            not be loaded. Check UTILORA_API_URL and ADMIN_ACCESS_TOKEN. No fake
            key rows are shown.
          </div>
        </div>
      )}
    </AdminShell>
  );
}
