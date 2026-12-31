import { describe, expect, it } from "vitest";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { config } from "@/proxy";
import { protectedPaths } from "@/utils/supabase/middleware";

// The helper builds the cookie header from `cookies`, over one in `headers`
const runs = (
  url: string,
  headers: Record<string, string> = {},
  cookies: Record<string, string> = {},
) =>
  unstable_doesMiddlewareMatch({
    config,
    nextConfig: {},
    url,
    headers,
    cookies,
  });

const BROWSER =
  "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8";

describe("proxy matcher", () => {
  it("leaves a visitor's requests alone", () => {
    for (const path of [
      "/",
      "/year/2024",
      "/genres/horror",
      "/search?q=kafka",
      "/createfoo",
      "/api/nanami",
      "/api/cron/details",
    ]) {
      expect(runs(path), path).toBe(false);
      expect(runs(path, { accept: BROWSER }, { theme: "dark" }), path).toBe(
        false,
      );
    }
  });

  it("always runs on the protected pages", () => {
    for (const path of protectedPaths) {
      expect(runs(path), path).toBe(true);
      expect(runs(`${path}/anything`), path).toBe(true);
    }
  });

  it("keeps a session fresh everywhere, whole or split", () => {
    for (const cookies of <Record<string, string>[]>[
      { "sb-abc-auth-token": "base64-xyz" },
      {
        theme: "dark",
        "sb-abc-auth-token.0": "aaa",
        "sb-abc-auth-token.1": "bbb",
      },
    ]) {
      for (const path of ["/", "/year/2024", "/api/nanami", "/settings"]) {
        expect(runs(path, {}, cookies), path).toBe(true);
      }
      expect(runs("/api/v1/summary", {}, cookies)).toBe(false);
      expect(runs("/_next/static/chunk.js", {}, cookies)).toBe(false);
    }
  });

  it("doesn't take a sign-in's code verifier for a session", () => {
    expect(runs("/", {}, { "sb-abc-auth-token-code-verifier": "xyz" })).toBe(
      false,
    );
  });

  it("runs for a request that names Markdown", () => {
    expect(runs("/", { accept: "text/markdown" })).toBe(true);
    expect(
      runs("/year/2024", { accept: "text/html;q=0.5, text/markdown" }),
    ).toBe(true);
  });
});
