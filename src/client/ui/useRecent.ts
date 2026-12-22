import { useEffect, useReducer } from "react";

// Expiry follows the original receipt time, even during a burst or a background tab.
export function useRecent<T extends { received: number }>(
  items: readonly T[],
  lifetime: number,
) {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const now = Date.now();
  const live = items.filter((item) => item.received + lifetime > now);
  const deadline = Math.min(...live.map((item) => item.received + lifetime));
  useEffect(() => {
    if (!Number.isFinite(deadline)) return;
    let timer: number;
    function expire() {
      if (Date.now() >= deadline) refresh();
      else timer = window.setTimeout(expire, deadline - Date.now());
    }
    timer = window.setTimeout(expire, Math.max(0, deadline - Date.now()));
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [deadline]);
  return live;
}
