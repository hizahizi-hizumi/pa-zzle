import {
  bridgesFigureParts,
  GUIDE_LINE_PX,
} from "@/games/bridges/ui/board/BridgesFigure/figure-appearance";
import { SegmentLine } from "@/games/bridges/ui/board/BridgesFigure/SegmentLine";
import type { BoardSegment } from "@/games/bridges/ui/board/board-geometry";
import { bridgesToneClassNames } from "@/games/bridges/ui/bridges-tone";

type RopeProps = {
  edge: number;
  segment: BoardSegment;
  variant: "candidate" | "aimed";
  onPlank: boolean;
  /** スマートフォンの画面の1pxの、図での長さ。 */
  pixel: number;
  opacity?: number;
};

export function Rope({
  edge,
  segment,
  variant,
  onPlank,
  pixel,
  opacity = 1,
}: RopeProps) {
  const aimed = variant === "aimed";
  const width = (aimed ? GUIDE_LINE_PX.strong : GUIDE_LINE_PX.rope) * pixel;
  return (
    <g {...{ [bridgesFigureParts.rope]: edge }} opacity={opacity}>
      <SegmentLine
        segment={segment}
        className={
          aimed || onPlank
            ? bridgesToneClassNames.guideCasing
            : bridgesToneClassNames.ropeCasing
        }
        strokeWidth={width + 2 * GUIDE_LINE_PX.casingSide * pixel}
      />
      <SegmentLine
        segment={segment}
        className={bridgesToneClassNames.guide}
        strokeWidth={width}
        strokeDasharray={
          aimed
            ? undefined
            : GUIDE_LINE_PX.ropeDash.map((length) => length * pixel).join(" ")
        }
      />
    </g>
  );
}
