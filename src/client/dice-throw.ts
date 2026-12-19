// Seconds. The slowest throw, including the second die and result, fits the
// server's existing animation allowance. The dice values never depend on force.
export function diceThrow(power = 55) {
  const force = Math.max(0, Math.min(1, power / 100));
  const windUp = 0.08 - force * 0.04;
  const flight = 0.72 - force * 0.24;
  const stagger = 0.05 - force * 0.025;
  const reveal = windUp + flight + stagger + 0.015;
  return {
    windUp,
    flight,
    stagger,
    reveal,
    duration: reveal + 0.32,
    reach: 0.85 + force * 3.15,
    height: 0.34 + force * 1.9,
    turns: 1 + Math.round(force * 2),
  };
}
