import type { WaterSortBottle } from "@/games/water-sort/puzzle/state";
import { getLiquidRuns } from "@/games/water-sort/ui/board/test-tube/liquid-runs";
import { getReagentColor } from "@/games/water-sort/ui/board/test-tube/reagent";
import {
  getFillPercent,
  type TubeGeometry,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

type LiquidProps = {
  contents: WaterSortBottle;
  geometry: TubeGeometry;
};

export function Liquid({ contents, geometry }: LiquidProps) {
  return getLiquidRuns(contents).map(function renderRun({
    colorIndex,
    startSlot,
    slotCount,
  }) {
    const bottom = getFillPercent(geometry, startSlot);
    const top = getFillPercent(geometry, startSlot + slotCount);
    return (
      <span
        key={`${startSlot}-${colorIndex}-${slotCount}`}
        className="absolute inset-x-0"
        style={{
          // 段の境目に地が透けないよう、下の段へわずかに重ねる。
          bottom: `calc(${bottom}% - 0.5px)`,
          height: `calc(${top - bottom}% + 0.5px)`,
          backgroundColor: getReagentColor(colorIndex),
        }}
      />
    );
  });
}
