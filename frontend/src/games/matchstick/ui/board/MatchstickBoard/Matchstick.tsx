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
import { matchstickColors } from "@/games/matchstick/ui/matchstick-colors";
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

const bodyColors = {
  given: "var(--play-touch)",
  moved: matchstickColors.movedStick,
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
          fill={bodyColors[appearance]}
          className={cn(lifted && playLiftedOutlineClassNames.onLightFace)}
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
