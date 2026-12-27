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
  getParkingJamLaneCurbShape,
  getParkingJamOutlinePath,
  getParkingJamPillarShape,
  getParkingJamVehicleShape,
} from "@/games/parking-jam/ui/board/parking-jam-shape";
import { parkingJamToneClassNames } from "@/games/parking-jam/ui/board/parking-jam-tone";

type ParkingJamBlockerMarkProps = {
  board: ParkingJamBoard;
  state: ParkingJamState;
  frame: ParkingJamBoardFrame;
  move: ParkingJamMove;
};

/** 壁の線は細く、線と同じ太さで赤くしても気づけないので、まわりへ広げて塗る。 */
const WALL_MARK_OUTLINE_PX = 4;

export function ParkingJamBlockerMark({
  board,
  state,
  frame,
  move,
}: ParkingJamBlockerMarkProps) {
  const blocker = findParkingJamExitContact(board, state, move)?.blocker;
  if (blocker === undefined) {
    return null;
  }
  if (blocker.kind === "vehicle") {
    const shape = getParkingJamVehicleShape(board, frame, blocker.vehicleId);
    // 隣の車や壁とくっつかず、選んだ車の線も隠れるよう、車体の縁を線の中央にする。
    return shape ? (
      <path
        d={getParkingJamOutlinePath(shape)}
        className={`parking-jam-blocker-mark ${parkingJamToneClassNames.blockingVehicle}`}
      />
    ) : null;
  }
  const shape =
    blocker.kind === "wall"
      ? getParkingJamLaneCurbShape(board, frame, move)
      : getParkingJamPillarShape(blocker.cell);
  return shape ? (
    <path
      d={getParkingJamOutlinePath(shape)}
      strokeWidth={
        blocker.kind === "wall"
          ? WALL_MARK_OUTLINE_PX *
            parkingJamBoardGeometry.getPixelLength(board, frame)
          : 0
      }
      className={`parking-jam-blocker-mark ${parkingJamToneClassNames.blockingObstacle}`}
    />
  ) : null;
}
