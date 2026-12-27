import type { CSSProperties } from "react";

import { getPlaySceneAttributes } from "@/components/play-scene";
import { tsumeShogiBoardFrameStyle } from "@/games/tsume-shogi/ui/TsumeShogiBoardGroup";
import { tsumeShogiGroundDesign } from "@/games/tsume-shogi/ui/tsume-shogi-ground-design";

const sceneAttributes = getPlaySceneAttributes(tsumeShogiGroundDesign);

/** 遊び方の図の一番外の要素に渡し、プレイ画面の枠の外でも盤と駒を同じ寸法と色で描く。 */
export const tsumeShogiFigureSceneAttributes = {
  ...sceneAttributes,
  style: {
    ...sceneAttributes.style,
    ...tsumeShogiBoardFrameStyle,
  } as CSSProperties,
};
