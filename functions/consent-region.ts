// GET /consent-region
// Tells the consent banner whether this visitor must accept before Google
// Analytics loads, from the country Cloudflare assigns to the request. Nothing
// is stored or logged; the country itself is not returned.
// See docs/conversion-measurement.md, "GA を読み込む条件".

import {
  type ConsentRegionResponse,
  requiresConsent,
} from "../src/lib/consentRegion";

type PagesContext = {
  request: Request & { cf?: { country?: string } };
};

export function onRequestGet({ request }: PagesContext): Response {
  const body: ConsentRegionResponse = {
    consentRequired: requiresConsent(request.cf?.country),
  };
  return Response.json(body, {
    headers: {
      // The answer depends on where the visitor is, so no shared cache may
      // reuse it for someone else.
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
