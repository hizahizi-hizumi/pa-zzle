import type {
  ParkingJamBoard,
  ParkingJamCell,
  ParkingJamMove,
  ParkingJamVehicleId,
} from "@/games/parking-jam/puzzle/board";
import {
  type ParkingJamBoardFrame,
  type ParkingJamRectGeometry,
  parkingJamBoardGeometry,
} from "@/games/parking-jam/ui/board/parking-jam-board-geometry";

/** 左上から時計回り。 */
type CornerRadii = readonly [number, number, number, number];

export type ParkingJamShape = ParkingJamRectGeometry & { radii: CornerRadii };

export const PARKING_JAM_SQUARE_CORNERS: CornerRadii = [0, 0, 0, 0];

export function getParkingJamVehicleShape(
  board: ParkingJamBoard,
  frame: ParkingJamBoardFrame,
  vehicleId: ParkingJamVehicleId,
): ParkingJamShape | null {
  const vehicle = board.vehicles.find(({ id }) => id === vehicleId);
  if (!vehicle) {
    return null;
  }
  const pixelLength = parkingJamBoardGeometry.getPixelLength(board, frame);
  const { start, end } = parkingJamBoardGeometry.getVehicleCornerRadii(
    vehicle,
    pixelLength,
  );
  return {
    ...parkingJamBoardGeometry.getVehicleBody(vehicle, pixelLength),
    radii:
      vehicle.orientation === "horizontal"
        ? [start, end, end, start]
        : [end, end, start, start],
  };
}

export function getParkingJamPillarShape(
  cell: ParkingJamCell,
): ParkingJamShape {
  return {
    ...parkingJamBoardGeometry.getPillarRect(cell),
    radii: PARKING_JAM_SQUARE_CORNERS,
  };
}

export function getParkingJamBlockingCurbShape(
  board: ParkingJamBoard,
  frame: ParkingJamBoardFrame,
  { vehicleId, direction }: ParkingJamMove,
): ParkingJamShape | null {
  const vehicle = board.vehicles.find(({ id }) => id === vehicleId);
  const curb =
    vehicle &&
    parkingJamBoardGeometry.findBlockingCurb(board, frame, vehicle, direction);
  return curb ? { ...curb, radii: PARKING_JAM_SQUARE_CORNERS } : null;
}

export function getParkingJamLaneCurbShape(
  board: ParkingJamBoard,
  frame: ParkingJamBoardFrame,
  { vehicleId, direction }: ParkingJamMove,
): ParkingJamShape | null {
  const vehicle = board.vehicles.find(({ id }) => id === vehicleId);
  return vehicle
    ? {
        ...parkingJamBoardGeometry.getLaneCurb(
          board,
          frame,
          vehicle,
          direction,
        ),
        radii: PARKING_JAM_SQUARE_CORNERS,
      }
    : null;
}

/** 図形の縁を `outset` だけ外へ広げた輪郭。 */
export function getParkingJamOutlinePath(
  { x, y, width, height, radii }: ParkingJamShape,
  outset = 0,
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
