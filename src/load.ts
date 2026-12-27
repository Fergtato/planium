import { useCallback, useEffect, useRef, useState } from "react";
import { message } from "./api";

/** Loads something for a page. Old data stays while newer data comes. */
export function useLoad<T>(get: (signal: AbortSignal) => Promise<T>, deps: unknown[]) {
  const [state, set] = useState<{ data?: T; error?: string }>({});
  const run = useRef(get);
  run.current = get;
  const [n, bump] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    run.current(c.signal).then((data) => !c.signal.aborted && set({ data }), (e) => !c.signal.aborted && set((s) => ({ ...s, error: message(e) })));
    return () => c.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, ...deps]);
  return { ...state, reload: useCallback(() => { set((s) => ({ data: s.data })); bump((x) => x + 1); }, []), setData: useCallback((f: (d: T | undefined) => T | undefined) => set((s) => ({ data: f(s.data) })), []) };
}
