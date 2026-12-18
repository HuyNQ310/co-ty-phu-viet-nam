import { expect, it } from "vitest";
import { seasonFor, skyFor } from "./weather.js";

it("cycles through four seasons every sixteen rounds", () => {
  expect([1, 4, 5, 8, 9, 12, 13, 16, 17].map((v) => seasonFor(v))).toEqual([
    "spring",
    "spring",
    "summer",
    "summer",
    "autumn",
    "autumn",
    "winter",
    "winter",
    "spring",
  ]);
});
it("cycles every two rounds and lets storms override the sky", () => {
  expect([1, 2, 3, 4, 5, 6, 7].map((round) => skyFor({ round }))).toEqual([
    "clear",
    "clear",
    "cloudy",
    "cloudy",
    "rain",
    "rain",
    "clear",
  ]);
  expect(
    skyFor({
      round: 1,
      worldEvent: { kind: "storm", tiles: [], transfers: [] },
    }),
  ).toBe("storm");
  expect(skyFor(null)).toBe("clear");
});
