// Build-time map of version → platform → GitHub asset URL, read by the /dl/
// counter (functions/dl/) to decide where to redirect.
import type { APIRoute } from "astro";
import { fetchLatestRelease } from "../funcs/fetchReleaseData";
import {
  COUNTED_PLATFORMS,
  type DownloadManifest,
} from "../lib/downloadCounter";

export const GET: APIRoute = async () => {
  const release = await fetchLatestRelease();
  const assets: DownloadManifest[string] = {};
  for (const platform of COUNTED_PLATFORMS) {
    const url = release.platforms[platform]?.browser_download_url;
    if (url) assets[platform] = url;
  }
  const manifest: DownloadManifest = { [release.version]: assets };
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/json" },
  });
};
