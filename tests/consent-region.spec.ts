import { expect, test } from "@playwright/test";
import { onRequestGet } from "../functions/consent-region";
import {
  CONSENT_REQUIRED_COUNTRIES,
  requiresConsent,
} from "../src/lib/consentRegion";

const EU = [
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
];

test("the EEA, the UK and Switzerland require consent", () => {
  for (const code of [...EU, "IS", "LI", "NO", "GB", "CH"]) {
    expect(requiresConsent(code), code).toBe(true);
  }
  expect(EU).toHaveLength(27);
});

test("EU territories with their own code and UK dependencies require consent", () => {
  for (const code of [
    "AX",
    "GF",
    "GP",
    "MQ",
    "RE",
    "YT",
    "MF",
    "GI",
    "GG",
    "IM",
    "JE",
  ]) {
    expect(requiresConsent(code), code).toBe(true);
  }
});

test("other countries do not", () => {
  for (const code of ["US", "JP", "CN", "IN", "SG", "CA", "AU", "BR", "KR"]) {
    expect(requiresConsent(code), code).toBe(false);
  }
});

test("an unknown country requires consent", () => {
  for (const value of [
    undefined,
    null,
    "",
    "XX",
    "T1",
    "EU",
    "AP",
    "A1",
    "O1",
    "usa",
    "1",
  ]) {
    expect(requiresConsent(value), String(value)).toBe(true);
  }
  expect(requiresConsent(" jp ")).toBe(false);
});

test("the list holds only two-letter codes", () => {
  for (const code of CONSENT_REQUIRED_COUNTRIES) {
    expect(code).toMatch(/^[A-Z]{2}$/);
  }
});

function ask(country?: string) {
  const request = new Request(
    "https://hardviz.com/consent-region",
  ) as Request & {
    cf?: { country?: string };
  };
  if (country !== undefined) request.cf = { country };
  return onRequestGet({ request });
}

test("the function answers from the request country and is never shared", async () => {
  const fromGermany = ask("DE");
  expect(await fromGermany.json()).toEqual({ consentRequired: true });
  expect(fromGermany.headers.get("cache-control")).toBe("private, no-store");
  expect(fromGermany.headers.get("x-robots-tag")).toBe("noindex, nofollow");

  expect(await ask("JP").json()).toEqual({ consentRequired: false });
  expect(await ask().json()).toEqual({ consentRequired: true });
});

test("the function does not reveal the country", async () => {
  const body = await ask("JP").text();
  expect(body).not.toContain("JP");
});
