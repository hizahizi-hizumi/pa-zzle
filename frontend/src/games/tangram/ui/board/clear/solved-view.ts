import type { GameProgress } from "@/games/play";

/** 解き終えた盤面の見せ方。`lighting` はピースを順に光らせてから、`settled` は初めから、ピースの境目を見せる。 */
export type TangramSolvedView = "lighting" | "settled";

export const solvedViewByProgress = {
  playing: null,
  clearing: "lighting",
  result: "settled",
} as const satisfies Record<GameProgress, TangramSolvedView | null>;
