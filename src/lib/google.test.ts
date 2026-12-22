import { afterEach, expect, test, vi } from "vitest";
import { verifyGoogleToken } from "./google";

const OURS = "our-client-id";
const INFO = { aud: OURS, sub: "1" };
const PROFILE = { sub: "1", email: "a@example.com", email_verified: true };

const google = (info: object | null, profile: object | null = PROFILE) => {
  const reply = (body: object | null) =>
    new Response(JSON.stringify(body ?? {}), { status: body ? 200 : 400 });
  const fetch = vi.fn(async (url: string) =>
    reply(url.includes("tokeninfo") ? info : profile),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
};

afterEach(() => vi.unstubAllGlobals());

test("accepts a token issued to this site", async () => {
  google(INFO);
  expect(await verifyGoogleToken("t", OURS)).toEqual(PROFILE);
});

test("refuses a valid token issued to another site", async () => {
  const fetch = google({ ...INFO, aud: "another-site" });
  expect(await verifyGoogleToken("t", OURS)).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("refuses everything when the client ID is not configured", async () => {
  google({ sub: "1", aud: "" });
  expect(await verifyGoogleToken("t", "")).toBeNull();
});

test("refuses an expired or made-up token", async () => {
  google(null);
  expect(await verifyGoogleToken("t", OURS)).toBeNull();
});

test("refuses an unverified email or a different account", async () => {
  google(INFO, { ...PROFILE, email_verified: false });
  expect(await verifyGoogleToken("t", OURS)).toBeNull();
  google(INFO, { ...PROFILE, sub: "2" });
  expect(await verifyGoogleToken("t", OURS)).toBeNull();
});
