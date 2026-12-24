import type { FleetPuzzleDirection } from "@/games/fleet-puzzle/puzzle/board";
import type { FleetPuzzleCellView } from "@/games/fleet-puzzle/puzzle/board-view";

/**
 * 1マス分の船の形。マスの中心を原点に、マス幅を 1 とする。
 * `rotation` は、横の船の形を右回りに回す角度。縦の船は 90 度回すので、舳先はいつも左か上、艫は右か下になる。
 * - `bow`: 舳先。
 * - `stern`: 艫。
 * - `body`: 両隣へ続く胴。
 * - `block`: 途中のマスだと分かっているが、縦か横か分からない胴。
 * - `gunboat`: 1マスの船。縦横が無いので、いつも舳先を左にして描く。
 * - `lump`: まだ形の決まらない船。隣の船のマスへは腕を伸ばしてつなぐ。
 */
export type ShipPiece =
  | { kind: "bow" | "stern" | "body"; rotation: 0 | 90 }
  | { kind: "block" | "gunboat" }
  | { kind: "lump"; armRotations: readonly number[] };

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
      return side === undefined
        ? { kind: "block" }
        : { kind: "body", rotation: isHorizontal(side) ? 0 : 90 };
    }
    case "undecided":
      return {
        kind: "lump",
        armRotations: connectedSides.map((side) => rotationByDirection[side]),
      };
  }
}
