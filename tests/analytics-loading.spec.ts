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

// Holds requestIdleCallback callbacks so a test decides when "idle" happens,
// and records the document state each was scheduled in.
async function holdIdleCallbacks(page: Page) {
  await page.addInitScript(() => {
    const held = window as typeof window & {
      __idle: { readyState: DocumentReadyState; run: () => void }[];
    };
    held.__idle = [];
    window.requestIdleCallback = ((callback: IdleRequestCallback) => {
      held.__idle.push({
        readyState: document.readyState,
        run: () => callback({ didTimeout: false, timeRemaining: () => 50 }),
      });
      return held.__idle.length;
    }) as typeof window.requestIdleCallback;
  });
}

const idleStates = (page: Page) =>
  page.evaluate(() =>
    (window as typeof window & { __idle: { readyState: string }[] }).__idle.map(
      (entry) => entry.readyState,
    ),
  );

const gtagScripts = (page: Page) =>
  page.locator('script[src^="https://www.googletagmanager.com/gtag/js"]');

test("with consent, gtag queues events at once and gtag.js waits for idle after load", async ({
  page,
}) => {
  const requested = await blockGoogle(page);
  await holdIdleCallbacks(page);
  await setConsent(page, "granted");
  await page.goto("/");
  await page.waitForLoadState("load");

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

  // Scheduled once, after the page finished loading, and not yet inserted.
  await expect.poll(() => idleStates(page)).toEqual(["complete"]);
  await expect(gtagScripts(page)).toHaveCount(0);
  expect(requested).toEqual([]);

  await page.evaluate(() =>
    (window as typeof window & { __idle: { run: () => void }[] }).__idle
      .shift()
      ?.run(),
  );
  await expect(gtagScripts(page)).toHaveCount(1);
  await expect(page.locator('script[type="text/partytown"]')).toHaveCount(0);
  await expect.poll(() => requested.length).toBeGreaterThan(0);
});

test("accepting the banner loads gtag.js right away, without waiting for idle", async ({
  page,
}) => {
  await blockGoogle(page);
  await holdIdleCallbacks(page);
  await page.addInitScript(() => localStorage.removeItem("analytics-consent"));
  await page.goto("/");
  await page.waitForLoadState("load");
  await page.locator("#consent-accept").click();

  // No idle callback is released, yet the script is already there.
  await expect(gtagScripts(page)).toHaveCount(1);
  expect(await idleStates(page)).toEqual([]);
  expect(
    await page.evaluate(() => localStorage.getItem("analytics-consent")),
  ).toBe("granted");
});
