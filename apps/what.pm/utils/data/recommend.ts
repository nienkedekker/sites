import type { ValidItemType } from "@/types/shared";

// What a title and author, or a lookup of them, comes to when it's matched
// to a book, movie or show
export interface Suggestion {
  itemtype: ValidItemType;
  title: string;
  creator: string;
  year: number | null;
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
