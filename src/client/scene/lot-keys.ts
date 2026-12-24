import { BatchedMesh, InstancedMesh, Matrix4, type Object3D } from "three";
import {
  LOT_FLOOR,
  LOT_TOP,
  SIDE_STEPS,
  tileCenter,
  tileRotation,
  tileSize,
} from "./board-layout.js";

/** How far a space goes down when a pawn lands on it: clear of the floor. */
export const KEY_DEPTH = (LOT_TOP - LOT_FLOOR) * 0.65;
/** How many hops it takes for a pressed space to spring back up. */
export const KEY_RISE_STEPS = 2;

/** Which space of the board lies under a world point, if any. */
export function lotAt(x: number, z: number): number | null {
  const boardSize = SIDE_STEPS * 4;
  for (let tile = 0; tile < boardSize; tile++) {
    const [centerX, centerZ] = tileCenter(tile);
    const [along, depth] = tileSize(tile);
    const turned = Math.abs(Math.sin(tileRotation(tile))) > 0.5;
    if (
      Math.abs(x - centerX) <= (turned ? depth : along) / 2 &&
      Math.abs(z - centerZ) <= (turned ? along : depth) / 2
    )
      return tile;
  }
  return null;
}

export type LotKeys = {
  /** Puts a space, with all it carries, this far from its rest height. */
  move: (tile: number, offset: number) => void;
  /**
   * Re-applies active offsets after React/Three redraws slabs or buildings
   * mid-walk so no pressed space snaps up for a frame.
   */
  hold: () => void;
  /** Returns every moved space and waiting pawn to rest. */
  release: () => void;
};

const matrix = new Matrix4();

/**
 * The spaces of the board as piano keys. Whatever stands on a space moves with
 * it: the slab and its print, houses, monuments, owner flags, garlands,
 * shield and power-cut markers, corner landmarks, and waiting pawns. Each
 * piece is indexed once when a walk starts so frames only update Y offsets.
 *
 * `board` holds those pieces in its own frame. A piece drawn at the origin
 * or shifted slightly off its tile center identifies its space in `userData.lot`.
 */
export function lotKeys(
  board: Object3D,
  pawns: readonly Object3D[] = [],
): LotKeys {
  const boardSize = SIDE_STEPS * 4;
  const movers: ((offset: number) => void)[][] = Array.from(
    { length: boardSize },
    () => [],
  );
  const carry = (piece: Object3D, tile: number | null) => {
    if (tile === null || tile < 0 || tile >= boardSize) return;
    const rest = piece.position.y;
    movers[tile].push((offset) => {
      piece.position.y = rest + offset;
    });
  };
  const search = (piece: Object3D) => {
    if (typeof piece.userData.lot === "number")
      return carry(piece, piece.userData.lot);
    const { x, z } = piece.position;
    if (x !== 0 || z !== 0) return carry(piece, lotAt(x, z));
    if (piece instanceof InstancedMesh) {
      const matrices = piece.instanceMatrix;
      for (let index = 0; index < piece.count; index++) {
        const height = index * 16 + 13;
        const tile = lotAt(
          matrices.array[height - 1],
          matrices.array[height + 1],
        );
        if (tile === null) continue;
        const rest = matrices.array[height];
        movers[tile].push((offset) => {
          if (index >= piece.count) return;
          matrices.array[height] = rest + offset;
          matrices.needsUpdate = true;
        });
      }
    }
    if (piece instanceof BatchedMesh)
      for (let index = 0; index < piece.instanceCount; index++) {
        const { elements } = piece.getMatrixAt(index, matrix);
        const tile = lotAt(elements[12], elements[14]);
        if (tile === null) continue;
        const rest = elements[13];
        movers[tile].push((offset) => {
          if (index >= piece.instanceCount) return;
          piece.getMatrixAt(index, matrix).elements[13] = rest + offset;
          piece.setMatrixAt(index, matrix);
        });
      }
    for (const child of piece.children) search(child);
  };
  search(board);
  for (const pawn of pawns)
    carry(pawn, lotAt(pawn.position.x, pawn.position.z));
  const offsets = new Float32Array(boardSize);
  const move = (tile: number, offset: number) => {
    if (tile < 0 || tile >= boardSize) return;
    offsets[tile] = offset;
    for (const mover of movers[tile]) mover(offset);
  };
  return {
    move,
    hold: () => {
      for (let tile = 0; tile < boardSize; tile++)
        if (offsets[tile] !== 0)
          for (const mover of movers[tile]) mover(offsets[tile]);
    },
    release: () => {
      for (let tile = 0; tile < boardSize; tile++)
        if (offsets[tile] !== 0) move(tile, 0);
    },
  };
}
