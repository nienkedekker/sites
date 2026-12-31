import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/utils/supabase/middleware";
import { markdownTarget, prefersMarkdown } from "@/utils/agents/negotiate";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const negotiable = markdownTarget(pathname).kind !== "skip";

  if (negotiable && prefersMarkdown(request.headers.get("accept"))) {
    const url = request.nextUrl.clone();
    url.pathname = pathname === "/" ? "/markdown" : `/markdown${pathname}`;
    return NextResponse.rewrite(url);
  }

  return await updateSession(request);
}

// Every run costs CPU time, so it only runs where it has something to do: on
// the protected pages, for a session cookie to keep fresh, and for a request
// that names Markdown. Next reads this at build time, so it has to be literal;
// test/proxy-matcher.test.ts keeps it in step with the protected paths
export const config = {
  matcher: [
    "/create/:path*",
    "/settings/:path*",
    "/up-next/:path*",
    "/nanami/:path*",
    "/discover/:path*",
    {
      source:
        "/((?!_next/static|_next/image|favicon.ico|api/v1|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
      has: [
        {
          type: "header",
          key: "cookie",
          value: ".*sb-[^=;]+-auth-token(?:\\.\\d+)?=.*",
        },
      ],
    },
    {
      source:
        "/((?!_next/static|_next/image|favicon.ico|api/v1|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
      has: [{ type: "header", key: "accept", value: ".*text/markdown.*" }],
    },
  ],
};
