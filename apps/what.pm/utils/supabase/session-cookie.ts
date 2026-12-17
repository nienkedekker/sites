// @supabase/ssr keeps the session in cookies named sb-<project>-auth-token,
// split into .0, .1 and so on when it's long. The code verifier cookie of a
// sign-in that's still going shares the prefix, and isn't a session
const SESSION_COOKIE = /^sb-[^=]+-auth-token(?:\.\d+)?=/;

// Whether this browser could be signed in. Visitors have no such cookie, so
// the Supabase client, which is a lot of code, only loads for the one person
// who does
export const hasSessionCookie = (cookies: string) =>
  cookies.split(/;\s*/).some((cookie) => SESSION_COOKIE.test(cookie));
