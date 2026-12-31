import { SegmentLine } from "@/games/bridges/ui/board/BridgesFigure/SegmentLine";
import type { BoardSegment } from "@/games/bridges/ui/board/board-geometry";
import { bridgesToneClassNames } from "@/games/bridges/ui/bridges-tone";

type BridgePlankProps = {
  segment: BoardSegment;
  width: number;
  lit: boolean;
};

export function BridgePlank({ segment, width, lit }: BridgePlankProps) {
  return (
    <>
      <SegmentLine
        segment={segment}
        className={bridgesToneClassNames.bridgeDeck}
        strokeWidth={width}
      />
      {lit && (
        <g data-clear="appear">
          <SegmentLine
            segment={segment}
            className={bridgesToneClassNames.bridgeDeckLit}
            strokeWidth={width}
          />
        </g>
      )}
    </>
  );
}
