import { NextRequest, NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { onlyEarlier } from "@/utils/data/earlier";
import { renderTime } from "@/utils/server/clock";
import { recentBooks } from "@/utils/server/hardcover";
import { hasUpcoming } from "@/utils/server/services";
import { serverError } from "@/utils/server/upcoming-book";
import { createClientForServer } from "@/utils/supabase/server";

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

// The books from months before this one, which the page leaves out until
// "Earlier" is opened. Hardcover's terms keep its data behind the login, so
// this only answers the site itself, to someone signed in
export async function GET(request: NextRequest) {
  try {
    const origin = request.headers.get("origin");
    const sameSite =
      request.headers.get("sec-fetch-site") === "same-origin" ||
      (origin !== null && new URL(origin).host === request.headers.get("host"));
    if (!sameSite) return fail("Not allowed.", 403);

    const supabase = await createClientForServer();
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      return fail("Your session has expired. Sign in again.", 401);
    }

    if (!hasUpcoming()) return NextResponse.json({ books: [] });

    const today = new Date(await renderTime()).toLocaleDateString("sv-SE", {
      timeZone: "Europe/Amsterdam",
    });
    return NextResponse.json({
      books: onlyEarlier(await recentBooks(), today),
    });
  } catch (error) {
    unstable_rethrow(error);
    return serverError("loading earlier new releases", error);
  }
}
