// Seconds. The slowest throw, including the second die and result, fits the
// server's existing animation allowance. The dice values never depend on force.
export function diceThrow(power = 55) {
  const force = Math.max(0, Math.min(1, power / 100));
  const curved = force * force * 0.45 + force * 0.55;
  const windUp = 0.03 + (1 - force) * 0.05;
  const flight = 0.64 - curved * 0.22;
  const stagger = 0.025 + (1 - force) * 0.03;
  const reveal = windUp + flight + stagger + 0.015;
  return {
    windUp,
    flight,
    stagger,
    reveal,
    duration: reveal + 0.32,
    reach: 0.55 + curved * 4.0,
    height: 0.2 + curved * 2.55,
    turns: 1 + Math.round(curved * 5),
    landingShift: (force - 0.5) * 0.72,
  };
}
