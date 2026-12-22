import * as THREE from "three";
import { expect, it } from "vitest";
import { batchCity } from "./city-batches.js";
import { boardDpr, frameBudget } from "./frame-budget.js";

it("ignores long idle gaps and reduces resolution only on sustained load", () => {
  const sample = frameBudget();
  expect(sample(9000)).toBe(0);
  expect(sample(160)).toBe(0);
  for (let i = 0; i < 100; i++) expect(sample(33)).toBe(0);
  for (let i = 0; i < 12; i++) sample(54);
  expect(sample(54)).toBe(2);
  for (let i = 0; i < 360; i++) sample(32);
  expect(sample(33)).toBe(0);
  expect(boardDpr(3, 0, false)).toBe(1.5);
  expect(boardDpr(3, 2, false)).toBe(1);
});
it("preserves the moving parts, painted surfaces and transforms when batching a town", () => {
  const root = new THREE.Group();
  root.position.set(12, 1, 3);
  const moving = new THREE.Group();
  moving.name = "moving";
  const make = () =>
    new THREE.Mesh(
      new THREE.BoxGeometry(),
      new THREE.MeshStandardMaterial({ color: "#ff0000" }),
    );
  const train = make();
  moving.add(train);
  root.add(moving);
  const pieces = [make(), make(), make()];
  pieces[1].position.x = 4;
  root.add(...pieces);
  const dispose = batchCity(root);
  const merged = root.children.at(-1) as THREE.Mesh;
  expect(merged.geometry.getAttribute("color").getX(0)).toBe(1);
  merged.geometry.computeBoundingBox();
  expect(merged.geometry.boundingBox?.max.x).toBeCloseTo(4.5);
  expect(pieces.every((p) => !p.visible)).toBe(true);
  expect(train.visible).toBe(true);
  dispose();
  expect(root.children).toHaveLength(4);
  expect(pieces.every((p) => p.visible)).toBe(true);
});
