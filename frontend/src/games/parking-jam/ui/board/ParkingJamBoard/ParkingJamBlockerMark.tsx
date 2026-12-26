import type {
  ParkingJamBoard,
  ParkingJamMove,
  ParkingJamState,
} from "@/games/parking-jam/puzzle/board";
import { findParkingJamExitContact } from "@/games/parking-jam/puzzle/rules";
import {
  type ParkingJamBoardFrame,
  parkingJamBoardGeometry,
} from "@/games/parking-jam/ui/board/parking-jam-board-geometry";
import {
  getParkingJamFixedAreaShape,
  getParkingJamLaneCurbShape,
  getParkingJamVehicleShape,
  type ParkingJamShape,
} from "@/games/parking-jam/ui/board/parking-jam-shape";
import { parkingJamToneClassNames } from "@/games/parking-jam/ui/board/parking-jam-tone";

type ParkingJamBlockerMarkProps = {
  board: ParkingJamBoard;
  state: ParkingJamState;
  frame: ParkingJamBoardFrame;
  move: ParkingJamMove;
};

const MARK_WIDTH_PX = 3;
/** 囲む物の縁から、線の中央までの長さ。 */
const MARK_OUTSET_PX = 2.5;

function findBlockerShape({
  board,
  state,
  frame,
  move,
}: ParkingJamBlockerMarkProps): ParkingJamShape | null {
  const blocker = findParkingJamExitContact(board, state, move)?.blocker;
  switch (blocker?.kind) {
    case "vehicle":
      return getParkingJamVehicleShape(board, frame, blocker.vehicleId);
    case "fixed-area":
      return getParkingJamFixedAreaShape(board, frame, blocker.cell);
    case "wall":
      return getParkingJamLaneCurbShape(board, frame, move);
    case undefined:
      return null;
  }
}

function getOutlinePath(
  { x, y, width, height, radii }: ParkingJamShape,
  outset: number,
): string {
  const left = x - outset;
  const top = y - outset;
  const right = x + width + outset;
  const bottom = y + height + outset;
  const [topLeft, topRight, bottomRight, bottomLeft] = radii.map(
    (radius) => radius + outset,
  ) as [number, number, number, number];
  return [
    `M${left + topLeft} ${top}H${right - topRight}`,
    `A${topRight} ${topRight} 0 0 1 ${right} ${top + topRight}V${bottom - bottomRight}`,
    `A${bottomRight} ${bottomRight} 0 0 1 ${right - bottomRight} ${bottom}H${left + bottomLeft}`,
    `A${bottomLeft} ${bottomLeft} 0 0 1 ${left} ${bottom - bottomLeft}V${top + topLeft}`,
    `A${topLeft} ${topLeft} 0 0 1 ${left + topLeft} ${top}Z`,
  ].join("");
}

export function ParkingJamBlockerMark(props: ParkingJamBlockerMarkProps) {
  const shape = findBlockerShape(props);
  if (shape === null) {
    return null;
  }
  const pixelLength = parkingJamBoardGeometry.getPixelLength(
    props.board,
    props.frame,
  );
  return (
    <path
      d={getOutlinePath(shape, MARK_OUTSET_PX * pixelLength)}
      strokeWidth={MARK_WIDTH_PX * pixelLength}
      className={`parking-jam-blocker-mark ${parkingJamToneClassNames.blockerMark}`}
    />
  );
}
