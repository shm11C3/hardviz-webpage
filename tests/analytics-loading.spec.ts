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

// /consent-region is a Pages Function, which `astro preview` does not run, so
// these tests answer it themselves.
async function answerRegion(
  page: Page,
  answer: { consentRequired: boolean } | "fail",
) {
  const calls: string[] = [];
  await page.route("**/consent-region", (route) => {
    calls.push(route.request().url());
    return answer === "fail"
      ? route.fulfill({ status: 500, body: "error" })
      : route.fulfill({ json: answer });
  });
  return calls;
}

async function clearChoice(page: Page) {
  await page.addInitScript(() => localStorage.removeItem("analytics-consent"));
}

const analyticsState = (page: Page) =>
  page.evaluate(() => ({
    loaded: (window as { __analyticsLoaded?: boolean }).__analyticsLoaded,
    gtag: typeof (window as { gtag?: unknown }).gtag,
  }));

test.describe("where no choice has been made", () => {
  test("EEA, UK and Swiss visitors see the banner and nothing loads", async ({
    page,
  }) => {
    const requested = await blockGoogle(page);
    await clearChoice(page);
    await answerRegion(page, { consentRequired: true });
    await page.goto("/");
    await expect(page.locator("#consent-banner")).toBeVisible();
    expect(await analyticsState(page)).toEqual({
      loaded: undefined,
      gtag: "undefined",
    });
    expect(requested).toEqual([]);
  });

  test("other visitors get analytics without a banner", async ({ page }) => {
    const requested = await blockGoogle(page);
    await clearChoice(page);
    await answerRegion(page, { consentRequired: false });
    await page.goto("/");
    await expect
      .poll(() => analyticsState(page))
      .toEqual({ loaded: true, gtag: "function" });
    await expect(page.locator("#consent-banner")).toBeHidden();
    await expect(gtagScripts(page)).toHaveCount(1);
    await expect.poll(() => requested.length).toBeGreaterThan(0);
    // Nothing is stored as a choice: a later visit from the EEA still asks.
    expect(
      await page.evaluate(() => localStorage.getItem("analytics-consent")),
    ).toBeNull();
  });

  test("a failed region check shows the banner", async ({ page }) => {
    await blockGoogle(page);
    await clearChoice(page);
    await answerRegion(page, "fail");
    await page.goto("/");
    await expect(page.locator("#consent-banner")).toBeVisible();
    expect((await analyticsState(page)).loaded).toBeUndefined();
  });

  test("the region answer is asked once per tab", async ({ page }) => {
    await blockGoogle(page);
    await clearChoice(page);
    const calls = await answerRegion(page, { consentRequired: false });
    await page.goto("/");
    await expect
      .poll(() => analyticsState(page))
      .toMatchObject({ loaded: true });
    await page.goto("/download/");
    await expect
      .poll(() => analyticsState(page))
      .toMatchObject({ loaded: true });
    expect(calls).toHaveLength(1);
  });
});

test("an earlier decline is kept outside the EEA too, without asking the region", async ({
  page,
}) => {
  const requested = await blockGoogle(page);
  await setConsent(page, "denied");
  const calls = await answerRegion(page, { consentRequired: false });
  await page.goto("/");
  await page.waitForLoadState("load");
  expect(await analyticsState(page)).toEqual({
    loaded: undefined,
    gtag: "undefined",
  });
  expect(calls).toEqual([]);
  expect(requested).toEqual([]);
});

test("Analytics settings reopens the banner, and declining stops analytics on the spot", async ({
  page,
  context,
}) => {
  await blockGoogle(page);
  await clearChoice(page);
  await answerRegion(page, { consentRequired: false });
  await context.addCookies([
    { name: "_ga", value: "GA1.1.1.1", domain: "localhost", path: "/" },
    {
      name: "_ga_0KB9XD0DMY",
      value: "GS1.1.1",
      domain: "localhost",
      path: "/",
    },
  ]);
  await page.goto("/");
  await expect.poll(() => analyticsState(page)).toMatchObject({ loaded: true });

  await page.locator("[data-consent-settings]").click();
  await expect(page.locator("#consent-banner")).toBeVisible();
  await page.locator("#consent-decline").click();

  await expect(page.locator("#consent-banner")).toBeHidden();
  expect(
    await page.evaluate(() => ({
      loaded: (window as { __analyticsLoaded?: boolean }).__analyticsLoaded,
      disabled: (window as unknown as Record<string, unknown>)[
        "ga-disable-G-0KB9XD0DMY"
      ],
      choice: localStorage.getItem("analytics-consent"),
    })),
  ).toEqual({ loaded: false, disabled: true, choice: "denied" });
  const names = (await context.cookies()).map((cookie) => cookie.name);
  expect(names.filter((name) => name.startsWith("_ga"))).toEqual([]);

  // Accepting again on the same page resumes without a second gtag.js.
  await page.locator("[data-consent-settings]").click();
  await page.locator("#consent-accept").click();
  expect(await analyticsState(page)).toEqual({
    loaded: true,
    gtag: "function",
  });
  await expect(gtagScripts(page)).toHaveCount(1);
});
