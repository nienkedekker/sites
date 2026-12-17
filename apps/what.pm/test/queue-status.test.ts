import { describe, expect, it } from "vitest";
import { queueStatus, type Downloads } from "@/utils/data/nanami";

const downloads: Downloads = {
  items: [
    {
      title: "Hunger: A Novel",
      kind: "book",
      state: "waiting",
      detail: "Nothing found yet, looked 3 hours ago, looks again daily",
    },
    {
      title: "Old Book",
      kind: "book",
      state: "waiting",
      detail: "Nothing found yet, looks again daily",
    },
    {
      title: "Minotaur",
      kind: "movie",
      state: "waiting",
      detail: "Not out until 5 Mar 2027",
    },
    {
      title: "Dune: Part Three",
      kind: "movie",
      state: "downloading",
      progress: 41.6,
      detail: "2 GB of 5 GB",
    },
    {
      title: "Get Huge: Looksmaxxing to Death, S01E01-03",
      kind: "show",
      state: "queued",
      detail: "waiting its turn",
    },
  ],
  finished: [
    { title: "Wicker", kind: "movie", at: "2026-12-14T10:00:00+00:00" },
  ],
};

const status = (itemtype: string, title: string, year: number | null) =>
  queueStatus(downloads, itemtype, title, year, 2026);

describe("queueStatus", () => {
  it("says a book wasn't found yet, and guesses it isn't out when it's dated this year or later", () => {
    expect(status("Book", "Hunger", 2026)).toEqual({
      state: "waiting",
      text: "Nothing found yet, looked 3 hours ago, looks again daily",
      notOut: true,
    });
  });

  it("doesn't guess that an older book isn't out", () => {
    expect(status("Book", "Old Book", 1999)?.notOut).toBe(false);
  });

  it("takes Radarr's word that a movie isn't out", () => {
    expect(status("Movie", "Minotaur", 2026)).toEqual({
      state: "waiting",
      text: "Not out until 5 Mar 2027",
      notOut: true,
    });
  });

  it("shows progress while it downloads", () => {
    expect(status("Movie", "Dune: Part Three", 2026)).toEqual({
      state: "downloading",
      text: "Downloading, 42%",
      notOut: false,
    });
  });

  it("finds a show among its episodes", () => {
    expect(status("Show", "Get Huge: Looksmaxxing to Death", 2026)?.text).toBe(
      "Queued",
    );
  });

  it("says when something arrived this past week", () => {
    expect(status("Movie", "Wicker", 2023)).toEqual({
      state: "arrived",
      text: "Arrived 14 Dec",
      notOut: false,
    });
  });

  it("knows nothing about what nanami doesn't mention, or when it's quiet", () => {
    expect(status("Book", "Something Else", 2026)).toBeNull();
    expect(queueStatus(undefined, "Book", "Hunger", 2026, 2026)).toBeNull();
  });
});
