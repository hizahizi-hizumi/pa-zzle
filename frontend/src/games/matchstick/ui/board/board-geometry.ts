import {
  hasMatchstickAt,
  isSameMatchstickPlace,
  type MatchstickBoard,
  type MatchstickCell,
  type MatchstickDigitSlot,
  type MatchstickOperatorSlot,
  type MatchstickPlace,
  matchstickDigitSlots,
  matchstickOperatorSlots,
} from "@/games/matchstick/puzzle/board";

/** 数字の字の幅を1とした座標。数字の字の高さは2で、左端の字の左上を原点にする。 */
export type BoardPoint = { x: number; y: number };

/** 棒の中心と傾き。傾きが0の棒は横に寝て、頭が右にある。 */
export type StickPose = BoardPoint & { angle: 0 | -90 };

/** 棒と置き場所の位置を決めるもの。`board` は、持ち上げている棒を、元の場所にあるものとして持つ。 */
export type MatchstickScene = {
  startBoard: MatchstickBoard;
  board: MatchstickBoard;
  liftedStick: MatchstickPlace | null;
};

export type BoardFrame = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export const STICK_LENGTH = 0.8;

const DIGIT_WIDTH = 1;
const CELL_HEIGHT = 2;
/** 記号の幅と間は、いちばん長い式でも、幅 375px の画面で数字の字の幅を 36px より大きく保てる値。 */
const OPERATOR_WIDTH = STICK_LENGTH;
const OPERATOR_GAP = 0.47;
/**
 * 2けたの数が1つの数に見えるよう、数字と記号の間より狭くする。
 * これより狭くすると、隣り合う数字の縦の棒どうしを押し分けにくくなる。
 */
const DIGIT_GAP = 0.4;
const BOARD_MARGIN = 0.16;

/** 「＝」の2本の間。 */
const EQUALS_GAP = 0.54;
/** 「−」を「＝」にする場所と「＋」にする場所の、真ん中どうしの間。数字の字の幅が 36px のときも、狙って押し分けられる広さにする。 */
const OPERATOR_PLACE_GAP = 0.8;

const digitStickPoses = {
  top: { x: 0.5, y: 0, angle: 0 },
  "upper-left": { x: 0, y: 0.5, angle: -90 },
  "upper-right": { x: 1, y: 0.5, angle: -90 },
  middle: { x: 0.5, y: 1, angle: 0 },
  "lower-left": { x: 0, y: 1.5, angle: -90 },
  "lower-right": { x: 1, y: 1.5, angle: -90 },
  bottom: { x: 0.5, y: 2, angle: 0 },
} as const satisfies Record<MatchstickDigitSlot, StickPose>;

function getCellWidth({ kind }: MatchstickCell): number {
  return kind === "digit" ? DIGIT_WIDTH : OPERATOR_WIDTH;
}

function getGapBefore(board: MatchstickBoard, cellIndex: number): number {
  if (cellIndex === 0) {
    return 0;
  }
  return board[cellIndex - 1]?.kind === "digit" &&
    board[cellIndex]?.kind === "digit"
    ? DIGIT_GAP
    : OPERATOR_GAP;
}

function getCellLeft(board: MatchstickBoard, cellIndex: number): number {
  return board
    .slice(0, cellIndex)
    .reduce(
      (left, cell, index) =>
        left + getCellWidth(cell) + getGapBefore(board, index + 1),
      0,
    );
}

/** 端の棒の太さまで含めた、盤面の絵の外枠。 */
export function getBoardFrame(board: MatchstickBoard): BoardFrame {
  return {
    x: -BOARD_MARGIN,
    y: -BOARD_MARGIN,
    width:
      board.reduce(
        (width, cell, cellIndex) =>
          width + getGapBefore(board, cellIndex) + getCellWidth(cell),
        0,
      ) +
      BOARD_MARGIN * 2,
    height: CELL_HEIGHT + BOARD_MARGIN * 2,
  };
}

/** 棒の太さまで含めて、1つの字を囲む四角。 */
export function getCellBox(
  board: MatchstickBoard,
  cellIndex: number,
): BoardFrame {
  const cell = board[cellIndex];
  return {
    x: getCellLeft(board, cellIndex) - BOARD_MARGIN,
    y: -BOARD_MARGIN,
    width: (cell === undefined ? 0 : getCellWidth(cell)) + BOARD_MARGIN * 2,
    height: CELL_HEIGHT + BOARD_MARGIN * 2,
  };
}

function operatorPlace(
  cellIndex: number,
  slotName: MatchstickOperatorSlot,
): MatchstickPlace {
  return { cellIndex, slot: matchstickOperatorSlots.indexOf(slotName) };
}

/**
 * 記号の字の棒と置き場所の、字の真ん中からの下がり。
 * 持ち上げた棒の元の場所と、残った棒は、持ち上げる前の位置から動かさない。同じ所をもう一度押すと元に戻るようにするため。
 * 押し分けるために空ける分は、もう片方の置き場所をずらして作る。
 */
function getOperatorOffsets(
  { startBoard, board, liftedStick }: MatchstickScene,
  cellIndex: number,
): Record<MatchstickOperatorSlot, number> {
  if (hasMatchstickAt(board, operatorPlace(cellIndex, "parallel"))) {
    const upper = -EQUALS_GAP / 2;
    const lower = EQUALS_GAP / 2;
    const liftsUpper =
      liftedStick !== null &&
      isSameMatchstickPlace(liftedStick, operatorPlace(cellIndex, "center"));
    return {
      center: upper,
      parallel: lower,
      vertical: liftsUpper
        ? upper + OPERATOR_PLACE_GAP
        : lower - OPERATOR_PLACE_GAP,
    };
  }
  const verticalPlace = operatorPlace(cellIndex, "vertical");
  // 始めが「＋」の字では、縦の棒を取った後も、もとの場所の跡を縦の棒のあった所に見せる。
  return hasMatchstickAt(board, verticalPlace) ||
    hasMatchstickAt(startBoard, verticalPlace)
    ? { center: 0, vertical: 0, parallel: OPERATOR_PLACE_GAP }
    : {
        center: 0,
        parallel: EQUALS_GAP,
        vertical: EQUALS_GAP - OPERATOR_PLACE_GAP,
      };
}

export function getPlacePose(
  scene: MatchstickScene,
  { cellIndex, slot }: MatchstickPlace,
): StickPose {
  const { board } = scene;
  const left = getCellLeft(board, cellIndex);
  if (board[cellIndex]?.kind === "digit") {
    const pose = digitStickPoses[matchstickDigitSlots[slot] ?? "middle"];
    return { ...pose, x: left + pose.x };
  }
  const slotName = matchstickOperatorSlots[slot] ?? "center";
  return {
    x: left + OPERATOR_WIDTH / 2,
    y: CELL_HEIGHT / 2 + getOperatorOffsets(scene, cellIndex)[slotName],
    angle: slotName === "vertical" ? -90 : 0,
  };
}

/** 棒の中心から頭の中心まで。 */
export const HEAD_DISTANCE = 0.29;

export function getHeadPoint({ x, y, angle }: StickPose): BoardPoint {
  return angle === 0
    ? { x: x + HEAD_DISTANCE, y }
    : { x, y: y - HEAD_DISTANCE };
}

const digitCorners: readonly (BoardPoint & {
  touchedBy: readonly MatchstickDigitSlot[];
})[] = [
  { x: 0, y: 0, touchedBy: ["top", "upper-left"] },
  { x: 1, y: 0, touchedBy: ["top", "upper-right"] },
  { x: 0, y: 1, touchedBy: ["upper-left", "middle", "lower-left"] },
  { x: 1, y: 1, touchedBy: ["upper-right", "middle", "lower-right"] },
  { x: 0, y: 2, touchedBy: ["lower-left", "bottom"] },
  { x: 1, y: 2, touchedBy: ["lower-right", "bottom"] },
];

/** 数字の字の角のうち、`board` と `startBoard` のどちらの棒の端にも当たらない所。 */
export function listEmptyDigitCorners(
  board: MatchstickBoard,
  startBoard: MatchstickBoard,
): BoardPoint[] {
  return board.flatMap((cell, cellIndex) =>
    cell.kind === "digit"
      ? digitCorners
          .filter(({ touchedBy }) =>
            touchedBy.every((slotName) => {
              const place = {
                cellIndex,
                slot: matchstickDigitSlots.indexOf(slotName),
              };
              return (
                !hasMatchstickAt(board, place) &&
                !hasMatchstickAt(startBoard, place)
              );
            }),
          )
          .map(({ x, y }) => ({ x: getCellLeft(board, cellIndex) + x, y }))
      : [],
  );
}

function getDistanceToInterval(value: number, center: number, half: number) {
  return Math.max(0, Math.abs(value - center) - half);
}

export function getDistanceToStick(
  { x, y, angle }: StickPose,
  point: BoardPoint,
): number {
  const half = STICK_LENGTH / 2;
  return angle === 0
    ? Math.hypot(getDistanceToInterval(point.x, x, half), point.y - y)
    : Math.hypot(point.x - x, getDistanceToInterval(point.y, y, half));
}

/** 記号の字の幅と、数字の字の高さの四角までの距離。 */
export function getDistanceToOperatorCell(
  board: MatchstickBoard,
  cellIndex: number,
  point: BoardPoint,
): number {
  return Math.hypot(
    getDistanceToInterval(
      point.x,
      getCellLeft(board, cellIndex) + OPERATOR_WIDTH / 2,
      OPERATOR_WIDTH / 2,
    ),
    getDistanceToInterval(point.y, CELL_HEIGHT / 2, CELL_HEIGHT / 2),
  );
}
