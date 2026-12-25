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
   * mid-walk, writing only when a value actually differs from its target.
   */
  hold: () => void;
  /** Returns every moved space and waiting pawn to rest. */
  release: () => void;
};

const matrix = new Matrix4();
const POS_EPS = 1e-4;
const Y_EPS = 1e-6;

/**
 * The spaces of the board as piano keys. Whatever stands on a space moves with
 * it: the slab and its print, houses, monuments, owner flags, garlands,
 * shield and power-cut markers, corner landmarks, destination outline, disaster
 * sites, and waiting pawns. Each piece is indexed once when a walk starts.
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
  const carry = (piece: Object3D, tile: number | null, tagged = false) => {
    if (tile === null || tile < 0 || tile >= boardSize) return;
    const rest = piece.position.y;
    const restX = piece.position.x;
    const restZ = piece.position.z;
    movers[tile].push((offset) => {
      if (tagged) {
        if (piece.userData.lot !== tile) return;
      } else if (
        Math.abs(piece.position.x - restX) > POS_EPS ||
        Math.abs(piece.position.z - restZ) > POS_EPS
      ) {
        return;
      }
      const next = rest + offset;
      if (Math.abs(piece.position.y - next) > Y_EPS) piece.position.y = next;
    });
  };
  const search = (piece: Object3D) => {
    if (piece.userData.lot === null) return;
    if (typeof piece.userData.lot === "number")
      return carry(piece, piece.userData.lot, true);
    const { x, z } = piece.position;
    if (x !== 0 || z !== 0) return carry(piece, lotAt(x, z));
    if (piece instanceof InstancedMesh) {
      const matrices = piece.instanceMatrix;
      for (let index = 0; index < piece.count; index++) {
        const height = index * 16 + 13;
        const restX = matrices.array[height - 1];
        const restZ = matrices.array[height + 1];
        const tile = lotAt(restX, restZ);
        if (tile === null) continue;
        const rest = matrices.array[height];
        movers[tile].push((offset) => {
          if (index >= piece.count) return;
          if (
            Math.abs(matrices.array[height - 1] - restX) > POS_EPS ||
            Math.abs(matrices.array[height + 1] - restZ) > POS_EPS
          )
            return;
          const next = rest + offset;
          if (Math.abs(matrices.array[height] - next) <= Y_EPS) return;
          matrices.array[height] = next;
          matrices.needsUpdate = true;
        });
      }
    }
    if (piece instanceof BatchedMesh)
      for (let index = 0; index < piece.instanceCount; index++) {
        const { elements } = piece.getMatrixAt(index, matrix);
        const restX = elements[12];
        const restZ = elements[14];
        const tile = lotAt(restX, restZ);
        if (tile === null) continue;
        const rest = elements[13];
        movers[tile].push((offset) => {
          if (index >= piece.instanceCount) return;
          const current = piece.getMatrixAt(index, matrix).elements;
          if (
            Math.abs(current[12] - restX) > POS_EPS ||
            Math.abs(current[14] - restZ) > POS_EPS
          )
            return;
          const next = rest + offset;
          if (Math.abs(current[13] - next) <= Y_EPS) return;
          current[13] = next;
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

export type KeyTween = {
  progress: (value: number) => KeyTween;
  kill: () => void;
};

export type KeySettler = {
  settle: (
    tile: number,
    pawn: { position: { y: number } },
    height: number,
    rate: number,
  ) => void;
  rest: () => void;
  dispose: () => void;
  active: () => LotKeys | null;
  setActive: (next: LotKeys | null) => void;
};

/**
 * Coordinates piano-key settling after a walk and guarantees that:
 * - calling `rest()` finishes any pending spring and returns the space & pawn to rest
 *   before subsequent events (LeftIsland, PropertyBought, PropertyUpgraded, BoughtOut,
 *   PropertySold, etc.) read or animate `pawn.position.y`;
 * - calling `dispose()` suppresses further `invalidate()` calls after unmount.
 */
export function createKeySettler(options: {
  invalidate: () => void;
  tween: (
    target: { offset: number },
    rate: number,
    onUpdate: () => void,
    onComplete: () => void,
  ) => KeyTween;
  getActive: () => LotKeys | null;
  setActive: (next: LotKeys | null) => void;
}): KeySettler {
  let mounted = true;
  let settling: KeyTween | null = null;
  const rest = () => {
    const activeTween = settling;
    settling = null;
    activeTween?.progress(1).kill();
    options.getActive()?.release();
    options.setActive(null);
  };
  return {
    settle: (tile, pawn, height, rate) => {
      if (!mounted) return;
      const key = { offset: -KEY_DEPTH };
      settling = options.tween(
        key,
        rate,
        () => {
          options.getActive()?.move(tile, key.offset);
          pawn.position.y = height + key.offset;
          if (mounted) options.invalidate();
        },
        () => {
          settling = null;
          options.getActive()?.release();
          options.setActive(null);
        },
      );
    },
    rest,
    dispose: () => {
      mounted = false;
      rest();
    },
    active: options.getActive,
    setActive: options.setActive,
  };
}
