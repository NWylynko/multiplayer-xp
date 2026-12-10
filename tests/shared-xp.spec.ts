import { test, expect } from "@playwright/test";

test("two browsers share a running XP machine, input, and a saved checkpoint", async ({
  browser,
}) => {
  const hostContext = await browser.newContext();
  const guestContext = await browser.newContext();
  const host = await hostContext.newPage();
  const guest = await guestContext.newPage();
  try {
    await host.goto("/", { waitUntil: "domcontentloaded" });
    await expect(host.getByText("Connected", { exact: true })).toBeVisible();
    await host
      .getByRole("button", { name: "Host Windows XP", exact: true })
      .click();
    await expect(host.getByTestId("vm-status")).toHaveText(
      "Windows XP running",
      { timeout: 90_000 },
    );
    await host.screenshot({
      path: test.info().outputPath("xp-host.png"),
      fullPage: true,
    });
    await guest.goto("/?room=ignored", { waitUntil: "domcontentloaded" });
    await expect(guest).toHaveURL("http://127.0.0.1:5173/");
    await expect(guest.getByTestId("vm-status")).toHaveText(
      "Watching shared Windows XP",
      { timeout: 30_000 },
    );
    await expect(guest.locator("video")).toHaveJSProperty("readyState", 4);
    await expect
      .poll(() =>
        guest
          .locator("video")
          .evaluate((video: HTMLVideoElement) => video.videoWidth),
      )
      .toBeGreaterThanOrEqual(800);
    await guest
      .getByRole("button", { name: "Open Start menu", exact: true })
      .click();
    await expect(host.getByTestId("last-input")).toHaveText(
      "Remote: Start menu",
    );
    await guest.screenshot({
      path: test.info().outputPath("xp-guest.png"),
      fullPage: true,
    });
    await host
      .getByRole("button", { name: "Save checkpoint", exact: true })
      .click();
    await expect(host.getByTestId("checkpoint-status")).toHaveText(
      "Checkpoint saved to Supabase",
      { timeout: 90_000 },
    );
    await host
      .getByRole("button", { name: "Leave session", exact: true })
      .click();
    await expect(guest.getByTestId("vm-status")).toHaveText(
      "Host disconnected. Restore a checkpoint to continue.",
    );
    await guest
      .getByRole("button", { name: "Restore checkpoint", exact: true })
      .click();
    await expect(guest.getByTestId("vm-status")).toHaveText(
      "Windows XP running",
      { timeout: 90_000 },
    );
    await expect(guest.getByTestId("checkpoint-status")).toHaveText(
      "Checkpoint restored",
    );
  } finally {
    await guestContext.close();
    await hostContext.close();
  }
});
