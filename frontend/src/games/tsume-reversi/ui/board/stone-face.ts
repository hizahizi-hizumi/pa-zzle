import { playPartStyles } from "@/components/play-part-styles";
import type { TsumeReversiSide } from "@/games/tsume-reversi/puzzle/board";

// リバーシの石は黒と白に決まっているので、`play-own` の緑ではなく、手がかりの字と同じ、緑を帯びた黒で塗る。
export const TSUME_REVERSI_BLACK_STONE_COLOR = "var(--play-given)";

/** SVG の円を塗る。 */
export const stoneFaceClassNames = {
  black: "fill-play-given",
  white: playPartStyles.touch,
} as const satisfies Record<TsumeReversiSide, string>;

/** マスの中で石を置く範囲。 */
export const stonePlaceClassName = "absolute inset-[10%]";

export const stoneViewBox = "0 0 100 100";

/** `stoneViewBox` いっぱいの円。 */
export const stoneCircle = { cx: 50, cy: 50, r: 50 } as const;
