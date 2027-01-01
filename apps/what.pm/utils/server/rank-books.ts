import type { ExternalResult } from "@/types/external-api";

const key = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

// Open Library works come first so alternate editions keep a stable queue id.
export function rankBooks(query: string, books: ExternalResult[]) {
  const wanted = key(query);
  const words = wanted.split(" ").filter((word) => word !== "by");
  const seen = new Map<string, ExternalResult>();
  const ids = new Set<string>();
  for (const book of books) {
    if (ids.has(book.id)) continue;
    ids.add(book.id);
    const identity = book.creator
      ? key(book.title) + "|" + key(book.creator)
      : book.id;
    const existing = seen.get(identity);
    if (existing) {
      existing.cover ??= book.cover;
      existing.year ??= book.year;
    } else seen.set(identity, { ...book });
  }
  function score(book: ExternalResult) {
    if (!wanted || !words.length) return 0;
    const title = key(book.title);
    if (title === wanted) return 100;
    const author = key(book.creator ?? "");
    const tokens = new Set((title + " " + author).split(" "));
    const coverage =
      words.filter((word) => tokens.has(word)).length / words.length;
    return (
      coverage * 60 +
      (wanted.startsWith(title + " ") ? 20 : 0) +
      (title.startsWith(wanted) ? 10 : 0) +
      (author === wanted ? 15 : 0)
    );
  }
  return [...seen.values()]
    .map((book) => ({ book, score: score(book) }))
    .sort((a, b) => b.score - a.score)
    .map(({ book }) => book);
}
