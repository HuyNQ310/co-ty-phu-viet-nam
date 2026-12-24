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
import { createKeySettler, KEY_DEPTH, lotAt, lotKeys } from "./lot-keys.js";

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

        // hold() preserves depression after a redraw resets matrices at the same tile spot.
        const [hx, hz] = tilePoint(targetLot, 0, 0.6);
        houses.setMatrixAt(
          0,
          new THREE.Matrix4().makeTranslation(hx, LOT_TOP, hz),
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

    it("skips redundant matrix uploads in hold() and ignores stale instanced targets", () => {
      try {
        setBoardLength(length);
        const board = new THREE.Group();
        const geometry = new THREE.BoxGeometry(0.1, 0.1, 0.1);
        const material = new THREE.MeshBasicMaterial();
        const mesh = new THREE.InstancedMesh(geometry, material, 2);
        const m = new THREE.Matrix4();
        const [x1, z1] = tilePoint(2, 0, 0);
        const [x2, z2] = tilePoint(4, 0, 0);
        mesh.setMatrixAt(0, m.makeTranslation(x1, LOT_TOP, z1));
        mesh.setMatrixAt(1, m.makeTranslation(x2, LOT_TOP, z2));
        mesh.count = 2;
        mesh.instanceMatrix.needsUpdate = false;
        board.add(mesh);

        const keys = lotKeys(board);
        keys.move(2, -0.1);
        expect(mesh.instanceMatrix.array[13]).toBeCloseTo(LOT_TOP - 0.1);

        // Calling hold() again when nothing changed must not re-dirty instanceMatrix.
        const versionBefore = mesh.instanceMatrix.version;
        mesh.instanceMatrix.needsUpdate = false;
        keys.hold();
        expect(mesh.instanceMatrix.version).toBe(versionBefore);

        // If PickHighlights changes targets so instance 0 moves to another lot, hold() leaves it alone.
        const [x3, z3] = tilePoint(6, 0, 0);
        mesh.setMatrixAt(0, m.makeTranslation(x3, LOT_TOP, z3));
        const movedVersion = mesh.instanceMatrix.version;
        keys.hold();
        expect(mesh.instanceMatrix.array[13]).toBeCloseTo(LOT_TOP);
        expect(mesh.instanceMatrix.version).toBe(movedVersion);

        keys.release();
        expect(mesh.instanceMatrix.array[13]).toBeCloseTo(LOT_TOP);
        geometry.dispose();
        material.dispose();
      } finally {
        setBoardLength(32);
      }
    });

    it("skips redundant BatchedMesh uploads in hold() and leaves retargeted overlays alone", () => {
      try {
        setBoardLength(length);
        const board = new THREE.Group();
        const shape = new THREE.BoxGeometry(0.1, 0.1, 0.1);
        const batched = new THREE.BatchedMesh(
          2,
          shape.attributes.position.count,
          shape.index?.count ?? 0,
        );
        const g = batched.addGeometry(shape);
        const a = batched.addInstance(g);
        const [x1, z1] = tilePoint(2, 0, 0);
        const m = new THREE.Matrix4().makeTranslation(x1, LOT_TOP, z1);
        batched.setMatrixAt(a, m);
        board.add(batched);

        // Destination outline, DisasterSite and PickHighlights pin tagged via userData.lot.
        const destination = new THREE.Mesh();
        destination.userData.lot = 2;
        destination.position.set(x1, LOT_TOP + 0.004, z1);
        const disaster = new THREE.Group();
        disaster.userData.lot = 2;
        disaster.position.set(x1, LOT_TOP + 0.018, z1);
        const hiddenDestination = new THREE.Mesh();
        hiddenDestination.userData.lot = null;
        hiddenDestination.position.set(x1, LOT_TOP + 0.004, z1);
        board.add(destination, disaster, hiddenDestination);

        let setCalls = 0;
        const origSetMatrixAt = batched.setMatrixAt.bind(batched);
        batched.setMatrixAt = ((index: number, mat: THREE.Matrix4) => {
          setCalls += 1;
          return origSetMatrixAt(index, mat);
        }) as typeof batched.setMatrixAt;

        const keys = lotKeys(board);
        keys.move(2, -0.1);
        expect(setCalls).toBe(1);
        expect(destination.position.y).toBeCloseTo(LOT_TOP + 0.004 - 0.1);
        expect(disaster.position.y).toBeCloseTo(LOT_TOP + 0.018 - 0.1);
        expect(hiddenDestination.position.y).toBeCloseTo(LOT_TOP + 0.004);

        // Calling hold() in the same frame must not call setMatrixAt again.
        keys.hold();
        expect(setCalls).toBe(1);

        // If destination retargets to lot 5 mid-walk, hold()/release() leave it alone.
        const [x5, z5] = tilePoint(5, 0, 0);
        destination.userData.lot = 5;
        destination.position.set(x5, LOT_TOP + 0.004, z5);
        keys.hold();
        expect(destination.position.y).toBeCloseTo(LOT_TOP + 0.004);

        keys.release();
        expect(destination.position.y).toBeCloseTo(LOT_TOP + 0.004);
        expect(disaster.position.y).toBeCloseTo(LOT_TOP + 0.018);
        shape.dispose();
      } finally {
        setBoardLength(32);
      }
    });
  },
);

function makeSettlerFixture(tile = 2) {
  setBoardLength(32);
  const board = new THREE.Group();
  const slab = new THREE.Mesh();
  const [x, z] = tileCenter(tile);
  slab.position.set(x, LOT_TOP, z);
  board.add(slab);
  const pawn = new THREE.Group();
  const [px, pz] = pawnSpot(0, tile, false);
  pawn.position.set(px, LOT_TOP, pz);
  const keys = lotKeys(board, [pawn]);
  return { board, tile, slab, pawn, keys };
}

describe("createKeySettler", () => {
  it("rests the pressed space and pawn immediately when interrupted before 0.3s", () => {
    const { board, tile, slab, pawn, keys } = makeSettlerFixture();
    let active: ReturnType<typeof lotKeys> | null = keys;
    let invalidateCount = 0;
    let killed = false;
    let lastTarget: { offset: number } | null = null;
    const captured: {
      update: (() => void) | null;
      complete: (() => void) | null;
    } = { update: null, complete: null };
    const settler = createKeySettler({
      invalidate: () => {
        invalidateCount += 1;
      },
      getActive: () => active,
      setActive: (next) => {
        active = next;
      },
      tween: (target, _rate, onUpdate, onComplete) => {
        lastTarget = target;
        captured.update = onUpdate;
        captured.complete = onComplete;
        const handle = {
          progress: (value: number) => {
            if (value === 1) {
              target.offset = 0;
              onUpdate();
              onComplete();
            }
            return handle;
          },
          kill: () => {
            killed = true;
          },
        };
        return handle;
      },
    });
    const restSlabY = slab.position.y;
    const restPawnY = pawn.position.y;
    settler.settle(tile, pawn, restPawnY, 1);
    expect(lastTarget).not.toBeNull();
    // Simulate mid-spring (e.g. 0.1s into the 0.3s settle)
    if (lastTarget)
      (lastTarget as { offset: number }).offset = -KEY_DEPTH * 0.5;
    captured.update?.();
    expect(slab.position.y).toBeCloseTo(restSlabY - KEY_DEPTH * 0.5, 5);
    expect(pawn.position.y).toBeCloseTo(restPawnY - KEY_DEPTH * 0.5, 5);
    expect(invalidateCount).toBe(1);

    // Next event (LeftIsland / PropertyBought / PropertyUpgraded / BoughtOut) calls rest()
    settler.rest();
    expect(killed).toBe(true);
    expect(active).toBeNull();
    expect(slab.position.y).toBeCloseTo(restSlabY, 5);
    expect(pawn.position.y).toBeCloseTo(restPawnY, 5);
    expect(captured.complete).not.toBeNull();
    expect(board.children.length).toBeGreaterThan(0);
  });

  it("never calls invalidate after dispose on unmount", () => {
    const { pawn, keys } = makeSettlerFixture();
    let active: ReturnType<typeof lotKeys> | null = keys;
    let invalidateCount = 0;
    const captured: { update: (() => void) | null } = { update: null };
    const settler = createKeySettler({
      invalidate: () => {
        invalidateCount += 1;
      },
      getActive: () => active,
      setActive: (next) => {
        active = next;
      },
      tween: (target, _rate, onUpdate, onComplete) => {
        captured.update = onUpdate;
        const handle = {
          progress: (value: number) => {
            if (value === 1) {
              target.offset = 0;
              onUpdate();
              onComplete();
            }
            return handle;
          },
          kill: () => {},
        };
        return handle;
      },
    });
    const restPawnY = pawn.position.y;
    settler.settle(2, pawn, restPawnY, 1);
    expect(invalidateCount).toBe(0);

    // Unmount mid-settle
    settler.dispose();
    expect(active).toBeNull();
    expect(pawn.position.y).toBeCloseTo(restPawnY, 5);
    expect(invalidateCount).toBe(0);

    // Even if a stray frame callback fires post-unmount, invalidate stays silent
    captured.update?.();
    expect(invalidateCount).toBe(0);

    // Subsequent settle calls are ignored after unmount
    settler.settle(2, pawn, restPawnY, 1);
    expect(invalidateCount).toBe(0);
  });
});
