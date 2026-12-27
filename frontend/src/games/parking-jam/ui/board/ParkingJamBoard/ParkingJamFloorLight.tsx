import type { Ref } from "react";
import type { ParkingJamBoard } from "@/games/parking-jam/puzzle/board";
import { PARKING_JAM_CELL } from "@/games/parking-jam/ui/board/parking-jam-board-geometry";
import { parkingJamToneClassNames } from "@/games/parking-jam/ui/board/parking-jam-tone";

type ParkingJamFloorLightProps = {
  board: ParkingJamBoard;
  /** 最後の車が出ていくまで待つ長さ。 */
  delayMs: number;
  ref: Ref<SVGRectElement>;
};

/** すべての車が出た駐車場の床を、一瞬だけ照らす光。動かない間は見えない。 */
export function ParkingJamFloorLight({
  board,
  delayMs,
  ref,
}: ParkingJamFloorLightProps) {
  return (
    <rect
      ref={ref}
      data-floor-light=""
      width={board.width * PARKING_JAM_CELL}
      height={board.height * PARKING_JAM_CELL}
      opacity={0}
      className={`parking-jam-floor-light pointer-events-none ${parkingJamToneClassNames.floorLight}`}
      style={{ animationDelay: `${delayMs}ms` }}
    />
  );
}
