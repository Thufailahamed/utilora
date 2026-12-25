import Link from "next/link";
import type { ReactNode } from "react";
import { authorized, login, logout } from "../actions";
import { AdminBrand } from "./brand";
import { AdminSidebar } from "./admin-sidebar";

function AdminLogin({ error = false }: { error?: boolean }) {
  return (
    <main className="admin-login">
      <div className="admin-login-card">
        <AdminBrand />
        <h1>Operator sign in</h1>
        <p>
          Utilora administration is protected by the operator access token
          configured for this environment.
        </p>
        <form action={login}>
          <div className="field">
            <label htmlFor="token">Operator token</label>
            <input
              id="token"
              name="token"
              type="password"
              required
              autoComplete="current-password"
            />
          </div>
          {error && (
            <p className="form-error" role="alert">
              Sign-in failed. Check the operator token and try again.
            </p>
          )}
          <button className="button button-primary" type="submit">
            Sign in
          </button>
        </form>
        <p style={{ marginTop: 18, fontSize: 12.5 }}>
          Not an operator?{" "}
          <Link href="/" style={{ textDecoration: "underline" }}>
            Return to the site
          </Link>
        </p>
      </div>
    </main>
  );
}

export async function AdminShell({
  children,
  loginError = false,
}: {
  children: ReactNode;
  loginError?: boolean;
}) {
  if (!(await authorized())) return <AdminLogin error={loginError} />;
  return (
    <div className="admin-shell">
      <AdminSidebar />
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-title">
            <span className="badge badge-success">Operator session</span>
            <span>Protected with an httpOnly, sameSite=strict cookie</span>
          </div>
          <div className="admin-topbar-actions">
            <Link href="/" className="button button-ghost button-small">
              Dashboard
            </Link>
            <form action={logout}>
              <button
                className="button button-secondary button-small"
                type="submit"
              >
                Sign out
              </button>
            </form>
          </div>
        </header>
        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
