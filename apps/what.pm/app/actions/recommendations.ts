"use server";

import { revalidatePath, updateTag } from "next/cache";
import { WANTED_TAG } from "@/utils/constants/app";
import { getJson, tmdbUrl } from "@/utils/server/external-api";
import { createClientForServer } from "@/utils/supabase/server";
import { pickKeySchema, upNextSchema } from "@/utils/schemas/validation";
import { VALID_ITEM_TYPES, type ValidItemType } from "@/types/shared";

type SupabaseServer = Awaited<ReturnType<typeof createClientForServer>>;

const SIGNED_OUT_ERROR = "Your session has expired. Sign in again.";

async function isSignedIn(supabase: SupabaseServer) {
  const { data } = await supabase.auth.getUser();
  return Boolean(data.user);
}

function pickKey(formData: FormData) {
  const parsed = pickKeySchema.safeParse(Object.fromEntries(formData));
  return parsed.success
    ? { itemtype: parsed.data.itemtype, external_id: parsed.data.externalId }
    : null;
}

export async function removeWanted(
  formData: FormData,
): Promise<{ error: string | null }> {
  try {
    const key = pickKey(formData);
    if (!key) return { error: "Invalid request." };

    const supabase = await createClientForServer();
    if (!(await isSignedIn(supabase))) return { error: SIGNED_OUT_ERROR };

    const { error } = await supabase.from("wanted").delete().match(key);
    if (error) {
      console.error("Database error removing wanted item:", error);
      return { error: "Unable to remove that. Please try again." };
    }

    updateTag(WANTED_TAG);
    revalidatePath("/discover");
    return { error: null };
  } catch (error) {
    console.error("Unexpected error in removeWanted:", error);
    return { error: "Something went wrong. Please try again." };
  }
}

async function showCreator(id: string) {
  const show = await getJson<{ created_by?: { name: string }[] }>(
    tmdbUrl(`/tv/${id}`),
  );
  const names = show.created_by?.map(({ name }) => name) ?? [];
  return names.length > 0 ? names.join(", ") : null;
}

export async function addUpNext(
  formData: FormData,
): Promise<{ error: string | null }> {
  try {
    const parsed = upNextSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { error: "Pick a match from the list first." };
    const { itemtype, externalId, title } = parsed.data;
    const year = Number(formData.get("year"));

    const supabase = await createClientForServer();
    if (!(await isSignedIn(supabase))) return { error: SIGNED_OUT_ERROR };

    const creator =
      parsed.data.creator ||
      (itemtype === "Show"
        ? await showCreator(externalId).catch(() => null)
        : null);
    const { error } = await supabase.from("wanted").upsert(
      {
        itemtype,
        external_id: externalId,
        title,
        creator,
        published_year: Number.isInteger(year) && year > 0 ? year : null,
      },
      { onConflict: "itemtype,external_id" },
    );
    if (error) {
      console.error("Database error adding to up next:", error);
      return { error: "Unable to add that. Please try again." };
    }

    updateTag(WANTED_TAG);
    revalidatePath("/discover");
    return { error: null };
  } catch (error) {
    console.error("Unexpected error in addUpNext:", error);
    return { error: "Something went wrong. Please try again." };
  }
}
