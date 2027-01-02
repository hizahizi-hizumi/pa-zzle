import type { Ref } from "react";

import {
  STICK_LENGTH,
  type StickPose,
} from "@/games/matchstick/ui/board/board-geometry";

type MatchstickAppearance = "stick" | "open-place" | "drop-place";

type MatchstickProps = {
  /** 位置をずらして動かせる、`pose` より外側の要素を受け取る。 */
  ref?: Ref<SVGGElement>;
  pose: StickPose;
  appearance: MatchstickAppearance;
  /** クリア演出で、頭を光らせる順を決める字の番号。 */
  glowCellIndex?: number;
};

const STICK_WIDTH = 0.11;
const HEAD_CENTER = STICK_LENGTH / 2 - 0.07;
const HEAD_RADIUS = { x: 0.1, y: 0.085 };
const GLOW_RADIUS = 0.16;

const bodyClassNames = {
  stick: "fill-play-touch",
  "open-place": "fill-play-line opacity-15",
  "drop-place": "fill-play-line opacity-45",
} as const satisfies Record<MatchstickAppearance, string>;

export function Matchstick({
  ref,
  pose,
  appearance,
  glowCellIndex,
}: MatchstickProps) {
  return (
    <g ref={ref}>
      <g transform={`translate(${pose.x} ${pose.y}) rotate(${pose.angle})`}>
        <rect
          x={-STICK_LENGTH / 2}
          y={-STICK_WIDTH / 2}
          width={STICK_LENGTH}
          height={STICK_WIDTH}
          className={bodyClassNames[appearance]}
        />
        {appearance === "stick" && (
          <ellipse
            cx={HEAD_CENTER}
            rx={HEAD_RADIUS.x}
            ry={HEAD_RADIUS.y}
            className="fill-play-own"
          />
        )}
        {glowCellIndex !== undefined && (
          <circle
            data-stick-glow={glowCellIndex}
            cx={HEAD_CENTER}
            r={GLOW_RADIUS}
            className="fill-play-touch opacity-0"
          />
        )}
      </g>
    </g>
  );
}
