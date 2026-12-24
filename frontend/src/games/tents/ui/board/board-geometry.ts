import { getTentsCellPosition } from "@/games/tents/puzzle/board";

/** `hidden` は、外の数字の列と行ごと除いた、マスだけの盤面。 */
export type TentsLineNumbers = "shown" | "hidden";

/** 外の数字の列と行の太さ。マスの一辺を1とする。 */
const numberLineWidths = {
  shown: 0.75,
  hidden: 0,
} as const satisfies Record<TentsLineNumbers, number>;

export type TentsBoardPoint = { x: number; y: number };

/** 盤面全体の一辺。マスの一辺を1とする。 */
export function getTentsBoardSpan(
  size: number,
  lineNumbers: TentsLineNumbers = "shown",
): number {
  return numberLineWidths[lineNumbers] + size;
}

/** 盤面の左上を原点に、マスの一辺を1とした、マスの中心。 */
export function getTentsCellCenter(
  size: number,
  cellIndex: number,
  lineNumbers: TentsLineNumbers = "shown",
): TentsBoardPoint {
  const { row, column } = getTentsCellPosition(size, cellIndex);
  return {
    x: numberLineWidths[lineNumbers] + column + 0.5,
    y: numberLineWidths[lineNumbers] + row + 0.5,
  };
}

/** 数字を出さない盤面でもマスを置く列と行の番号が変わらないよう、数字の列と行は太さ0で残す。 */
export function getTentsGridTemplate(
  size: number,
  lineNumbers: TentsLineNumbers = "shown",
): string {
  return `minmax(0, ${numberLineWidths[lineNumbers]}fr) repeat(${size}, minmax(0, 1fr))`;
}

/** マスの並びの左上を原点に、マスの一辺を1とした座標。外の数字の列と行は負になる。 */
export function toTentsGridPoint(
  size: number,
  boardRect: Pick<DOMRect, "left" | "top" | "width" | "height">,
  { clientX, clientY }: { clientX: number; clientY: number },
  lineNumbers: TentsLineNumbers = "shown",
): TentsBoardPoint {
  const span = getTentsBoardSpan(size, lineNumbers);
  const numberLineWidth = numberLineWidths[lineNumbers];
  return {
    x: ((clientX - boardRect.left) / boardRect.width) * span - numberLineWidth,
    y: ((clientY - boardRect.top) / boardRect.height) * span - numberLineWidth,
  };
}
