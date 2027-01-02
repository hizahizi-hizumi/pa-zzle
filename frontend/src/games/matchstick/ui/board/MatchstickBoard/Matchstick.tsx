import type { Ref } from "react";

import { playLiftedOutlineClassNames } from "@/components/play-part-styles";
import {
  HEAD_DISTANCE,
  type StickPose,
} from "@/games/matchstick/ui/board/board-geometry";
import {
  HEAD_RADIUS,
  silhouettePath,
} from "@/games/matchstick/ui/board/matchstick-shape";
import { cn } from "@/lib/utils";

/** `given` は始めからある棒、`moved` は遊ぶ人が動かした棒。 */
type MatchstickAppearance = "given" | "moved";

type MatchstickProps = {
  /** 位置をずらして動かせる、`pose` より外側の要素を受け取る。 */
  ref?: Ref<SVGGElement>;
  pose: StickPose;
  appearance: MatchstickAppearance;
  lifted?: boolean;
};

// 今の式を白い棒だけで読めるよう、動かした棒も面は変えず、輪郭だけを足す。輪郭は、軸を細くしないよう外側にだけ見せる。外側の半分が `border-width-play-line` の太さに見えるよう、倍の太さで引く。
const outlineClassNames = {
  given: undefined,
  moved:
    "stroke-play-own [stroke-width:calc(var(--border-width-play-line)*2)] [paint-order:stroke] [vector-effect:non-scaling-stroke]",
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
        <path
          d={silhouettePath}
          className={cn(
            "fill-play-touch",
            lifted
              ? playLiftedOutlineClassNames.onLightFace
              : outlineClassNames[appearance],
          )}
        />
        <ellipse
          cx={HEAD_DISTANCE}
          rx={HEAD_RADIUS.x}
          ry={HEAD_RADIUS.y}
          className="fill-play-line"
        />
      </g>
    </g>
  );
}
