"use client";

import { useSearchParams } from "next/navigation";
import SearchForm from "@/components/features/search/search-form";
import type { SearchContext } from "@/utils/data/search-context";

// The browser reads the query, so one static page answers every /search?q=
// link instead of the server rendering each
export function SearchFromUrl(context: SearchContext) {
  const initialQuery = useSearchParams().get("q")?.slice(0, 100) ?? "";
  return <SearchForm {...context} initialQuery={initialQuery} />;
}
