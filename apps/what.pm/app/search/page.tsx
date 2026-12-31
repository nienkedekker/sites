import { Suspense } from "react";
import { SearchFromUrl } from "@/components/features/search/search-from-url";
import PageHeader from "@nienke/ui/page-header";
import { SearchResultsSkeleton } from "@/components/features/skeletons/search-skeleton";
import { getSearchContext } from "@/utils/data/search-context";

export default async function SearchPage() {
  // Thrown, not shown, so ISR keeps the last good page instead of the error
  const context = await getSearchContext();

  return (
    <div className="max-w-3xl">
      <PageHeader>Search</PageHeader>
      <Suspense fallback={<SearchResultsSkeleton />}>
        <SearchFromUrl {...context} />
      </Suspense>
    </div>
  );
}
