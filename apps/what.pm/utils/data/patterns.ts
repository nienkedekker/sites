import type { TypedItem } from "@/types/shared";
import { splitNames } from "@/utils/data/names";
import { localDate } from "@/utils/formatters/date";

type ItemType = TypedItem["itemtype"];

const DAY = 86_400_000;

export const daysInYear = (year: number) =>
  (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY;

export function dayOfYear(date: Date) {
  const { year, month, day } = localDate(date);
  return (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / DAY;
}

export function dayIndex(item: TypedItem, year: number): number | null {
  if (!item.created_at) return null;
  const logged = new Date(item.created_at);
  if (Number.isNaN(logged.getTime())) return null;
  const loggedYear = localDate(logged).year;
  if (loggedYear < year) return 0;
  if (loggedYear > year) return daysInYear(year) - 1;
  return dayOfYear(logged);
}

export interface PaceYear {
  year: number;
  days: Record<ItemType, number[]>;
}

export function paceYears(
  byYear: Map<number, TypedItem[]>,
  years: number[],
): PaceYear[] {
  return years.map((year) => {
    const days: Record<ItemType, number[]> = { Book: [], Movie: [], Show: [] };
    for (const item of byYear.get(year) ?? []) {
      const day = dayIndex(item, year);
      if (day !== null) days[item.itemtype].push(day);
    }
    for (const list of Object.values(days)) list.sort((a, b) => a - b);
    return { year, days };
  });
}

export function countBy(days: number[], day: number) {
  let count = 0;
  while (count < days.length && days[count] <= day) count++;
  return count;
}

function quantile(sorted: number[], q: number) {
  const at = (sorted.length - 1) * q;
  const below = Math.floor(at);
  const above = Math.ceil(at);
  return sorted[below] + (sorted[above] - sorted[below]) * (at - below);
}

export interface Typical {
  low: number;
  mid: number;
  high: number;
}

export function typicalBy(years: number[][], day: number): Typical {
  const counts = years.map((days) => countBy(days, day)).sort((a, b) => a - b);
  return {
    low: quantile(counts, 0.25),
    mid: quantile(counts, 0.5),
    high: quantile(counts, 0.75),
  };
}

export interface Rhythm {
  title: string;
  type: ItemType;
  season: number | null;
  years: number[];
  every: number;
  due: boolean;
}

export function rereadRhythms(
  items: TypedItem[],
  currentYear: number,
  hidden: ReadonlySet<string>,
): Rhythm[] {
  const groups = new Map<
    string,
    {
      title: string;
      type: ItemType;
      season: number | null;
      redo: boolean;
      years: Set<number>;
    }
  >();

  for (const item of items) {
    const makers = splitNames(
      item.itemtype === "Book"
        ? item.author
        : item.itemtype === "Movie"
          ? item.director
          : null,
    );
    if (makers.some((name) => hidden.has(name))) continue;
    const season = item.itemtype === "Show" ? item.season : null;
    const key = `${item.itemtype}|${item.title.trim().toLowerCase()}|${season ?? ""}`;
    const group = groups.get(key) ?? {
      title: item.title,
      type: item.itemtype,
      season,
      redo: false,
      years: new Set<number>(),
    };
    group.redo ||= item.redo;
    group.years.add(item.belongs_to_year);
    groups.set(key, group);
  }

  return [...groups.values()]
    .filter((group) => group.redo && group.years.size > 1)
    .map(({ title, type, season, years }) => {
      const sorted = [...years].sort((a, b) => a - b);
      const first = sorted[0];
      const last = sorted[sorted.length - 1];
      const every = (last - first) / (sorted.length - 1);
      const since = currentYear - last;
      return {
        title,
        type,
        season,
        years: sorted,
        every,
        due: since >= Math.round(every) && since <= every * 2,
      };
    })
    .sort(
      (a, b) =>
        b.years.length - a.years.length ||
        b.years[b.years.length - 1] - a.years[a.years.length - 1] ||
        a.title.localeCompare(b.title),
    );
}

export interface Adaptation {
  book: { title: string; author: string; year: number; before: boolean };
  screen: {
    title: string;
    type: "Movie" | "Show";
    year: number;
    before: boolean;
  };
}

interface Start {
  year: number;
  before: boolean;
  season: number;
}

function earliest(previous: Start | undefined, item: TypedItem): Start {
  const start = {
    year: item.belongs_to_year,
    before: item.redo,
    season: item.season ?? 0,
  };
  if (!previous) return start;
  // A show starts with its first season, even if I logged a later one sooner
  // (Game of Thrones S1 aired in 2011 but is only logged as a 2019 rewatch)
  if (start.season !== previous.season) {
    return start.season < previous.season ? start : previous;
  }
  if (start.year !== previous.year) {
    return start.year < previous.year ? start : previous;
  }
  return { ...previous, before: previous.before && start.before };
}

export const normalizeTitle = (title: string) =>
  title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/^(the|a|an) /, "")
    .replace(/\s+/g, " ")
    .trim();

const withoutBrackets = (title: string) => title.replace(/\([^)]*\)/g, " ");

const SEQUEL = /^(part|chapter|volume|vol) /;

// The books a screen title can be an adaptation of, in log order: the book
// with that very title, or one whose title it continues with a part, chapter
// or volume ("Dune" for "Dune: Part Two"). Titles are normalised once, and a
// screen only looks at the prefixes that end at a space, so it's no longer
// every book against every screen
function bookIndex(books: TypedItem[]) {
  const byTitle = new Map<string, { book: TypedItem; at: number }[]>();
  books.forEach((book, at) => {
    const title = normalizeTitle(withoutBrackets(book.title));
    if (title.length < 3) return;
    const same = byTitle.get(title) ?? [];
    same.push({ book, at });
    byTitle.set(title, same);
  });

  return (screenTitle: string) => {
    const title = normalizeTitle(withoutBrackets(screenTitle));
    const found = [...(byTitle.get(title) ?? [])];
    for (let space = title.indexOf(" "); space !== -1;) {
      if (SEQUEL.test(title.slice(space + 1))) {
        found.push(...(byTitle.get(title.slice(0, space)) ?? []));
      }
      space = title.indexOf(" ", space + 1);
    }
    return found.sort((a, b) => a.at - b.at).map(({ book }) => book);
  };
}

export function findAdaptations(items: TypedItem[]): Adaptation[] {
  const books = items.filter((item) => item.itemtype === "Book");
  const screens = items.filter(
    (item) => item.itemtype !== "Book" && item.based_on,
  );
  const booksFor = bookIndex(books);
  const authors = new Map<TypedItem, string[]>();
  const authorsOf = (book: TypedItem) => {
    const known = authors.get(book);
    if (known) return known;
    const names = splitNames(book.author).map(normalizeTitle);
    authors.set(book, names);
    return names;
  };
  const pairs = new Map<
    string,
    {
      book: TypedItem;
      screen: TypedItem;
      bookStart: Start;
      screenStart: Start;
    }
  >();

  for (const screen of screens) {
    const sources = new Set(splitNames(screen.based_on).map(normalizeTitle));
    for (const book of booksFor(screen.title)) {
      if (!authorsOf(book).some((name) => sources.has(name))) continue;

      const key = `${normalizeTitle(book.title)}|${normalizeTitle(screen.title)}`;
      const existing = pairs.get(key);
      pairs.set(key, {
        book,
        screen,
        bookStart: earliest(existing?.bookStart, book),
        screenStart: earliest(existing?.screenStart, screen),
      });
    }
  }

  const adaptations: Adaptation[] = [...pairs.values()].map(
    ({ book, screen, bookStart, screenStart }) => ({
      book: {
        title: book.title,
        author: book.author ?? "",
        year: bookStart.year,
        before: bookStart.before,
      },
      screen: {
        title: screen.title,
        type: screen.itemtype as "Movie" | "Show",
        year: screenStart.year,
        before: screenStart.before,
      },
    }),
  );

  return adaptations.sort(
    (a, b) =>
      Math.max(b.book.year, b.screen.year) -
        Math.max(a.book.year, a.screen.year) ||
      a.book.title.localeCompare(b.book.title),
  );
}

export interface TimeSpent {
  pages: number;
  booksWithPages: number;
  books: number;
  minutes: number;
  moviesWithRuntime: number;
  showsWithRuntime: number;
}

export function timeSpent(items: TypedItem[]): TimeSpent {
  const books = items.filter((item) => item.itemtype === "Book");
  const screens = items.filter((item) => item.itemtype !== "Book");
  const paged = books.filter((item) => item.pages);
  const timed = screens.filter((item) => item.runtime_minutes);
  return {
    pages: paged.reduce((sum, item) => sum + (item.pages ?? 0), 0),
    booksWithPages: paged.length,
    books: books.length,
    minutes: timed.reduce((sum, item) => sum + (item.runtime_minutes ?? 0), 0),
    moviesWithRuntime: timed.filter((item) => item.itemtype === "Movie").length,
    showsWithRuntime: timed.filter((item) => item.itemtype === "Show").length,
  };
}
