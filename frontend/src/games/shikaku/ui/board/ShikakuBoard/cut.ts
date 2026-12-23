import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";
import { CELL_UNIT } from "@/games/shikaku/ui/board/board-geometry";

/** 切り口の内側にできるすき間の幅。隣の四角とは、この2倍だけ離れて見える。 */
export const CUT_WIDTH = 6;

/** 四角のふちに沿うすき間。`evenodd` で塗る。 */
export function getCutPath({
  top,
  left,
  height,
  width,
}: ShikakuRectangle): string {
  const x = left * CELL_UNIT;
  const y = top * CELL_UNIT;
  const outerWidth = width * CELL_UNIT;
  const outerHeight = height * CELL_UNIT;
  return [
    `M${x} ${y}h${outerWidth}v${outerHeight}h${-outerWidth}z`,
    `M${x + CUT_WIDTH} ${y + CUT_WIDTH}h${outerWidth - CUT_WIDTH * 2}v${outerHeight - CUT_WIDTH * 2}h${CUT_WIDTH * 2 - outerWidth}z`,
  ].join("");
}
