import { playPartStyles } from "@/components/play-part-styles";
import type { TsumeReversiSide } from "@/games/tsume-reversi/puzzle/board";

// リバーシの石は黒と白に決まっているので、`play-own` の緑ではなく、手がかりの字と同じ、緑を帯びた黒で塗る。
export const TSUME_REVERSI_BLACK_STONE_COLOR = "var(--play-given)";

export const stoneFaceClassNames = {
  black: "bg-play-given",
  white: playPartStyles.touch,
} as const satisfies Record<TsumeReversiSide, string>;

/** マスの中で石を置く範囲。 */
export const stonePlaceClassName = "absolute inset-[10%]";
