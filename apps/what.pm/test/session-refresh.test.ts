import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const auth = {
  getUser: vi.fn(),
  getSession: vi.fn(),
};
vi.mock("@supabase/ssr", () => ({ createServerClient: () => ({ auth }) }));

const { updateSession } = await import("@/utils/supabase/middleware");

const visit = (path: string) =>
  updateSession(new NextRequest(`https://what.pm${path}`));

describe("updateSession", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "key";
    auth.getUser.mockReset().mockResolvedValue({ data: { user: null } });
    auth.getSession
      .mockReset()
      .mockResolvedValue({ data: { session: null }, error: null });
  });

  it("only refreshes the session on a public page, without asking the Auth server", async () => {
    for (const path of [
      "/",
      "/stats",
      "/year/2024",
      "/sign-in",
      "/auth/callback",
    ]) {
      const response = await visit(path);
      expect(response.status).toBe(200);
    }
    expect(auth.getSession).toHaveBeenCalledTimes(5);
    expect(auth.getUser).not.toHaveBeenCalled();
  });

  it("has the Auth server vouch for the session on a guarded page", async () => {
    auth.getUser.mockResolvedValue({ data: { user: { id: "me" } } });
    const response = await visit("/discover");
    expect(response.status).toBe(200);
    expect(auth.getUser).toHaveBeenCalledTimes(1);
    expect(auth.getSession).not.toHaveBeenCalled();
  });

  it("sends nobody to a guarded page without a session", async () => {
    for (const path of [
      "/create",
      "/settings",
      "/discover",
      "/nanami/downloads",
    ]) {
      const response = await visit(`${path}?x=1`);
      expect(response.status).toBe(307);
      const to = new URL(response.headers.get("location")!);
      expect(to.pathname).toBe("/sign-in");
      expect(to.searchParams.get("redirect")).toBe(`${path}?x=1`);
    }
  });

  it("leaves the export to answer its own 401", async () => {
    const response = await visit("/settings/download");
    expect(response.status).toBe(200);
  });
});
