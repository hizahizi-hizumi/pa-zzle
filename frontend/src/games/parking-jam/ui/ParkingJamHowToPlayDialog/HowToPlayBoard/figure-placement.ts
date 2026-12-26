import type { CSSProperties } from "react";

import type {
  ParkingJamDirection,
  ParkingJamVehicle,
} from "@/games/parking-jam/puzzle/board";
import {
  getParkingJamDirectionControls,
  type ParkingJamDirectionControl,
} from "@/games/parking-jam/ui/board/ParkingJamDirectionMark";
import {
  PARKING_JAM_FIGURE_PIXEL_LENGTH,
  type ParkingJamRectGeometry,
  type ParkingJamViewBox,
  parkingJamBoardGeometry,
} from "@/games/parking-jam/ui/board/parking-jam-board-geometry";

export function placeAt(
  viewBox: ParkingJamViewBox,
  x: number,
  y: number,
): CSSProperties {
  return {
    left: `${((x - viewBox.x) / viewBox.width) * 100}%`,
    top: `${((y - viewBox.y) / viewBox.height) * 100}%`,
  };
}

export function placeRect(
  viewBox: ParkingJamViewBox,
  rect: ParkingJamRectGeometry,
  outset: number,
): CSSProperties {
  return {
    ...placeAt(viewBox, rect.x - outset, rect.y - outset),
    width: `${((rect.width + outset * 2) / viewBox.width) * 100}%`,
    height: `${((rect.height + outset * 2) / viewBox.height) * 100}%`,
  };
}

export function getVehicleEndPoint(
  vehicle: ParkingJamVehicle,
  direction: ParkingJamDirection,
): { x: number; y: number } {
  const body = parkingJamBoardGeometry.getVehicleBody(
    vehicle,
    PARKING_JAM_FIGURE_PIXEL_LENGTH,
  );
  const centerX = body.x + body.width / 2;
  const centerY = body.y + body.height / 2;
  switch (direction) {
    case "up":
      return { x: centerX, y: body.y };
    case "down":
      return { x: centerX, y: body.y + body.height };
    case "left":
      return { x: body.x, y: centerY };
    case "right":
      return { x: body.x + body.width, y: centerY };
  }
}

export function getDirectionControl(
  vehicle: ParkingJamVehicle,
  direction: ParkingJamDirection,
): ParkingJamDirectionControl | undefined {
  return getParkingJamDirectionControls(
    vehicle,
    PARKING_JAM_FIGURE_PIXEL_LENGTH,
  ).find((control) => control.direction === direction);
}
