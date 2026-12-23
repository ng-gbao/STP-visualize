import { test, expect } from "@playwright/test";
const routes = [
  "home",
  "learn",
  "learn/broadcast-storm",
  "learn/stp-solution",
  "learn/algorithm",
  "learn/python",
  "learn/ovs",
  "learn/comparison",
  "sandbox",
];
for (let [width, height] of [
  [1920, 1080],
  [1366, 768],
  [390, 844],
])
  test("routes " + width, async ({ page }) => {
    let errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.setViewportSize({ width, height });
    for (let route of routes) {
      await page.goto("/#" + route);
      await page.reload();
      await page
        .locator(
          route === "home"
            ? ".preview"
            : route === "learn"
              ? ".cards"
              : route.endsWith("comparison")
                ? ".metric"
                : ".map [data-id]",
        )
        .first()
        .waitFor();
      await expect(page.locator("body")).toHaveJSProperty("scrollWidth", width);
      await page.screenshot({
        path: "test-results/" + width + "-" + route.replace("/", "-") + ".png",
        fullPage: true,
      });
    }
    expect(errors).toEqual([]);
  });
test("guided playback and recorded samples", async ({ page: p }) => {
  await p.goto("/#learn/broadcast-storm");
  await p.click("#send");
  await expect(p.locator("#stats")).toContainText(/[1-9]\d* duplicates/);
  await p.click("#toggle");
  await p.click("#send");
  await expect(p.locator("#stats")).toContainText("1 received · 0 duplicates");
  await p.goto("/#learn/algorithm");
  for (let i = 0; i < 9; i++) await p.click("#step");
  await expect(p.locator("#lesson")).toContainText("backup path");
  await p.goto("/#learn/python");
  for (let i = 0; i < 6; i++) {
    await p.selectOption("#scenario", { index: i });
    await p.click("#next");
    await expect(p.locator("#summary")).toContainText("loop-free");
  }
  await p.goto("/#learn/ovs");
  await p.locator("#run").waitFor();
  for (let i = 0; i < 3; i++) {
    await p.selectOption("#scenario", { index: i });
    for (let j = 0; j < (i === 2 ? 4 : 3); j++) {
      await p.selectOption("#run", { index: j });
      await p.click("#next");
      await expect(p.locator("#summary")).toContainText("20 probes");
    }
  }
  await expect(p.locator("#trace .mono")).toHaveCount(117);
});
test("edit, recover, exchange and persist", async ({ page: p }) => {
  await p.goto("/#sandbox");
  await p.selectOption("#preset", "Blank");
  await p.click("#load");
  await p.click("#switch");
  await p.click("#addhost");
  await p.click("#connect");
  await p.click("[data-id=s1]");
  await p.click("[data-id=h1]");
  await p.click("#failure");
  await expect(p.locator("#failure")).toHaveText("Restore link");
  await p.click("#failure");
  await p.click("[data-id=s1]");
  await p.fill("#edit input", "4096");
  await p.click("#apply");
  await p.reload();
  await expect(p.locator("#inspect")).toContainText("04096");
  let download = p.waitForEvent("download");
  await p.click("#export");
  let file = await (await download).path();
  await p.click("#clear");
  await p.setInputFiles("#file", file);
  await expect(p.locator(".wire")).toHaveCount(1);
  await p.setInputFiles("#file", {
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(p.locator("#error")).not.toBeEmpty();
  await p.click("#remove");
  await expect(p.locator(".wire")).toHaveCount(0);
});
test("packets move independently of clock refresh", async ({ page: p }) => {
  await p.goto("/#learn/broadcast-storm");
  await p.click("#send");
  let marker = p.locator(".packets g").first();
  await marker.waitFor();
  let start = await marker.boundingBox();
  await p.waitForTimeout(160);
  let end = await marker.boundingBox();
  expect(Math.abs(end.x - start.x) + Math.abs(end.y - start.y)).toBeGreaterThan(
    3,
  );
  await p.click("#play");
  let time = await p.textContent("#time");
  await p.waitForTimeout(250);
  expect(await p.textContent("#time")).toBe(time);
});
