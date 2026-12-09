import { expect, test } from "@playwright/test";
import { onRequest } from "../functions/dl/[[path]]";
import { mockReleaseData } from "../mocks/fetchLatestRelease.mock";
import {
  agentOf,
  countedDownloadPath,
  INSERT_CLICK_SQL,
  linkFromOf,
  parseDownloadSegments,
  resolveDownloadTarget,
  shouldCount,
  sourceOf,
  tokyoDay,
} from "../src/lib/downloadCounter";

const WINDOWS_ASSET =
  "https://github.com/shm11C3/HardwareVisualizer/releases/download/v1.13.0/HardwareVisualizer_1.13.0_x64_en-US.msi";
const MANIFEST = { "1.13.0": { windows: WINDOWS_ASSET } };

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";

type Written = { query: string; bindings: unknown[] };

function runCounter(
  path: string,
  init: RequestInit = {},
  { withDb = true, manifest = MANIFEST as unknown } = {},
) {
  const written: Written[] = [];
  const pending: Promise<unknown>[] = [];
  const request = new Request(`https://hardviz.com${path}`, {
    ...init,
    headers: { "user-agent": BROWSER_UA, ...(init.headers ?? {}) },
  });
  const segments = new URL(request.url).pathname
    .replace(/^\/dl\//, "")
    .split("/")
    .filter(Boolean);
  const db = {
    prepare: (query: string) => ({
      bind: (...bindings: unknown[]) => ({
        run: async () => {
          written.push({ query, bindings });
        },
      }),
    }),
  };
  const response = onRequest({
    request,
    env: {
      ...(withDb ? { DB: db } : {}),
      ASSETS: {
        fetch: async () =>
          manifest === null
            ? new Response("not found", { status: 404 })
            : Response.json(manifest),
      },
    },
    params: { path: segments },
    waitUntil: (promise) => {
      pending.push(promise);
    },
  });
  return {
    response,
    written: async () => {
      await Promise.all(pending);
      return written;
    },
  };
}

test.describe("download counter logic", () => {
  test("builds and parses the counted path", () => {
    expect(countedDownloadPath("1.13.0", "macOSAppleSilicon", "home")).toBe(
      "/dl/1.13.0/macOSAppleSilicon/?from=home",
    );
    expect(parseDownloadSegments(["1.13.0", "windows", ""])).toEqual({
      version: "1.13.0",
      platform: "windows",
    });
    expect(parseDownloadSegments(["1.13.0-beta.1", "linuxDeb"])).toEqual({
      version: "1.13.0-beta.1",
      platform: "linuxDeb",
    });
    for (const bad of [
      [],
      ["1.13.0"],
      ["latest", "windows"],
      ["1.13.0", "android"],
      ["1.13.0", "windows", "extra"],
      ["../1.13.0", "windows"],
    ]) {
      expect(parseDownloadSegments(bad)).toBeNull();
    }
  });

  test("does not count prefetches or non-GET requests", () => {
    const request = (method: string, headers: Record<string, string> = {}) =>
      new Request("https://hardviz.com/dl/1.13.0/windows/", {
        method,
        headers,
      });
    expect(shouldCount(request("GET"))).toBe(true);
    expect(shouldCount(request("HEAD"))).toBe(false);
    expect(shouldCount(request("POST"))).toBe(false);
    expect(shouldCount(request("GET", { "sec-purpose": "prefetch" }))).toBe(
      false,
    );
    expect(
      shouldCount(request("GET", { "sec-purpose": "prefetch;prerender" })),
    ).toBe(false);
    expect(shouldCount(request("GET", { purpose: "prefetch" }))).toBe(false);
  });

  test("classifies the click without keeping the raw headers", () => {
    const request = (headers: Record<string, string>) =>
      new Request("https://hardviz.com/dl/1.13.0/windows/", { headers });
    expect(
      sourceOf(request({ referer: "https://hardviz.com/download/" })),
    ).toBe("internal");
    expect(sourceOf(request({ referer: "https://example.com/post" }))).toBe(
      "external",
    );
    expect(sourceOf(request({}))).toBe("none");
    expect(agentOf(request({ "user-agent": BROWSER_UA }))).toBe("browser");
    expect(agentOf(request({ "user-agent": "Googlebot/2.1" }))).toBe("bot");
    expect(agentOf(request({ "user-agent": "curl/8.7.1" }))).toBe("bot");
    expect(agentOf(request({}))).toBe("bot");
    expect(linkFromOf(new URL("https://hardviz.com/dl/?from=home"))).toBe(
      "home",
    );
    expect(linkFromOf(new URL("https://hardviz.com/dl/?from=evil"))).toBe(
      "other",
    );
    expect(linkFromOf(new URL("https://hardviz.com/dl/"))).toBe("other");
  });

  test("counts days in Asia/Tokyo", () => {
    // 15:00 UTC is midnight in Tokyo.
    expect(tokyoDay(new Date("2026-12-09T14:59:59Z"))).toBe("2026-12-09");
    expect(tokyoDay(new Date("2026-12-09T15:00:00Z"))).toBe("2026-12-10");
  });

  test("redirects only to GitHub, falling back to the release page", () => {
    const parsed = { version: "1.13.0", platform: "windows" } as const;
    expect(resolveDownloadTarget(MANIFEST, parsed)).toEqual({
      location: WINDOWS_ASSET,
      resolved: "asset",
    });
    const fallback = {
      location:
        "https://github.com/shm11C3/HardwareVisualizer/releases/tag/v1.13.0",
      resolved: "release_page",
    };
    expect(resolveDownloadTarget(null, parsed)).toEqual(fallback);
    expect(
      resolveDownloadTarget(
        { "1.13.0": { macOSIntel: WINDOWS_ASSET } },
        parsed,
      ),
    ).toEqual(fallback);
    expect(
      resolveDownloadTarget(
        { "1.13.0": { windows: "https://evil.example/x.msi" } },
        parsed,
      ),
    ).toEqual(fallback);
  });
});

test.describe("/dl/ function", () => {
  test("counts a click from the site and redirects to the asset", async () => {
    const { response, written } = runCounter(
      "/dl/1.13.0/windows/?from=download_page",
      { headers: { referer: "https://hardviz.com/download/" } },
    );
    const res = await response;
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(WINDOWS_ASSET);
    expect(res.headers.get("cache-control")).toBe("no-store");

    const rows = await written();
    expect(rows).toHaveLength(1);
    expect(rows[0].query).toBe(INSERT_CLICK_SQL);
    const [day, ...rest] = rows[0].bindings;
    expect(day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(rest).toEqual([
      "1.13.0",
      "windows",
      "download_page",
      "internal",
      "browser",
      "asset",
    ]);
    // Nothing that could identify the visitor is written.
    expect(JSON.stringify(rows)).not.toContain(BROWSER_UA);
    expect(JSON.stringify(rows)).not.toContain("hardviz.com/download");
  });

  test("redirects without counting a prefetch", async () => {
    const { response, written } = runCounter("/dl/1.13.0/windows/?from=home", {
      headers: { "sec-purpose": "prefetch" },
    });
    expect((await response).headers.get("location")).toBe(WINDOWS_ASSET);
    expect(await written()).toEqual([]);
  });

  test("sends malformed paths to the download page uncounted", async () => {
    const { response, written } = runCounter("/dl/latest/windows/");
    const res = await response;
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://hardviz.com/download/");
    expect(await written()).toEqual([]);
  });

  test("an unknown version still counts and goes to its release page", async () => {
    const { response, written } = runCounter(
      "/dl/1.12.0/macOSIntel/?from=home",
    );
    expect((await response).headers.get("location")).toBe(
      "https://github.com/shm11C3/HardwareVisualizer/releases/tag/v1.12.0",
    );
    const rows = await written();
    expect(rows[0].bindings.slice(1)).toEqual([
      "1.12.0",
      "macOSIntel",
      "home",
      "none",
      "browser",
      "release_page",
    ]);
  });

  test("redirects without a database binding", async () => {
    const { response } = runCounter(
      "/dl/1.13.0/windows/",
      {},
      {
        withDb: false,
      },
    );
    expect((await response).headers.get("location")).toBe(WINDOWS_ASSET);
  });
});

test("the build publishes the download manifest", async ({ request }) => {
  const response = await request.get("/dl-manifest.json");
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(manifest).toEqual({
    [mockReleaseData.version]: expect.objectContaining({
      windows: mockReleaseData.platforms.windows?.browser_download_url,
    }),
  });
});

test("robots.txt keeps crawlers out of the counter", async ({ request }) => {
  const body = await (await request.get("/robots.txt")).text();
  expect(body).toContain("Disallow: /dl/");
  expect(body).toContain("Sitemap: https://hardviz.com/sitemap-index.xml");
});
