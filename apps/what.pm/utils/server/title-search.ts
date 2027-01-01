import "server-only";
import { googleBookSearch } from "./google-books";
import { googleCoverUrl } from "./covers";
import { isGoogleVolumeId } from "@/utils/data/external-ids";
import { isbnOf } from "@/utils/data/isbn";
import { rankBooks } from "./rank-books";
import { cacheLife } from "next/cache";
import { ITEM_TYPES } from "@/utils/constants/app";
import type { ValidItemType } from "@/types/shared";
import type { ExternalResult, SeasonYears } from "@/types/external-api";
import {
  getJson,
  openLibraryJson,
  posterUrl,
  tmdbUrl,
  yearOf,
} from "@/utils/server/external-api";

const LIMIT = 6;

async function libraryBooks(
  query: string,
  discover = false,
  splitAuthor = discover,
): Promise<ExternalResult[]> {
  const url = new URL("https://openlibrary.org/search.json");
  const parts = splitAuthor && query.match(/^(.+?) by (.+)$/i);
  if (parts) {
    url.searchParams.set("title", parts[1]);
    url.searchParams.set("author", parts[2]);
  } else url.searchParams.set("q", query);
  url.searchParams.set(
    "fields",
    "key,title,author_name,first_publish_year,cover_i",
  );
  url.searchParams.set("limit", String(discover ? 30 : LIMIT));

  const data = await openLibraryJson<{
    docs: {
      key: string;
      title: string;
      author_name?: string[];
      first_publish_year?: number;
      cover_i?: number;
    }[];
  }>(url);

  // “by” can also be part of the title.
  if (parts && !data.docs.length) return libraryBooks(query, true, false);
  return data.docs.map((doc) => ({
    id: doc.key,
    title: doc.title,
    year: doc.first_publish_year ?? null,
    creator: doc.author_name?.[0] ?? null,
    cover: doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
      : null,
  }));
}

async function googleBooks(query: string): Promise<ExternalResult[]> {
  const volumes = await googleBookSearch(query, AbortSignal.timeout(2500));
  return volumes.flatMap(({ id, volumeInfo: info }) => {
    if (!isGoogleVolumeId(id) || !info?.title) return [];
    return [
      {
        id,
        title: info.title,
        creator: info.authors?.[0] ?? null,
        year: yearOf(info.publishedDate),
        cover: googleCoverUrl(info.imageLinks?.thumbnail),
      },
    ];
  });
}

async function discoverBooks(query: string) {
  const isbn = isbnOf(query);
  const [library, google] = await Promise.allSettled([
    libraryBooks(isbn ?? query, true),
    googleBooks(isbn ? `isbn:${isbn}` : query),
  ]);
  const primary = library.status === "fulfilled" ? library.value : [];
  const secondary = google.status === "fulfilled" ? google.value : [];
  if (library.status === "rejected" && !secondary.length) throw library.reason;
  if (google.status === "rejected" && !primary.length) throw google.reason;
  return rankBooks(isbn ? "" : query, [...primary, ...secondary]).slice(0, 30);
}

async function directorsOf(id: number) {
  "use cache: remote";
  cacheLife("weeks");
  const data = await getJson<{ crew: { job: string; name: string }[] }>(
    tmdbUrl(`/movie/${id}/credits`),
  );
  const names = data.crew
    .filter((person) => person.job === "Director")
    .map((person) => person.name);
  return names.length > 0 ? names.join(", ") : null;
}

type Movie = {
  id: number;
  title: string;
  release_date?: string;
  poster_path?: string | null;
};

async function moviesDirectedBy(query: string): Promise<Movie[]> {
  const words = query.toLowerCase().split(/\s+/);
  const people = await getJson<{ results: { id: number; name: string }[] }>(
    tmdbUrl("/search/person", { query, include_adult: "false" }),
  );
  const person = people.results.find((result) =>
    words.every((word) => result.name.toLowerCase().includes(word)),
  );
  if (!person) return [];

  const credits = await getJson<{
    crew: (Movie & { job: string; popularity: number })[];
  }>(tmdbUrl(`/person/${person.id}/movie_credits`));
  const today = new Date().toISOString().slice(0, 10);

  return credits.crew
    .filter(
      (movie) =>
        movie.job === "Director" &&
        movie.release_date &&
        movie.release_date <= today,
    )
    .filter((movie, i, all) => all.findIndex((m) => m.id === movie.id) === i)
    .sort((a, b) => b.popularity - a.popularity);
}

async function searchMovies(query: string): Promise<ExternalResult[]> {
  const [byTitle, byDirector] = await Promise.all([
    getJson<{ results: Movie[] }>(
      tmdbUrl("/search/movie", { query, include_adult: "false" }),
    ).then((data) => data.results),
    moviesDirectedBy(query).catch(() => []),
  ]);
  const exactTitle = byTitle.some(
    (movie) => movie.title.toLowerCase() === query.toLowerCase(),
  );
  const movies = byDirector.length > 0 && !exactTitle ? byDirector : byTitle;

  return Promise.all(
    movies.slice(0, LIMIT).map(async (movie) => ({
      id: String(movie.id),
      title: movie.title,
      year: yearOf(movie.release_date),
      creator: await directorsOf(movie.id).catch(() => null),
      cover: posterUrl(movie.poster_path),
    })),
  );
}

async function searchShows(query: string): Promise<ExternalResult[]> {
  const data = await getJson<{
    results: {
      id: number;
      name: string;
      first_air_date?: string;
      poster_path?: string | null;
    }[];
  }>(tmdbUrl("/search/tv", { query, include_adult: "false" }));

  return data.results.slice(0, LIMIT).map((show) => ({
    id: String(show.id),
    title: show.name,
    year: yearOf(show.first_air_date),
    creator: null,
    cover: posterUrl(show.poster_path),
  }));
}

export async function searchTitles(
  type: ValidItemType,
  query: string,
  scope?: "discover",
): Promise<ExternalResult[] | null> {
  const trimmed = query.trim();
  if (trimmed.length < 2 || trimmed.length > 200) return [];
  if (type !== ITEM_TYPES.BOOK && !process.env.TMDB_API_KEY) return [];

  try {
    if (type === ITEM_TYPES.BOOK)
      return scope === "discover"
        ? await discoverBooks(trimmed)
        : await libraryBooks(trimmed);
    if (type === ITEM_TYPES.MOVIE) return await searchMovies(trimmed);
    return await searchShows(trimmed);
  } catch (error) {
    console.error("Title search failed:", error);
    return null;
  }
}

export async function getSeasonYears(showId: string): Promise<SeasonYears> {
  if (!/^\d+$/.test(showId) || !process.env.TMDB_API_KEY) return {};

  try {
    const data = await getJson<{
      seasons: { season_number: number; air_date?: string | null }[];
    }>(tmdbUrl(`/tv/${showId}`));

    const years: SeasonYears = {};
    for (const season of data.seasons) {
      const year = yearOf(season.air_date ?? undefined);
      if (season.season_number > 0 && year) years[season.season_number] = year;
    }
    return years;
  } catch (error) {
    console.error("Season lookup failed:", error);
    return {};
  }
}
