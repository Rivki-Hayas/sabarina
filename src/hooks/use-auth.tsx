import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { leaveSite } from "@/lib/site-access.functions";

type AuthState = { user: User | null; ready: boolean };
const Ctx = createContext<AuthState>({ user: null, ready: false });
export const useAuth = () => useContext(Ctx);

/** The single auth listener of the app; mounted once in the root route. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [state, setState] = useState<AuthState>({ user: null, ready: false });
  const lastId = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (lastId.current === undefined) lastId.current = data.session?.user.id ?? null;
      setState({ user: data.session?.user ?? null, ready: true });
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setState({ user: session?.user ?? null, ready: true });
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      const id = session?.user.id ?? null;
      const changed = lastId.current !== id;
      lastId.current = id;
      if (!changed && event !== "USER_UPDATED") return; // SIGNED_IN also fires on tab focus
      // Signing out also returns the development-mode pass of a manager.
      if (event === "SIGNED_OUT")
        void leaveSite()
          .catch(() => undefined)
          .then(() => router.invalidate());
      else void router.invalidate();
      if (event !== "SIGNED_OUT") void qc.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, qc]);
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}
