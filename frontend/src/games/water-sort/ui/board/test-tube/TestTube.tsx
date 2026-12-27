import type { ReactNode, Ref, RefObject } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import type { WaterSortBottle } from "@/games/water-sort/puzzle/state";
import { heldShadowFilter } from "@/games/water-sort/ui/board/test-tube/held-shadow";
import {
  getReagentMarkTransform,
  ReagentMark,
} from "@/games/water-sort/ui/board/test-tube/ReagentMark";
import type { TestTubeSealTiming } from "@/games/water-sort/ui/board/test-tube/seal-timing";
import { Liquid } from "@/games/water-sort/ui/board/test-tube/TestTube/Liquid";
import { RubberStopper } from "@/games/water-sort/ui/board/test-tube/TestTube/RubberStopper";
import { SealingFuse } from "@/games/water-sort/ui/board/test-tube/TestTube/SealingFuse";
import { TubeFigure } from "@/games/water-sort/ui/board/test-tube/TestTube/TubeFigure";
import {
  getLiquidBoxStyle,
  getSlotCenter,
  type TubeGeometry,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";
import { tubeGlassColorClassName } from "@/games/water-sort/ui/tube-glass-color";
import { cn } from "@/lib/utils";

type TestTubeProps = {
  contents: WaterSortBottle;
  geometry: TubeGeometry;
  held?: boolean;
  stoppered?: boolean;
  stopperRef?: RefObject<SVGSVGElement | null>;
  sealTiming?: TestTubeSealTiming;
  liquidOverlay?: ReactNode;
  /** 試験管の寸法の座標で、どの液と光よりも手前に描く印。 */
  marksOverlay?: ReactNode;
  ref?: Ref<HTMLSpanElement>;
};

export function TestTube({
  contents,
  geometry,
  held = false,
  stoppered = false,
  stopperRef,
  sealTiming,
  liquidOverlay,
  marksOverlay,
  ref,
}: TestTubeProps) {
  const liquidBoxStyle = getLiquidBoxStyle(geometry);
  return (
    <span
      ref={ref}
      aria-hidden="true"
      data-held={held ? "" : undefined}
      className={cn("absolute inset-0", tubeGlassColorClassName)}
    >
      <TubeFigure
        geometry={geometry}
        // ほかの試験管の前を通るとき、後ろの液が透けて混ざった色に見えないよう、ガラスを塗りつぶす。
        className="fill-(--tube-glass)"
        style={{ filter: held ? heldShadowFilter : undefined }}
      >
        <path d={geometry.bodyPath} />
      </TubeFigure>
      <span className="absolute overflow-hidden" style={liquidBoxStyle}>
        <Liquid contents={contents} geometry={geometry} />
      </span>
      <span className="absolute overflow-hidden" style={liquidBoxStyle}>
        {liquidOverlay}
        {sealTiming && <SealingFuse timing={sealTiming} />}
      </span>
      <TubeFigure geometry={geometry}>
        {contents.map((colorIndex, slot) => (
          <ReagentMark
            // biome-ignore lint/suspicious/noArrayIndexKey: 段は位置で決まる
            key={slot}
            colorIndex={colorIndex}
            transform={getReagentMarkTransform(geometry, {
              center: getSlotCenter(geometry, slot),
            })}
          />
        ))}
        {marksOverlay}
      </TubeFigure>
      <TubeFigure geometry={geometry}>
        <path
          d={geometry.bodyPath}
          className={cn(playPartStyles.outlinedTouch, "fill-none")}
        />
      </TubeFigure>
      {stoppered && (
        <RubberStopper geometry={geometry} elementRef={stopperRef} />
      )}
    </span>
  );
}
