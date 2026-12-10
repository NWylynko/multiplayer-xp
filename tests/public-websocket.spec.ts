import { test, expect } from "@playwright/test";

test("public page never dials localhost after live-reload connection failure", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const observedWindow = window as typeof window & {
      localSocketAttempts: string[];
    };
    observedWindow.localSocketAttempts = [];
    window.WebSocket = new Proxy(window.WebSocket, {
      construct(Target, args) {
        const url = new URL(String(args[0]), location.href);
        if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
          observedWindow.localSocketAttempts.push(
            `${url.protocol}//${url.host}${url.pathname}`,
          );
        return Reflect.construct(Target, args);
      },
    });
  });
  await page.routeWebSocket(
    /^wss:\/\/multiplayer-xp\.wylynko\.dev(?::443)?\/\?/,
    (socket) => socket.close(),
  );
  await page.goto("https://multiplayer-xp.wylynko.dev/", {
    waitUntil: "domcontentloaded",
  });
  await expect(page.getByText("Connected", { exact: true })).toBeVisible();
  const localAttempts = await page.evaluate(
    () =>
      (window as typeof window & { localSocketAttempts: string[] })
        .localSocketAttempts,
  );
  expect(localAttempts).toEqual([]);
});
