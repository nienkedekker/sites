import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const state = vi.hoisted(() => ({
  user: { id: "me" } as { id: string } | null,
  configured: true,
  books: [] as unknown[],
}));

vi.mock("@/utils/supabase/server", () => ({
  createClientForServer: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
  }),
}));
vi.mock("@/utils/server/clock", () => ({
  renderTime: async () => Date.parse("2026-12-17T12:00:00Z"),
}));
vi.mock("@/utils/server/hardcover", () => ({
  recentBooks: async () => state.books,
}));
vi.mock("@/utils/server/services", () => ({
  hasUpcoming: () => state.configured,
}));

const route = await import("@/app/api/discover/earlier/route");

const book = (id: number, releaseDate: string) => ({
  id,
  slug: null,
  title: `Book ${id}`,
  authors: [],
  releaseDate,
  readers: 1,
  genres: [],
  cover: null,
  description: null,
});

const ask = (
  headers: Record<string, string> = { "sec-fetch-site": "same-origin" },
) =>
  route.GET(
    new NextRequest("http://localhost/api/discover/earlier", {
      headers: { host: "localhost", ...headers },
    }),
  );

beforeEach(() => {
  state.user = { id: "me" };
  state.configured = true;
  state.books = [
    book(1, "2026-10-30"),
    book(2, "2026-11-15"),
    book(3, "2026-12-01"),
    book(4, "2027-01-10"),
  ];
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("/api/discover/earlier", () => {
  it("sends only the books from months before this one", async () => {
    const res = await ask();

    expect(res.status).toBe(200);
    const { books } = await res.json();
    expect(books.map((b: { id: number }) => b.id)).toEqual([1, 2]);
  });

  it("takes a same-site request that names its origin too", async () => {
    const res = await ask({ origin: "http://localhost" });
    expect(res.status).toBe(200);
  });

  it("turns away other sites, and requests that say nothing about where they come from", async () => {
    expect((await ask({ origin: "http://evil.example" })).status).toBe(403);
    expect((await ask({ "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await ask({})).status).toBe(403);
  });

  it("turns away anyone who isn't signed in, without handing over a book", async () => {
    state.user = null;
    const res = await ask();

    expect(res.status).toBe(401);
    expect(JSON.stringify(await res.json())).not.toContain("Book");
  });

  it("sends nothing when there's no Hardcover to ask", async () => {
    state.configured = false;
    expect(await (await ask()).json()).toEqual({ books: [] });
  });

  it("says so when Hardcover fails", async () => {
    state.books = null as never;
    Object.defineProperty(state, "books", {
      get() {
        throw new Error("Hardcover is down");
      },
      configurable: true,
    });
    const res = await ask();

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      error: "Something went wrong. Please try again.",
    });
  });
});
