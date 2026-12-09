// GET /dl/<version>/<platform>/?from=<page>
// Counts an installer button click and redirects to the GitHub asset. Only the
// aggregate row is written: no IP address, User-Agent, Referer, cookie or
// identifier is stored. See docs/conversion-measurement.md.

import {
  agentOf,
  clickBindings,
  DOWNLOAD_MANIFEST_PATH,
  type DownloadManifest,
  INSERT_CLICK_SQL,
  linkFromOf,
  parseDownloadSegments,
  resolveDownloadTarget,
  shouldCount,
  sourceOf,
  tokyoDay,
} from "../../src/lib/downloadCounter";

type D1Statement = {
  bind(...values: unknown[]): { run(): Promise<unknown> };
};

type Env = {
  /** Absent until the D1 binding is set up; the redirect works without it. */
  DB?: { prepare(query: string): D1Statement };
  ASSETS: { fetch(input: Request | URL | string): Promise<Response> };
};

type PagesContext = {
  request: Request;
  env: Env;
  params: { path?: string | string[] };
  waitUntil(promise: Promise<unknown>): void;
};

const redirect = (location: string) =>
  new Response(null, {
    status: 302,
    headers: {
      Location: location,
      // Never let a browser or cache answer the next click without counting it.
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });

async function readManifest(
  env: Env,
  requestUrl: URL,
): Promise<DownloadManifest | null> {
  try {
    const response = await env.ASSETS.fetch(
      new URL(DOWNLOAD_MANIFEST_PATH, requestUrl),
    );
    return response.ok ? ((await response.json()) as DownloadManifest) : null;
  } catch {
    return null;
  }
}

export const onRequest = async ({
  request,
  env,
  params,
  waitUntil,
}: PagesContext): Promise<Response> => {
  const url = new URL(request.url);
  const parsed = parseDownloadSegments(params.path);
  if (!parsed) {
    return redirect(new URL("/download/", url).toString());
  }

  const target = resolveDownloadTarget(await readManifest(env, url), parsed);

  if (env.DB && shouldCount(request)) {
    const bindings = clickBindings({
      day: tokyoDay(new Date()),
      version: parsed.version,
      platform: parsed.platform,
      linkFrom: linkFromOf(url),
      source: sourceOf(request),
      agent: agentOf(request),
      resolved: target.resolved,
    });
    // Write after responding so the download never waits on the database.
    waitUntil(
      env.DB.prepare(INSERT_CLICK_SQL)
        .bind(...bindings)
        .run()
        .catch(() => undefined),
    );
  }

  return redirect(target.location);
};
