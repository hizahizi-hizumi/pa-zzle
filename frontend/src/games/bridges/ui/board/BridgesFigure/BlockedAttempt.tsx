import { BridgePlank } from "@/games/bridges/ui/board/BridgesFigure/BridgePlank";
import { bridgesFigureParts } from "@/games/bridges/ui/board/BridgesFigure/figure-appearance";
import type { BoardSegment } from "@/games/bridges/ui/board/board-geometry";
import {
  getPlankWidth,
  type PlankLayout,
} from "@/games/bridges/ui/board/plank-layout";

type BlockedAttemptProps = {
  segment: BoardSegment;
  layout: PlankLayout;
  opacity: number;
};

export function BlockedAttempt({
  segment,
  layout,
  opacity,
}: BlockedAttemptProps) {
  const horizontal = segment.start.y === segment.end.y;
  return (
    <g
      {...{ [bridgesFigureParts.blockedAttempt]: "" }}
      data-axis={horizontal ? "x" : "y"}
      opacity={opacity}
      style={{
        transformBox: "view-box",
        transformOrigin: `${segment.start.x}px ${segment.start.y}px`,
      }}
    >
      <BridgePlank segment={segment} width={getPlankWidth(1, layout)} />
    </g>
  );
}
