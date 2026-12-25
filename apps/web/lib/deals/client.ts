export class DealsError extends Error {
  constructor(public code: string) {
    super(code);
  }
}
export async function dealsApi<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/deals-api${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers:
      body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null);
  const data = (await response?.json().catch(() => null)) as {
    error?: { code?: string };
  } | null;
  if (!response?.ok) throw new DealsError(data?.error?.code ?? "UNREACHABLE");
  return data as T;
}
const MESSAGES: Record<string, string> = {
  UNREACHABLE: "The deals service did not answer. Try again in a moment.",
  SIGNED_OUT: "Create a profile or sign in first.",
  SUSPENDED: "This profile cannot post at the moment.",
  RATE_LIMITED: "That is the limit for now. Try again later.",
  INVALID_INPUT: "Check the fields and try again.",
  INVALID_LINK: "Use a full https address of a public website.",
  ALREADY_EXISTS: "This has already been sent.",
  HUMAN_CHECK_FAILED: "The human check did not pass. Try it again.",
  NOT_FOUND: "This is no longer available.",
  TOO_MANY: "You have reached the limit. Remove something first.",
  EMAIL_NOT_CONFIGURED: "Email is not set up on this site yet.",
  UNKNOWN_LINK: "This link is not valid any more.",
  UNKNOWN_KEY: "That key does not match a profile.",
  OWN_COMMENT: "You wrote this comment.",
  FORBIDDEN: "Your role does not allow this.",
  NAME_TAKEN: "A store with this name has another website on file.",
  ALREADY_CLAIMED: "This store already has an owner.",
  PROOF_NOT_FOUND: "The file with your code was not found yet.",
  STORAGE_NOT_CONFIGURED: "Image storage is not set up on this site yet.",
  INVALID_IMAGE: "Use a PNG, JPEG or WebP image under 2 MB.",
};
export const messageFor = (error: unknown) =>
  MESSAGES[error instanceof DealsError ? error.code : ""] ??
  "That did not work. Try again.";
