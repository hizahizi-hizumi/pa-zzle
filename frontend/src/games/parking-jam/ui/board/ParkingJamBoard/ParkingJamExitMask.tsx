import type {
  ParkingJamBoard,
  ParkingJamSide,
} from "@/games/parking-jam/puzzle/board";
import {
  type ParkingJamBoardFrame,
  parkingJamBoardGeometry,
} from "@/games/parking-jam/ui/board/parking-jam-board-geometry";

type ParkingJamExitMaskProps = {
  id: string;
  board: ParkingJamBoard;
  frame: ParkingJamBoardFrame;
};

/** 出口の外のうち、車が薄れ始める所。 */
const FADE_START = "30%";

const gradientVectors = {
  up: { x1: 0, y1: 1, x2: 0, y2: 0 },
  right: { x1: 0, y1: 0, x2: 1, y2: 0 },
  down: { x1: 0, y1: 0, x2: 0, y2: 1 },
  left: { x1: 1, y1: 0, x2: 0, y2: 0 },
} as const satisfies Record<
  ParkingJamSide,
  { x1: number; y1: number; x2: number; y2: number }
>;

const sides = Object.keys(gradientVectors) as ParkingJamSide[];

/** 出ていく車を、出口から離れるほど薄れさせる。 */
export function ParkingJamExitMask({
  id,
  board,
  frame,
}: ParkingJamExitMaskProps) {
  return (
    <defs>
      {sides.map((side) => (
        <linearGradient
          key={side}
          id={`${id}-${side}`}
          {...gradientVectors[side]}
        >
          <stop offset={FADE_START} stopColor="white" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </linearGradient>
      ))}
      <mask
        id={id}
        maskUnits="userSpaceOnUse"
        {...parkingJamBoardGeometry.getExitPathsBounds(board, frame)}
      >
        <rect
          {...parkingJamBoardGeometry.getLotArea(board, frame)}
          fill="white"
        />
        {board.roadOpenings.map((opening) => (
          <rect
            key={`${opening.side}-${opening.startOffset}`}
            {...parkingJamBoardGeometry.getExitPath(opening, board, frame)}
            fill={`url(#${id}-${opening.side})`}
          />
        ))}
      </mask>
    </defs>
  );
}
