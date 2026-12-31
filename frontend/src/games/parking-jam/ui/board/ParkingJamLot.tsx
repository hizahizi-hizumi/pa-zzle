import type { ParkingJamBoard } from "@/games/parking-jam/puzzle/board";
import {
  type ParkingJamBoardFrame,
  parkingJamBoardGeometry,
} from "@/games/parking-jam/ui/board/parking-jam-board-geometry";
import { parkingJamToneClassNames } from "@/games/parking-jam/ui/board/parking-jam-tone";
import { cn } from "@/lib/utils";

type ParkingJamLotProps = {
  board: ParkingJamBoard;
  frame: ParkingJamBoardFrame;
  /** すべての車を出した姿で見せるか。 */
  cleared: boolean;
};

export function ParkingJamLot({ board, frame, cleared }: ParkingJamLotProps) {
  const curbs = [
    ...parkingJamBoardGeometry.getBoundaryCurbs(board, frame),
    ...board.roadOpenings.flatMap((opening) =>
      parkingJamBoardGeometry.getOpeningCurbs(opening, board, frame),
    ),
  ];

  return (
    <g className="pointer-events-none">
      <path
        d={parkingJamBoardGeometry.getLotMarksPath(board, frame)}
        data-lot-marks=""
        className={cn(parkingJamToneClassNames.lotMark, cleared && "opacity-0")}
      />
      {curbs.map((curb) => (
        <rect
          key={[curb.x, curb.y, curb.width, curb.height].join()}
          {...curb}
          className={parkingJamToneClassNames.obstacle}
        />
      ))}
      {board.fixedAreas
        .flatMap((area) => parkingJamBoardGeometry.listPillarRects(area))
        .map((pillar) => (
          <rect
            key={`pillar-${pillar.x}-${pillar.y}`}
            {...pillar}
            className={parkingJamToneClassNames.obstacle}
          />
        ))}
    </g>
  );
}
