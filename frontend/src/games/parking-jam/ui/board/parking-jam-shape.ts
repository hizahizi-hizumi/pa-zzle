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
  const { startRadius: start, endRadius: end } =
    parkingJamBoardGeometry.getVehicleCornerRadii(vehicle, pixelLength);
  return {
    ...parkingJamBoardGeometry.getVehicleBody(vehicle, pixelLength),
    radii:
      vehicle.orientation === "horizontal"
        ? [start, end, end, start]
        : [end, end, start, start],
  };
}

export function getParkingJamFixedAreaShape(
  board: ParkingJamBoard,
  frame: ParkingJamBoardFrame,
  cell: ParkingJamCell,
): ParkingJamShape | null {
  const pixelLength = parkingJamBoardGeometry.getPixelLength(board, frame);
  const area = board.fixedAreas.find(
    ({ row, column, width, height }) =>
      cell.row >= row &&
      cell.row < row + height &&
      cell.column >= column &&
      cell.column < column + width,
  );
  if (!area) {
    return null;
  }
  const radius = parkingJamBoardGeometry.getIslandCornerRadius(pixelLength);
  return {
    ...parkingJamBoardGeometry.getIslandRect(area, pixelLength),
    radii: [radius, radius, radius, radius],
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
