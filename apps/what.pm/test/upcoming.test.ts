import { describe, expect, it } from "vitest";
import { genresIn } from "@/utils/data/book-genres";
import {
  byMonth,
  descriptionRuns,
  favouriteGenres,
  isComingSoon,
  isEarlier,
  isOut,
  matchesGenres,
  releaseDates,
  titleKey,
  toUpcoming,
  withoutRepeats,
  type HardcoverBook,
} from "@/utils/data/upcoming";

const raw: HardcoverBook = {
  id: 1,
  slug: "the-thrice-bound-fool",
  title: " The Thrice-Bound Fool ",
  release_date: "2026-10-13",
  users_count: 102,
  description: "A rogue returns.",
  cached_image: {
    url: "https://assets.hardcover.app/x.jpg",
    width: 600,
    height: 900,
  },
  cached_contributors: [
    { author: { name: "Christopher Buehlman" }, contribution: null },
    { author: { name: "Some Narrator" }, contribution: "Narrator" },
  ],
  cached_tags: {
    Genre: [{ tag: "Fantasy" }, { tag: "Fiction" }, { tag: "Epic Fantasy" }],
  },
};

describe("toUpcoming", () => {
  it("keeps what the page shows, with writers only and genres as the log names them", () => {
    expect(toUpcoming([raw])).toEqual([
      {
        id: 1,
        slug: "the-thrice-bound-fool",
        title: "The Thrice-Bound Fool",
        authors: ["Christopher Buehlman"],
        releaseDate: "2026-10-13",
        readers: 102,
        genres: ["Fantasy"],
        cover: {
          url: "https://assets.hardcover.app/x.jpg",
          width: 600,
          height: 900,
        },
        description: [{ text: "A rogue returns." }],
      },
    ]);
  });

  it("leaves out young adult, written out or as YA", () => {
    const books = toUpcoming([
      { ...raw, id: 1 },
      {
        ...raw,
        id: 2,
        cached_tags: { Genre: [{ tag: "Fantasy" }, { tag: "Young Adult" }] },
      },
      { ...raw, id: 3, cached_tags: { Genre: [{ tag: "YA" }] } },
    ]);
    expect(books.map((book) => book.id)).toEqual([1]);
  });

  it("leaves out romance and romantasy, even alongside fantasy", () => {
    const books = toUpcoming([
      { ...raw, id: 1 },
      {
        ...raw,
        id: 2,
        cached_tags: { Genre: [{ tag: "Fantasy" }, { tag: "Romantasy" }] },
      },
      { ...raw, id: 3, cached_tags: { Genre: [{ tag: "Romance" }] } },
    ]);
    expect(books.map((book) => book.id)).toEqual([1]);
  });

  it("drops books without a title or date, and covers without a size", () => {
    const books = toUpcoming([
      { ...raw, title: null },
      { ...raw, id: 2, release_date: null },
      {
        ...raw,
        id: 3,
        cached_image: { url: "https://assets.hardcover.app/y.jpg" },
      },
    ]);
    expect(books.map((book) => book.id)).toEqual([3]);
    expect(books[0].cover).toBeNull();
  });

  it("shortens long descriptions at a word", () => {
    const [book] = toUpcoming([{ ...raw, description: "word ".repeat(600) }]);
    const text = book.description!.map((run) => run.text).join("");
    expect(text.length).toBeLessThanOrEqual(2001);
    expect(text).toMatch(/word…$/);
  });
});

describe("genresIn", () => {
  it("finds every genre the tags name", () => {
    expect(
      genresIn(["Science Fiction", "LGBTQ", "Horror", "Literary Fiction"]),
    ).toEqual(["Science Fiction", "Horror", "Literary Fiction"]);
    expect(genresIn(["Historical Fiction", "History"])).toEqual([
      "Historical Fiction",
      "History",
    ]);
  });
});

describe("byMonth", () => {
  it("groups by month, by day within it, the most anticipated first on a day", () => {
    const books = toUpcoming([
      {
        ...raw,
        id: 1,
        title: "One",
        release_date: "2026-11-03",
        users_count: 10,
      },
      {
        ...raw,
        id: 2,
        title: "Two",
        release_date: "2026-10-27",
        users_count: 5,
      },
      {
        ...raw,
        id: 3,
        title: "Three",
        release_date: "2026-11-03",
        users_count: 90,
      },
    ]);
    expect(
      byMonth(books).map(({ month, books }) => [month, books.map((b) => b.id)]),
    ).toEqual([
      ["2026-10", [2]],
      ["2026-11", [3, 1]],
    ]);
  });
});

describe("isEarlier", () => {
  it("is a book from a month before this one, not just an earlier day", () => {
    const [october, november] = toUpcoming([
      { ...raw, id: 1, release_date: "2026-10-31" },
      { ...raw, id: 2, release_date: "2026-11-01" },
    ]);
    expect(isEarlier(october, "2026-11-24")).toBe(true);
    expect(isEarlier(november, "2026-11-24")).toBe(false);
  });
});

describe("favouriteGenres", () => {
  it("ranks the genres read most", () => {
    expect(
      favouriteGenres(
        [["Horror"], ["Fantasy"], ["Horror"], ["Literary Fiction"], []],
        2,
      ),
    ).toEqual(["Horror", "Fantasy"]);
  });
});

describe("matchesGenres", () => {
  it("shows everything when no genre is picked", () => {
    const [book] = toUpcoming([raw]);
    expect(matchesGenres(book, new Set())).toBe(true);
    expect(matchesGenres(book, new Set(["Fantasy"]))).toBe(true);
    expect(matchesGenres(book, new Set(["Horror"]))).toBe(false);
  });
});

describe("recent books", () => {
  const books = toUpcoming([
    { ...raw, id: 1, release_date: "2026-09-02", users_count: 40 },
    { ...raw, id: 2, release_date: "2026-10-11", users_count: 5 },
    { ...raw, id: 3, release_date: "2026-10-12", users_count: 90 },
  ]);

  it("counts a book out from its release day", () => {
    expect(books.map((book) => isOut(book, "2026-10-11"))).toEqual([
      true,
      true,
      false,
    ]);
  });

  it("lists books that are out newest first", () => {
    const out = books.filter((book) => isOut(book, "2026-10-11"));
    expect(
      byMonth(out, true).map(({ month, books }) => [
        month,
        books.map((b) => b.id),
      ]),
    ).toEqual([
      ["2026-10", [2]],
      ["2026-09", [1]],
    ]);
  });
});

describe("titleKey", () => {
  it("matches titles with and without a subtitle", () => {
    expect(titleKey("Ninth House: A Novel")).toBe(titleKey("Ninth House"));
    expect(titleKey("The Fisherman (Hardcover)")).toBe(titleKey("Fisherman"));
  });
});

describe("descriptionRuns", () => {
  it("keeps italics and bold, breaks lines, and drops other tags", () => {
    expect(
      descriptionRuns(
        'They tell visitors, <i>we’re a quaint people.</i> Mind <b>your</b> step &amp; <a href="x">this</a>.<br>Next line',
      ),
    ).toEqual([
      { text: "They tell visitors, " },
      { text: "we’re a quaint people.", italic: true },
      { text: " Mind " },
      { text: "your", bold: true },
      { text: " step & this.\nNext line" },
    ]);
  });

  it("turns paragraphs into blank lines and never keeps markup", () => {
    expect(
      descriptionRuns("<p>One.</p><p>Two &#8212; <script>x</script>three.</p>"),
    ).toEqual([{ text: "One.\n\nTwo — xthree." }]);
  });
});

describe("isComingSoon", () => {
  const today = "2026-12-17";

  it("goes by the release date when there is one", () => {
    expect(
      isComingSoon({ published_year: 2027, releaseDate: "2026-12-10" }, today),
    ).toBe(false);
    expect(
      isComingSoon({ published_year: 2026, releaseDate: "2026-12-18" }, today),
    ).toBe(true);
    expect(
      isComingSoon({ published_year: 2026, releaseDate: "2026-12-17" }, today),
    ).toBe(false);
  });

  it("believes nanami when it says something isn't out yet", () => {
    expect(
      isComingSoon({ published_year: 2026, status: { notOut: true } }, today),
    ).toBe(true);
    expect(
      isComingSoon({ published_year: 2026, status: { notOut: false } }, today),
    ).toBe(false);
    expect(
      isComingSoon(
        {
          published_year: 2026,
          releaseDate: "2026-10-01",
          status: { notOut: true },
        },
        today,
      ),
    ).toBe(false);
  });

  it("falls back to a year still to come, never to this year", () => {
    expect(isComingSoon({ published_year: 2027 }, today)).toBe(true);
    expect(
      isComingSoon({ published_year: 2026, releaseDate: null }, today),
    ).toBe(false);
    expect(isComingSoon({ published_year: 1999 }, today)).toBe(false);
    expect(isComingSoon({ published_year: null }, today)).toBe(false);
  });
});

describe("releaseDates", () => {
  it("finds a queued book by the title the page matches on", () => {
    const [book] = toUpcoming([raw]);
    expect(
      releaseDates([book]).get(titleKey("The Thrice-Bound Fool: A Novel")),
    ).toBe("2026-10-13");
  });
});

describe("withoutRepeats", () => {
  const entry = (
    id: number,
    title: string,
    readers: number,
    over: Partial<HardcoverBook> = {},
  ) =>
    toUpcoming([
      {
        ...raw,
        id,
        title,
        users_count: readers,
        release_date: "2027-01-19",
        ...over,
      },
    ])[0];

  it("keeps the better known of a book listed plain and as a novel", () => {
    const plain = entry(1, "Paradox Inc", 40);
    const novel = entry(2, "Paradox Inc.: A Novel", 9);
    expect(withoutRepeats([novel, plain])).toEqual([plain]);
    expect(withoutRepeats([plain, novel])).toEqual([plain]);
  });

  it("keeps books that only share a start of the title, or an author, or a date", () => {
    const books = [
      entry(1, "Dune: Messiah", 10),
      entry(2, "Dune", 10),
      entry(3, "Dune", 10, { release_date: "2027-02-02" }),
      entry(4, "Dune", 10, {
        cached_contributors: [{ author: { name: "Someone Else" } }],
      }),
    ];
    expect(withoutRepeats(books)).toHaveLength(4);
  });
});
