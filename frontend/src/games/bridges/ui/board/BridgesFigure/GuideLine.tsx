import type { BridgeCount } from "@/games/bridges/puzzle/state";
import {
  bridgesFigureParts,
  GUIDE_LINE_PX,
} from "@/games/bridges/ui/board/BridgesFigure/figure-appearance";
import { SegmentLine } from "@/games/bridges/ui/board/BridgesFigure/SegmentLine";
import type { BoardSegment } from "@/games/bridges/ui/board/board-geometry";
import { bridgesToneClassNames } from "@/games/bridges/ui/bridges-tone";

type GuideLineProps = {
  edge: number;
  segment: BoardSegment;
  variant: "candidate" | "aimed";
  bridgeCount: BridgeCount;
  /** スマートフォンの画面の1pxの、図での長さ。 */
  pixel: number;
  opacity?: number;
};

export function GuideLine({
  edge,
  segment,
  variant,
  bridgeCount,
  pixel,
  opacity = 1,
}: GuideLineProps) {
  const aimed = variant === "aimed";
  const width =
    (aimed ? GUIDE_LINE_PX.strong : GUIDE_LINE_PX.candidate) * pixel;
  return (
    <g {...{ [bridgesFigureParts.guideLine]: edge }} opacity={opacity}>
      {aimed && bridgeCount === 0 && (
        <SegmentLine
          segment={segment}
          className={bridgesToneClassNames.guideCasing}
          strokeWidth={width + 2 * GUIDE_LINE_PX.casingSide * pixel}
        />
      )}
      <SegmentLine
        segment={segment}
        // 1本の橋では板の真ん中に、2本の橋では板の間の背景に重なる。
        className={
          bridgeCount === 1
            ? bridgesToneClassNames.guideOnPlank
            : bridgesToneClassNames.guide
        }
        strokeWidth={width}
        strokeDasharray={
          aimed
            ? undefined
            : GUIDE_LINE_PX.candidateDash
                .map((length) => length * pixel)
                .join(" ")
        }
      />
    </g>
  );
}
