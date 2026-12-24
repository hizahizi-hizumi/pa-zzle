import type { CSSProperties } from "react";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";

const PADDING = "0.375rem";
const FLAP_GAP = "3px";
const LABEL_WIDTH = "1.75rem";
const NOTICE_HEIGHT = "1.5rem";

export const boardFrameStyle = {
  "--board-padding": PADDING,
  "--flap-gap": FLAP_GAP,
  "--label-width": LABEL_WIDTH,
  "--notice-height": NOTICE_HEIGHT,
  "--board-columns": KOTOBA_ATE_WORD_LENGTH,
} as CSSProperties;

/** 盤面のうち、板のほかが取る幅（余白・左右の回数の欄・すき間）。 */
export const BOARD_FRAME_WIDTH = `(2 * ${PADDING} + 2 * ${LABEL_WIDTH} + ${KOTOBA_ATE_WORD_LENGTH + 1} * ${FLAP_GAP})`;

/** 盤面のうち、板のほかが取る高さ（余白・行の間・知らせの欄）。 */
export function getBoardFrameHeight(
  rowCount: number,
  showsNotice: boolean,
): string {
  return `(2 * ${PADDING} + ${rowCount} * ${FLAP_GAP} + ${showsNotice ? NOTICE_HEIGHT : "0px"})`;
}

/** 板の幅は、高さの何倍か。 */
export const FLAP_ASPECT_RATIO = 1.6;
