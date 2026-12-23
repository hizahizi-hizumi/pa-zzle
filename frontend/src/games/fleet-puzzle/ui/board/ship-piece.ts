import type { FleetPuzzleDirection } from "@/games/fleet-puzzle/puzzle/board";
import type { FleetPuzzleCellView } from "@/games/fleet-puzzle/puzzle/board-view";
import type { FleetPuzzleReadShape } from "@/games/fleet-puzzle/puzzle/ships";

/**
 * 1マス分の船の形。マスの中心を原点に、マス幅を 1 とする。
 * - `tip`: 舳先。左を向いた形を `rotation` だけ右回りに回す。
 * - `body`: 両隣へ続く胴。横に続く形を `rotation` だけ右回りに回す。
 * - `block`: 途中のマスだと分かっているが、縦か横か分からない胴。
 * - `round`: 1マスの船。
 * - `lump`: まだ形の決まらない船。隣の船のマスへは腕を伸ばしてつなぐ。
 */
export type ShipPiece =
  | { kind: "tip" | "body"; rotation: number }
  | { kind: "block" | "round" }
  | { kind: "lump"; armRotations: readonly number[] };

const rotationByShape = {
  left: 0,
  top: 90,
  right: 180,
  bottom: 270,
} as const satisfies Partial<Record<FleetPuzzleReadShape, number>>;

const rotationByDirection = {
  left: 0,
  up: 90,
  right: 180,
  down: 270,
} as const satisfies Record<FleetPuzzleDirection, number>;

function isHorizontal(direction: FleetPuzzleDirection): boolean {
  return direction === "left" || direction === "right";
}

export function getShipPiece({
  shape,
  connectedSides,
}: Pick<
  NonNullable<FleetPuzzleCellView["ship"]>,
  "shape" | "connectedSides"
>): ShipPiece {
  switch (shape) {
    case "single":
      return { kind: "round" };
    case "middle": {
      const [side] = connectedSides;
      return side === undefined
        ? { kind: "block" }
        : { kind: "body", rotation: isHorizontal(side) ? 0 : 90 };
    }
    case "undecided":
      return {
        kind: "lump",
        armRotations: connectedSides.map((side) => rotationByDirection[side]),
      };
    default:
      return { kind: "tip", rotation: rotationByShape[shape] };
  }
}

export const HULL_HALF_WIDTH = 0.3;
export const DECK_HALF_WIDTH = 0.17;
/** 船体の舳先と艫が、端のマスの中心から届く所。 */
export const HULL_END_REACH = 0.42;
export const ROUND_HULL_RADIUS = 0.36;

/** 隣のマスの船体との間に細い筋が見えないよう、続く側をマスの縁からわずかにはみ出させる。 */
export const SEAM_REACH = 0.51;

export const tipPaths = {
  hull: `M${SEAM_REACH} -.3H.1C-.18 -.3 -.38 -.14 -${HULL_END_REACH} 0C-.38 .14 -.18 .3 .1 .3H${SEAM_REACH}Z`,
  deck: `M${SEAM_REACH} -.17H.1C-.08 -.17 -.2 -.08 -.24 0C-.2 .08 -.08 .17 .1 .17H${SEAM_REACH}Z`,
} as const;
