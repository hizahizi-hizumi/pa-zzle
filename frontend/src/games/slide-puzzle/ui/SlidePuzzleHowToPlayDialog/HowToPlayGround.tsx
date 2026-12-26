import type { ReactNode } from "react";

import { getPlaySceneAttributes } from "@/components/play-scene";
import { slidePuzzleGroundDesign } from "@/games/slide-puzzle/ui/slide-puzzle-ground-design";

type HowToPlayGroundProps = {
  children: ReactNode;
};

export const HOW_TO_PLAY_GROUND_INLINE_PADDING = "4px";

/**
 * タイルと遊び方の面はほぼ同じ白なので、端のタイルの縁が見えるよう、プレイ画面の地を敷く。
 * 盤面を囲む枠に見えないよう、はみ出す幅はタイルどうしの間と同じくらいにする。
 */
export function HowToPlayGround({ children }: HowToPlayGroundProps) {
  return (
    <div
      {...getPlaySceneAttributes(slidePuzzleGroundDesign)}
      className="w-fit shrink-0 rounded-md bg-play-ground p-0.5"
    >
      {children}
    </div>
  );
}
