import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const upstream =
  "https://raw.githubusercontent.com/va3jfl/v86-XP/d15d9fa2f2d0782e953d4cdbcdddf0d123fe8b08/Virtual%20Windows%20XP/";
const assets = [
  [
    upstream + "build/libv86.js",
    "public/v86/libv86.js",
    "b440555c37e8a4ceb996e026f339c10fadd6b6c5276dd4f33b32eb740a26153d",
  ],
  [
    upstream + "build/v86.wasm",
    "public/v86/v86.wasm",
    "da43b1392ead91ba4052e9cf9063d9eb2e5a8901e778c1c5755f4fb6cdfbfb97",
  ],
  [
    upstream + "bios/seabios.bin",
    "public/v86/seabios.bin",
    "73e3f359102e3a9982c35fce98eb7cd08f18303ac7f1ba6ebfbe6cdc1c244d98",
  ],
  [
    upstream + "bios/vgabios.bin",
    "public/v86/vgabios.bin",
    "a4bc0d80cc3ca028c73dafa8fee396b8d054ce87ebd8abfbd31b06b437607880",
  ],
  [
    "https://public.wylynko.dev/multiplayer-xp/xp-luna-v1-a84935e6.gzip",
    "public/xp/XP-Luna.gzip",
    "a84935e63e9681edff9c76fe39da42528942003c69c2bf7553ee07c7a13c3ebf",
  ],
] as const;

for (const [url, path, expectedHash] of assets) {
  console.log(`Downloading ${path}…`);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const actualHash = createHash("sha256").update(bytes).digest("hex");
  if (actualHash !== expectedHash)
    throw new Error(`${path}: SHA-256 mismatch; upstream asset changed`);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes);
  console.log(`Verified ${path} (${bytes.byteLength} bytes)`);
}
