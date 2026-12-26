import Link from "next/link";
import { Check, LockKeyhole } from "lucide-react";
import { Callout } from "@/components/ui/primitives";
import { Breadcrumbs } from "@/components/ui/primitives";

type AuthMode = "login" | "register" | "forgot" | "reset" | "verify";

const config: Record<
  AuthMode,
  {
    eyebrow: string;
    title: string;
    lead: string;
    submit: string;
    fields: {
      id: string;
      label: string;
      type: string;
      autoComplete?: string;
      placeholder?: string;
      hint?: string;
    }[];
    note: string;
  }
> = {
  login: {
    eyebrow: "Account access",
    title: "Sign in to ZappyKit",
    lead: "Account sign-in is planned for a future phase when a real authentication service is configured.",
    submit: "Sign in unavailable",
    fields: [
      {
        id: "login-email",
        label: "Email address",
        type: "email",
        autoComplete: "email",
        placeholder: "you@example.com",
      },
      {
        id: "login-password",
        label: "Password",
        type: "password",
        autoComplete: "current-password",
        placeholder: "Your password",
      },
    ],
    note: "No account provider or password database is configured on this deployment. No credentials can be submitted here, and nothing was sent.",
  },
  register: {
    eyebrow: "Create an account",
    title: "Create a ZappyKit account",
    lead: "Accounts will let you sync workspace data across devices once identity and cloud storage are configured.",
    submit: "Registration unavailable",
    fields: [
      {
        id: "register-name",
        label: "Name",
        type: "text",
        autoComplete: "name",
        placeholder: "Your name",
      },
      {
        id: "register-email",
        label: "Email address",
        type: "email",
        autoComplete: "email",
        placeholder: "you@example.com",
      },
      {
        id: "register-password",
        label: "Password",
        type: "password",
        autoComplete: "new-password",
        placeholder: "Create a password",
        hint: "Password rules will be shown when registration is enabled.",
      },
    ],
    note: "Registration is not enabled because there is no account backend, email delivery or session service configured. You can use every tool and the local workspace as a guest.",
  },
  forgot: {
    eyebrow: "Reset your password",
    title: "Forgot your password?",
    lead: "Password reset emails require an account service and email delivery provider.",
    submit: "Password reset unavailable",
    fields: [
      {
        id: "forgot-email",
        label: "Email address",
        type: "email",
        autoComplete: "email",
        placeholder: "you@example.com",
      },
    ],
    note: "No password reset email was sent. Account authentication and email delivery are not configured on this deployment.",
  },
  reset: {
    eyebrow: "Choose a new password",
    title: "Reset your password",
    lead: "A reset form is only useful after a verified reset token has been issued by an account service.",
    submit: "Password reset unavailable",
    fields: [
      {
        id: "reset-password",
        label: "New password",
        type: "password",
        autoComplete: "new-password",
        placeholder: "New password",
      },
      {
        id: "reset-password-confirm",
        label: "Confirm new password",
        type: "password",
        autoComplete: "new-password",
        placeholder: "Repeat new password",
      },
    ],
    note: "Password reset tokens are not implemented. This page is a clearly disabled preview and does not change any password.",
  },
  verify: {
    eyebrow: "Verify your email",
    title: "Verify your email address",
    lead: "Email verification requires an account service and email delivery.",
    submit: "Verification unavailable",
    fields: [
      {
        id: "verify-email",
        label: "Email address",
        type: "email",
        autoComplete: "email",
        placeholder: "you@example.com",
      },
      {
        id: "verify-code",
        label: "Verification code",
        type: "text",
        autoComplete: "one-time-code",
        placeholder: "6-digit code",
      },
    ],
    note: "No verification code has been sent and no email can be verified because account authentication is not configured.",
  },
};

export const authMeta: Record<
  AuthMode,
  { title: string; description: string }
> = {
  login: {
    title: "Sign in",
    description:
      "Account sign-in is not configured on this deployment. Continue as a guest to use every published tool.",
  },
  register: {
    title: "Create account",
    description:
      "Registration is not enabled yet. Use ZappyKit as a guest with a local workspace.",
  },
  forgot: {
    title: "Forgot password",
    description:
      "Password reset is unavailable because accounts and email delivery are not configured.",
  },
  reset: {
    title: "Reset password",
    description:
      "Password reset is unavailable because accounts are not configured.",
  },
  verify: {
    title: "Verify email",
    description:
      "Email verification is unavailable because accounts and email delivery are not configured.",
  },
};

export function AuthPreviewPage({ mode }: { mode: AuthMode }) {
  const page = config[mode];
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Account" },
          { label: page.title },
        ]}
      />
      <div className="auth-shell">
        <aside className="auth-side">
          <p className="eyebrow">Guest-first access</p>
          <h2>You do not need an account to get things done.</h2>
          <p>
            Every published tool works without signing in. Favorites, recent
            activity, saved calculations, collections, projects and local files
            are available in this browser as a guest.
          </p>
          <ul className="check-list">
            {[
              "No sign-up before using tools",
              "Local favorites and saved results",
              "Local-first workspace on this device",
              "Accounts will only be enabled with a real auth service",
            ].map((item) => (
              <li key={item}>
                <Check size={16} aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
          <div className="row" style={{ marginTop: 18 }}>
            <Link href="/" className="button button-primary">
              Continue as guest
            </Link>
            <Link href="/workspace" className="button button-secondary">
              Open local workspace
            </Link>
          </div>
        </aside>

        <section className="auth-card" aria-labelledby={`auth-${mode}-title`}>
          <p className="eyebrow">{page.eyebrow}</p>
          <h1 id={`auth-${mode}-title`}>{page.title}</h1>
          <p>{page.lead}</p>
          <div style={{ marginTop: 18 }}>
            <Callout
              title="Accounts are not enabled on this deployment"
              tone="warning"
            >
              {page.note}
            </Callout>
          </div>
          <form aria-describedby={`auth-${mode}-disabled-note`}>
            <fieldset disabled style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="sr-only">
                {page.title} — disabled until authentication is configured
              </legend>
              <div className="stack">
                {page.fields.map((field) => (
                  <div className="field" key={field.id}>
                    <label className="field-label" htmlFor={field.id}>
                      {field.label}
                    </label>
                    <input
                      id={field.id}
                      className="input"
                      type={field.type}
                      placeholder={field.placeholder}
                      autoComplete={field.autoComplete}
                    />
                    {field.hint && (
                      <span className="field-hint">{field.hint}</span>
                    )}
                  </div>
                ))}
              </div>
              <button
                type="submit"
                className="button button-primary button-large button-block"
                style={{ marginTop: 8 }}
              >
                <LockKeyhole size={16} aria-hidden="true" />
                {page.submit}
              </button>
            </fieldset>
          </form>
          <p
            className="muted small"
            id={`auth-${mode}-disabled-note`}
            style={{ marginTop: 12 }}
          >
            Form disabled: no data is transmitted.{" "}
            <Link href="/account" style={{ textDecoration: "underline" }}>
              Account status
            </Link>{" "}
            ·{" "}
            <Link href="/help" style={{ textDecoration: "underline" }}>
              Help
            </Link>{" "}
            ·{" "}
            <Link href="/login" style={{ textDecoration: "underline" }}>
              Sign in
            </Link>{" "}
            ·{" "}
            <Link href="/register" style={{ textDecoration: "underline" }}>
              Register
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
