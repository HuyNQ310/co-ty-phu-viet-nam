// A demand-rendered board normally ticks at 30 Hz when waiting for a turn.
// Don't penalize isolated shader compilation, hidden tabs or long idle gaps.
export function frameBudget() {
  let slow = 0,
    healthy = 0,
    level = 0;
  return (ms: number) => {
    if (ms <= 0 || ms > 2000) return level;
    slow = ms > 46 ? slow + 1 : Math.max(0, slow - 2);
    healthy = ms < 39 ? healthy + 1 : 0;
    if (slow >= 6 || (ms > 140 && slow >= 3)) {
      level = Math.min(2, level + 1);
      slow = 0;
    } else if (healthy >= 180) {
      level = Math.max(0, level - 1);
      healthy = 0;
    }
    return level;
  };
}
export function boardDpr(dpr: number, level: number, low: boolean) {
  const native = low ? 1 : Math.min(1.5, Math.max(1, dpr));
  return level === 0
    ? native
    : level === 1
      ? Math.min(1.15, native * 0.9)
      : Math.min(1, native * 0.78);
}
