import type { SVGProps } from "react";

import type {
  FleetPuzzleBoardView,
  FleetPuzzleShipCellView,
} from "@/games/fleet-puzzle/puzzle/board-view";
import { getCellCenter } from "@/games/fleet-puzzle/ui/board/board-geometry";
import { violationAppearClassName } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/violation-appear";
import { FleetPuzzleShipPieceShape } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShipPieceShape";
import { getShipPiece } from "@/games/fleet-puzzle/ui/board/ship-piece";

type FleetPuzzleViolationOutlinesProps = {
  view: Pick<FleetPuzzleBoardView, "size" | "cells">;
};

/** 直す所がそのマスにある船は切れ目の無い線で縁取り、どれが余分か決まらない多すぎる船は、破線にとどめる。 */
const violationOutlines = {
  misplaced: { strokeWidth: 0.18 },
  surplus: { strokeWidth: 0.18, strokeDasharray: "0.2 0.12" },
} as const satisfies Record<
  Exclude<FleetPuzzleShipCellView["violation"], null>,
  SVGProps<SVGGElement>
>;

/** 決まりに反している船の赤い縁。船の下に敷き、縁だけを見せる。船が伸びても出直さないよう、マスごとに描く。 */
export function FleetPuzzleViolationOutlines({
  view: { size, cells },
}: FleetPuzzleViolationOutlinesProps) {
  return cells.map(function renderOutline({ ship }, cellIndex) {
    if (ship === null || ship.violation === null) {
      return null;
    }
    const { x, y } = getCellCenter(size, cellIndex);
    return (
      <g
        // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号は盤面の中で変わらない。
        key={cellIndex}
        data-violation-mark={ship.violation}
        transform={`translate(${x} ${y})`}
        className="fill-none stroke-(--sea-alert)"
        // 尖った舳先の先でも、縁の外側をマスの中に収める。
        strokeLinejoin="round"
        {...violationOutlines[ship.violation]}
      >
        <g className={violationAppearClassName}>
          <FleetPuzzleShipPieceShape piece={getShipPiece(ship)} layer="hull" />
        </g>
      </g>
    );
  });
}
