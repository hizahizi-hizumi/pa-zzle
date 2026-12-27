import { SHAPE_CELL_SIZE } from "@/games/number-snake/ui/board/board-geometry";

export type NumberElement = {
  element: Element;
  /** マスの一辺を1とした長さを、この要素を動かす CSS の長さにする。 */
  toLength: (ratio: number) => string;
};

/** 数字と、数字を載せる丸。離れて見えないよう、いつも一緒に動かす。 */
export function listNumberElements(
  boardElement: HTMLElement,
  number: number,
): NumberElement[] {
  function listElements(
    selector: string,
    toLength: NumberElement["toLength"],
  ): NumberElement[] {
    return Array.from(boardElement.querySelectorAll(selector), (element) => ({
      element,
      toLength,
    }));
  }
  return [
    // 数字の箱は1マスなので、割合がマスに対する長さになる。
    ...listElements(`[data-number="${number}"]`, (ratio) => `${ratio * 100}%`),
    // SVG の中の丸の割合は盤面の全体を基準にするので、図の座標の長さで渡す。
    ...listElements(
      `[data-bead="${number}"]`,
      (ratio) => `${ratio * SHAPE_CELL_SIZE}px`,
    ),
  ];
}
