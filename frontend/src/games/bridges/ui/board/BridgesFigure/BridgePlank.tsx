import { bridgesFigureParts } from "@/games/bridges/ui/board/BridgesFigure/figure-appearance";
import type { LitDeckWave } from "@/games/bridges/ui/board/BridgesFigure/figure-contract";
import { SegmentLine } from "@/games/bridges/ui/board/BridgesFigure/SegmentLine";
import type { BoardSegment } from "@/games/bridges/ui/board/board-geometry";
import { bridgesToneClassNames } from "@/games/bridges/ui/bridges-tone";

type BridgePlankProps = {
  segment: BoardSegment;
  width: number;
  litWave?: LitDeckWave | null;
};

/** 演出が光を渡し切る先の姿として、完成時の板を先に描く。 */
export function BridgePlank({
  segment,
  width,
  litWave = null,
}: BridgePlankProps) {
  return (
    <>
      <SegmentLine
        segment={segment}
        className={bridgesToneClassNames.bridgeDeck}
        strokeWidth={width}
      />
      {litWave !== null && (
        <g
          {...{ [bridgesFigureParts.litDeck]: litWave.depth }}
          data-axis={segment.start.y === segment.end.y ? "x" : "y"}
          data-spread={litWave.origin === null ? "fade" : "travel"}
          style={
            litWave.origin === null
              ? undefined
              : {
                  transformBox: "view-box",
                  transformOrigin: `${litWave.origin.x}px ${litWave.origin.y}px`,
                }
          }
        >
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
