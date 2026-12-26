import type { CSSProperties } from "react";

import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";

/** 渡した要素の中で、`play-*` の色を使えるようにする。遊び方の図のように、プレイ画面の枠の外で盤を描くときにも渡す。 */
export function getPlaySceneAttributes({
  groundColor,
  lineColor,
  ownColor,
  partColors = {},
}: PlayGroundDesign) {
  return {
    "data-play-scene": "",
    style: {
      "--play-ground-color": groundColor,
      "--play-line-color": lineColor,
      "--play-own-color": ownColor,
      ...Object.fromEntries(
        Object.entries(partColors).map(([part, color]) => [
          `--play-${part}`,
          color,
        ]),
      ),
    } as CSSProperties,
  };
}
