import { bridgesFigureParts } from "@/games/bridges/ui/board/BridgesFigure/figure-appearance";
import type { LitDeckWave } from "@/games/bridges/ui/board/BridgesFigure/figure-contract";
import {
  getSeamPath,
  offsetSegment,
} from "@/games/bridges/ui/board/BridgesFigure/figure-layout";
import { SegmentLine } from "@/games/bridges/ui/board/BridgesFigure/SegmentLine";
import {
  type BoardSegment,
  ISLAND_RADIUS,
} from "@/games/bridges/ui/board/board-geometry";
import { bridgesToneClassNames } from "@/games/bridges/ui/bridges-tone";

type BridgePlankProps = {
  segment: BoardSegment;
  width: number;
  seamPitch: number;
  /** 終点の側で、島の下に隠れて継ぎ目を引かない長さ。 */
  endInset?: number;
  litWave?: LitDeckWave | null;
};

/** 演出が光を渡し切る先の姿として、完成時の板を先に描く。 */
export function BridgePlank({
  segment,
  width,
  seamPitch,
  endInset = ISLAND_RADIUS,
  litWave = null,
}: BridgePlankProps) {
  return (
    <>
      {/* 影は板の真下に隠れ、板を架ける動きの間だけ、浮いた分ずれて見える。 */}
      <g {...{ [bridgesFigureParts.plankShadow]: "" }}>
        <SegmentLine
          segment={segment}
          className={bridgesToneClassNames.bridgeShadow}
          strokeWidth={width}
        />
      </g>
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
      <path
        d={getSeamPath(segment, width, seamPitch, endInset)}
        className={bridgesToneClassNames.bridgeSeam}
      />
      {[-width / 2, width / 2].map((offset) => (
        <SegmentLine
          key={offset}
          segment={offsetSegment(segment, offset)}
          className={bridgesToneClassNames.bridgeRail}
        />
      ))}
    </>
  );
}
