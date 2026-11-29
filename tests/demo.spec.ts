import { test, expect } from "./fixture";
import { randomUUID } from "node:crypto";
test("reviewer walkthrough on desktop and phone, failed writes and final-card match", async ({
  page,
}) => {
  const request = page.request;
  const first = await request.get("/feed");
  expect(first.headers()["cache-control"]).toBe("no-store");
  const original = (await first.json()).profiles;
  expect(original).toHaveLength(30);
  for (const p of original)
    expect(Object.keys(p).sort()).toEqual(
      ["age", "bio", "id", "interests", "location", "name", "photos"].sort(),
    );
  for (const body of [
    "",
    "{",
    JSON.stringify({
      profileId: "p2",
      decision: "like",
      requestId: randomUUID(),
      actor: "p1",
    }),
  ]) {
    const r = await request.post("/swipe", { data: body });
    expect(r.status()).toBe(400);
  }
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Anika, 23" })).toBeVisible();
  await page.screenshot({ path: "test-results/desktop.png", fullPage: true });
  await page.getByRole("button", { name: "Next photo" }).click();
  await expect(
    page.getByAltText("An illustrated mountain landscape"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Previous photo" }).click();
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page.getByRole("main")).toBeEmpty();
  await page.getByRole("link", { name: "Discover", exact: true }).click();
  await page.getByRole("button", { name: "Pass", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Dev,/ })).toBeVisible();
  await page.setViewportSize({ width: 360, height: 640 });
  await page.getByRole("button", { name: "Open profile details" }).click();
  await expect(page.getByText("About me")).toBeVisible();
  await page.getByRole("button", { name: "Close profile details" }).click();
  const box = await page
    .getByRole("button", { name: "Like", exact: true })
    .boundingBox();
  expect(box!.y + box!.height).toBeLessThan(583);
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
  const image = await page.locator(".media").boundingBox();
  const x = image!.x + 60,
    y = image!.y + 70;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 22, y + 1, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByRole("heading", { name: /Dev,/ })).toBeVisible();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 160, y + 3, { steps: 10 });
  await page.mouse.up();
  await expect(page.getByRole("heading", { name: /Mira,/ })).toBeVisible();
  expect((await (await request.get("/matches")).json()).matches).toHaveLength(
    0,
  );
  let lostKey = "";
  await page.route(
    "**/swipe",
    async (route) => {
      lostKey = route.request().postDataJSON().requestId;
      const result = await route.fetch();
      expect((await result.json()).createdMatch).toBe(true);
      await route.abort("connectionreset");
    },
    { times: 1 },
  );
  await page.getByRole("button", { name: "Like", exact: true }).click();
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Like", exact: true }),
  ).toBeDisabled();
  let replayDone = false;
  await page.route(
    "**/swipe",
    async (route) => {
      expect(route.request().postDataJSON().requestId).toBe(lostKey);
      await new Promise((r) => setTimeout(r, 150));
      const response = await route.fetch();
      replayDone = true;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await page.route(
    "**/feed",
    async (route) => {
      expect(replayDone).toBe(true);
      await route.continue();
    },
    { times: 1 },
  );
  await page.reload();
  await expect(page.getByRole("dialog")).toContainText("Mira");
  await page.getByRole("link", { name: "View matches" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  // Clear the intervening profiles through the real HTTP service.
  for (const p of (await (await request.get("/feed")).json()).profiles) {
    if (p.id !== "p30")
      expect(
        (
          await request.post("/swipe", {
            data: {
              profileId: p.id,
              decision: "pass",
              requestId: randomUUID(),
            },
          })
        ).ok(),
      ).toBe(true);
  }
  await page.goto("/discover");
  await expect(page.getByRole("heading", { name: /Jay,/ })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("dialog")).toContainText("Jay");
  await page.getByRole("button", { name: "Keep discovering" }).click();
  await expect(
    page.getByRole("heading", { name: "You’re all caught up" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "You’re all caught up" }),
  ).toBeVisible();
  expect((await (await request.get("/matches")).json()).matches).toHaveLength(
    2,
  );
});

test("touch gestures scroll or swipe once, including recovery before the first write", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 360, height: 640 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    await context.addInitScript(() => {
      Object.defineProperty(crypto, "randomUUID", { value: undefined });
    });
    const request = context.request;
    const page = await context.newPage();
    await page.goto("/discover");
    await expect(page.getByRole("heading", { name: /Anika,/ })).toBeVisible();
    const session = await context.newCDPSession(page);
    const area = await page.locator(".media").boundingBox();
    const x = area!.x + 65,
      y = area!.y + 80;
    async function gesture(dx: number, dy: number) {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y }],
      });
      for (let i = 1; i <= 6; i++)
        await session.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: x + (dx * i) / 6, y: y + (dy * i) / 6 }],
        });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    }
    await gesture(3, 65);
    expect((await (await request.get("/feed")).json()).profiles.length).toBe(
      30,
    );
    await page.route("**/swipe", (r) => r.abort("internetdisconnected"), {
      times: 1,
    });
    await gesture(160, 3);
    await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
    expect((await (await request.get("/feed")).json()).profiles.length).toBe(
      30,
    );
    await page.reload();
    await expect(page.getByRole("dialog")).toContainText("Anika");
    expect((await (await request.get("/feed")).json()).profiles.length).toBe(
      29,
    );
  } finally {
    await context.close();
  }
});

test("competing writes retain the first decision and stale cards reconcile", async ({
  page,
}) => {
  const request = page.request;
  await page.goto("/discover");
  await expect(page.getByRole("heading", { name: /Anika,/ })).toBeVisible();
  const write = (decision: string) =>
    request.post("/swipe", {
      data: { profileId: "p1", decision, requestId: randomUUID() },
    });
  const [like, pass] = await Promise.all([write("like"), write("pass")]);
  expect([like.status(), pass.status()].sort()).toEqual([200, 409]);
  await page.getByRole("button", { name: "Pass", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Dev,/ })).toBeVisible();
  expect((await (await request.get("/matches")).json()).matches).toHaveLength(
    like.ok() ? 1 : 0,
  );
});

test("reviewers keep separate decks and can restart independently", async ({ page, request }) => {
  await page.goto("/discover");
  await expect(page.getByRole("heading", { name: /Anika,/ })).toBeVisible();
  await page.getByRole("button", { name: "Like", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("link", { name: "View matches" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(1);

  expect((await (await request.get("/feed")).json()).profiles).toHaveLength(30);
  expect((await (await request.get("/matches")).json()).matches).toHaveLength(0);
  await request.post("/swipe", { data: { profileId: "p3", decision: "like", requestId: randomUUID() } });

  await page.reload();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Restart my demo" }).click();
  await expect(page.getByRole("heading", { name: /Anika,/ })).toBeVisible();
  expect((await (await page.request.get("/feed")).json()).profiles).toHaveLength(30);
  expect((await (await page.request.get("/matches")).json()).matches).toHaveLength(0);
  expect((await (await request.get("/feed")).json()).profiles).toHaveLength(29);
  expect((await (await request.get("/matches")).json()).matches[0].profile.id).toBe("p3");
});
