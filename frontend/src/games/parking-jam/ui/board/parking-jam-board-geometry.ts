import type {
  ParkingJamBoard,
  ParkingJamDirection,
  ParkingJamFixedArea,
  ParkingJamRoadOpening,
  ParkingJamSide,
  ParkingJamVehicle,
} from "@/games/parking-jam/puzzle/board";

export const PARKING_JAM_CELL = 100;
/** 小さな図で盤面のマスより余白が場所を取らないようにする。 */
export type ParkingJamBoardFrame = "play" | "figure";

const FIGURE_ROAD_MARGIN = 50;
const FIGURE_CURB_MARGIN = 20;

export type ParkingJamViewBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/** 車の部分の長さは、1マスを55とした数で決め、マスと一緒に拡縮する。 */
export const PARKING_JAM_CELL_UNIT = PARKING_JAM_CELL / 55;
/** 遊び方の図では、マスの数によらず1マスを55pxと見なして縁石や隙間の太さを決める。 */
export const PARKING_JAM_FIGURE_PIXEL_LENGTH = PARKING_JAM_CELL / 55;

const CURB_WIDTH_PX = 7;
const CURB_END_LENGTH_PX = 9;
const LOT_MARK_ARM_PX = 3.5;

/** `ParkingJamPlay` の `main` の `px-3.75` に合わせる。 */
const PLAY_SIDE_MARGIN_PX = 15;
/** 幅393pxの画面で、出口の両端の縁石までを含めた盤面を置ける広さ。 */
const PLAY_BOARD_AREA_PX = {
  width: 393 - PLAY_SIDE_MARGIN_PX * 2,
  height: 454,
} as const;

/** 出ていく車を、出口の外のどこまで見せるか。盤面のまわりの余白に収め、見出しや操作に重ねない。 */
const EXIT_PATH_LENGTH_PX = 24;

/** 出ていく車が見えなくなるまでに走る距離。 */
const EXIT_RUN_OUT = 114;

const VEHICLE_BODY_INSET_PX = { along: 3, across: 3 } as const;
const CAR_CORNER_RADIUS = 13 * PARKING_JAM_CELL_UNIT;
const TRUCK_CAB_CORNER_RADIUS = 11 * PARKING_JAM_CELL_UNIT;
const TRUCK_BOX_CORNER_RADIUS_PX = 2;
const ISLAND_INSET_PX = 3;
const ISLAND_CORNER_RADIUS_PX = 3;

export type ParkingJamRectGeometry = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type AxisSegment = {
  start: number;
  end: number;
};

function getSideLength(board: ParkingJamBoard, side: ParkingJamSide): number {
  return (
    (side === "left" || side === "right" ? board.height : board.width) *
    PARKING_JAM_CELL
  );
}

function getOpeningSegment(opening: ParkingJamRoadOpening): AxisSegment {
  return {
    start: opening.startOffset * PARKING_JAM_CELL,
    end: (opening.startOffset + opening.length) * PARKING_JAM_CELL,
  };
}

function getCurbSegments(
  board: ParkingJamBoard,
  side: ParkingJamSide,
): AxisSegment[] {
  const openings = board.roadOpenings
    .filter((opening) => opening.side === side)
    .map(getOpeningSegment)
    .sort((left, right) => left.start - right.start);
  const segments: AxisSegment[] = [];
  let cursor = 0;

  for (const opening of openings) {
    if (cursor < opening.start) {
      segments.push({ start: cursor, end: opening.start });
    }
    cursor = opening.end;
  }

  const sideLength = getSideLength(board, side);
  if (cursor < sideLength) {
    segments.push({ start: cursor, end: sideLength });
  }

  return segments;
}

/** 縁石や隙間を、マスの数によらず同じ太さに見せるための、幅393pxの画面での1pxにあたる盤面の長さ。 */
function getPixelLength(
  board: ParkingJamBoard,
  frame: ParkingJamBoardFrame,
): number {
  if (frame === "figure") {
    return PARKING_JAM_FIGURE_PIXEL_LENGTH;
  }
  const curbSpace = (CURB_WIDTH_PX + CURB_END_LENGTH_PX) * 2;
  return Math.max(
    (board.width * PARKING_JAM_CELL) / (PLAY_BOARD_AREA_PX.width - curbSpace),
    (board.height * PARKING_JAM_CELL) / (PLAY_BOARD_AREA_PX.height - curbSpace),
  );
}

/** 辺に沿う区間と辺から外への区間を、盤面の四角に直す。 */
function getOutsideRect(
  board: ParkingJamBoard,
  side: ParkingJamSide,
  { start, end }: AxisSegment,
  depth: number,
): ParkingJamRectGeometry {
  const length = end - start;
  switch (side) {
    case "up":
      return { x: start, y: -depth, width: length, height: depth };
    case "down":
      return {
        x: start,
        y: board.height * PARKING_JAM_CELL,
        width: length,
        height: depth,
      };
    case "left":
      return { x: -depth, y: start, width: depth, height: length };
    case "right":
      return {
        x: board.width * PARKING_JAM_CELL,
        y: start,
        width: depth,
        height: length,
      };
  }
}

function getBoundaryCurb(
  board: ParkingJamBoard,
  frame: ParkingJamBoardFrame,
  side: ParkingJamSide,
  segment: AxisSegment,
): ParkingJamRectGeometry {
  const curbWidth = CURB_WIDTH_PX * getPixelLength(board, frame);
  return getOutsideRect(
    board,
    side,
    {
      start: segment.start === 0 ? -curbWidth : segment.start,
      end:
        segment.end === getSideLength(board, side)
          ? segment.end + curbWidth
          : segment.end,
    },
    curbWidth,
  );
}

const sides = [
  "up",
  "right",
  "down",
  "left",
] as const satisfies readonly ParkingJamSide[];

function getBoundaryCurbs(
  board: ParkingJamBoard,
  frame: ParkingJamBoardFrame,
): ParkingJamRectGeometry[] {
  return sides.flatMap((side) =>
    getCurbSegments(board, side).map((segment) =>
      getBoundaryCurb(board, frame, side, segment),
    ),
  );
}

function getCurbReach(
  board: ParkingJamBoard,
  frame: ParkingJamBoardFrame,
): number {
  return (CURB_WIDTH_PX + CURB_END_LENGTH_PX) * getPixelLength(board, frame);
}

/** 出口の両端で、外へ折れて道が続くことを示す縁石。 */
function getOpeningCurbs(
  opening: ParkingJamRoadOpening,
  board: ParkingJamBoard,
  frame: ParkingJamBoardFrame,
): ParkingJamRectGeometry[] {
  const { start, end } = getOpeningSegment(opening);
  const curbWidth = CURB_WIDTH_PX * getPixelLength(board, frame);
  const reach = getCurbReach(board, frame);
  return [
    { start: start - curbWidth, end: start },
    { start: end, end: end + curbWidth },
  ].map((segment) => getOutsideRect(board, opening.side, segment, reach));
}

/** 車が進む車線をふさぐ、出口と出口の間のひと続きの縁石。 */
function findBlockingCurb(
  board: ParkingJamBoard,
  frame: ParkingJamBoardFrame,
  vehicle: ParkingJamVehicle,
  direction: ParkingJamDirection,
): ParkingJamRectGeometry | null {
  const lane =
    vehicle.orientation === "horizontal" ? vehicle.row : vehicle.column;
  const laneCenter = (lane + 0.5) * PARKING_JAM_CELL;
  const segment = getCurbSegments(board, direction).find(
    ({ start, end }) => start <= laneCenter && laneCenter <= end,
  );
  return segment ? getBoundaryCurb(board, frame, direction, segment) : null;
}

/** 車の進む先をふさぐ縁石のうち、その車の幅の分。 */
function getLaneCurb(
  board: ParkingJamBoard,
  frame: ParkingJamBoardFrame,
  vehicle: ParkingJamVehicle,
  direction: ParkingJamDirection,
): ParkingJamRectGeometry {
  const lane =
    vehicle.orientation === "horizontal" ? vehicle.row : vehicle.column;
  return getOutsideRect(
    board,
    direction,
    { start: lane * PARKING_JAM_CELL, end: (lane + 1) * PARKING_JAM_CELL },
    CURB_WIDTH_PX * getPixelLength(board, frame),
  );
}

/** 出ていく車が見える、出口の外の範囲。 */
function getExitPath(
  opening: ParkingJamRoadOpening,
  board: ParkingJamBoard,
  frame: ParkingJamBoardFrame,
): ParkingJamRectGeometry {
  return getOutsideRect(
    board,
    opening.side,
    getOpeningSegment(opening),
    EXIT_PATH_LENGTH_PX * getPixelLength(board, frame),
  );
}

/** 出ていく車が見える範囲を、すべて囲む四角。 */
function getExitPathsBounds(
  board: ParkingJamBoard,
  frame: ParkingJamBoardFrame,
): ParkingJamRectGeometry {
  const length = EXIT_PATH_LENGTH_PX * getPixelLength(board, frame);
  return {
    x: -length,
    y: -length,
    width: board.width * PARKING_JAM_CELL + length * 2,
    height: board.height * PARKING_JAM_CELL + length * 2,
  };
}

/** 縁石までの、出口の外を含まない駐車場。 */
function getLotArea(
  board: ParkingJamBoard,
  frame: ParkingJamBoardFrame,
): ParkingJamRectGeometry {
  const curbWidth = CURB_WIDTH_PX * getPixelLength(board, frame);
  return {
    x: -curbWidth,
    y: -curbWidth,
    width: board.width * PARKING_JAM_CELL + curbWidth * 2,
    height: board.height * PARKING_JAM_CELL + curbWidth * 2,
  };
}

/** 区画の角ごとに置く十字を、1つの線にまとめる。 */
function getLotMarksPath(
  board: ParkingJamBoard,
  frame: ParkingJamBoardFrame,
): string {
  const arm = LOT_MARK_ARM_PX * getPixelLength(board, frame);
  const marks: string[] = [];
  for (let column = 1; column < board.width; column += 1) {
    for (let row = 1; row < board.height; row += 1) {
      const x = column * PARKING_JAM_CELL;
      const y = row * PARKING_JAM_CELL;
      marks.push(`M${x - arm} ${y}H${x + arm}M${x} ${y - arm}V${y + arm}`);
    }
  }
  return marks.join("");
}

function getIslandRect(
  area: ParkingJamFixedArea,
  pixelLength: number,
): ParkingJamRectGeometry {
  const inset = ISLAND_INSET_PX * pixelLength;
  return {
    x: area.column * PARKING_JAM_CELL + inset,
    y: area.row * PARKING_JAM_CELL + inset,
    width: area.width * PARKING_JAM_CELL - inset * 2,
    height: area.height * PARKING_JAM_CELL - inset * 2,
  };
}

function getIslandCornerRadius(pixelLength: number): number {
  return ISLAND_CORNER_RADIUS_PX * pixelLength;
}

function getVehicleBody(
  vehicle: ParkingJamVehicle,
  pixelLength: number,
): ParkingJamRectGeometry {
  const horizontal = vehicle.orientation === "horizontal";
  const along = VEHICLE_BODY_INSET_PX.along * pixelLength;
  const across = VEHICLE_BODY_INSET_PX.across * pixelLength;
  const [insetX, insetY] = horizontal ? [along, across] : [across, along];
  return {
    x: vehicle.column * PARKING_JAM_CELL + insetX,
    y: vehicle.row * PARKING_JAM_CELL + insetY,
    width: (horizontal ? vehicle.length : 1) * PARKING_JAM_CELL - insetX * 2,
    height: (horizontal ? 1 : vehicle.length) * PARKING_JAM_CELL - insetY * 2,
  };
}

/** 横向きの車は左端、縦向きの車は下端を start とする。 */
function getVehicleCornerRadii(
  vehicle: ParkingJamVehicle,
  pixelLength: number,
): { startRadius: number; endRadius: number } {
  return vehicle.length === 3
    ? {
        startRadius: TRUCK_BOX_CORNER_RADIUS_PX * pixelLength,
        endRadius: TRUCK_CAB_CORNER_RADIUS,
      }
    : { startRadius: CAR_CORNER_RADIUS, endRadius: CAR_CORNER_RADIUS };
}

function getVehicleExitTranslation(
  board: ParkingJamBoard,
  vehicle: ParkingJamVehicle,
  direction: ParkingJamDirection,
  pixelLength: number,
): { x: number; y: number } {
  const {
    x,
    y,
    width: vehicleWidth,
    height: vehicleHeight,
  } = getVehicleBody(vehicle, pixelLength);
  const boardWidth = board.width * PARKING_JAM_CELL;
  const boardHeight = board.height * PARKING_JAM_CELL;

  if (direction === "left") {
    return {
      x: -(x + vehicleWidth + EXIT_RUN_OUT),
      y: 0,
    };
  }
  if (direction === "right") {
    return {
      x: boardWidth + EXIT_RUN_OUT - x,
      y: 0,
    };
  }
  if (direction === "up") {
    return {
      x: 0,
      y: -(y + vehicleHeight + EXIT_RUN_OUT),
    };
  }
  return {
    x: 0,
    y: boardHeight + EXIT_RUN_OUT - y,
  };
}

const oppositeSides = {
  up: "down",
  right: "left",
  down: "up",
  left: "right",
} as const satisfies Record<ParkingJamSide, ParkingJamSide>;

function hasRoadOpening(board: ParkingJamBoard, side: ParkingJamSide): boolean {
  return board.roadOpenings.some((opening) => opening.side === side);
}

function getFrameMargin(
  board: ParkingJamBoard,
  frame: ParkingJamBoardFrame,
  side: ParkingJamSide,
): number {
  if (frame === "play") {
    return getCurbReach(board, frame);
  }
  return hasRoadOpening(board, side) ||
    hasRoadOpening(board, oppositeSides[side])
    ? FIGURE_ROAD_MARGIN
    : FIGURE_CURB_MARGIN;
}

function getViewBox(
  board: ParkingJamBoard,
  frame: ParkingJamBoardFrame,
): ParkingJamViewBox {
  const left = getFrameMargin(board, frame, "left");
  const top = getFrameMargin(board, frame, "up");
  return {
    x: -left,
    y: -top,
    width:
      board.width * PARKING_JAM_CELL +
      left +
      getFrameMargin(board, frame, "right"),
    height:
      board.height * PARKING_JAM_CELL +
      top +
      getFrameMargin(board, frame, "down"),
  };
}

export const parkingJamBoardGeometry = {
  findBlockingCurb,
  getBoundaryCurbs,
  getIslandCornerRadius,
  getIslandRect,
  getLaneCurb,
  getLotArea,
  getLotMarksPath,
  getOpeningCurbs,
  getPixelLength,
  getExitPath,
  getExitPathsBounds,
  getVehicleBody,
  getVehicleCornerRadii,
  getVehicleExitTranslation,
  getViewBox,
};
