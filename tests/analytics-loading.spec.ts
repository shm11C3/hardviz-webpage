import { expect, type Page, test } from "@playwright/test";

// gtag.js is never fetched in tests: hits would reach the production property.
async function blockGoogle(page: Page) {
  const requested: string[] = [];
  await page.route(/googletagmanager\.com|google-analytics\.com/, (route) => {
    requested.push(route.request().url());
    return route.abort();
  });
  return requested;
}

async function setConsent(page: Page, value: "granted" | "denied") {
  await page.addInitScript((consent) => {
    localStorage.setItem("analytics-consent", consent);
  }, value);
}

test("nothing analytics-related loads without consent", async ({ page }) => {
  const requested = await blockGoogle(page);
  await setConsent(page, "denied");
  await page.goto("/");
  await page.waitForLoadState("load");

  expect(
    await page.evaluate(() => ({
      loaded: (window as { __analyticsLoaded?: boolean }).__analyticsLoaded,
      gtag: typeof (window as { gtag?: unknown }).gtag,
      scripts: document.querySelectorAll(
        'script[src*="googletagmanager"], script[type="text/partytown"]',
      ).length,
    })),
  ).toEqual({ loaded: undefined, gtag: "undefined", scripts: 0 });
  expect(requested).toEqual([]);
});

test("with consent, gtag queues events at once and gtag.js loads after the page", async ({
  page,
}) => {
  const requested = await blockGoogle(page);
  await setConsent(page, "granted");
  await page.goto("/");

  // The queue exists before gtag.js arrives, so early events are kept.
  const queued = await page.evaluate(() => {
    const w = window as typeof window & {
      dataLayer: IArguments[];
      gtag: (...args: unknown[]) => void;
    };
    return {
      gtag: typeof w.gtag,
      commands: w.dataLayer.map((entry) => Array.from(entry)[0]),
    };
  });
  expect(queued.gtag).toBe("function");
  expect(queued.commands).toEqual(expect.arrayContaining(["js", "config"]));

  await expect(
    page.locator('script[src^="https://www.googletagmanager.com/gtag/js"]'),
  ).toHaveCount(1);
  await expect(page.locator('script[type="text/partytown"]')).toHaveCount(0);
  await expect.poll(() => requested.length).toBeGreaterThan(0);
});

test("accepting the banner loads gtag.js right away", async ({ page }) => {
  await blockGoogle(page);
  await page.addInitScript(() => localStorage.removeItem("analytics-consent"));
  await page.goto("/");
  await page.locator("#consent-accept").click();

  await expect(
    page.locator('script[src^="https://www.googletagmanager.com/gtag/js"]'),
  ).toHaveCount(1);
  expect(
    await page.evaluate(() => localStorage.getItem("analytics-consent")),
  ).toBe("granted");
});
