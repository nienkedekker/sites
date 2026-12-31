import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export const protectedPaths = [
  "/create",
  "/settings",
  "/up-next",
  "/nanami",
  "/discover",
];

// The download route answers its own 401, which a fetch can read; a redirect
// would be followed and the sign-in page saved as the export
const selfAuthenticatedPaths = ["/settings/download"];

const matchesPath = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`);

export function isProtectedPathname(pathname: string) {
  return (
    protectedPaths.some((path) => matchesPath(pathname, path)) &&
    !selfAuthenticatedPaths.some((path) => matchesPath(pathname, path))
  );
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
      "Missing required Supabase environment variables. Please check NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
  }

  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  const pathname = request.nextUrl.pathname;

  const isAuthRoute =
    pathname.startsWith("/auth") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/sign-in");
  const isGuarded = !isAuthRoute && isProtectedPathname(pathname);

  // Only a guarded page needs the Auth server to vouch for the session, and
  // that's a round trip on every request of someone signed in, link prefetches
  // included. Everywhere else the proxy only keeps the session cookie fresh:
  // getSession reads it and goes to the network just to refresh one that's
  // expiring. Nothing on a public page trusts who this is. (getClaims would
  // check the token locally, but this project signs with a shared secret, not
  // keys it can fetch, so it would ask the Auth server anyway)
  // IMPORTANT: Do not add logic between createServerClient and this call
  if (!isGuarded) {
    await supabase.auth.getSession();
    return supabaseResponse;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.searchParams.set(
      "redirect",
      request.nextUrl.pathname + request.nextUrl.search,
    );
    const redirect = NextResponse.redirect(url);
    for (const cookie of supabaseResponse.cookies.getAll()) {
      redirect.cookies.set(cookie);
    }
    return redirect;
  }

  // IMPORTANT: return the same response object that carries Supabase cookies
  return supabaseResponse;
}
