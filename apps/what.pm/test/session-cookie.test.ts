import { describe, expect, it } from "vitest";
import { hasSessionCookie } from "@/utils/supabase/session-cookie";

describe("hasSessionCookie", () => {
  it("is false for a visitor", () => {
    expect(hasSessionCookie("")).toBe(false);
    expect(hasSessionCookie("theme=dark; other=1")).toBe(false);
  });

  it("sees the session cookie, whole or split", () => {
    expect(hasSessionCookie("sb-abc-auth-token=base64-xyz")).toBe(true);
    expect(
      hasSessionCookie("a=1; sb-abc-auth-token.0=aaa; sb-abc-auth-token.1=bbb"),
    ).toBe(true);
  });

  it("doesn't take a sign-in's code verifier for a session", () => {
    expect(hasSessionCookie("sb-abc-auth-token-code-verifier=xyz")).toBe(false);
  });

  it("doesn't match a cookie that only mentions it", () => {
    expect(hasSessionCookie("note=sb-abc-auth-token=1")).toBe(false);
  });
});
