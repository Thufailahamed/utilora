import {
  PdfEngineError,
  containsEncryptionMarker,
  loadPdfDocument,
  serializePdf,
} from "./core.ts";

export type ProtectOptions = {
  userPassword?: string;
  ownerPassword?: string;
  algorithm?: "AES-256" | "AES-128";
  printing?: "none" | "lowResolution" | "highResolution";
  copying?: boolean;
  modifying?: boolean;
  annotating?: boolean;
  fillingForms?: boolean;
  contentAccessibility?: boolean;
  documentAssembly?: boolean;
};

/** Encrypt a PDF with AES-256 (default) or AES-128 using the PDF standard security handler. */
export async function protectPdf(
  input: Uint8Array | ArrayLike<number>,
  options: ProtectOptions,
) {
  const bytes = input instanceof Uint8Array ? input : Uint8Array.from(input);
  const userPassword = options.userPassword ?? "";
  const ownerPassword = options.ownerPassword ?? "";
  if (userPassword.length > 128 || ownerPassword.length > 128)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Passwords are limited to 128 characters.",
    );
  if (!userPassword && !ownerPassword)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Enter a user password, an owner password or both.",
    );
  if (userPassword && userPassword === ownerPassword)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Choose a different owner password from the user password.",
    );
  const doc = await loadPdfDocument(bytes);
  const algorithm = options.algorithm ?? "AES-256";
  if (algorithm !== "AES-256" && algorithm !== "AES-128")
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Choose AES-256 or AES-128 encryption.",
    );
  const printingPermission =
    options.printing === "none"
      ? false
      : options.printing === "lowResolution"
        ? ("lowResolution" as const)
        : ("highResolution" as const);
  const permissions = {
    printing: printingPermission,
    copying: options.copying ?? false,
    modifying: options.modifying ?? false,
    annotating: options.annotating ?? false,
    fillingForms: options.fillingForms ?? true,
    contentAccessibility: options.contentAccessibility ?? true,
    documentAssembly: options.documentAssembly ?? false,
  };
  doc.encrypt({
    // @cantoo/pdf-lib requires an owner password for full access; when only a
    // user password is supplied, derive an owner password from random bytes so
    // the document cannot be trivially opened with permissions bypassed. The
    // caller's supplied owner password is always used when present.
    ...(ownerPassword
      ? { ownerPassword }
      : { ownerPassword: `utilora-${randomToken()}` }),
    userPassword,
    permissions,
    algorithm,
  });
  const result = await serializePdf(doc, { useObjectStreams: false });
  if (!containsEncryptionMarker(result))
    throw new PdfEngineError(
      "ENCRYPTION_FAILED",
      "The encrypted PDF could not be verified after serialization.",
    );
  return {
    bytes: result,
    algorithm,
    permissions: {
      printing: options.printing ?? "highResolution",
      copying: permissions.copying,
      modifying: permissions.modifying,
      annotating: permissions.annotating,
      fillingForms: permissions.fillingForms,
      contentAccessibility: permissions.contentAccessibility,
      documentAssembly: permissions.documentAssembly,
    },
    hasUserPassword: Boolean(userPassword),
    hasOwnerPassword: Boolean(ownerPassword),
    originalSize: bytes.length,
    resultSize: result.length,
    warning:
      "PDF permission flags are advisory in some readers and are not a substitute for access control. Keep the owner password safe: it cannot be recovered.",
  };
}

function randomToken() {
  const bytes = new Uint8Array(24);
  const cryptoScope = globalThis.crypto;
  if (cryptoScope?.getRandomValues) cryptoScope.getRandomValues(bytes);
  else
    for (let i = 0; i < bytes.length; i++)
      bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Remove supported encryption from a PDF using its authorized password. */
export async function unlockPdf(
  input: Uint8Array | ArrayLike<number>,
  options: { password: string },
) {
  const bytes = input instanceof Uint8Array ? input : Uint8Array.from(input);
  const password = options.password ?? "";
  if (!password)
    throw new PdfEngineError(
      "PASSWORD_REQUIRED",
      "Enter the authorized password. Utilora does not bypass or crack PDF passwords.",
    );
  if (password.length > 128)
    throw new PdfEngineError("INVALID_PASSWORD", "The password is too long.");
  const wasEncrypted = containsEncryptionMarker(bytes);
  const doc = await loadPdfDocument(bytes, { password });
  // Saving a document loaded with a password produces a fresh unencrypted file.
  const result = await serializePdf(doc, { useObjectStreams: true });
  if (containsEncryptionMarker(result))
    throw new PdfEngineError(
      "UNLOCK_FAILED",
      "The document still appears to be encrypted after saving. It may use an unsupported security handler.",
    );
  return {
    bytes: result,
    pageCount: doc.getPageCount(),
    wasProtected: wasEncrypted,
    originalSize: bytes.length,
    resultSize: result.length,
  };
}
