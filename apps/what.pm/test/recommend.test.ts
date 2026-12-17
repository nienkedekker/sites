import { describe, expect, it } from "vitest";
import {
  isLogged,
  logIndex,
  loggedSinceAdded,
  volumeOf,
  type Found,
} from "@/utils/data/recommend";
import { book, movie } from "./items";

function found(overrides: Partial<Found> = {}): Found {
  return {
    itemtype: "Book",
    external_id: "/works/OL1W",
    title: "Some Book",
    creator: "Some Author",
    year: 2020,
    ...overrides,
  };
}

describe("isLogged", () => {
  it("matches on the external id", () => {
    const index = logIndex([
      movie({ external_id: "550", title: "Fight Club" }),
    ]);
    expect(
      isLogged(
        found({ itemtype: "Movie", external_id: "550", creator: null }),
        index,
      ),
    ).toBe(true);
    expect(
      isLogged(found({ itemtype: "Show", external_id: "550" }), index),
    ).toBe(false);
  });

  it("falls back to title and author across OpenLibrary and Google ids", () => {
    const index = logIndex([
      book({
        external_id: "4oePEQAAQBAJ",
        title: "Piranesi",
        author: "Susanna Clarke",
      }),
    ]);
    expect(
      isLogged(
        found({
          external_id: "/works/OL20W",
          title: "Piranesi: A Novel",
          creator: "Susanna  Clarke",
        }),
        index,
      ),
    ).toBe(true);
    expect(
      isLogged(found({ title: "Piranesi", creator: "Someone Else" }), index),
    ).toBe(false);
  });

  it("keeps remakes apart", () => {
    const index = logIndex([
      movie({
        external_id: "438631",
        title: "Dune",
        director: "Denis Villeneuve",
      }),
    ]);
    expect(
      isLogged(
        found({
          itemtype: "Movie",
          external_id: "841",
          title: "Dune",
          creator: "David Lynch",
        }),
        index,
      ),
    ).toBe(false);
  });

  it("counts dismissed picks", () => {
    const index = logIndex(
      [],
      [{ itemtype: "Book", external_id: "/works/OL9W" }],
    );
    expect(isLogged(found({ external_id: "/works/OL9W" }), index)).toBe(true);
  });

  it("tells volumes apart", () => {
    const index = logIndex([
      book({ title: "Chainsaw Man, Vol. 1", author: "Tatsuki Fujimoto" }),
    ]);
    expect(
      isLogged(
        found({
          title: "Chainsaw Man, Vol. 2",
          creator: "Tatsuki Fujimoto",
        }),
        index,
      ),
    ).toBe(false);
  });
});

describe("volumeOf", () => {
  it("reads the common ways volumes are written", () => {
    expect(volumeOf("Chainsaw Man, Vol. 2")).toEqual({
      series: "chainsaw man",
      volume: 2,
    });
    expect(volumeOf("Berserk Volume 12")).toEqual({
      series: "berserk",
      volume: 12,
    });
    expect(volumeOf("Saga #3")).toEqual({ series: "saga", volume: 3 });
    expect(volumeOf("Vol. 1")).toBeNull();
    expect(volumeOf("Volcano")).toBeNull();
  });
});

describe("loggedSinceAdded", () => {
  const wanted = {
    itemtype: "Book",
    external_id: "/works/OL1W",
    title: "Ninth House",
    creator: "Leigh Bardugo",
    created_at: "2026-10-10T14:33:00Z",
  };

  it("keeps a reread on up next while the only entries are from before", () => {
    const before = book({
      external_id: "/works/OL1W",
      title: "Ninth House",
      author: "Leigh Bardugo",
      created_at: "2023-03-01T12:00:00Z",
    });
    const undated = book({ title: "Ninth House", author: "Leigh Bardugo" });
    expect(loggedSinceAdded(wanted, [before, undated])).toBe(false);
  });

  it("takes it off once it's logged after being added", () => {
    const after = book({
      title: "Ninth House",
      author: "Leigh Bardugo",
      created_at: "2026-10-20T09:00:00Z",
    });
    expect(loggedSinceAdded(wanted, [after])).toBe(true);
  });
});
