import type { BridgeCount } from "@/games/bridges/puzzle/state";
import { BridgePlank } from "@/games/bridges/ui/board/BridgesFigure/BridgePlank";
import { bridgesFigureParts } from "@/games/bridges/ui/board/BridgesFigure/figure-appearance";
import type { LitDeckWave } from "@/games/bridges/ui/board/BridgesFigure/figure-contract";
import { offsetSegment } from "@/games/bridges/ui/board/BridgesFigure/figure-layout";
import type { BoardSegment } from "@/games/bridges/ui/board/board-geometry";
import {
  getPlankOffsets,
  getPlankWidth,
  type PlankLayout,
} from "@/games/bridges/ui/board/plank-layout";

type BridgePlanksProps = {
  segment: BoardSegment;
  count: BridgeCount;
  layout: PlankLayout;
  seamPitch: number;
  litWave?: LitDeckWave | null;
};

export function BridgePlanks({
  segment,
  count,
  layout,
  seamPitch,
  litWave = null,
}: BridgePlanksProps) {
  return getPlankOffsets(count, layout).map((offset, plank) => (
    <g key={offset} {...{ [bridgesFigureParts.bridgePlank]: plank }}>
      <BridgePlank
        segment={offsetSegment(segment, offset)}
        width={getPlankWidth(count, layout)}
        seamPitch={seamPitch}
        litWave={litWave}
      />
    </g>
  ));
}
