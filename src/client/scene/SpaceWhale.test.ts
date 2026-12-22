import { describe, expect, it } from "vitest";
import { CAMERA_OFFSET, LOT_TOP } from "./board-layout.js";
import {
  SPACE_WHALE_ORBIT_SPEED,
  SPACE_WHALE_SWAY_AMPLITUDE,
  SPACE_WHALE_TARGET_LENGTH,
  spaceWhaleOrbitRadius,
  spaceWhalePose,
} from "./SpaceWhale.js";

function projectToCamera(p: readonly [number, number, number]) {
  const sub = (a: readonly number[], b: readonly number[]) => [
    a[0] - b[0],
    a[1] - b[1],
    a[2] - b[2],
  ];
  const dot = (a: readonly number[], b: readonly number[]) =>
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = (a: readonly number[]) => {
    const l = Math.hypot(a[0], a[1], a[2]);
    return [a[0] / l, a[1] / l, a[2] / l];
  };
  const cross = (a: readonly number[], b: readonly number[]) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const target = [0, LOT_TOP, 0];
  const fwd = norm(sub(target, CAMERA_OFFSET));
  const right = norm(cross(fwd, [0, 1, 0]));
  const up = cross(right, fwd);
  const d = sub(p, target);
  return [dot(d, right), dot(d, up)] as const;
}

describe("SpaceWhale orbit geometry", () => {
  it("clears board corners across 32, 40, and 48-tile board sizes", () => {
    const halfWingspan = SPACE_WHALE_TARGET_LENGTH * 0.35;
    for (const boardHalf of [5.05, 6.05, 7.05]) {
      const cornerDist = Math.hypot(boardHalf, boardHalf);
      const radius = spaceWhaleOrbitRadius(boardHalf);
      expect(radius - halfWingspan).toBeGreaterThan(cornerDist + 1.0);
    }
  });

  it("stays outside the orthographic board diamond for a full orbit", () => {
    for (const boardHalf of [5.05, 6.05, 7.05]) {
      const rx = boardHalf * Math.SQRT2;
      const ry = (boardHalf * Math.SQRT2) / Math.sqrt(3);
      for (let i = 0; i < 32; i++) {
        const theta = (i * Math.PI * 2) / 32;
        const time = theta / SPACE_WHALE_ORBIT_SPEED;
        const pose = spaceWhalePose(time, boardHalf);
        const [cx, cy] = projectToCamera(pose.position);
        const diamondRatio = Math.abs(cx) / rx + Math.abs(cy) / ry;
        expect(diamondRatio).toBeGreaterThan(1.15);
      }
    }
  });

  it("swims nose-first (+Z) along the counter-clockwise orbital tangent", () => {
    for (let i = 0; i < 16; i++) {
      const theta = (i * Math.PI * 2) / 16;
      const time = theta / SPACE_WHALE_ORBIT_SPEED;
      const pose = spaceWhalePose(time, 5.05);
      const [, yaw] = pose.rotation;
      // Local +Z rotated by Y-yaw maps to (sin(yaw), 0, cos(yaw))
      const fwdX = Math.sin(yaw);
      const fwdZ = Math.cos(yaw);
      // Tangent for (cos(theta), sin(theta)) is (-sin(theta), cos(theta))
      const tanX = -Math.sin(theta);
      const tanZ = Math.cos(theta);
      const alignment = fwdX * tanX + fwdZ * tanZ;
      expect(alignment).toBeGreaterThan(
        Math.cos(SPACE_WHALE_SWAY_AMPLITUDE) - 0.001,
      );
    }
  });
});
