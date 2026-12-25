#!/usr/bin/env node
/**
 * Independently decode generated QR PNGs with OpenCV's QRCodeDetector.
 * OpenCV is a system tool used only for verification; it is not bundled.
 * Usage: node --experimental-strip-types scripts/verify-qr-codes.mjs
 */
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { renderQr } from "../packages/text-engine/generator/index.ts";

const payloads = [
  "https://utilora.com/generators",
  "WIFI:T:WPA;S:Utilora Guest;P:change-me-123;;",
  "Hello from Utilora Phase 9",
  "geo:40.712800,-74.006000?q=40.712800,-74.006000(Harbor%20City)",
  "BEGIN:VCARD\nVERSION:3.0\nFN:Avery Okafor\nORG:Utilora\nEND:VCARD",
];
const directory = await mkdtemp(join(tmpdir(), "utilora-qr-"));
try {
  const files = [];
  for (const [index, payload] of payloads.entries()) {
    const qr = await renderQr(payload, {
      size: 512,
      margin: 4,
      errorCorrection: "M",
    });
    const file = join(directory, `qr-${index}.png`);
    await writeFile(file, Buffer.from(qr.pngBase64, "base64"));
    files.push({ file, payload });
  }
  const script = `
import sys, cv2
detector = cv2.QRCodeDetector()
failed = 0
for path, expected in zip(sys.argv[1::2], sys.argv[2::2]):
    image = cv2.imread(path)
    value, _, _ = detector.detectAndDecode(image)
    if value != expected:
        failed += 1
        print(f"MISMATCH {path}: expected {expected!r}, decoded {value!r}")
    else:
        print(f"DECODED {path}: {value[:40]!r}")
sys.exit(1 if failed else 0)
`;
  const result = spawnSync(
    "python3",
    ["-c", script, ...files.flatMap((entry) => [entry.file, entry.payload])],
    { encoding: "utf8" },
  );
  process.stdout.write(result.stdout ?? "");
  process.stderr.write(result.stderr ?? "");
  if (result.status !== 0) {
    console.error("QR decoding verification failed.");
    process.exitCode = 1;
  } else {
    console.log(`QR decoding verified for ${files.length} codes with OpenCV.`);
  }
} finally {
  await rm(directory, { recursive: true, force: true });
}
