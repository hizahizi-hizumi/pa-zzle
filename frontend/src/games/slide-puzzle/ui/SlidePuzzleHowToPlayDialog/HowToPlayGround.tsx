import type { ReactNode } from "react";

import { getPlaySceneAttributes } from "@/components/play-scene";
import { slidePuzzleGroundDesign } from "@/games/slide-puzzle/ui/slide-puzzle-ground-design";

type HowToPlayGroundProps = {
  /** 盤面の周りに見せる背景の幅（px）。 */
  padding: number;
  children: ReactNode;
};

/** 白いページの上に1つだけ置く盤面の周りに見せる背景の幅。狭いと、盤面を囲む枠に見える。 */
export const GOAL_GROUND_PADDING_PX = 12;

/** 背景を敷いた面の中に置く盤面では、端のタイルのへこみの光が切れない幅だけ広げる。 */
export const EXAMPLE_GROUND_PADDING_PX = 2;

/** タイルと遊び方の面はほぼ同じ白なので、端のタイルの縁が見えるよう、プレイ画面の地を敷く。 */
export function HowToPlayGround({ padding, children }: HowToPlayGroundProps) {
  const { style, ...scene } = getPlaySceneAttributes(slidePuzzleGroundDesign);
  return (
    <div
      {...scene}
      className="w-fit shrink-0 bg-play-ground"
      style={{ ...style, padding }}
    >
      {children}
    </div>
  );
}
