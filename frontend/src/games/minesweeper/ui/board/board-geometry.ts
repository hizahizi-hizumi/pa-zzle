import {
  PLAY_RECESS_RIM_RATIO,
  playRecessDepths,
} from "@/components/play-recess-depths";

/** へこみの深さと角の丸みは、盤の幅が 345px のときの比率で決める。 */
const BASE_BOARD_WIDTH_PX = 345;
/** 遊び方の図のような小さい盤でも、へこみがマスに対して浅くなりすぎない列の数。 */
const MIN_SCALE_COLUMNS = 10;
const BOARD_RADIUS_PX = 3;

/** 1マスの幅を1とした長さ。 */
export function getMinesweeperBoardGeometry(columns: number) {
  const unitsPerPixel =
    Math.max(columns, MIN_SCALE_COLUMNS) / BASE_BOARD_WIDTH_PX;
  return {
    unitsPerPixel,
    radius: BOARD_RADIUS_PX * unitsPerPixel,
    rim: playRecessDepths.deep.offset * PLAY_RECESS_RIM_RATIO * unitsPerPixel,
  };
}
