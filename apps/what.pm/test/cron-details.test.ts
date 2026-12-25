import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ITEMS_TAG } from "@/utils/constants/app";

interface Row {
  title: string;
  season: number | null;
  belongs_to_year: number;
  in_progress: boolean | null;
}

const state = vi.hoisted(() => ({
  rows: [] as Row[],
  updateError: null as { message: string } | null,
  fillFails: false,
  revalidated: [] as string[],
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: (tag: string) => state.revalidated.push(tag),
}));
vi.mock("@/utils/server/fill-details", () => ({
  fillMissingDetails: async () => {
    if (state.fillFails) throw new Error("lookup failed");
    return {
      looked: 0,
      linked: [],
      filled: [],
      loose: [],
      relinked: [],
      left: 0,
    };
  },
}));
vi.mock("@/utils/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      update: (patch: Partial<Row>) => {
        const filters: ((row: Row) => boolean)[] = [];
        const query = {
          eq: (key: keyof Row, value: unknown) => {
            filters.push((row) => row[key] === value);
            return query;
          },
          lt: (key: keyof Row, value: number) => {
            filters.push((row) => Number(row[key]) < value);
            return query;
          },
          select: async () => {
            if (state.updateError) {
              return { data: null, error: state.updateError };
            }
            const hit = state.rows.filter((row) =>
              filters.every((matches) => matches(row)),
            );
            hit.forEach((row) => Object.assign(row, patch));
            return { data: hit, error: null };
          },
        };
        return query;
      },
    }),
  }),
}));

const { GET } = await import("@/app/api/cron/details/route");

const run = (auth = "Bearer secret") =>
  GET(
    new NextRequest("https://www.what.pm/api/cron/details", {
      headers: { authorization: auth },
    }),
  );

const years = () => state.rows.map((row) => row.belongs_to_year);

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "secret");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime("2027-01-01T03:00:00Z");
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  state.updateError = null;
  state.fillFails = false;
  state.revalidated = [];
  state.rows = [
    {
      title: "Reading",
      season: null,
      belongs_to_year: 2026,
      in_progress: true,
    },
    { title: "Watching", season: 2, belongs_to_year: 2026, in_progress: true },
    { title: "Read", season: null, belongs_to_year: 2026, in_progress: false },
    { title: "Movie", season: null, belongs_to_year: 2026, in_progress: null },
    { title: "New", season: null, belongs_to_year: 2027, in_progress: true },
  ];
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("GET /api/cron/details", () => {
  it("moves what's still in progress to the new year", async () => {
    const response = await run();
    expect(await response.json()).toMatchObject({
      success: true,
      carriedOver: ["Reading", "Watching S2"],
    });
    expect(years()).toEqual([2027, 2027, 2026, 2026, 2027]);
    expect(state.revalidated).toEqual([ITEMS_TAG]);
  });

  it("moves nothing before the year turns in Amsterdam", async () => {
    vi.setSystemTime("2026-12-31T22:59:00Z");
    expect(await (await run()).json()).toMatchObject({ carriedOver: [] });
    expect(years()).toEqual([2026, 2026, 2026, 2026, 2027]);
    expect(state.revalidated).toEqual([]);
  });

  it("still refreshes the pages when filling details fails", async () => {
    state.fillFails = true;
    expect((await run()).status).toBe(500);
    expect(years()).toEqual([2027, 2027, 2026, 2026, 2027]);
    expect(state.revalidated).toEqual([ITEMS_TAG]);
  });

  it("reports a failed move", async () => {
    state.updateError = { message: "no connection" };
    expect((await run()).status).toBe(500);
    expect(state.revalidated).toEqual([]);
  });

  it("turns away a request without the cron secret", async () => {
    expect((await run("Bearer nope")).status).toBe(401);
    expect(years()).toEqual([2026, 2026, 2026, 2026, 2027]);
  });
});
