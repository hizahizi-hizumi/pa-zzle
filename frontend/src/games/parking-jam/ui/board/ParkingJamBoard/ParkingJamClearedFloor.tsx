import type { Ref } from "react";
import type { ParkingJamBoard } from "@/games/parking-jam/puzzle/board";
import { PARKING_JAM_CELL } from "@/games/parking-jam/ui/board/parking-jam-board-geometry";
import { parkingJamToneClassNames } from "@/games/parking-jam/ui/board/parking-jam-tone";

type ParkingJamClearedFloorProps = {
  board: ParkingJamBoard;
  /** 最後の車が出ていくまで待つ長さ。動かさずに見せるなら `null`。 */
  delayMs: number | null;
  ref: Ref<SVGRectElement>;
};

/** すべての車が出た駐車場の床。空になったことが、車の無い所が多い途中の盤面と違って見えるようにする。 */
export function ParkingJamClearedFloor({
  board,
  delayMs,
  ref,
}: ParkingJamClearedFloorProps) {
  return (
    <rect
      ref={ref}
      data-cleared-floor=""
      width={board.width * PARKING_JAM_CELL}
      height={board.height * PARKING_JAM_CELL}
      className={`pointer-events-none ${parkingJamToneClassNames.clearedFloor}${delayMs === null ? "" : " parking-jam-cleared-floor--appearing"}`}
      style={delayMs === null ? undefined : { animationDelay: `${delayMs}ms` }}
    />
  );
}
