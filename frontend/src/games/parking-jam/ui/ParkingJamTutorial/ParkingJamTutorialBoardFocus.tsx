import type { CSSProperties, ReactNode } from "react";

import { TutorialCue } from "@/components/TutorialCue";
import {
  getTutorialSpotlightAreaColorStyle,
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
  TutorialSpotlight,
} from "@/components/TutorialSpotlight";
import type {
  ParkingJamBoard,
  ParkingJamCell,
  ParkingJamDirection,
  ParkingJamMove,
  ParkingJamVehicleId,
} from "@/games/parking-jam/puzzle/board";
import { parkingJamLotColors } from "@/games/parking-jam/ui/board/ParkingJamBoardDefs";
import {
  PARKING_JAM_CELL,
  PARKING_JAM_MARGIN,
  parkingJamBoardGeometry,
} from "@/games/parking-jam/ui/board/parking-jam-board-geometry";

export type ParkingJamTutorialFocusTarget =
  | { kind: "vehicle"; vehicleId: ParkingJamVehicleId }
  | { kind: "fixed-area"; cell: ParkingJamCell }
  | { kind: "curb"; move: ParkingJamMove };

export type ParkingJamTutorialMark = {
  vehicleId: ParkingJamVehicleId;
  swipe: ParkingJamDirection | null;
  recallId: number | null;
};

type ParkingJamTutorialBoardFocusProps = {
  board: ParkingJamBoard;
  spotlights: readonly ParkingJamTutorialFocusTarget[];
  mark: ParkingJamTutorialMark | null;
  children: ReactNode;
};

type Shape = {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
};

/** ParkingJamCar の車体の形と揃える。 */
const VEHICLE_BODY_INSET = 10;
const VEHICLE_BODY_RADIUS = 20;
/** ParkingJamLot の植え込みの形と揃える。 */
const ISLAND_INSET = 10;
const ISLAND_RADIUS = 8;
/** parking-jam-board.css の丸い端の縁石と形を揃える。 */
const CURB_HALF_WIDTH = 7;

function getViewBoxSize(board: ParkingJamBoard) {
  return {
    width: board.width * PARKING_JAM_CELL + PARKING_JAM_MARGIN * 2,
    height: board.height * PARKING_JAM_CELL + PARKING_JAM_MARGIN * 2,
  };
}

function getVehicleShape(
  board: ParkingJamBoard,
  vehicleId: ParkingJamVehicleId,
): Shape | null {
  const vehicle = board.vehicles.find(({ id }) => id === vehicleId);
  if (!vehicle) {
    return null;
  }
  const horizontal = vehicle.orientation === "horizontal";
  return {
    x: vehicle.column * PARKING_JAM_CELL + VEHICLE_BODY_INSET,
    y: vehicle.row * PARKING_JAM_CELL + VEHICLE_BODY_INSET,
    width:
      (horizontal ? vehicle.length : 1) * PARKING_JAM_CELL -
      VEHICLE_BODY_INSET * 2,
    height:
      (horizontal ? 1 : vehicle.length) * PARKING_JAM_CELL -
      VEHICLE_BODY_INSET * 2,
    radius: VEHICLE_BODY_RADIUS,
  };
}

function getFixedAreaShape(
  board: ParkingJamBoard,
  cell: ParkingJamCell,
): Shape | null {
  const area = board.fixedAreas.find(
    ({ row, column, width, height }) =>
      cell.row >= row &&
      cell.row < row + height &&
      cell.column >= column &&
      cell.column < column + width,
  );
  return area
    ? {
        x: area.column * PARKING_JAM_CELL + ISLAND_INSET,
        y: area.row * PARKING_JAM_CELL + ISLAND_INSET,
        width: area.width * PARKING_JAM_CELL - ISLAND_INSET * 2,
        height: area.height * PARKING_JAM_CELL - ISLAND_INSET * 2,
        radius: ISLAND_RADIUS,
      }
    : null;
}

function getCurbLineShape({
  x1,
  y1,
  x2,
  y2,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}): Shape {
  const left = Math.min(x1, x2) - CURB_HALF_WIDTH;
  const top = Math.min(y1, y2) - CURB_HALF_WIDTH;
  return {
    x: left,
    y: top,
    width: Math.max(x1, x2) + CURB_HALF_WIDTH - left,
    height: Math.max(y1, y2) + CURB_HALF_WIDTH - top,
    radius: CURB_HALF_WIDTH,
  };
}

/** 道路の開口間の連続した縁石を1本の形として示す。 */
function getCurbShape(
  board: ParkingJamBoard,
  { vehicleId, direction }: ParkingJamMove,
): Shape | null {
  const vehicle = board.vehicles.find(({ id }) => id === vehicleId);
  if (!vehicle) {
    return null;
  }
  const across = direction === "left" || direction === "right";
  const laneCenter =
    ((across ? vehicle.row : vehicle.column) + 0.5) * PARKING_JAM_CELL;
  const edge = {
    left: 0,
    right: board.width * PARKING_JAM_CELL,
    up: 0,
    down: board.height * PARKING_JAM_CELL,
  }[direction];
  const curb = parkingJamBoardGeometry
    .getBoundaryCurbLines(board)
    .find(({ x1, y1, x2, y2 }) =>
      across
        ? x1 === edge &&
          x2 === edge &&
          Math.min(y1, y2) <= laneCenter &&
          laneCenter <= Math.max(y1, y2)
        : y1 === edge &&
          y2 === edge &&
          Math.min(x1, x2) <= laneCenter &&
          laneCenter <= Math.max(x1, x2),
    );
  return curb ? getCurbLineShape(curb) : null;
}

function getTargetShape(
  board: ParkingJamBoard,
  target: ParkingJamTutorialFocusTarget,
): Shape | null {
  switch (target.kind) {
    case "vehicle":
      return getVehicleShape(board, target.vehicleId);
    case "fixed-area":
      return getFixedAreaShape(board, target.cell);
    case "curb":
      return getCurbShape(board, target.move);
  }
}

function getTargetName(target: ParkingJamTutorialFocusTarget): string {
  switch (target.kind) {
    case "vehicle":
      return `vehicle-${target.vehicleId}`;
    case "fixed-area":
      return `fixed-area-${target.cell.row}-${target.cell.column}`;
    case "curb":
      return `curb-${target.move.direction}`;
  }
}

function listSpotlightPlacements(
  board: ParkingJamBoard,
  targets: readonly ParkingJamTutorialFocusTarget[],
): { key: string; name: string; shape: Shape }[] {
  const placements = new Map<
    string,
    { key: string; name: string; shape: Shape }
  >();
  for (const target of targets) {
    const shape = getTargetShape(board, target);
    const key = shape && [shape.x, shape.y, shape.width, shape.height].join();
    if (shape && key && !placements.has(key)) {
      placements.set(key, { key, name: getTargetName(target), shape });
    }
  }
  return [...placements.values()];
}

function getPlacementStyle(
  board: ParkingJamBoard,
  { x, y, width, height, radius }: Shape,
): CSSProperties {
  const viewBox = getViewBoxSize(board);
  return {
    left: `${((x + PARKING_JAM_MARGIN) / viewBox.width) * 100}%`,
    top: `${((y + PARKING_JAM_MARGIN) / viewBox.height) * 100}%`,
    width: `${(width / viewBox.width) * 100}%`,
    height: `${(height / viewBox.height) * 100}%`,
    // 角丸は盤面の幅に比例させ、覆いが読む値を描いた大きさの角丸と揃える。
    borderRadius: `${(radius / viewBox.width) * 100}cqw`,
  };
}

/** 道路や縁石の途中で明るさが変わらないよう、連続した形を覆う。 */
function listCoveredShapes(board: ParkingJamBoard): Shape[] {
  const roads = board.roadOpenings.map((opening) =>
    parkingJamBoardGeometry.getAccessRoadGeometry(opening, board),
  );
  const curbs = [
    ...parkingJamBoardGeometry.getBoundaryCurbLines(board),
    ...board.roadOpenings.flatMap((opening) =>
      parkingJamBoardGeometry.getAccessRoadCurbLines(opening, board),
    ),
  ];
  return [
    {
      x: 0,
      y: 0,
      width: board.width * PARKING_JAM_CELL,
      height: board.height * PARKING_JAM_CELL,
      radius: 0,
    },
    ...roads.map((road) => ({ ...road, radius: 0 })),
    ...curbs.map(getCurbLineShape),
  ];
}

export function ParkingJamTutorialBoardFocus({
  board,
  spotlights,
  mark,
  children,
}: ParkingJamTutorialBoardFocusProps) {
  const viewBox = getViewBoxSize(board);
  const markShape = mark && getVehicleShape(board, mark.vehicleId);
  return (
    <div
      className="relative"
      style={{
        aspectRatio: `${viewBox.width} / ${viewBox.height}`,
        // parking-jam-board.css の SVG の幅の上限と揃える。
        width: `min(100cqw, 100cqh * ${viewBox.width / viewBox.height}, 48rem)`,
      }}
    >
      {children}
      {/* SVG の物の位置と角丸を共通の覆いが計測できるよう、HTML 要素に写す。 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 [container-type:inline-size]"
        // 路面は SVG で塗っていて、覆う範囲の要素の地からは読めないので、路面の色で薄めるよう渡す。
        style={getTutorialSpotlightAreaColorStyle(parkingJamLotColors.middle)}
      >
        {spotlights.length > 0 &&
          listCoveredShapes(board).map((shape) => (
            <span
              key={[shape.x, shape.y, shape.width, shape.height].join()}
              {...{ [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" }}
              className="absolute"
              style={getPlacementStyle(board, shape)}
            />
          ))}
        {listSpotlightPlacements(board, spotlights).map(
          ({ key, name, shape }) => (
            <span
              key={key}
              data-spotlight-target={name}
              className="absolute"
              style={getPlacementStyle(board, shape)}
            >
              <TutorialSpotlight active className="inset-0 rounded-[inherit]" />
            </span>
          ),
        )}
        {mark && markShape && (
          <span
            data-vehicle-mark={mark.vehicleId}
            className="absolute"
            style={getPlacementStyle(board, markShape)}
          >
            <TutorialCue
              kind="pointer"
              placement="center"
              swipe={mark.swipe ?? undefined}
              recallId={mark.recallId}
            />
          </span>
        )}
      </div>
    </div>
  );
}
