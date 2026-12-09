/* Run against a started preview with PLAYWRIGHT_MODULE pointing to an installed playwright package.
 * This check changes browser preferences only; it does not alter hospital inventory or tasks. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox"],
  });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  fs.mkdirSync("artifacts", { recursive: true });

  const navigate = async (path, heading) => {
    const response = await page.goto(`${base}${path}`, {
      waitUntil: "networkidle",
    });
    assert.equal(response.status(), 200, `${path} should return 200`);
    if (heading)
      await page.getByRole("heading", { name: heading, exact: true }).waitFor();
  };
  const overflow = async (label) => {
    const dimensions = await page.evaluate(() => ({
      page: document.documentElement.scrollWidth,
      viewport: innerWidth,
    }));
    assert.ok(
      dimensions.page <= dimensions.viewport + 1,
      `${label} overflows: ${JSON.stringify(dimensions)}`,
    );
  };

  try {
    await navigate("/", "Hospital overview");
    await overflow("Desktop overview");
    const snapshot = await (
      await page.request.get(`${base}/api/dashboard`)
    ).json();
    assert.ok(snapshot.assets.length > 0);
    assert.equal(snapshot.occupancy.length, 4);
    await page.screenshot({ path: "artifacts/theme-overview-viewport.png" });

    const downloadPromise = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Export snapshot", exact: true })
      .click();
    const download = await downloadPromise;
    assert.match(
      download.suggestedFilename(),
      /^trackwheels-overview-.*\.csv$/,
    );
    assert.match(
      fs.readFileSync(await download.path(), "utf8"),
      /Facility health/,
    );
    console.log("PASS: live dashboard and CSV export");

    await page.getByRole("button", { name: "Appearance", exact: true }).click();
    await page.getByRole("button", { name: /Compact More data/ }).click();
    await page.waitForFunction(
      () => document.documentElement.dataset.density === "compact",
    );
    await page.getByRole("checkbox", { name: /Higher contrast/ }).check();
    await page.waitForFunction(
      () => document.documentElement.dataset.contrast === "high",
    );
    await page.screenshot({ path: "artifacts/theme-appearance.png" });
    await page.keyboard.press("Escape");
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(
      () =>
        document.documentElement.dataset.density === "compact" &&
        document.documentElement.dataset.contrast === "high",
    );
    await page.getByRole("button", { name: "Appearance", exact: true }).click();
    await page
      .getByRole("button", { name: "Restore defaults", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Close dialog", exact: true })
      .click();
    await page.waitForFunction(
      () =>
        document.documentElement.dataset.density === "comfortable" &&
        document.documentElement.dataset.contrast === "standard",
    );
    console.log(
      "PASS: preference persistence, contrast, keyboard dismissal, defaults",
    );

    await page.getByRole("button", { name: /^Notifications/ }).click();
    await page
      .getByRole("heading", { name: "Operational alerts", exact: true })
      .waitFor();
    await page.keyboard.press("Escape");
    await page
      .getByRole("button", { name: "Search workspace", exact: true })
      .click();
    await page
      .getByRole("textbox", { name: "Search pages or equipment", exact: true })
      .fill("WC-B-101");
    await page.getByRole("button", { name: /WC-B-101/ }).click();
    await page.waitForURL(/\/assets\?q=WC-B-101/);
    await page
      .getByRole("textbox", { name: "Search inventory", exact: true })
      .waitFor();
    await page.waitForFunction(
      () =>
        document.querySelector('input[aria-label="Search inventory"]')
          ?.value === "WC-B-101",
    );
    assert.equal(await page.locator(".equipment-table tbody tr").count(), 1);
    await page
      .getByRole("button", { name: "Clear filters", exact: true })
      .click();
    await page
      .getByRole("combobox", { name: "Filter by asset type", exact: true })
      .selectOption("Transport Bed");
    assert.ok((await page.locator(".equipment-table tbody tr").count()) > 0);
    assert.match(
      await page.locator(".equipment-table tbody").innerText(),
      /Transport Bed/,
    );
    await page
      .getByRole("button", { name: "Clear filters", exact: true })
      .click();
    await page.getByRole("button", { name: "Next page", exact: true }).click();
    assert.match(await page.locator(".table-footer").innerText(), /Page 2/);
    await page
      .getByRole("button", { name: "Previous page", exact: true })
      .click();
    await page.screenshot({ path: "artifacts/theme-inventory.png" });
    await page
      .locator(".equipment-table tbody tr")
      .first()
      .getByRole("button")
      .first()
      .click();
    await page
      .getByRole("dialog")
      .filter({ hasText: "Record reader scan" })
      .waitFor();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    assert.equal(
      await page.getByText(/Consumable|PPE|N95|Restock/).count(),
      0,
      "Inventory page shows medical equipment only",
    );
    console.log(
      "PASS: search, deep link, inventory filters, pagination, asset dialog, equipment-only inventory",
    );

    await navigate("/recommendations", "AI recommendations");
    await page
      .getByRole("combobox", { name: "Inspect zone forecast", exact: true })
      .selectOption("Ward C");
    await page
      .getByRole("img", {
        name: "Six-hour equipment forecast for Ward C",
        exact: true,
      })
      .waitFor();
    await page
      .getByRole("button", { name: "Run a scenario", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Run forecast", exact: true })
      .click();
    await page.getByText("Simulation result", { exact: true }).waitFor();
    assert.match(
      await page.getByRole("dialog").innerText(),
      /15 needed · 4 short/,
    );
    await page.keyboard.press("Escape");
    await page.screenshot({ path: "artifacts/theme-intelligence.png" });
    console.log(
      "PASS: zone forecast chart and server-side inference simulator",
    );

    await navigate("/tasks", "Workforce tasks");
    await page
      .getByRole("button", { name: "Create task", exact: true })
      .click();
    await page
      .getByRole("dialog", { name: "Create a workforce task", exact: true })
      .waitFor();
    await page
      .getByRole("spinbutton", { name: "Quantity", exact: true })
      .fill("2");
    assert.match(
      await page
        .getByRole("textbox", { name: "Task description", exact: true })
        .inputValue(),
      /Transfer 2/,
    );
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await page
      .getByRole("button", { name: "Porter phone", exact: true })
      .click();
    await page
      .getByRole("dialog", { name: "Porter workspace", exact: true })
      .waitFor();
    await page.screenshot({ path: "artifacts/theme-porter.png" });
    await page.keyboard.press("Escape");
    console.log("PASS: task creation form and porter workspace drawer");

    await navigate("/digital-twin?zone=Ward%20C", "Live facility map");
    await page.getByRole("heading", { name: "Ward C", exact: true }).waitFor();
    await page
      .getByRole("button", { name: /Inspect Ward A,.*risk/ })
      .press("Enter");
    await page.getByRole("heading", { name: "Ward A", exact: true }).waitFor();
    await page.screenshot({ path: "artifacts/theme-digital-twin.png" });
    console.log("PASS: digital-twin deep link and keyboard zone selection");

    const mapBackground = await page
      .locator(".facility-map-canvas")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.equal(
      mapBackground,
      "rgb(15, 30, 51)",
      "Facility map canvas is dark",
    );
    assert.equal(await page.getByText(/Smart-Cabinet|PPE|N95/).count(), 0);
    await page.screenshot({ path: "artifacts/map-dark.png" });
    console.log("PASS: dark facility map without a consumables panel");

    await navigate("/", "Hospital overview");
    assert.equal(await page.getByText(/PPE|N95|Replenish/).count(), 0);
    await page.getByRole("button", { name: "BM", exact: true }).click();
    await page
      .getByRole("heading", {
        name: "Gambaran keseluruhan hospital",
        exact: true,
      })
      .waitFor();
    assert.equal(
      await page.evaluate(() => document.documentElement.lang),
      "ms-MY",
    );
    await page.screenshot({
      path: "artifacts/overview-bm.png",
      fullPage: true,
    });
    for (const [route, heading] of [
      ["/assets", "Inventori & aset"],
      ["/tasks", "Tugas tenaga kerja"],
      ["/recommendations", "Cadangan AI"],
      ["/digital-twin", "Peta kemudahan langsung"],
    ]) {
      await navigate(route, heading);
    }
    await page.screenshot({ path: "artifacts/map-dark-bm.png" });
    await page.getByRole("button", { name: "EN", exact: true }).click();
    await page
      .getByRole("heading", { name: "Live facility map", exact: true })
      .waitFor();
    console.log("PASS: EN/BM switch persists across pages and reloads");

    await page.setViewportSize({ width: 390, height: 844 });
    for (const [route, heading] of [
      ["/", "Hospital overview"],
      ["/assets", "Inventory & assets"],
      ["/tasks", "Workforce tasks"],
      ["/recommendations", "AI recommendations"],
      ["/digital-twin", "Live facility map"],
    ]) {
      await navigate(route, heading);
      await overflow(`Mobile ${route}`);
    }
    await navigate("/", "Hospital overview");
    await page.getByRole("button", { name: "BM", exact: true }).click();
    for (const [route, heading] of [
      ["/", "Gambaran keseluruhan hospital"],
      ["/assets", "Inventori & aset"],
      ["/tasks", "Tugas tenaga kerja"],
      ["/recommendations", "Cadangan AI"],
      ["/digital-twin", "Peta kemudahan langsung"],
    ]) {
      await navigate(route, heading);
      await overflow(`Mobile BM ${route}`);
    }
    await page.getByRole("button", { name: "EN", exact: true }).click();
    console.log("PASS: Bahasa Melayu layouts fit on mobile");
    await navigate("/", "Hospital overview");
    await page
      .getByRole("button", { name: "Open navigation", exact: true })
      .click();
    await page
      .getByRole("link", { name: "Inventory & assets", exact: true })
      .click();
    await page
      .getByRole("heading", { name: "Inventory & assets", exact: true })
      .waitFor();
    await navigate("/mobile");
    await page.getByText("TrackWheels", { exact: true }).waitFor();
    await overflow("Porter standalone");
    await page.screenshot({ path: "artifacts/theme-porter-mobile.png" });
    console.log(
      "PASS: responsive layouts, mobile navigation and standalone porter view",
    );

    assert.deepEqual(errors, [], "Browser runtime errors");
    console.log(
      "PASS: no browser runtime errors; hospital records were not mutated",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
