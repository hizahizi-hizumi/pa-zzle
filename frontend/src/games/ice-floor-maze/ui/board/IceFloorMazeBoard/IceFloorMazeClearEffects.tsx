import type { Ref } from "react";

import type { IceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import { getIceFloorMazeCellCenter } from "@/games/ice-floor-maze/ui/board/board-geometry";
import { iceFloorMazeGoalRing } from "@/games/ice-floor-maze/ui/board/IceFloorMazeBoard/IceFloorMazeGoalBurst";
import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";
import { MOTION_EASING } from "@/lib/motion";

type IceFloorMazeClearEffectsProps = {
  ref: Ref<SVGGElement>;
  board: IceFloorMazeBoard;
  goal: number;
};

const RING_DURATION_MS = 460;
const RING_STAGGER_MS = 80;
const RING_COUNT = 3;
const SPARKLE_DURATION_MS = 440;
const SPARKLE_DELAY_MS = 60;
const SPARKLE_COUNT = 8;
const SPARKLE_REACH = 1.15;

const sparklePath =
  "M0 -0.1Q0.015 -0.015 0.1 0Q0.015 0.015 0 0.1Q-0.015 0.015 -0.1 0Q-0.015 -0.015 0 -0.1Z";

export function IceFloorMazeClearEffects({
  ref,
  board,
  goal,
}: IceFloorMazeClearEffectsProps) {
  const center = getIceFloorMazeCellCenter(board, goal);

  return (
    <g ref={ref} pointerEvents="none">
      {/* 輪が盤面の端でまっすぐ切れて見えないよう、盤面の形で切り抜かない。 */}
      <g transform={`translate(${center.x} ${center.y})`}>
        {Array.from({ length: RING_COUNT }, (_, index) => (
          <circle
            // biome-ignore lint/suspicious/noArrayIndexKey: 並びの変わらない同じ輪を数だけ描く。
            key={index}
            data-clear-ring=""
            r={iceFloorMazeGoalRing.radius}
            fill="none"
            stroke={iceFloorMazeTone.piece}
            strokeWidth={iceFloorMazeGoalRing.width}
            opacity={0}
            style={{ transformBox: "fill-box", transformOrigin: "center" }}
          />
        ))}
        {Array.from({ length: SPARKLE_COUNT }, (_, index) => (
          <path
            // biome-ignore lint/suspicious/noArrayIndexKey: 並びの変わらない同じきらめきを数だけ描く。
            key={index}
            data-clear-sparkle=""
            d={sparklePath}
            fill={iceFloorMazeTone.goalSparkle}
            opacity={0}
            style={{ transformBox: "fill-box", transformOrigin: "center" }}
          />
        ))}
      </g>
    </g>
  );
}

export function animateIceFloorMazeClear(
  group: SVGGElement | null,
  delayMs: number,
): Animation[] {
  if (!group) {
    return [];
  }

  const rings = Array.from(
    group.querySelectorAll<SVGCircleElement>("[data-clear-ring]"),
    (ring, index) =>
      ring.animate?.(
        [
          { transform: "scale(1)", opacity: 0.9 },
          { transform: `scale(${2.4 + index * 0.9})`, opacity: 0 },
        ],
        {
          duration: RING_DURATION_MS,
          delay: delayMs + RING_STAGGER_MS * index,
          easing: MOTION_EASING.celebrate,
        },
      ),
  );
  const sparkles = Array.from(
    group.querySelectorAll<SVGPathElement>("[data-clear-sparkle]"),
    (sparkle, index) => {
      const angle = (Math.PI * 2 * (index + 0.5)) / SPARKLE_COUNT;
      const reach = SPARKLE_REACH * (index % 2 === 0 ? 1 : 0.72);
      const x = Math.cos(angle) * reach;
      const y = Math.sin(angle) * reach;
      return sparkle.animate?.(
        [
          {
            transform: `translate(${x * 0.3}px, ${y * 0.3}px) scale(0.4)`,
            opacity: 0,
          },
          {
            transform: `translate(${x * 0.75}px, ${y * 0.75}px) scale(1.5)`,
            opacity: 1,
            offset: 0.45,
          },
          { transform: `translate(${x}px, ${y}px) scale(0.3)`, opacity: 0 },
        ],
        {
          duration: SPARKLE_DURATION_MS,
          delay: delayMs + SPARKLE_DELAY_MS,
          easing: MOTION_EASING.enter,
        },
      );
    },
  );

  return [...rings, ...sparkles].filter((animation) => animation !== undefined);
}
