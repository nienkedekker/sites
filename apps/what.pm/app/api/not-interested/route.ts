import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import {
  idForUpcoming,
  readUpcomingRequest,
  serverError,
} from "@/utils/server/upcoming-book";

// A new release that isn't for me: stored as not_for_me, so new releases
// hides it from then on and the picks learn from it. The title is the one
// new releases show, so the page can match it on the next visit
export async function POST(request: NextRequest) {
  try {
    const checked = await readUpcomingRequest(request);
    if (!checked.book) return checked.response;
    const { supabase, book } = checked;

    const { found, placeholder } = await idForUpcoming(book);
    const { error } = await supabase.from("dismissed").upsert(
      {
        itemtype: "Book",
        external_id: found?.external_id ?? placeholder,
        title: book.title,
        kind: "not_for_me",
      },
      { onConflict: "itemtype,external_id" },
    );
    if (error) return serverError("hiding a new release", error);

    revalidatePath("/discover");
    return NextResponse.json({ error: null });
  } catch (error) {
    return serverError("hiding a new release", error);
  }
}

// Undo: takes the book back off the hidden list. It only touches rows this
// button wrote (not_for_me under the shown title), never a book marked read
export async function DELETE(request: NextRequest) {
  try {
    const checked = await readUpcomingRequest(request);
    if (!checked.book) return checked.response;
    const { supabase, book } = checked;

    const { error } = await supabase.from("dismissed").delete().match({
      itemtype: "Book",
      kind: "not_for_me",
      title: book.title,
    });
    if (error) return serverError("unhiding a new release", error);

    revalidatePath("/discover");
    return NextResponse.json({ error: null });
  } catch (error) {
    return serverError("unhiding a new release", error);
  }
}
