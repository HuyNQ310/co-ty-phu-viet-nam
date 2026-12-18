import { expect, it } from "vitest";
import { getBoard } from "../../shared/board/index.js";
import { tileColor, tileName } from "../ui/board-display.js";
import { sites } from "../ui/vietnam-sites.js";
import { siteGeometry } from "./vietnam-sites.js";

it("builds a named miniature for every Vietnamese property in both layouts", () => {
  for (const boardRule of ["legacy", "country"] as const) {
    const places = getBoard(boardRule)
      .filter((t) => t.kind === "city" || t.kind === "resort")
      .map((t) => tileName(t.index, { boardRule }, "vietnam"));
    expect(new Set(places).size).toBe(24);
    for (const name of places) {
      expect(sites[name]).toBeTruthy();
      const mesh = siteGeometry(name);
      mesh.computeBoundingBox();
      expect(mesh.boundingBox?.max.y).toBeGreaterThan(0.1);
      expect(mesh.boundingBox?.max.x).toBeLessThan(0.5);
      expect(mesh.boundingBox?.min.x).toBeGreaterThan(-0.5);
      expect(mesh.getAttribute("color").count).toBe(
        mesh.getAttribute("position").count,
      );
      mesh.dispose();
    }
  }
});
it("uses a distinct shared color for each of the eight city groups", () => {
  for (const boardRule of ["legacy", "country"] as const) {
    const colors = new Map<string, string>();
    for (const tile of getBoard(boardRule)) {
      if (tile.kind !== "city") continue;
      const color = tileColor(tile.index, { boardRule });
      if (colors.has(tile.country))
        expect(color).toBe(colors.get(tile.country));
      colors.set(tile.country, color);
    }
    expect(new Set(colors.values()).size).toBe(8);
  }
});
it("keeps the Concert miniature within the corner footprint", () => {
  const stage = siteGeometry("Concert");
  stage.computeBoundingBox();
  const box = stage.boundingBox;
  expect(box?.min.x).toBeGreaterThan(-0.5);
  expect(box?.max.x).toBeLessThan(0.5);
  expect(box?.max.y).toBeGreaterThan(0.6);
  expect(box?.min.y).toBeCloseTo(0);
  expect(stage.getAttribute("position").count).toBe(
    stage.getAttribute("color").count,
  );
  stage.dispose();
});
