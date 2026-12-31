import type { TypedItem } from "@/types/shared";

export const GENRE_TAGS = new Set([
  "Japanese Fiction",
  "Korean Fiction",
  "Queer Fiction",
]);
export const NO_SUBGENRE = "Other";

// TMDB's TV genres lump these together, so movies are counted the same way
const SHARED_GENRES: Record<string, string> = {
  Action: "Action & Adventure",
  Adventure: "Action & Adventure",
  "Science Fiction": "Sci-Fi & Fantasy",
  Fantasy: "Sci-Fi & Fantasy",
  War: "War & Politics",
};

export function genresOf(item: TypedItem): string[] {
  if (item.itemtype === "Book") return item.genres;
  return [...new Set(item.genres.map((name) => SHARED_GENRES[name] ?? name))];
}

export const mainSubgenre = (item: TypedItem) =>
  item.subgenres.find((name) => !GENRE_TAGS.has(name)) ?? NO_SUBGENRE;
