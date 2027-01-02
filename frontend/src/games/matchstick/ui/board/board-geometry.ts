import {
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
const DIGIT_GAP = 0.6;
const OPERATOR_GAP = 0.3;
const BOARD_MARGIN = 0.16;

/**
 * 「−」を「＝」にする置き場所の、真ん中からの下がり。縦の置き場所と押し分けられるよう、
 * 置いた後の2本の間より広く離す。
 */
const PARALLEL_PLACE_OFFSET = 0.8;
const EQUALS_STICK_OFFSET = 0.22;

const digitStickPoses = {
  top: { x: 0.5, y: 0, angle: 0 },
  "upper-left": { x: 0, y: 0.5, angle: -90 },
  "upper-right": { x: 1, y: 0.5, angle: -90 },
  middle: { x: 0.5, y: 1, angle: 0 },
  "lower-left": { x: 0, y: 1.5, angle: -90 },
  "lower-right": { x: 1, y: 1.5, angle: -90 },
  bottom: { x: 0.5, y: 2, angle: 0 },
} as const satisfies Record<MatchstickDigitSlot, StickPose>;

const operatorPlacePoses = {
  center: { x: OPERATOR_WIDTH / 2, y: 1, angle: 0 },
  parallel: { x: OPERATOR_WIDTH / 2, y: 1 + PARALLEL_PLACE_OFFSET, angle: 0 },
  vertical: { x: OPERATOR_WIDTH / 2, y: 1, angle: -90 },
} as const satisfies Record<MatchstickOperatorSlot, StickPose>;

const equalsStickPoses = {
  center: { ...operatorPlacePoses.center, y: 1 - EQUALS_STICK_OFFSET },
  parallel: { ...operatorPlacePoses.parallel, y: 1 + EQUALS_STICK_OFFSET },
} as const;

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

/** 置き場所と、そこで持ち上げている棒の位置。 */
export function getPlacePose(
  board: MatchstickBoard,
  { cellIndex, slot }: MatchstickPlace,
): StickPose {
  const digitSlot = matchstickDigitSlots[slot];
  const operatorSlot = matchstickOperatorSlots[slot];
  const isDigit = board[cellIndex]?.kind === "digit";
  const pose =
    isDigit && digitSlot !== undefined
      ? digitStickPoses[digitSlot]
      : operatorPlacePoses[operatorSlot ?? "center"];
  return { ...pose, x: getCellLeft(board, cellIndex) + pose.x };
}

export type PlacedStick = { place: MatchstickPlace; pose: StickPose };

/** 盤面にある棒の全部。「＝」の2本は、真ん中から上下に同じだけ離す。 */
export function listPlacedSticks(board: MatchstickBoard): PlacedStick[] {
  const parallelBit = 1 << matchstickOperatorSlots.indexOf("parallel");
  return board.flatMap((cell, cellIndex) => {
    const slots: readonly string[] =
      cell.kind === "digit" ? matchstickDigitSlots : matchstickOperatorSlots;
    const isEquals =
      cell.kind === "operator" && (cell.sticks & parallelBit) !== 0;
    return slots.flatMap((slotName, slot) => {
      if ((cell.sticks & (1 << slot)) === 0) {
        return [];
      }
      const place = { cellIndex, slot };
      const pose =
        isEquals && (slotName === "center" || slotName === "parallel")
          ? {
              ...equalsStickPoses[slotName],
              x: getCellLeft(board, cellIndex) + equalsStickPoses[slotName].x,
            }
          : getPlacePose(board, place);
      return [{ place, pose }];
    });
  });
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

/** 記号の字を上下に分けて、`point` が `place` の側にあれば、その字までの距離を返す。もう片方の側にあれば無限大。 */
export function getDistanceToOperatorHalf(
  board: MatchstickBoard,
  place: MatchstickPlace,
  point: BoardPoint,
): number {
  const isParallel = matchstickOperatorSlots[place.slot] === "parallel";
  const isLowerHalf = point.y > 1 + PARALLEL_PLACE_OFFSET / 2;
  if (isParallel !== isLowerHalf) {
    return Number.POSITIVE_INFINITY;
  }
  const { x } = getPlacePose(board, { ...place, slot: 0 });
  const top = 1 - STICK_LENGTH / 2;
  const bottom = 1 + PARALLEL_PLACE_OFFSET;
  return Math.hypot(
    getDistanceToInterval(point.x, x, OPERATOR_WIDTH / 2),
    getDistanceToInterval(point.y, (top + bottom) / 2, (bottom - top) / 2),
  );
}
