import { describe, expect, it } from "vitest";
import {
  earlierMonths,
  onlyEarlier,
  withoutEarlier,
} from "@/utils/data/earlier";
import { titleKey, type UpcomingBook } from "@/utils/data/upcoming";

const book = (
  id: number,
  title: string,
  releaseDate: string,
): UpcomingBook => ({
  id,
  slug: null,
  title,
  authors: [],
  releaseDate,
  readers: 10,
  genres: [],
  cover: null,
  description: null,
});

const today = "2026-12-17";
const books = [
  book(1, "Oct", "2026-10-30"),
  book(2, "Nov A", "2026-11-02"),
  book(3, "Nov B", "2026-11-20"),
  book(4, "This month, out", "2026-12-01"),
  book(5, "This month, coming", "2026-12-25"),
  book(6, "Next year", "2027-02-01"),
];

describe("earlier months", () => {
  it("splits the books at the start of this month", () => {
    expect(onlyEarlier(books, today).map((b) => b.id)).toEqual([1, 2, 3]);
    expect(withoutEarlier(books, today).map((b) => b.id)).toEqual([4, 5, 6]);
  });

  it("neither list repeats or drops a book", () => {
    const ids = [...onlyEarlier(books, today), ...withoutEarlier(books, today)]
      .map((b) => b.id)
      .sort();
    expect(ids).toEqual(books.map((b) => b.id).sort());
  });

  it("lists the earlier months oldest first", () => {
    expect(earlierMonths(books, today, new Set())).toEqual({
      shown: ["2026-10", "2026-11"],
      withHidden: ["2026-10", "2026-11"],
    });
  });

  it("leaves a month out until its hidden books are shown again", () => {
    const hidden = new Set([titleKey("Oct")]);
    expect(earlierMonths(books, today, hidden)).toEqual({
      shown: ["2026-11"],
      withHidden: ["2026-10", "2026-11"],
    });
  });

  it("has nothing earlier when every book is this month or later", () => {
    expect(
      earlierMonths(withoutEarlier(books, today), today, new Set()),
    ).toEqual({ shown: [], withHidden: [] });
  });
});
