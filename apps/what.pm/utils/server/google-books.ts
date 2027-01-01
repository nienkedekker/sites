import "server-only";
import { getJson } from "./external-api";

export interface GoogleVolume {
  id: string;
  volumeInfo: {
    title?: string;
    authors?: string[];
    publishedDate?: string;
    imageLinks?: { thumbnail?: string };
  };
}

export async function googleBookSearch(query: string, signal?: AbortSignal) {
  const key = process.env.GOOGLE_API_KEY;
  if (!key) return [];
  const url = new URL("https://www.googleapis.com/books/v1/volumes");
  url.searchParams.set("q", query);
  url.searchParams.set("printType", "books");
  url.searchParams.set("maxResults", "20");
  url.searchParams.set("key", key);
  const data = await getJson<{ items?: GoogleVolume[] }>(url, { signal });
  return data.items ?? [];
}
