import type { TypedItem, ValidItemType } from "@/types/shared";
import { nameKey, splitNames } from "@/utils/data/names";
import { normalizeTitle } from "@/utils/data/patterns";

export interface Suggestion {
  itemtype: ValidItemType;
  title: string;
  creator: string;
  year: number;
  reason: string;
  because: string[];
}

export interface Found {
  itemtype: ValidItemType;
  external_id: string;
  title: string;
  creator: string | null;
  year: number | null;
  based_on?: string | null;
}

export interface Dismissal {
  itemtype: string;
  external_id: string;
}

export const creatorOf = (item: TypedItem) =>
  item.itemtype === "Book"
    ? item.author
    : item.itemtype === "Movie"
      ? item.director
      : null;

const VOLUME = /^(.*?)[\s,:(–-]*(?:\bvol(?:ume)?\.?|#)\s*(\d+)\b.*$/i;

export function volumeOf(title: string) {
  const match = title.match(VOLUME);
  if (!match || !normalizeTitle(match[1])) return null;
  return { series: normalizeTitle(match[1]), volume: Number(match[2]) };
}

// Books drop their subtitle, since OpenLibrary and Google Books often
// disagree on it. Screens keep the whole title, or "Alien: Romulus" would
// match "Alien".
function titleKey(itemtype: string, title: string) {
  const volume = volumeOf(title);
  if (volume) return `${itemtype}|${volume.series}|${volume.volume}`;
  const main = itemtype === "Book" ? title.split(":")[0] : title;
  return `${itemtype}|${normalizeTitle(main)}`;
}

export interface LogIndex {
  ids: Set<string>;
  titles: Map<string, Set<string>>;
}

export function logIndex(
  items: TypedItem[],
  dismissed: Dismissal[] = [],
): LogIndex {
  const ids = new Set<string>();
  const titles = new Map<string, Set<string>>();
  for (const entry of [...items, ...dismissed]) {
    if (entry.external_id) ids.add(`${entry.itemtype}|${entry.external_id}`);
  }
  for (const item of items) {
    const key = titleKey(item.itemtype, item.title);
    const creators = titles.get(key) ?? new Set<string>();
    for (const name of splitNames(creatorOf(item))) creators.add(nameKey(name));
    titles.set(key, creators);
  }
  return { ids, titles };
}

export function isLogged(
  candidate: Pick<Found, "external_id" | "title" | "creator"> & {
    itemtype: string;
  },
  index: LogIndex,
) {
  if (index.ids.has(`${candidate.itemtype}|${candidate.external_id}`)) {
    return true;
  }
  const creators = index.titles.get(
    titleKey(candidate.itemtype, candidate.title),
  );
  if (!creators) return false;
  return splitNames(candidate.creator).some((name) =>
    creators.has(nameKey(name)),
  );
}

export function loggedSinceAdded(
  entry: Parameters<typeof isLogged>[0] & { created_at: string },
  items: TypedItem[],
) {
  const added = Date.parse(entry.created_at);
  const since = items.filter(
    (item) => item.created_at && Date.parse(item.created_at) >= added,
  );
  return isLogged(entry, logIndex(since));
}
