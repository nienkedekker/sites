"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { User } from "@supabase/supabase-js";
import { hasSessionCookie } from "@/utils/supabase/session-cookie";

// Loaded on demand: it's most of the JavaScript a visitor would download, for
// something only a signed-in browser uses
const loadSupabase = () =>
  import("@/utils/supabase/browser").then((m) => m.supabaseBrowser);

interface AuthState {
  user: User | null;
  isLoggedIn: boolean;
  loading: boolean;
  syncSession: () => Promise<void>;
}

const noSubscription = () => () => {};

const AuthCtx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const version = useRef(0);
  const watching = useRef<(() => void) | null>(null);
  // Counts mounts, so a load that outlives its mount (StrictMode mounts
  // twice) doesn't subscribe a second time
  const generation = useRef(0);

  const watch = useCallback(async () => {
    if (watching.current) return;
    const mount = generation.current;
    watching.current = () => {};
    const supabase = await loadSupabase();
    if (mount !== generation.current) return;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      version.current++;
      setUser(session?.user ?? null);
      setLoading(false);
    });
    watching.current = () => data.subscription.unsubscribe();
  }, []);

  // Ends the subscription, and any load still on its way to making one
  const stop = useCallback(() => {
    generation.current++;
    watching.current?.();
    watching.current = null;
  }, []);

  useEffect(() => {
    if (hasSessionCookie(document.cookie)) void watch();

    return stop;
  }, [watch, stop]);

  // The browser client doesn't notice session cookies a server action set, and
  // getSession reads them without emitting an auth event
  const syncSession = useCallback(async () => {
    const seen = version.current;
    const supabase = await loadSupabase();
    const { data } = await supabase.auth.getSession();
    if (seen !== version.current) return;
    setUser(data.session?.user ?? null);
    setLoading(false);
    void watch();
  }, [watch]);

  // No session cookie means nobody to wait for. The server and the first
  // render of the browser both wait, so they agree on what to draw
  const visitor = useSyncExternalStore(
    noSubscription,
    () => !hasSessionCookie(document.cookie),
    () => false,
  );
  const waiting = loading && !visitor;

  const value = useMemo<AuthState>(
    () => ({ user, isLoggedIn: !!user, loading: waiting, syncSession }),
    [user, waiting, syncSession],
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthCtx);
  if (!ctx) {
    throw new Error("useAuth must be used within <AuthProvider>");
  }
  return ctx;
}
