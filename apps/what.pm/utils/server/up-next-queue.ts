import "server-only";
import type { QueueItem } from "@/components/features/up-next/up-next";
import { getUpNext } from "@/utils/data/up-next";
import { coverOf } from "@/utils/server/covers";
import { recentBooks } from "@/utils/server/hardcover";
import { hasUpcoming } from "@/utils/server/services";
import { releaseDates, titleKey } from "@/utils/data/upcoming";

export async function loadQueue(): Promise<QueueItem[]> {
  const [upNext, dates] = await Promise.all([
    getUpNext(),
    // Only for telling books still to come from books that are out, so
    // the queue loads without it when the feed is down
    hasUpcoming()
      ? recentBooks().then(releaseDates, () => new Map<string, string>())
      : new Map<string, string>(),
  ]);
  return Promise.all(
    upNext.map(async (item) => ({
      ...item,
      cover: await coverOf(item),
      releaseDate:
        item.itemtype === "Book"
          ? (dates.get(titleKey(item.title)) ?? null)
          : null,
    })),
  );
}
