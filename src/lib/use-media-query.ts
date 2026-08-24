"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

/**
 * Subscribes to a media query.
 *
 * `useSyncExternalStore` rather than state plus an effect: the server has no
 * `matchMedia`, and this is the shape that lets React render the server's
 * answer during hydration and the browser's answer immediately after, without
 * a mismatch and without a wasted render pass.
 */
export function useMediaQuery(query: string, serverValue = false) {
  const list = useMemo(
    () => (typeof window === "undefined" ? null : window.matchMedia(query)),
    [query],
  );

  const subscribe = useCallback(
    (notify: () => void) => {
      list?.addEventListener("change", notify);
      return () => list?.removeEventListener("change", notify);
    },
    [list],
  );

  return useSyncExternalStore(
    subscribe,
    () => list?.matches ?? serverValue,
    () => serverValue,
  );
}
