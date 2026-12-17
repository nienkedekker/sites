import { cacheLife, cacheTag } from "next/cache";
import { supabasePublic } from "@/utils/supabase/public";
import { WANTED_TAG } from "@/utils/constants/app";
import { VALID_ITEM_TYPES, type ValidItemType } from "@/types/shared";

export interface UpNextItem {
  itemtype: ValidItemType;
  external_id: string;
  title: string;
  creator: string | null;
  published_year: number | null;
  created_at: string;
}

// Everything on the list stays there until I remove it: logging the same
// book, movie or show doesn't take it off, since the list and the log are
// separate
export async function getUpNext(): Promise<UpNextItem[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(WANTED_TAG);
  const { data, error } = await supabasePublic
    .from("wanted")
    .select("itemtype, external_id, title, creator, published_year, created_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).filter((item): item is UpNextItem =>
    VALID_ITEM_TYPES.includes(item.itemtype as ValidItemType),
  );
}
