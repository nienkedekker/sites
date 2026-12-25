import "server-only";
import { getCurrentYear } from "@/utils/formatters/date";
import type { AdminClient } from "@/utils/supabase/admin";

// Whatever I'm still reading or watching when the year turns belongs to the
// new year. The logged date stays as it was
export async function carryOverInProgress(
  supabase: AdminClient,
): Promise<string[]> {
  const year = getCurrentYear();
  const { data, error } = await supabase
    .from("items")
    .update({ belongs_to_year: year })
    .eq("in_progress", true)
    .lt("belongs_to_year", year)
    .select("title, season");

  if (error) throw new Error(error.message);
  return (data ?? []).map(
    ({ title, season }) => `${title}${season ? ` S${season}` : ""}`,
  );
}
