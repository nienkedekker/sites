import "server-only";
import type { QueueItem } from "@/components/features/up-next/up-next";
import { getUpNext } from "@/utils/data/up-next";
import { coverOf } from "@/utils/server/covers";
import { recentBooks } from "@/utils/server/hardcover";
import { hasUpcoming } from "@/utils/server/services";
import { releaseDates, titleKey } from "@/utils/data/upcoming";
import { isStale, queueStatus } from "@/utils/data/nanami";
import { getReport } from "@/utils/server/nanami";
import { hasNanami } from "@/utils/server/services";

// What nanami last said it was downloading, or nothing when it's quiet or
// unreachable: the lists work without it
async function nanamiDownloads() {
  if (!hasNanami()) return undefined;
  const report = await getReport().catch(() => null);
  return report && !isStale(report) ? report.downloads : undefined;
}

export async function loadQueue(today: string): Promise<QueueItem[]> {
  const thisYear = Number(today.slice(0, 4));
  const [upNext, dates, downloads] = await Promise.all([
    getUpNext(),
    // Only for telling books still to come from books that are out, so
    // the queue loads without it when the feed is down
    hasUpcoming()
      ? recentBooks().then(releaseDates, () => new Map<string, string>())
      : new Map<string, string>(),
    nanamiDownloads(),
  ]);
  return Promise.all(
    upNext.map(async (item) => ({
      ...item,
      cover: await coverOf(item),
      releaseDate:
        item.itemtype === "Book"
          ? (dates.get(titleKey(item.title)) ?? null)
          : null,
      status: queueStatus(
        downloads,
        item.itemtype,
        item.title,
        item.published_year,
        thisYear,
      ),
    })),
  );
}
