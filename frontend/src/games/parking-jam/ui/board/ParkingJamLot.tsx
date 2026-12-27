import type { ParkingJamBoard } from "@/games/parking-jam/puzzle/board";
import {
  type ParkingJamBoardFrame,
  parkingJamBoardGeometry,
} from "@/games/parking-jam/ui/board/parking-jam-board-geometry";
import { playPartStyles } from "@/components/play-part-styles";
import { PARKING_JAM_CELL, V } from "@/games/parking-jam/ui/board/parking-jam-board-geometry";
import { parkingJamToneClassNames } from "@/games/parking-jam/ui/board/parking-jam-tone";

type ParkingJamLotProps = {
  board: ParkingJamBoard;
  frame: ParkingJamBoardFrame;
};

export function ParkingJamLot({ board, frame }: ParkingJamLotProps) {
  const curbs = [
    ...parkingJamBoardGeometry.getBoundaryCurbs(board, frame),
    ...board.roadOpenings.flatMap((opening) =>
      parkingJamBoardGeometry.getOpeningCurbs(opening, board, frame),
    ),
  ];

  return (
    <g className="pointer-events-none">
      {V === "now" ? (
        <path
          d={parkingJamBoardGeometry.getLotMarksPath(board, frame)}
          className={parkingJamToneClassNames.lotMark}
        />
      ) : V === "1" ? (
        Array.from({ length: (board.width - 1) * (board.height - 1) }, (_, k) => (
          <circle
            // biome-ignore lint/suspicious/noArrayIndexKey: 試作
            key={k}
            cx={((k % (board.width - 1)) + 1) * PARKING_JAM_CELL}
            cy={(Math.floor(k / (board.width - 1)) + 1) * PARKING_JAM_CELL}
            r={1.4 * parkingJamBoardGeometry.getPixelLength(board, frame)}
            className="fill-play-rule-strong"
          />
        ))
      ) : V === "2" ? (
        <path
          d={
            Array.from({ length: board.width - 1 }, (_, k) => `M${(k + 1) * PARKING_JAM_CELL} 0V${board.height * PARKING_JAM_CELL}`).join("") +
            Array.from({ length: board.height - 1 }, (_, k) => `M0 ${(k + 1) * PARKING_JAM_CELL}H${board.width * PARKING_JAM_CELL}`).join("")
          }
          className={playPartStyles.rule}
        />
      ) : null}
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
