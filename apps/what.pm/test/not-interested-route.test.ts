import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const db = vi.hoisted(() => ({
  user: { id: "me" } as { id: string } | null,
  upsert: vi.fn(),
  match: vi.fn(),
  table: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/utils/supabase/server", () => ({
  createClientForServer: async () => ({
    auth: { getUser: async () => ({ data: { user: db.user } }) },
    from: (table: string) => {
      db.table(table);
      return {
        upsert: db.upsert,
        delete: () => ({ match: db.match }),
      };
    },
  }),
}));
vi.mock("@/utils/server/recommend-lookup", () => ({
  lookUp: async () => [{ found: null }],
}));

const route = await import("@/app/api/not-interested/route");

const book = { title: "The Thrice-Bound Fool", author: "Buehlman", year: 2026 };

const call = (
  method: "POST" | "DELETE",
  body: unknown = book,
  origin = "http://localhost",
) =>
  new NextRequest("http://localhost/api/not-interested", {
    method,
    headers: { origin, host: "localhost", "content-type": "application/json" },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  db.user = { id: "me" };
  db.upsert.mockReset().mockResolvedValue({ error: null });
  db.match.mockReset().mockResolvedValue({ error: null });
  db.table.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("/api/not-interested", () => {
  it("stores a new release as not for me, under the title the page shows", async () => {
    const res = await route.POST(call("POST"));

    expect(res.status).toBe(200);
    expect(db.table).toHaveBeenCalledWith("dismissed");
    expect(db.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        itemtype: "Book",
        title: "The Thrice-Bound Fool",
        kind: "not_for_me",
      }),
      { onConflict: "itemtype,external_id" },
    );
  });

  it("undoes only the not-for-me row with that title", async () => {
    const res = await route.DELETE(call("DELETE"));

    expect(res.status).toBe(200);
    expect(db.match).toHaveBeenCalledWith({
      itemtype: "Book",
      kind: "not_for_me",
      title: "The Thrice-Bound Fool",
    });
  });

  it("turns away other sites and signed-out requests without writing", async () => {
    expect(
      (await route.POST(call("POST", book, "http://evil.example"))).status,
    ).toBe(403);

    db.user = null;
    expect((await route.POST(call("POST"))).status).toBe(401);
    expect((await route.DELETE(call("DELETE"))).status).toBe(401);

    expect(db.upsert).not.toHaveBeenCalled();
    expect(db.match).not.toHaveBeenCalled();
  });

  it("rejects a book without its details", async () => {
    expect((await route.POST(call("POST", { title: "" }))).status).toBe(400);
    expect(db.upsert).not.toHaveBeenCalled();
  });

  it("says so when the database refuses", async () => {
    db.upsert.mockResolvedValue({ error: { message: "nope" } });
    const res = await route.POST(call("POST"));

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      error: "Something went wrong. Please try again.",
    });
  });
});
