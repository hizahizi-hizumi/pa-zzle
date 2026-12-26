import { getTentsCellPosition } from "@/games/tents/puzzle/board";

/** `hidden` は、外の数字ごと除いた、マスだけの盤面。 */
export type TentsLineNumbers = "shown" | "hidden";

export type TentsBoardPoint = { x: number; y: number };

/** 盤面の左上を原点に、マスの一辺を1とした長さ。 */
type TentsBoardLayout = {
  width: number;
  height: number;
  cellsLeft: number;
  cellsTop: number;
};

type TentsLineNumberLayout = {
  /** 数字の大きさ。 */
  size: number;
  /** 列の数字の下端からマスまで。 */
  columnGap: number;
  /** 行の数字の中心からマスまで。 */
  rowCenterDistance: number;
};

/** 数字と線の大きさを決めるときに使う、マスの並びの幅。 */
const REFERENCE_CELLS_WIDTH_PX = 308;
/** マスの並びの左右に空ける幅。マスの一辺を1とする。 */
const SIDE_WIDTH = 0.375;
const LINE_NUMBER_GAP_PX = 6;
/** 字の大きさに対する、数字の高さと、数字の幅の半分。 */
const DIGIT_HEIGHT_RATIO = 0.71;
const HALF_DIGIT_WIDTH_RATIO = 0.3;
/** これより小さい盤面では、7マスの盤面と同じ比率で数字を置く。 */
const SMALLEST_REFERENCE_SIZE = 7;

/** マスの並びを `REFERENCE_CELLS_WIDTH_PX` で置いたときの、マスの一辺。 */
function getReferenceCellPx(size: number): number {
  return REFERENCE_CELLS_WIDTH_PX / Math.max(size, SMALLEST_REFERENCE_SIZE);
}

function getLineNumberSizePx(size: number): number {
  return size > 8 ? 18 : 22;
}

export function getTentsLineNumberLayout(size: number): TentsLineNumberLayout {
  const cellPx = getReferenceCellPx(size);
  const sizePx = getLineNumberSizePx(size);
  return {
    size: sizePx / cellPx,
    columnGap: LINE_NUMBER_GAP_PX / cellPx,
    rowCenterDistance:
      (LINE_NUMBER_GAP_PX + sizePx * HALF_DIGIT_WIDTH_RATIO) / cellPx,
  };
}

/** マスの並びを左右の真ん中に置き、行の数字は盤面の左へはみ出させて、マスを狭い画面でも大きく取る。 */
export function getTentsBoardLayout(
  size: number,
  lineNumbers: TentsLineNumbers = "shown",
): TentsBoardLayout {
  if (lineNumbers === "hidden") {
    return { width: size, height: size, cellsLeft: 0, cellsTop: 0 };
  }
  const cellPx = getReferenceCellPx(size);
  const cellsTop =
    (getLineNumberSizePx(size) * DIGIT_HEIGHT_RATIO + LINE_NUMBER_GAP_PX) /
    cellPx;
  return {
    width: SIDE_WIDTH * 2 + size,
    height: cellsTop + size,
    cellsLeft: SIDE_WIDTH,
    cellsTop,
  };
}

/** 行の数字を真ん中に置く箱の、盤面の左端から見た左端。左の余白より広いので、盤面の外へはみ出して負になる。 */
export function getTentsRowNumberLeft(size: number): number {
  return SIDE_WIDTH - getTentsLineNumberLayout(size).rowCenterDistance * 2;
}

/** 絵の線の太さを決める、マスの一辺に対する1pxの長さ。 */
export function getTentsReferencePixel(size: number): number {
  return 1 / getReferenceCellPx(size);
}

/** 盤面の左上を原点に、マスの一辺を1とした、マスの中心。 */
export function getTentsCellCenter(
  size: number,
  cellIndex: number,
  lineNumbers: TentsLineNumbers = "shown",
): TentsBoardPoint {
  const { row, column } = getTentsCellPosition(size, cellIndex);
  const { cellsLeft, cellsTop } = getTentsBoardLayout(size, lineNumbers);
  return { x: cellsLeft + column + 0.5, y: cellsTop + row + 0.5 };
}

/** 数字を出さない盤面でもマスを置く列と行の番号が変わらないよう、数字の列と行は太さ0で残す。 */
export function getTentsGridTemplate(
  size: number,
  lineNumbers: TentsLineNumbers = "shown",
): { columns: string; rows: string } {
  const { cellsLeft, cellsTop } = getTentsBoardLayout(size, lineNumbers);
  const cells = `repeat(${size}, minmax(0, 1fr))`;
  const side = `minmax(0, ${cellsLeft}fr)`;
  return {
    columns: `${side} ${cells} ${side}`,
    rows: `minmax(0, ${cellsTop}fr) ${cells}`,
  };
}

/** マスの並びの左上を原点に、マスの一辺を1とした座標。外の数字の列と行は負になる。 */
export function toTentsGridPoint(
  size: number,
  boardRect: Pick<DOMRect, "left" | "top" | "width" | "height">,
  { clientX, clientY }: { clientX: number; clientY: number },
  lineNumbers: TentsLineNumbers = "shown",
): TentsBoardPoint {
  const { width, height, cellsLeft, cellsTop } = getTentsBoardLayout(
    size,
    lineNumbers,
  );
  return {
    x: ((clientX - boardRect.left) / boardRect.width) * width - cellsLeft,
    y: ((clientY - boardRect.top) / boardRect.height) * height - cellsTop,
  };
}
