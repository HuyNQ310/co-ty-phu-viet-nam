import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  INNER_HALF,
  LOT_FLOOR,
  LOT_TOP,
  pawnSpot,
  SIDE_STEPS,
  setBoardLength,
  tileCenter,
  tilePoint,
} from "./board-layout.js";
import { KEY_DEPTH, lotAt, lotKeys } from "./lot-keys.js";

describe.each([32, 40, 48] as const)(
  "spaces as piano keys (%i tiles)",
  (length) => {
    it("finds the space under every lot, corner, and pawn spot", () => {
      try {
        setBoardLength(length);
        for (let tile = 0; tile < length; tile++) {
          expect(lotAt(...tileCenter(tile))).toBe(tile);
          expect(lotAt(...tilePoint(tile, 0.4, 0.8))).toBe(tile);
          expect(lotAt(...tilePoint(tile, -0.4, -0.8))).toBe(tile);
          expect(lotAt(...pawnSpot(0, tile, false))).toBe(tile);
          expect(lotAt(...pawnSpot(7, tile, true))).toBe(tile);
        }
        expect(lotAt(0, 0)).toBeNull();
        expect(lotAt(INNER_HALF - 0.1, 0)).toBeNull();
        expect(lotAt(40, 0)).toBeNull();
      } finally {
        setBoardLength(32);
      }
    });

    it("keeps the print of a pressed space above LOT_FLOOR", () => {
      expect(LOT_TOP - KEY_DEPTH).toBeGreaterThan(LOT_FLOOR);
    });

    it("moves slabs, houses, flags, markers, corner landmarks, and waiting pawns together", () => {
      try {
        setBoardLength(length);
        const targetLot = 3;
        const otherLot = 4;
        const cornerLot = SIDE_STEPS;

        const board = new THREE.Group();
        const houses = new THREE.InstancedMesh(undefined, undefined, 3);
        const transform = new THREE.Object3D();
        [targetLot, otherLot, targetLot].forEach((tile, index) => {
          const [x, z] = tilePoint(tile, 0.1 * index, 0.6);
          transform.position.set(x, LOT_TOP, z);
          transform.updateMatrix();
          houses.setMatrixAt(index, transform.matrix);
        });
        const layer = new THREE.Group();
        layer.add(houses);

        const print = new THREE.Mesh();
        const [px, pz] = tileCenter(targetLot);
        print.position.set(px, LOT_TOP, pz);
        const part = new THREE.Mesh();
        part.position.set(0.1, 0.4, 0.1);
        print.add(part);

        const shield = new THREE.Sprite();
        shield.position.set(px, LOT_TOP + 0.8, pz);
        shield.userData.lot = targetLot;

        const monument = new THREE.Mesh();
        monument.position.set(px, LOT_TOP + 0.045, pz);
        monument.userData.lot = targetLot;

        const landmark = new THREE.Group();
        landmark.userData.lot = cornerLot;

        board.add(layer, print, shield, monument, landmark);

        const waiting = new THREE.Group();
        const [pawnX, pawnZ] = pawnSpot(1, targetLot, true);
        waiting.position.set(pawnX, LOT_TOP + 0.02, pawnZ);

        const heights = () => {
          const at = (index: number) => {
            houses.getMatrixAt(index, transform.matrix);
            return transform.matrix.elements[13];
          };
          return [
            at(0),
            at(1),
            at(2),
            print.position.y,
            shield.position.y,
            monument.position.y,
            waiting.position.y,
          ];
        };

        const rest = heights();
        const keys = lotKeys(board, [waiting]);
        keys.move(targetLot, -KEY_DEPTH);
        keys.move(cornerLot, -KEY_DEPTH * 0.5);
        const pressed = heights();
        for (const index of [0, 2, 3, 4, 5, 6]) {
          expect(pressed[index]).toBeCloseTo(rest[index] - KEY_DEPTH);
        }
        expect(pressed[1]).toBe(rest[1]);
        expect(part.position.y).toBe(0.4);
        expect(landmark.position.y).toBeCloseTo(-KEY_DEPTH * 0.5);

        // hold() preserves depression after a redraw resets matrices.
        houses.setMatrixAt(
          0,
          new THREE.Matrix4().makeTranslation(px, LOT_TOP, pz),
        );
        keys.hold();
        houses.getMatrixAt(0, transform.matrix);
        expect(transform.matrix.elements[13]).toBeCloseTo(LOT_TOP - KEY_DEPTH);

        // release() returns every piece cleanly to rest.
        keys.release();
        expect(heights()).toEqual(rest);
        expect(landmark.position.y).toBe(0);
        keys.hold();
        expect(heights()).toEqual(rest);
      } finally {
        setBoardLength(32);
      }
    });

    it("moves BatchedMesh instances and leaves spare center instances untouched", () => {
      try {
        setBoardLength(length);
        const board = new THREE.Group();
        const batch = new THREE.BatchedMesh(3, 6);
        const shape = new THREE.BufferGeometry().setAttribute(
          "position",
          new THREE.Float32BufferAttribute(9, 3),
        );
        const transform = new THREE.Matrix4();
        const place = () => {
          [5, 10].forEach((tile, index) => {
            const [x, z] = tilePoint(tile, 0, 0.6);
            batch.setMatrixAt(index, transform.makeTranslation(x, LOT_TOP, z));
          });
        };
        const model = batch.addGeometry(shape);
        for (let index = 0; index < 3; index++) batch.addInstance(model);
        place();
        board.add(batch);
        const heights = () =>
          [0, 1, 2].map(
            (index) => batch.getMatrixAt(index, transform).elements[13],
          );
        const keys = lotKeys(board);
        keys.move(5, -0.1);
        place();
        keys.hold();
        expect(heights()[0]).toBeCloseTo(LOT_TOP - 0.1);
        expect(heights()[1]).toBeCloseTo(LOT_TOP);
        expect(heights()[2]).toBe(0);
        keys.release();
        expect(heights()[0]).toBeCloseTo(LOT_TOP);
        shape.dispose();
      } finally {
        setBoardLength(32);
      }
    });
  },
);
