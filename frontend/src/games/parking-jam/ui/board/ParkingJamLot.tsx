import type { ParkingJamBoard } from "@/games/parking-jam/puzzle/board";
import {
  type ParkingJamBoardFrame,
  parkingJamBoardGeometry,
} from "@/games/parking-jam/ui/board/parking-jam-board-geometry";
import { parkingJamToneClassNames } from "@/games/parking-jam/ui/board/parking-jam-tone";

type ParkingJamLotProps = {
  board: ParkingJamBoard;
  frame: ParkingJamBoardFrame;
};

const ISLAND_CURB_WIDTH_PX = 6;
const ISLAND_GREEN_CORNER_RADIUS_PX = 1.5;

export function ParkingJamLot({ board, frame }: ParkingJamLotProps) {
  const pixelLength = parkingJamBoardGeometry.getPixelLength(board, frame);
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
        strokeWidth={pixelLength}
        className={parkingJamToneClassNames.lotMark}
      />
      {curbs.map((curb) => (
        <rect
          key={[curb.x, curb.y, curb.width, curb.height].join()}
          {...curb}
          className={parkingJamToneClassNames.curb}
        />
      ))}
      {board.fixedAreas.map((area) => {
        const island = parkingJamBoardGeometry.getIslandRect(area, pixelLength);
        const curbWidth = ISLAND_CURB_WIDTH_PX * pixelLength;
        return (
          <g key={`${area.row}-${area.column}-${area.width}-${area.height}`}>
            <rect
              {...island}
              rx={parkingJamBoardGeometry.getIslandCornerRadius(pixelLength)}
              className={parkingJamToneClassNames.curb}
            />
            <rect
              x={island.x + curbWidth}
              y={island.y + curbWidth}
              width={island.width - curbWidth * 2}
              height={island.height - curbWidth * 2}
              rx={ISLAND_GREEN_CORNER_RADIUS_PX * pixelLength}
              className={parkingJamToneClassNames.islandGreen}
            />
          </g>
        );
      })}
    </g>
  );
}
