import { ECONOMY } from "../../shared/board/index.js";
import type { Seat } from "../../shared/engine/index.js";

// Board geometry in world units, shared by the scene and its tests.
//
// The board keeps the classic property-game proportions: four large corner
// squares and narrower lots on each side. Start is the corner nearest the
// camera and play runs clockwise on screen, so a pawn leaving Start walks to
// the left. There is no inner road: pawns stand on the pavement band at the
// screen-bottom edge of each lot, and the Vietnam town expands to fill the
// entire center lawn inside a thin curb.

export type Vec2 = readonly [number, number];
export type Vec3 = readonly [number, number, number];

export const LOT_WIDTH = 1;
export const LOT_DEPTH = 1.82;
export let LOTS_PER_SIDE = 7;
/** Half the side of the whole board square. */
export let BOARD_HALF = LOT_DEPTH + (LOTS_PER_SIDE / 2) * LOT_WIDTH;
/** Half the side of the square enclosed by the lots. */
export let INNER_HALF = BOARD_HALF - LOT_DEPTH;
/** Margin between the inner edge of the lots and the center town lawn. */
export const LAWN_CURB = 0.04;
/** The lawn fills the inner square inside a thin ivory curb along the lots. */
export let LAWN_HALF = INNER_HALF - LAWN_CURB;

// A lot has four bands from the top of the screen to its bottom: the plot with
// the buildings, the name, the price strip, and the pavement where pawns stand
// in front of it all. Together they fill the whole depth.
/** The plot at the screen-top end of the city ground where buildings stand. */
export const BUILDING_BAND = 0.56;
/** The rest of the city ground, with the printed name. */
export const NAME_BAND = 0.3;
/** The strip with the price or the rent. */
export const PRICE_BAND = 0.42;
/** The pavement at the screen-bottom end of each lot, for the pawns. */
export const PAWN_BAND = 0.54;
export const LOT_GAP = 0.045;

export const BOARD_BOTTOM = -0.14;
/** Where the thick base ends and the thin rim around the lots begins. */
export const BOARD_SEAM = 0.15;
export const BOARD_TOP = 0.24;
/** Half the side of the base framing the lots. */
export let BASE_HALF = BOARD_HALF + 0.08;
/** Half the side of the rim, set back a little on the base. */
export let RIM_HALF = BOARD_HALF + 0.04;
export const LAWN_TOP = 0.258;
export const LOT_TOP = 0.3;
/**
 * The floor of the hollow the lots stand in. It leaves room for a space to go
 * down like a key under a pawn; at rest, nothing shows how deep it is.
 */
export const LOT_FLOOR = BOARD_SEAM;
export const GROUND_Y = -0.3;

/** Direction from the board center to the orthographic camera. */
export const CAMERA_OFFSET: Vec3 = [16, 16, 16];

type SideFrame = {
  /** Direction of play along this side. */
  readonly along: Vec2;
  /** Unit vector from this side toward the board center. */
  readonly inward: Vec2;
  /** Y rotation mapping lot-local +x to `along` and +z to `inward`. */
  readonly rotation: number;
  /** The two sides nearest the camera. Their screen-top end faces the center. */
  readonly front: boolean;
};

// Side 0 runs from Start (front corner) to the island (left corner), side 1 up
// to the championship (back corner), side 2 to the world tour (right corner)
// and side 3 back down to Start.
const SIDES: readonly SideFrame[] = [
  { along: [-1, 0], inward: [0, -1], rotation: Math.PI, front: true },
  { along: [0, -1], inward: [1, 0], rotation: Math.PI / 2, front: false },
  { along: [1, 0], inward: [0, 1], rotation: 0, front: false },
  { along: [0, 1], inward: [-1, 0], rotation: -Math.PI / 2, front: true },
];

// Town-space half-extents preserved so all existing streets, avenues, houses,
// moving cars and plaza props stay aligned while scaling up to fill LAWN_HALF.
const BASE_TOWN_HALF: Readonly<Record<number, number>> = {
  32: 2.88,
  40: 3.88 / 1.14,
  48: 4.88 / 1.31,
};

// The app mounts one keyed board canvas at a time. Configure it before framing.
export let SIDE_STEPS = 8;
export let TOWN_HALF = BASE_TOWN_HALF[32];
export let TOWN_SCALE = LAWN_HALF / TOWN_HALF;

export function setBoardLength(length: number) {
  SIDE_STEPS = length / 4;
  LOTS_PER_SIDE = SIDE_STEPS - 1;
  INNER_HALF = (LOTS_PER_SIDE * LOT_WIDTH) / 2;
  BOARD_HALF = INNER_HALF + LOT_DEPTH;
  BASE_HALF = BOARD_HALF + 0.08;
  RIM_HALF = BOARD_HALF + 0.04;
  LAWN_HALF = INNER_HALF - LAWN_CURB;
  TOWN_HALF = BASE_TOWN_HALF[length] ?? BASE_TOWN_HALF[32];
  TOWN_SCALE = LAWN_HALF / TOWN_HALF;
}

export function tileSide(index: number): 0 | 1 | 2 | 3 {
  return (Math.floor(index / SIDE_STEPS) % 4) as 0 | 1 | 2 | 3;
}

export function sideFrame(side: number): SideFrame {
  return SIDES[side];
}

export function isCorner(index: number) {
  return index % SIDE_STEPS === 0;
}

/** [extent along play, extent toward the center] of a tile. */
export function tileSize(index: number): Vec2 {
  return isCorner(index) ? [LOT_DEPTH, LOT_DEPTH] : [LOT_WIDTH, LOT_DEPTH];
}

function fromSide(side: number, u: number, v: number): Vec2 {
  // u runs along play from the middle of the side; v is the distance outward
  // from the board center.
  const { along, inward } = SIDES[side];
  return [along[0] * u - inward[0] * v, along[1] * u - inward[1] * v];
}

export function tileCenter(index: number): Vec2 {
  const step = index % SIDE_STEPS;
  const outward = BOARD_HALF - LOT_DEPTH / 2;
  return fromSide(
    tileSide(index),
    step === 0 ? -outward : (step - SIDE_STEPS / 2) * LOT_WIDTH,
    outward,
  );
}

/**
 * Center of the bank printed on Start, as fractions of its texture (x to the
 * right, y down). Start's printed face is unrotated, so texture right is world
 * +x and texture down is world +z there.
 */
export const START_BANK_PRINT: Vec2 = [0.74, 0.27];

/** World x/z of the bank printed on Start, where bank money flies. */
export function startBankPoint(): Vec2 {
  const [x, z] = tileCenter(0);
  return [
    x + (START_BANK_PRINT[0] - 0.5) * LOT_DEPTH,
    z + (START_BANK_PRINT[1] - 0.5) * LOT_DEPTH,
  ];
}

/** Tile-local coordinates (x along play, z toward the center) to world x/z. */
export function tilePoint(index: number, localX: number, localZ: number): Vec2 {
  const [x, z] = tileCenter(index);
  const { along, inward } = SIDES[tileSide(index)];
  return [
    x + along[0] * localX + inward[0] * localZ,
    z + along[1] * localX + inward[1] * localZ,
  ];
}

export function tileRotation(index: number) {
  return SIDES[tileSide(index)].rotation;
}

/**
 * Y rotation of a tile's printed face. Text reads left to right and stays
 * upright on screen on every side, as on the reference boards.
 */
export function faceRotation(index: number) {
  const { rotation, front } = SIDES[tileSide(index)];
  return front ? rotation + Math.PI : rotation;
}

/**
 * Sign of the tile-local z axis that points up the screen. Buildings stand at
 * that end of a lot, so they never hide its printed name and price.
 */
export function screenTop(index: number): 1 | -1 {
  return SIDES[tileSide(index)].front ? 1 : -1;
}

/** Tile-local z of the center of the building plot. */
export function buildingBandZ(index: number) {
  return screenTop(index) * (LOT_DEPTH / 2 - BUILDING_BAND / 2);
}

/** Tile-local z of the middle of a city's printed name. */
export function nameLineZ(index: number) {
  return screenTop(index) * (LOT_DEPTH / 2 - BUILDING_BAND - NAME_BAND / 2);
}

/** Tile-local z of the center of the price strip. */
export function priceBandZ(index: number) {
  return -screenTop(index) * (LOT_DEPTH / 2 - PAWN_BAND - PRICE_BAND / 2);
}

/** Tile-local z of the center of the pavement where the pawns stand. */
export function pawnBandZ(index: number) {
  return -screenTop(index) * (LOT_DEPTH / 2 - PAWN_BAND / 2);
}

/**
 * The upright names of the three corners with a landmark: how far over the
 * corner they are fixed, and how far below its middle they stand on screen.
 */
export const CORNER_NAME = {
  lift: 0.12,
  drop: { 0: 0, 1: 0.34, 2: 0.44, 3: 0.34 } as Readonly<Record<number, number>>,
} as const;

/**
 * Signs of the tile-local x and z faces turned toward the camera. Windows and
 * doors go on these faces so every building shows its facade.
 */
export function visibleFaces(index: number): Vec2 {
  const { along, inward } = SIDES[tileSide(index)];
  const along2 = CAMERA_OFFSET[0] * along[0] + CAMERA_OFFSET[2] * along[1];
  const inward2 = CAMERA_OFFSET[0] * inward[0] + CAMERA_OFFSET[2] * inward[1];
  return [along2 > 0 ? 1 : -1, inward2 > 0 ? 1 : -1];
}

/** Radius of the figurine base and GLB pawn base before scaling. */
export const PAWN_BASE_RADIUS = 0.203;
export const GLB_BASE_RADIUS = 0.214;

/**
 * How a table's pawns share a space. Every seat keeps the same place on every
 * space, so a full one never moves anyone aside.
 */
type PawnLayout = {
  /** Size of the figurines and GLB pawns before active-turn emphasis. */
  readonly scale: number;
  /**
   * Places on a lot: across it from its middle, then up from the screen-bottom
   * edge. Every base fits strictly inside the slab width (LOT_WIDTH - LOT_GAP)
   * without overlapping any neighbour, even with GLB pawn bases.
   */
  readonly lot: readonly Vec2[];
  /** Offsets [along play, toward the outer edge] on a corner's inner quarter. */
  readonly corner: readonly Vec2[];
};

const ROOMY: PawnLayout = {
  scale: 0.66,
  lot: [
    [0.035, 0.165],
    [0.33, 0.165],
    [-0.26, 0.165],
    [0.33, 0.46],
  ],
  corner: [
    [-0.19, -0.19],
    [0.19, -0.19],
    [-0.19, 0.19],
    [0.19, 0.19],
  ],
};

/** Up to eight smaller pawns: two rows of four, strictly inside the pawn band. */
const CROWDED: PawnLayout = {
  scale: 0.56,
  lot: [
    [0.1225, 0.145],
    [0.3575, 0.145],
    [-0.1125, 0.145],
    [0.3575, 0.385],
    [0.1225, 0.385],
    [-0.1125, 0.385],
    [-0.3475, 0.145],
    [-0.3475, 0.385],
  ],
  // Eight of nine places on the corner's inner quarter: the one beside the
  // landmark stays empty.
  corner: [
    [0, -0.25],
    [0.25, -0.25],
    [-0.25, 0],
    [0, 0.25],
    [-0.25, 0.25],
    [-0.25, -0.25],
    [0.25, 0],
    [0, 0],
  ],
};

/** Middle of a corner's pawns, in from its two inner edges. */
const CORNER_INSET = 0.4;
/** Start is only printed, so a crowded table spreads out over it a little more. */
const START_ROOM = 1.35;

/** More players than the standard table need smaller pawns, closer together. */
export function isCrowded(players: number) {
  return players > ECONOMY.maximumPlayers || SIDE_STEPS > 8;
}

export function pawnScale(crowded: boolean) {
  return (crowded ? CROWDED : ROOMY).scale;
}

/**
 * Where a seat's pawn stands on a space: on a lot, the pavement nearest the
 * bottom of the screen, in front of the price; on a corner, the inner quarter,
 * which stays free of the landmark.
 */
export function pawnSpot(seat: Seat, index: number, crowded = false): Vec2 {
  const side = tileSide(index);
  const layout = crowded ? CROWDED : ROOMY;
  if (isCorner(index)) {
    const [along, across] = layout.corner[seat];
    const room = crowded && index === 0 ? START_ROOM : 1;
    const reach = INNER_HALF + CORNER_INSET * room;
    return fromSide(side, -reach - along * room, reach + across * room);
  }
  const { front } = SIDES[side];
  const [across, up] = layout.lot[seat];
  // The print runs against the play on the two front sides.
  const printed = side % 2 ? -across : across;
  return fromSide(
    side,
    ((index % SIDE_STEPS) - SIDE_STEPS / 2) * LOT_WIDTH +
      (front ? -printed : printed),
    front ? BOARD_HALF - up : INNER_HALF + up,
  );
}

/**
 * Where a walking pawn touches down on a tile it passes. There is no inner
 * road, so walking pawns step directly onto each lot and corner spot.
 */
export function passingSpot(seat: Seat, index: number, crowded = false): Vec2 {
  return pawnSpot(seat, index, crowded);
}

/**
 * Whether the word "You" stands over the head of a pawn instead of before its
 * feet: on Start, where no price stands behind it, once somebody waits in front.
 */
export function namedAbove(
  seat: Seat,
  index: number,
  neighbours: readonly Seat[],
  crowded = false,
): boolean {
  if (index !== 0) return false;
  const [x, z] = pawnSpot(seat, index, crowded);
  return neighbours.some((other) => {
    const [ox, oz] = pawnSpot(other, index, crowded);
    // Towards the camera, and close enough to its middle to be covered.
    return ox + oz - (x + z) > 0.2 && Math.abs(ox - oz - (x - z)) < 0.6;
  });
}

/** Each seat keeps its reserve beside the board edge nearest its corner HUD. */
export function reserveAnchor(seat: Seat): {
  position: Vec2;
  rotation: number;
} {
  return {
    position: fromSide(
      seat % 4,
      SIDE_STEPS === 8 ? 0 : seat < 4 ? -1.12 : 1.12,
      BOARD_HALF + 1.2,
    ),
    rotation: SIDES[seat % 4].rotation,
  };
}

/** Orthographic screen coordinates (x right, y up) of a world point. */
export function screenPoint(x: number, y: number, z: number): Vec2 {
  const [cx, cy, cz] = CAMERA_OFFSET;
  const length = Math.hypot(cx, cy, cz);
  const forward = [-cx / length, -cy / length, -cz / length];
  // right = forward x up(0, 1, 0)
  const right = [-forward[2], 0, forward[0]];
  const rightLength = Math.hypot(right[0], right[2]);
  const rx = right[0] / rightLength;
  const rz = right[2] / rightLength;
  // up = right x forward
  const ux = -rz * forward[1];
  const uy = rz * forward[0] - rx * forward[2];
  const uz = rx * forward[1];
  return [x * rx + z * rz, x * ux + y * uy + z * uz];
}
