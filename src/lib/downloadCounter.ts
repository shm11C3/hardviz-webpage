// The full-count download counter behind /dl/ (see docs/conversion-measurement.md).
// The site links installer buttons to /dl/<version>/<platform>/?from=<page>; the
// Pages Function in functions/dl/ counts the click and redirects to the GitHub
// asset. This module holds the logic both sides share and is free of Astro and
// Workers imports so the function can bundle it.

import type { Platform } from "../types/platform";
import { githubReleaseTagUrl } from "./github";

export const COUNTED_PLATFORMS = [
  "windows",
  "linuxAppImage",
  "linuxDeb",
  "linuxRPM",
  "macOSAppleSilicon",
  "macOSIntel",
] as const satisfies readonly Platform[];

/** The page an installer button was on. Anything else is counted as "other". */
export const COUNTED_SOURCES = ["home", "download_page"] as const;
export type CountedSource = (typeof COUNTED_SOURCES)[number];

/** Path of the manifest the build writes: version → platform → asset URL. */
export const DOWNLOAD_MANIFEST_PATH = "/dl-manifest.json";
export type DownloadManifest = Record<
  string,
  Partial<Record<Platform, string>>
>;

const VERSION_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const BOT_PATTERN =
  /bot|crawl|spider|slurp|facebookexternalhit|headless|curl|wget|python|go-http-client|httpclient|java\/|libwww|okhttp|axios|node-fetch/i;

export function countedDownloadPath(
  version: string,
  platform: Platform,
  from: CountedSource,
): string {
  return `/dl/${encodeURIComponent(version)}/${platform}/?from=${from}`;
}

export function isDirectDownloadHref(href: string): boolean {
  return href.startsWith("/dl/") || /^https?:\/\//.test(href);
}

export type ParsedDownloadPath = { version: string; platform: Platform };

/** Reads the version and platform from the function's catch-all segments. */
export function parseDownloadSegments(
  segments: string | readonly string[] | undefined,
): ParsedDownloadPath | null {
  const parts = (typeof segments === "string" ? [segments] : (segments ?? []))
    .map((part) => part.trim())
    .filter((part) => part !== "");
  if (parts.length !== 2) return null;
  const [version, platform] = parts;
  if (!VERSION_PATTERN.test(version)) return null;
  if (!(COUNTED_PLATFORMS as readonly string[]).includes(platform)) {
    return null;
  }
  return { version, platform: platform as Platform };
}

export type ClickRow = {
  day: string;
  version: string;
  platform: Platform;
  linkFrom: CountedSource | "other";
  source: "internal" | "external" | "none";
  agent: "browser" | "bot";
  resolved: "asset" | "release_page";
};

type RequestLike = {
  method: string;
  url: string;
  headers: { get(name: string): string | null };
};

/** Whether the request is a click to count, rather than a prefetch or a probe. */
export function shouldCount(request: RequestLike): boolean {
  if (request.method !== "GET") return false;
  const purpose = [
    request.headers.get("sec-purpose"),
    request.headers.get("purpose"),
    request.headers.get("x-purpose"),
    request.headers.get("x-moz"),
  ]
    .filter((value): value is string => value !== null)
    .join(" ")
    .toLowerCase();
  return !(purpose.includes("prefetch") || purpose.includes("prerender"));
}

export function linkFromOf(url: URL): ClickRow["linkFrom"] {
  const from = url.searchParams.get("from");
  return (COUNTED_SOURCES as readonly string[]).includes(from ?? "")
    ? (from as CountedSource)
    : "other";
}

/** Where the click came from. The Referer itself is never stored. */
export function sourceOf(request: RequestLike): ClickRow["source"] {
  const referer = request.headers.get("referer");
  if (!referer) return "none";
  try {
    return new URL(referer).host === new URL(request.url).host
      ? "internal"
      : "external";
  } catch {
    return "external";
  }
}

/** Splits off obvious automated clients. The User-Agent itself is never stored. */
export function agentOf(request: RequestLike): ClickRow["agent"] {
  const userAgent = request.headers.get("user-agent") ?? "";
  return userAgent === "" || BOT_PATTERN.test(userAgent) ? "bot" : "browser";
}

/** The day in Asia/Tokyo, to line up with the download dashboard and GA. */
export function tokyoDay(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function resolveDownloadTarget(
  manifest: DownloadManifest | null,
  { version, platform }: ParsedDownloadPath,
): { location: string; resolved: ClickRow["resolved"] } {
  const asset = manifest?.[version]?.[platform];
  if (asset?.startsWith("https://github.com/")) {
    return { location: asset, resolved: "asset" };
  }
  return { location: githubReleaseTagUrl(version), resolved: "release_page" };
}

export const INSERT_CLICK_SQL = `INSERT INTO site_download_clicks
  (day, version, platform, link_from, source, agent, resolved, count)
VALUES (?, ?, ?, ?, ?, ?, ?, 1)
ON CONFLICT (day, version, platform, link_from, source, agent, resolved)
DO UPDATE SET count = count + 1`;

export function clickBindings(row: ClickRow): string[] {
  return [
    row.day,
    row.version,
    row.platform,
    row.linkFrom,
    row.source,
    row.agent,
    row.resolved,
  ];
}
