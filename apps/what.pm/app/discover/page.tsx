import { Suspense } from "react";
import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import PageHeader from "@nienke/ui/page-header";
import { DataLoadingError } from "@/components/features/error-fallbacks";
import { ItemsListSkeleton } from "@/components/features/skeletons/items-list-skeleton";
import { UpNext, type QueueItem } from "@/components/features/up-next/up-next";
import { UpcomingList } from "@/components/features/upcoming/upcoming-list";
import { fetchAllRows } from "@/utils/data/fetch-all";
import { titleKey, type UpcomingBook } from "@/utils/data/upcoming";
import { renderTime } from "@/utils/server/clock";
import { recentBooks } from "@/utils/server/hardcover";
import { hasUpcoming } from "@/utils/server/services";
import { loadQueue } from "@/utils/server/up-next-queue";
import { createClientForServer } from "@/utils/supabase/server";

// Hardcover's terms say to keep its data off public pages,
// so this is behind a login
export const metadata: Metadata = {
  title: "Discover",
  robots: { index: false },
};

export default function DiscoverPage() {
  return (
    <>
      <PageHeader className="mb-8">Discover</PageHeader>
      <Suspense fallback={<ItemsListSkeleton />}>
        <Lists />
      </Suspense>
      {hasUpcoming() && (
        <section
          id="new-books"
          aria-labelledby="new-books-heading"
          className="mt-20 scroll-mt-24"
        >
          <header className="mb-6 border-b border-rule pb-3">
            <h2
              id="new-books-heading"
              className="display display-section text-ink"
            >
              Coming out soon
            </h2>
          </header>
          <Suspense fallback={<ItemsListSkeleton />}>
            <NewReleases />
          </Suspense>
        </section>
      )}
    </>
  );
}

// What I want to read and watch: books wait for their release date and
// download once they're out, movies and shows the same through Radarr and
// Sonarr
async function Lists() {
  let queue: QueueItem[];
  let today: string;
  try {
    const [queued, now] = await Promise.all([loadQueue(), renderTime()]);
    queue = queued;
    today = new Date(now).toLocaleDateString("sv-SE", {
      timeZone: "Europe/Amsterdam",
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error loading the to read and to watch lists:", error);
    return (
      <DataLoadingError
        error={error instanceof Error ? error.message : String(error)}
      />
    );
  }
  return <UpNext items={queue} today={today} />;
}

async function NewReleases() {
  let books: UpcomingBook[];
  let upNext: string[];
  let read: string[];
  let hidden: string[];
  let today: string;
  try {
    const supabase = await createClientForServer();
    const [upcoming, logged, wanted, seen, now] = await Promise.all([
      recentBooks(),
      fetchAllRows<{ title: string }>((from, to) =>
        supabase
          .from("items")
          .select("title")
          .eq("itemtype", "Book")
          .order("id")
          .range(from, to),
      ),
      supabase.from("wanted").select("title").eq("itemtype", "Book"),
      supabase
        .from("dismissed")
        .select("title, kind")
        .eq("itemtype", "Book")
        .in("kind", ["seen", "not_for_me"]),
      renderTime(),
    ]);
    today = new Date(now).toLocaleDateString("sv-SE", {
      timeZone: "Europe/Amsterdam",
    });
    books = upcoming;
    upNext = (wanted.data ?? []).map((item) => titleKey(item.title));
    // Marked read on this page without being logged counts as read too
    const dismissed = seen.data ?? [];
    read = [...logged, ...dismissed.filter((item) => item.kind === "seen")].map(
      (item) => titleKey(item.title),
    );
    hidden = dismissed
      .filter((item) => item.kind === "not_for_me")
      .map((item) => titleKey(item.title));
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error loading recent books:", error);
    return (
      <DataLoadingError
        error={error instanceof Error ? error.message : String(error)}
      />
    );
  }
  return (
    <UpcomingList
      books={books}
      upNext={upNext}
      read={read}
      hidden={hidden}
      today={today}
    />
  );
}
