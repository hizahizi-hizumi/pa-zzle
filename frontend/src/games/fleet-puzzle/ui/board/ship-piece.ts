import type { FleetPuzzleDirection } from "@/games/fleet-puzzle/puzzle/board";
import type { FleetPuzzleCellView } from "@/games/fleet-puzzle/puzzle/board-view";
import { isHorizontalFleetPuzzleDirection } from "@/games/fleet-puzzle/puzzle/ships";

/**
 * 1マス分の船の形。マスの中心を原点に、マス幅を 1 とする。
 * `rotation` は、横の船の形を右回りに回す角度。縦の船は 90 度回すので、舳先はいつも左か上、艫は右か下になる。
 * - `bow`: 舳先。
 * - `stern`: 艫。
 * - `body`: 両隣へ続く胴。
 * - `block`: 途中のマスだと分かっているが、縦か横か分からない胴。
 * - `gunboat`: 1マスの船。縦横が無いので、いつも舳先を左にして描く。
 * - `bent`: 途中で曲がった船のマス。舳先も艫も付けず、同じ船の隣のマスへ船体を伸ばしてつなぐ。
 */
export type ShipPiece =
  | { kind: "bow" | "stern" | "body"; rotation: 0 | 90 }
  | { kind: "block" | "gunboat" }
  | { kind: "bent"; armRotations: readonly number[] };

const rotationByDirection = {
  left: 0,
  up: 90,
  right: 180,
  down: 270,
} as const satisfies Record<FleetPuzzleDirection, number>;

function createBentPiece(
  connectedSides: readonly FleetPuzzleDirection[],
): ShipPiece {
  return {
    kind: "bent",
    armRotations: connectedSides.map((side) => rotationByDirection[side]),
  };
}

export function getShipPiece({
  shape,
  connectedSides,
}: Pick<
  NonNullable<FleetPuzzleCellView["ship"]>,
  "shape" | "connectedSides"
>): ShipPiece {
  switch (shape) {
    case "left":
      return { kind: "bow", rotation: 0 };
    case "top":
      return { kind: "bow", rotation: 90 };
    case "right":
      return { kind: "stern", rotation: 0 };
    case "bottom":
      return { kind: "stern", rotation: 90 };
    case "single":
      return { kind: "gunboat" };
    case "middle": {
      const [side] = connectedSides;
      if (side === undefined) {
        return { kind: "block" };
      }
      const horizontal = isHorizontalFleetPuzzleDirection(side);
      return connectedSides.every(
        (other) => isHorizontalFleetPuzzleDirection(other) === horizontal,
      )
        ? { kind: "body", rotation: horizontal ? 0 : 90 }
        : createBentPiece(connectedSides);
    }
    case "bent":
      return createBentPiece(connectedSides);
  }
}
