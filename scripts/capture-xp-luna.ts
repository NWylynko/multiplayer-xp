import { chromium } from "@playwright/test";
import { createHash } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import type { XpEmulator } from "../web/xp/emulator.ts";

const [isoPath, snapshotPath] = process.argv.slice(2);
if (!isoPath || !snapshotPath)
  throw new Error(
    "Usage: node scripts/capture-xp-luna.ts <built.iso> <snapshot.gzip>",
  );

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  await page.route("**/__xp_capture", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><body style="margin:0"><div id="screen"><div style="white-space:pre;font:14px monospace;line-height:14px"></div><canvas style="display:none"></canvas></div><script src="/v86/libv86.js"></script></body>',
    }),
  );
  await page.route("**/__xp_capture.iso", (route) =>
    route.fulfill({
      path: resolve(isoPath),
      contentType: "application/octet-stream",
    }),
  );
  await page.goto("http://127.0.0.1:5173/__xp_capture");
  await page.evaluate(async () => {
    const response = await fetch("/__xp_capture.iso");
    const media = await response.arrayBuffer();
    const GuestConstructor = (
      window as unknown as {
        V86: new (options: Record<string, unknown>) => XpEmulator;
      }
    ).V86;
    const guest = new GuestConstructor({
      wasm_path: "/v86/v86.wasm",
      memory_size: 512 * 1024 * 1024,
      vga_memory_size: 32 * 1024 * 1024,
      screen_container: document.querySelector("#screen"),
      cdrom: { buffer: media },
      boot_order: 0x123,
      bios: { url: "/v86/seabios.bin" },
      vga_bios: { url: "/v86/vgabios.bin" },
      acpi: false,
      autostart: false,
      network_relay_url: null,
      disable_speaker: true,
    });
    (window as typeof window & { captureVm: XpEmulator }).captureVm = guest;
    await new Promise<void>((resolve) =>
      guest.add_listener("emulator-loaded", () => resolve()),
    );
    await guest.run();
  });
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector("canvas")!;
      if (canvas.width !== 800 || canvas.height !== 600) return false;
      const context = canvas.getContext("2d")!;
      const start = context.getImageData(5, 575, 1, 1).data;
      const taskbar = context.getImageData(400, 590, 1, 1).data;
      return (
        start[1]! > start[0]! * 1.3 &&
        start[1]! > start[2]! * 1.3 &&
        taskbar[2]! > taskbar[0]! * 1.3 &&
        taskbar[2]! > taskbar[1]! * 1.3
      );
    },
    undefined,
    { timeout: 180_000 },
  );
  const downloadPromise = page.waitForEvent("download");
  await page.evaluate(async () => {
    const guest = (window as typeof window & { captureVm: XpEmulator })
      .captureVm;
    await guest.stop();
    const state = await guest.save_state();
    const compressed = await new Response(
      new Blob([state]).stream().pipeThrough(new CompressionStream("gzip")),
    ).blob();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(compressed);
    link.download = "XP-Luna.gzip";
    link.click();
  });
  const download = await downloadPromise;
  await mkdir(dirname(resolve(snapshotPath)), { recursive: true });
  await download.saveAs(snapshotPath);
  const bytes = await readFile(snapshotPath);
  console.log(
    JSON.stringify(
      {
        snapshot: resolve(snapshotPath),
        bytes: bytes.byteLength,
        sha256: createHash("sha256").update(bytes).digest("hex"),
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
