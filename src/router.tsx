import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from "react";

interface Router {
  path: string;
  /** The query string, with its "?" (or ""). Keep filters here, so going back restores them. */
  search: string;
  navigate: (to: string, opts?: { replace?: boolean }) => void;
  /** Going back stays inside the app. */
  canGoBack: boolean;
}

const Ctx = createContext<Router | null>(null);
const index = () => (history.state as { idx?: number } | null)?.idx ?? 0;
const here = () => ({ path: location.pathname, search: location.search, idx: index() });

export function RouterProvider({ children }: { children: ReactNode }) {
  const [at, setAt] = useState(here);
  useEffect(() => {
    const on = () => setAt(here());
    window.addEventListener("popstate", on);
    return () => window.removeEventListener("popstate", on);
  }, []);
  const navigate = useCallback((to: string, opts?: { replace?: boolean }) => {
    if (to === location.pathname + location.search) return;
    if (opts?.replace) history.replaceState(history.state, "", to);
    else history.pushState({ idx: index() + 1 }, "", to);
    setAt(here());
  }, []);
  const value = useMemo(() => ({ path: at.path, search: at.search, navigate, canGoBack: at.idx > 0 }), [at, navigate]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRouter(): Router {
  const r = useContext(Ctx);
  if (!r) throw new Error("useRouter needs a RouterProvider above it");
  return r;
}

const places = new Map<string, number>();

/** Remembers how far down each address was scrolled, and returns there. */
export function useScrollMemory(): void {
  const { path, search } = useRouter();
  useLayoutEffect(() => {
    const el = document.querySelector<HTMLElement>(".cx-canvas");
    if (!el) return;
    const key = path + search;
    el.scrollTop = places.get(key) ?? 0;
    const save = () => places.set(key, el.scrollTop);
    el.addEventListener("scroll", save, { passive: true });
    return () => el.removeEventListener("scroll", save);
  }, [path, search]);
}
