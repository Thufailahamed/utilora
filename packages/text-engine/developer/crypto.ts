/** Group D: cryptography and security capabilities using WebCrypto and Noble. */
import { ok, optionalString, requireString } from "./core.ts";
import { DEMO_KEYS } from "./demo-keys.ts";
import type { DeveloperInput, DeveloperOutput } from "./types.ts";

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const bs = (value: Uint8Array): BufferSource =>
  value as unknown as BufferSource;

function hex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
function toBase64(bytes: Uint8Array | ArrayBuffer): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  for (let index = 0; index < view.length; index += 0x8000)
    binary += String.fromCharCode(...view.subarray(index, index + 0x8000));
  return btoa(binary);
}
function fromBase64(text: string): Uint8Array {
  const clean = text.replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean))
    throw new Error("Input is not valid Base64.");
  return Uint8Array.from(atob(clean), (character) => character.charCodeAt(0));
}
function pem(label: string, data: ArrayBuffer): string {
  const body = toBase64(data).replace(/.{64}/g, "$&\n").trim();
  return `-----BEGIN ${label}-----\n${body}\n-----END ${label}-----`;
}
function unpem(text: string): Uint8Array {
  if (!/-----BEGIN [A-Z ]+-----[\s\S]+-----END [A-Z ]+-----/.test(text.trim()))
    throw new Error("Expected PEM key material.");
  return fromBase64(text.replace(/-----[^-]+-----/g, "").replace(/\s+/g, ""));
}

async function digest(
  algorithm: string,
  bytes: Uint8Array,
): Promise<Uint8Array> {
  switch (algorithm.toLowerCase()) {
    case "md5": {
      const { md5 } = await import("@noble/hashes/legacy.js");
      return md5(bytes);
    }
    case "sha1": {
      const { sha1 } = await import("@noble/hashes/legacy.js");
      return sha1(bytes);
    }
    case "sha256": {
      const { sha256 } = await import("@noble/hashes/sha2.js");
      return sha256(bytes);
    }
    case "sha384": {
      const { sha384 } = await import("@noble/hashes/sha2.js");
      return sha384(bytes);
    }
    case "sha512": {
      const { sha512 } = await import("@noble/hashes/sha2.js");
      return sha512(bytes);
    }
    case "sha3": {
      const { sha3_256 } = await import("@noble/hashes/sha3.js");
      return sha3_256(bytes);
    }
    case "blake2": {
      const { blake2b } = await import("@noble/hashes/blake2.js");
      return blake2b(bytes, { dkLen: 32 });
    }
    default:
      throw new Error("Unsupported hash algorithm.");
  }
}

async function hashCapability(
  input: DeveloperInput,
  algorithm: string,
): Promise<DeveloperOutput> {
  const text = requireString(input, "input", "Input");
  const bytes = await digest(algorithm, encoder.encode(text));
  const warnings = ["md5", "sha1"].includes(algorithm)
    ? [
        `${algorithm.toUpperCase()} is unsuitable for modern security-sensitive use. Prefer SHA-256 or stronger.`,
      ]
    : [];
  return ok(
    hex(bytes),
    "hex",
    {
      algorithm: algorithm.toUpperCase(),
      bytes: bytes.length,
      inputBytes: encoder.encode(text).length,
    },
    { warnings },
  );
}

export const md5Hash = (input: DeveloperInput) => hashCapability(input, "md5");
export const sha1Hash = (input: DeveloperInput) =>
  hashCapability(input, "sha1");
export const sha256Hash = (input: DeveloperInput) =>
  hashCapability(input, "sha256");
export const sha384Hash = (input: DeveloperInput) =>
  hashCapability(input, "sha384");
export const sha512Hash = (input: DeveloperInput) =>
  hashCapability(input, "sha512");
export const sha3Hash = (input: DeveloperInput) =>
  hashCapability(input, "sha3");
export const blake2Hash = (input: DeveloperInput) =>
  hashCapability(input, "blake2");

export async function hmacGenerate(
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  const text = requireString(input, "input", "Message");
  const key = requireString(input, "key", "HMAC key", 10_000);
  const algorithm = optionalString(input, "algorithm", "sha256").toLowerCase();
  const { hmac } = await import("@noble/hashes/hmac.js");
  let hash;
  if (algorithm === "sha256")
    hash = (await import("@noble/hashes/sha2.js")).sha256;
  else if (algorithm === "sha512")
    hash = (await import("@noble/hashes/sha2.js")).sha512;
  else if (algorithm === "sha1")
    hash = (await import("@noble/hashes/legacy.js")).sha1;
  else throw new Error("HMAC algorithm must be sha1, sha256 or sha512.");
  const output = hex(hmac(hash, encoder.encode(key), encoder.encode(text)));
  return ok(
    output,
    "hex",
    { algorithm: `HMAC-${algorithm.toUpperCase()}` },
    {
      assumptions: [
        "The key is treated as UTF-8 text. For a binary key, use a hex or Base64 representation deliberately.",
      ],
    },
  );
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array,
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: bs(salt), iterations: 210_000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function aesCrypt(
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  const mode = optionalString(input, "mode", "encrypt");
  if (mode !== "encrypt" && mode !== "decrypt")
    throw new Error("AES mode must be encrypt or decrypt.");
  const passphrase = requireString(input, "passphrase", "Passphrase", 10_000);
  if (passphrase.length < 8)
    throw new Error("Use a passphrase of at least 8 characters.");
  const text = requireString(input, "input", "Input");
  if (mode === "encrypt") {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveAesKey(passphrase, salt);
    const ciphertext = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: bs(iv) },
      key,
      bs(encoder.encode(text)),
    );
    const output = `v1.${toBase64(salt)}.${toBase64(iv)}.${toBase64(ciphertext)}`;
    return ok(
      output,
      "text",
      {
        algorithm: "AES-256-GCM",
        kdf: "PBKDF2-SHA-256",
        iterations: 210_000,
      },
      {
        warnings: [
          "The passphrase is not recoverable. Store it and the complete ciphertext safely.",
        ],
      },
    );
  }
  const parts = text.trim().split(".");
  if (parts.length !== 4 || parts[0] !== "v1")
    throw new Error("Expected a v1 AES-GCM payload produced by this tool.");
  const salt = fromBase64(parts[1]!);
  const iv = fromBase64(parts[2]!);
  const ciphertext = fromBase64(parts[3]!);
  const key = await deriveAesKey(passphrase, salt);
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bs(iv) },
    key,
    bs(ciphertext),
  );
  return ok(decoder.decode(plaintext), "text", { algorithm: "AES-256-GCM" });
}

export async function rsaKeyPair(
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  const bits = Number(input.bits ?? 2048);
  if (![2048, 3072, 4096].includes(bits))
    throw new Error("RSA modulus length must be 2048, 3072 or 4096 bits.");
  const pair = await crypto.subtle.generateKey(
    {
      name: "RSA-OAEP",
      modulusLength: bits,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["encrypt", "decrypt"],
  );
  const publicKey = pem(
    "PUBLIC KEY",
    await crypto.subtle.exportKey("spki", pair.publicKey),
  );
  const privateKey = pem(
    "PRIVATE KEY",
    await crypto.subtle.exportKey("pkcs8", pair.privateKey),
  );
  return ok(
    `${publicKey}\n\n${privateKey}`,
    "pem",
    {
      algorithm: "RSA-OAEP-256",
      bits,
    },
    {
      warnings: [
        "The private key is shown once in this result. It is not saved. Copy it only to a secure location.",
      ],
    },
  );
}

function keyMaterial(value: string, demo: string): string {
  return value === "demo" ? demo : value;
}

export async function rsaCrypt(
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  const mode = optionalString(input, "mode", "encrypt");
  const text = requireString(input, "input", "Input");
  if (mode === "encrypt") {
    const key = await crypto.subtle.importKey(
      "spki",
      bs(
        unpem(
          keyMaterial(
            requireString(input, "key", "Public key"),
            DEMO_KEYS.rsaPublic,
          ),
        ),
      ),
      { name: "RSA-OAEP", hash: "SHA-256" },
      false,
      ["encrypt"],
    );
    const ciphertext = await crypto.subtle.encrypt(
      { name: "RSA-OAEP" },
      key,
      bs(encoder.encode(text)),
    );
    return ok(toBase64(ciphertext), "base64", { algorithm: "RSA-OAEP-256" });
  }
  if (mode !== "decrypt")
    throw new Error("RSA mode must be encrypt or decrypt.");
  const key = await crypto.subtle.importKey(
    "pkcs8",
    bs(
      unpem(
        keyMaterial(
          requireString(input, "key", "Private key"),
          DEMO_KEYS.rsaPrivate,
        ),
      ),
    ),
    { name: "RSA-OAEP", hash: "SHA-256" },
    false,
    ["decrypt"],
  );
  const plaintext = await crypto.subtle.decrypt(
    { name: "RSA-OAEP" },
    key,
    bs(fromBase64(text)),
  );
  return ok(decoder.decode(plaintext), "text", { algorithm: "RSA-OAEP-256" });
}

export async function signData(
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  const text = requireString(input, "input", "Input");
  const privateKey = keyMaterial(
    requireString(input, "key", "EC private key"),
    DEMO_KEYS.ecPrivate,
  );
  const key = await crypto.subtle.importKey(
    "pkcs8",
    bs(unpem(privateKey)),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    bs(encoder.encode(text)),
  );
  return ok(toBase64(signature), "base64", { algorithm: "ECDSA-P256-SHA256" });
}

export async function verifySignature(
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  const text = requireString(input, "input", "Input");
  const publicKey = keyMaterial(
    requireString(input, "key", "EC public key"),
    DEMO_KEYS.ecPublic,
  );
  const signature = fromBase64(requireString(input, "signature", "Signature"));
  const key = await crypto.subtle.importKey(
    "spki",
    bs(unpem(publicKey)),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"],
  );
  const valid = await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    bs(signature),
    bs(encoder.encode(text)),
  );
  return ok(
    valid ? "Signature valid." : "Signature invalid.",
    "text",
    { valid },
    {
      warnings: valid
        ? []
        : [
            "The message or signature was changed, or the wrong public key was used.",
          ],
    },
  );
}

export function secureToken(input: DeveloperInput): DeveloperOutput {
  const length = Number(input.length ?? 32);
  if (!Number.isInteger(length) || length < 16 || length > 256)
    throw new Error("Token byte length must be an integer from 16 to 256.");
  const format = optionalString(input, "format", "base64url");
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let output: string;
  if (format === "hex") output = hex(bytes);
  else if (format === "base64") output = toBase64(bytes);
  else if (format === "base64url")
    output = toBase64(bytes)
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  else throw new Error("Token format must be hex, base64 or base64url.");
  return ok(
    output,
    format,
    { bytes: length, entropyBits: length * 8 },
    {
      warnings: ["This value is a secret. It is not saved automatically."],
    },
  );
}

export function fileIntegrity(input: DeveloperInput): DeveloperOutput {
  const expected = requireString(input, "expected", "Expected checksum")
    .trim()
    .toLowerCase();
  const actual = requireString(input, "actual", "Actual checksum")
    .trim()
    .toLowerCase();
  const match = expected === actual;
  return ok(
    match ? "Checksum matches." : "Checksum does not match.",
    "text",
    {
      match,
      expected,
      actual,
    },
    {
      warnings: match
        ? []
        : [
            "The file or the expected checksum changed. Do not trust the file until this is resolved.",
          ],
    },
  );
}
