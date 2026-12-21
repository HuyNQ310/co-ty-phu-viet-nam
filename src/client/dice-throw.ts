// Only the server decides the faces. Both renderers sample this same trajectory.
export function diceThrow(power = 55) {
  const percent = Math.round(Math.max(0, Math.min(100, power)));
  const tier = percent <= 25 ? 1 : percent <= 50 ? 2 : percent <= 80 ? 3 : 4;
  const f = percent / 100;
  const windUp = 0.075 * (1 - f),
    flight = 1.04 - 0.48 * f - 0.045 * (tier - 1),
    stagger = 0.05 - 0.03 * f;
  const reveal = windUp + flight + stagger + 0.015;
  return {
    percent,
    tier,
    windUp,
    flight,
    stagger,
    reveal,
    duration: reveal + 0.36,
    reach: 0.7 + 3.4 * f,
    height: [0.12, 0.52, 1.18, 1.85][tier - 1] * (1 + 0.28 * f),
    turns: [1, 2, 4, 6][tier - 1],
    landingShift: (f - 0.5) * 0.72,
    trail: tier >= 3,
    impact: tier === 4,
  };
}
export type ThrowMotion = ReturnType<typeof diceThrow>;
export function travel(t: number) {
  return t < 0.6 ? 1.25 * t : 1 - 0.25 * ((1 - t) / 0.4) ** 2;
}
export function lift(t: number, m: ThrowMotion) {
  if (m.tier === 1)
    return (
      0.12 * Math.max(0, 1 - t / 0.6) +
      0.04 * Math.abs(Math.sin(t * Math.PI * 3)) * (1 - t)
    );
  const u = t < 0.6 ? t / 0.6 : t < 0.86 ? (t - 0.6) / 0.26 : (t - 0.86) / 0.14;
  const scale = t < 0.6 ? 1 : t < 0.86 ? 0.2 : 0.05;
  return Math.max(
    0,
    4 * u * (1 - u) * m.height * scale + (t < 0.6 ? 0.16 * (1 - u) : 0),
  );
}
export function jolt(t: number, m: ThrowMotion) {
  if (!m.impact || t <= 0.6 || t >= 1) return 0;
  const u = (t - 0.6) / 0.4;
  return 0.1 * Math.sin(6 * Math.PI * u) * (1 - u);
}
