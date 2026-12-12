// Where Google Analytics needs the visitor's consent before it loads (see
// docs/conversion-measurement.md, "GA を読み込む条件"). The Pages Function
// functions/consent-region.ts answers with this for the visitor's country,
// which Cloudflare reports as request.cf.country. This module is free of Astro
// and Workers imports so the function can bundle it.

/**
 * The EEA (EU member states, Iceland, Liechtenstein, Norway), the United
 * Kingdom and Switzerland, plus territories Cloudflare reports under their own
 * code but that are part of the EU (Åland, the French outermost regions, Saint
 * Martin) or apply UK-style data protection law (Gibraltar and the Crown
 * dependencies).
 */
export const CONSENT_REQUIRED_COUNTRIES: ReadonlySet<string> = new Set([
  // EU
  "AT",
  "BE",
  "BG",
  "HR",
  "CY",
  "CZ",
  "DK",
  "EE",
  "FI",
  "FR",
  "DE",
  "GR",
  "HU",
  "IE",
  "IT",
  "LV",
  "LT",
  "LU",
  "MT",
  "NL",
  "PL",
  "PT",
  "RO",
  "SK",
  "SI",
  "ES",
  "SE",
  // Rest of the EEA
  "IS",
  "LI",
  "NO",
  // United Kingdom and Switzerland
  "GB",
  "CH",
  // EU territories with their own code
  "AX",
  "GF",
  "GP",
  "MQ",
  "RE",
  "YT",
  "MF",
  // Gibraltar and the Crown dependencies
  "GI",
  "GG",
  "IM",
  "JE",
]);

/**
 * Codes that name no single country: Cloudflare's "XX" (unknown) and "T1"
 * (Tor), and the legacy GeoIP codes for regions and anonymous networks.
 */
const UNKNOWN_COUNTRIES: ReadonlySet<string> = new Set([
  "XX",
  "T1",
  "EU",
  "AP",
  "A1",
  "A2",
  "O1",
]);

/**
 * Whether a visitor from `country` must accept the banner before analytics
 * load. An unknown country is treated as one that requires consent.
 */
export function requiresConsent(country: string | null | undefined): boolean {
  const code = country?.trim().toUpperCase() ?? "";
  if (!/^[A-Z]{2}$/.test(code) || UNKNOWN_COUNTRIES.has(code)) return true;
  return CONSENT_REQUIRED_COUNTRIES.has(code);
}

/** Path of the function that answers {@link ConsentRegionResponse}. */
export const CONSENT_REGION_PATH = "/consent-region";

export type ConsentRegionResponse = { consentRequired: boolean };
