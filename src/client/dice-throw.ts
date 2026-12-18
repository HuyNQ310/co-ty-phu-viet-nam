// Seconds. The slowest throw, including the second die and result, fits the
// server's existing animation allowance. The dice values never depend on force.
export function diceThrow(power = 55) {
  const force = Math.max(0, Math.min(1, power / 100));
  const windUp = 0.18 - force * 0.11;
  const flight = 1.04 - force * 0.52;
  const stagger = 0.07 - force * 0.04;
  const reveal = windUp + flight + stagger + 0.015;
  return {
    windUp,
    flight,
    stagger,
    reveal,
    duration: reveal + 0.38,
    reach: 0.94 + force * 3.45,
    height: 0.56 + force * 2.2,
    turns: 1 + Math.round(force * 3),
  };
}
