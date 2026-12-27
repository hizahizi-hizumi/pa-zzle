import type { NumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import type { NumberSnakeLink } from "@/games/number-snake/puzzle/rules";
import {
  BODY_WIDTH,
  type BoardPoint,
  getCellCenter,
  SHAPE_CELL_SIZE,
  V,
} from "@/games/number-snake/ui/board/board-geometry";

export type BodyEnd = {
  /** 1はしっぽ、最後の数字は頭。 */
  kind: "tail" | "head";
  /** 右を0度とした時計回り。 */
  outwardAngle: number;
};

/** 胴の、まん中から片側の境まで。まん中から始まる。 */
export type BodyHalf = {
  path: string;
  /** 丸い先が境に着くまで伸ばす長さの、全体に対する割合。 */
  roundTipReach: number;
};

type SegmentBody = {
  /** 小さい数字の側から始まる。 */
  path: string;
  /** 縁を描く道。節の境に縁の色がにじまないよう、`path` よりわずかに手前から始める。 */
  outlinePath: string;
  middle: BoardPoint;
  beforeHalf: BodyHalf | null;
  afterHalf: BodyHalf | null;
};

/** 数字1つ分の節。隣の節との境までの胴を持つ。 */
export type BodySegment = {
  number: number;
  cellIndex: number;
  center: BoardPoint;
  /** どちらにもつながっていなければ `null`。 */
  body: SegmentBody | null;
  end: BodyEnd | null;
  /** 曲がり角・顔・しっぽの先を避けて数字を置く所の、マスの中心からのずれ。 */
  numberOffset: BoardPoint;
};

/** 隣の節との境に縁が残らないよう、小さい数字の節へ重ねる所までの、中心どうしの間に対する割合。 */
const OVERLAPPED_BORDER = 0.52;
const OUTLINE_OVERLAPPED_BORDER = 0.51;
const BORDER = 0.5;
/** 曲がり始めの、中心どうしの間に対する割合。 */
const BEND_START = 0.25;

/** 顔としっぽの先を避けて、数字をつながる側へ寄せる幅。 */
const endNumberShifts =
  V === "now" ? { head: 13, tail: 4 } : { head: 1, tail: 2 };

function mix(from: BoardPoint, to: BoardPoint, ratio: number): BoardPoint {
  return {
    x: from.x + (to.x - from.x) * ratio,
    y: from.y + (to.y - from.y) * ratio,
  };
}

function format({ x, y }: BoardPoint): string {
  return `${Number(x.toFixed(2))} ${Number(y.toFixed(2))}`;
}

function getShapePoint(size: number, cellIndex: number): BoardPoint {
  const { x, y } = getCellCenter(size, cellIndex);
  return { x: x * SHAPE_CELL_SIZE, y: y * SHAPE_CELL_SIZE };
}

function getDistance(from: BoardPoint, to: BoardPoint): number {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

function createHalf(
  center: BoardPoint,
  middle: BoardPoint,
  neighbor: BoardPoint,
  endRatio: number,
): BodyHalf {
  const bend = mix(center, neighbor, BEND_START);
  const border = mix(center, neighbor, BORDER);
  const end = mix(center, neighbor, endRatio);
  // 曲線を中央で分けた片側。まっすぐな胴では、直線になる。
  const control = mix(bend, center, 0.5);
  const reach = getDistance(middle, bend) + getDistance(bend, border);
  return {
    path: `M${format(middle)}Q${format(control)} ${format(bend)}L${format(end)}`,
    roundTipReach:
      (reach - BODY_WIDTH / 2) / (reach + getDistance(border, end)),
  };
}

function createBody(
  center: BoardPoint,
  before: BoardPoint | null,
  after: BoardPoint | null,
): SegmentBody | null {
  if (!before && !after) {
    return null;
  }
  const end = after && format(mix(center, after, BORDER));
  if (!before || !after) {
    const describe = (startRatio: number) =>
      before
        ? `M${format(mix(center, before, startRatio))}L${format(center)}`
        : `M${format(center)}L${end}`;
    return {
      path: describe(OVERLAPPED_BORDER),
      outlinePath: describe(OUTLINE_OVERLAPPED_BORDER),
      middle: center,
      beforeHalf:
        before && createHalf(center, center, before, OVERLAPPED_BORDER),
      afterHalf: after && createHalf(center, center, after, BORDER),
    };
  }
  const bendStart = mix(center, before, BEND_START);
  const bendEnd = mix(center, after, BEND_START);
  const middle = mix(mix(bendStart, bendEnd, 0.5), center, 0.5);
  const describe = (startRatio: number) =>
    `M${format(mix(center, before, startRatio))}L${format(bendStart)}Q${format(center)} ${format(bendEnd)}L${end}`;
  return {
    path: describe(OVERLAPPED_BORDER),
    outlinePath: describe(OUTLINE_OVERLAPPED_BORDER),
    middle,
    beforeHalf: createHalf(center, middle, before, OVERLAPPED_BORDER),
    afterHalf: createHalf(center, middle, after, BORDER),
  };
}

function getNumberOffset(
  center: BoardPoint,
  body: SegmentBody | null,
  end: BodyEnd | null,
): BoardPoint {
  if (end) {
    const radians = (end.outwardAngle * Math.PI) / 180;
    const shift = -endNumberShifts[end.kind];
    return { x: shift * Math.cos(radians), y: shift * Math.sin(radians) };
  }
  const middle = body?.middle ?? center;
  return { x: middle.x - center.x, y: middle.y - center.y };
}

/** 盤面にある数字の節を、数字の小さい順に返す。 */
export function listBodySegments(
  size: number,
  numbers: NumberSnakeNumbers,
  links: readonly NumberSnakeLink[],
): BodySegment[] {
  return numbers
    .flatMap((number, cellIndex) =>
      number === null ? [] : [{ number, cellIndex }],
    )
    .toSorted((left, right) => left.number - right.number)
    .map(function createSegment({ number, cellIndex }) {
      const [beforeLink, afterLink] = [links[number - 2], links[number - 1]];
      const beforeCellIndex =
        beforeLink?.state === "connected" ? beforeLink.cellIndices[0] : null;
      const afterCellIndex =
        afterLink?.state === "connected" ? afterLink.cellIndices[1] : null;
      const center = getShapePoint(size, cellIndex);
      const before =
        beforeCellIndex === null ? null : getShapePoint(size, beforeCellIndex);
      const after =
        afterCellIndex === null ? null : getShapePoint(size, afterCellIndex);
      const body = createBody(center, before, after);
      const isTail = number === 1;
      const end: BodyEnd | null =
        isTail || number === numbers.length
          ? {
              kind: isTail ? "tail" : "head",
              outwardAngle: getOutwardAngle(
                size,
                cellIndex,
                beforeCellIndex ?? afterCellIndex,
              ),
            }
          : null;
      return {
        number,
        cellIndex,
        center,
        body,
        end,
        numberOffset: getNumberOffset(center, body, end),
      };
    });
}

/**
 * 頭としっぽが向く角度（右を0度とした時計回り）。つながった相手の反対を向く。
 * つながる前は、続く先を知らせないよう、盤の中心の反対を向く。
 */
export function getOutwardAngle(
  size: number,
  cellIndex: number,
  neighborCellIndex: number | null,
): number {
  const cell = getCellCenter(size, cellIndex);
  const from =
    neighborCellIndex === null
      ? { x: size / 2, y: size / 2 }
      : getCellCenter(size, neighborCellIndex);
  const x = cell.x - from.x;
  const y = cell.y - from.y;
  return x === 0 && y === 0
    ? -90
    : Math.round((Math.atan2(y, x) * 180) / Math.PI / 45) * 45;
}
