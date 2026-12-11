import { test, expect } from "@playwright/test";

test("the startup snapshot renders Windows XP's blue Luna theme and green Start button", async ({
  page,
}) => {
  // Use the product's real emulator and snapshot without joining the live shared VM.
  await page.route("**/__xp_theme_test", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><div id="screen"><div style="white-space:pre;font:14px monospace;line-height:14px"></div><canvas style="display:none"></canvas></div><script src="/v86/libv86.js"></script>',
    }),
  );
  await page.goto("/__xp_theme_test");
  await page.evaluate(async () => {
    const modulePath = "/xp/emulator.ts";
    const { bootXp, loadXpSnapshot } = await import(modulePath);
    const guest = await bootXp(
      document.querySelector("#screen"),
      await loadXpSnapshot(),
    );
    await guest.stop();
    const checkpoint = await guest.save_state();
    await guest.restore_state(checkpoint);
    await guest.run();
  });
  await expect
    .poll(
      () =>
        page.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
          const context = canvas.getContext("2d")!;
          const [r, g, b] = context.getImageData(
            5,
            canvas.height - 25,
            1,
            1,
          ).data;
          return g! > r! * 1.3 && g! > b! * 1.3;
        }),
      { message: "The real guest OS should render Luna's green Start button" },
    )
    .toBe(true);
  await expect
    .poll(
      () =>
        page.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
          const context = canvas.getContext("2d")!;
          const [r, g, b] = context.getImageData(
            canvas.width / 2,
            canvas.height - 10,
            1,
            1,
          ).data;
          return b! > r! * 1.3 && b! > g! * 1.3;
        }),
      { message: "The real guest OS should render Luna's blue taskbar" },
    )
    .toBe(true);
  await page.screenshot({
    path: test.info().outputPath("windows-xp-luna.png"),
  });
});
