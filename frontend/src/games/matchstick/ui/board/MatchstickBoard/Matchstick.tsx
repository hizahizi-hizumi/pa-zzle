import type { Ref } from "react";

import { playLiftedOutlineClassNames } from "@/components/play-part-styles";
import {
  HEAD_DISTANCE,
  STICK_LENGTH,
  type StickPose,
} from "@/games/matchstick/ui/board/board-geometry";
import { matchstickColors } from "@/games/matchstick/ui/matchstick-colors";
import { cn } from "@/lib/utils";

/** `given` は始めからある棒、`moved` は遊ぶ人が動かした棒、`trace` は動かした棒がもとあった場所。 */
type MatchstickAppearance =
  | "given"
  | "moved"
  | "trace"
  | "open-place"
  | "drop-place";

type MatchstickProps = {
  /** 位置をずらして動かせる、`pose` より外側の要素を受け取る。 */
  ref?: Ref<SVGGElement>;
  pose: StickPose;
  appearance: MatchstickAppearance;
  lifted?: boolean;
};

const STICK_WIDTH = 0.12;
const HEAD_RADIUS = { x: 0.11, y: 0.09 };

/** 軸と頭をつないだ、マッチ棒の外形。軸の端から頭の付け根までの長さは、頭の丸みに隠れる所まで取る。 */
const silhouettePath = createSilhouettePath();

function createSilhouettePath(): string {
  const half = STICK_WIDTH / 2;
  const neck =
    HEAD_DISTANCE - HEAD_RADIUS.x * Math.sqrt(1 - (half / HEAD_RADIUS.y) ** 2);
  return `M${-STICK_LENGTH / 2} ${-half}H${neck}A${HEAD_RADIUS.x} ${HEAD_RADIUS.y} 0 1 1 ${neck} ${half}H${-STICK_LENGTH / 2}Z`;
}

const bodyColors = {
  given: "var(--play-touch)",
  moved: matchstickColors.movedStick,
} as const;

const placeClassNames = {
  "open-place": "opacity-20",
  // 指の周りで見分けられるよう、輪郭の線の分だけ、ほかの置き場所より大きく見せる。
  "drop-place":
    "stroke-(length:--border-width-play-wrong) stroke-play-line opacity-70 [vector-effect:non-scaling-stroke]",
} as const;

export function Matchstick({
  ref,
  pose,
  appearance,
  lifted = false,
}: MatchstickProps) {
  return (
    <g ref={ref} className="origin-center [transform-box:fill-box]">
      <g transform={`translate(${pose.x} ${pose.y}) rotate(${pose.angle})`}>
        {appearance === "trace" ? (
          <path
            d={silhouettePath}
            className="fill-none stroke-(length:--border-width-play-mark) stroke-play-dot [vector-effect:non-scaling-stroke]"
          />
        ) : appearance === "open-place" || appearance === "drop-place" ? (
          <path
            d={silhouettePath}
            className={cn("fill-play-line", placeClassNames[appearance])}
          />
        ) : (
          <>
            <path
              d={silhouettePath}
              fill={bodyColors[appearance]}
              className={cn(lifted && playLiftedOutlineClassNames.onLightFace)}
            />
            <ellipse
              cx={HEAD_DISTANCE}
              rx={HEAD_RADIUS.x}
              ry={HEAD_RADIUS.y}
              className="fill-play-line"
            />
          </>
        )}
      </g>
    </g>
  );
}
