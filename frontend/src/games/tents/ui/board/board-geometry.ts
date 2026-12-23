import { getTentsCellPosition } from "@/games/tents/puzzle/board";

/** 外の数字の列と行の太さ。マスの一辺を1とする。 */
const TENTS_NUMBER_LINE_WIDTH = 0.75;

export type TentsBoardPoint = { x: number; y: number };

/** 外の数字を含む盤面全体の一辺。マスの一辺を1とする。 */
export function getTentsBoardSpan(size: number): number {
  return TENTS_NUMBER_LINE_WIDTH + size;
}

/** 外の数字を含む盤面の左上を原点に、マスの一辺を1とした、マスの中心。 */
export function getTentsCellCenter(
  size: number,
  cellIndex: number,
): TentsBoardPoint {
  const { row, column } = getTentsCellPosition(size, cellIndex);
  return {
    x: TENTS_NUMBER_LINE_WIDTH + column + 0.5,
    y: TENTS_NUMBER_LINE_WIDTH + row + 0.5,
  };
}

export function getTentsGridTemplate(size: number): string {
  return `minmax(0, ${TENTS_NUMBER_LINE_WIDTH}fr) repeat(${size}, minmax(0, 1fr))`;
}

/** マスの並びの左上を原点に、マスの一辺を1とした座標。外の数字の列と行は負になる。 */
export function toTentsGridPoint(
  size: number,
  boardRect: Pick<DOMRect, "left" | "top" | "width" | "height">,
  { clientX, clientY }: { clientX: number; clientY: number },
): TentsBoardPoint {
  const span = getTentsBoardSpan(size);
  return {
    x:
      ((clientX - boardRect.left) / boardRect.width) * span -
      TENTS_NUMBER_LINE_WIDTH,
    y:
      ((clientY - boardRect.top) / boardRect.height) * span -
      TENTS_NUMBER_LINE_WIDTH,
  };
}
