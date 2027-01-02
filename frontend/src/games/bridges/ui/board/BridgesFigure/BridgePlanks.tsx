import type { BridgeCount } from "@/games/bridges/puzzle/state";
import { bridgesFigureParts } from "@/games/bridges/ui/board/BridgesFigure/figure-appearance";
import { offsetSegment } from "@/games/bridges/ui/board/BridgesFigure/figure-layout";
import { SegmentLine } from "@/games/bridges/ui/board/BridgesFigure/SegmentLine";
import type { BoardSegment } from "@/games/bridges/ui/board/board-geometry";
import {
  getPlankOffsets,
  getPlankWidth,
  type PlankLayout,
} from "@/games/bridges/ui/board/plank-layout";
import { bridgesToneClassNames } from "@/games/bridges/ui/bridges-tone";

type BridgePlanksProps = {
  segment: BoardSegment;
  count: BridgeCount;
  layout: PlankLayout;
  lit?: boolean;
};

export function BridgePlanks({
  segment,
  count,
  layout,
  lit = false,
}: BridgePlanksProps) {
  return getPlankOffsets(count, layout).map((offset, plank) => (
    <g key={offset} {...{ [bridgesFigureParts.bridgePlank]: plank }}>
      <SegmentLine
        segment={offsetSegment(segment, offset)}
        className={
          lit
            ? bridgesToneClassNames.bridgeDeckLit
            : bridgesToneClassNames.bridgeDeck
        }
        strokeWidth={getPlankWidth(count, layout)}
      />
    </g>
  ));
}
