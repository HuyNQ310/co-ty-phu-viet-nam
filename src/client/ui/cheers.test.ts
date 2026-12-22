import { describe, expect, it } from "vitest";
import { type CheerSample, coalesceCheers } from "./cheers.js";

const sample = (
  kind: CheerSample["kind"],
  received: number,
  name = "Khán giả 1",
): CheerSample => ({ kind, received, name });

describe("coalesceCheers", () => {
  it("merges thirty applause cheers inside one window into a single group", () => {
    const events = Array.from({ length: 30 }, (_, index) =>
      sample("applause", 1000 + index * 15, `Khán giả ${index + 1}`),
    );
    const groups = coalesceCheers(events, 600);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ kind: "applause", count: 30, at: 1000 });
    expect(groups[0].names).toHaveLength(30);
  });

  it("keeps different kinds apart", () => {
    const groups = coalesceCheers(
      [sample("applause", 1000), sample("confetti", 1100), sample("boo", 1200)],
      600,
    );
    expect(groups.map((group) => group.kind)).toEqual([
      "applause",
      "confetti",
      "boo",
    ]);
  });

  it("starts a new group once the window has passed", () => {
    const groups = coalesceCheers(
      [sample("cheer", 1000), sample("cheer", 1500), sample("cheer", 1700)],
      600,
    );
    expect(groups.map((group) => group.count)).toEqual([2, 1]);
  });

  it("returns nothing for nothing", () => {
    expect(coalesceCheers([], 600)).toEqual([]);
  });
});
