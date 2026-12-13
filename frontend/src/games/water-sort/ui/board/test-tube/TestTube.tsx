import type { ReactNode, Ref, RefObject } from "react";

import type { WaterSortBottle } from "@/games/water-sort/puzzle/state";
import type { ClampSide } from "@/games/water-sort/ui/board/test-tube/clamp-side";
import type { TestTubeSealTiming } from "@/games/water-sort/ui/board/test-tube/seal-timing";
import { GlassBack } from "@/games/water-sort/ui/board/test-tube/TestTube/GlassBack";
import { GlassFront } from "@/games/water-sort/ui/board/test-tube/TestTube/GlassFront";
import { Liquid } from "@/games/water-sort/ui/board/test-tube/TestTube/Liquid";
import { RubberStopper } from "@/games/water-sort/ui/board/test-tube/TestTube/RubberStopper";
import { SealingFuse } from "@/games/water-sort/ui/board/test-tube/TestTube/SealingFuse";
import { TestTubeClamp } from "@/games/water-sort/ui/board/test-tube/TestTube/TestTubeClamp";
import { LIQUID_BOX_STYLE } from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

type TestTubeProps = {
  contents: WaterSortBottle;
  heldBy?: ClampSide;
  continuedClamp?: { swingRef: Ref<SVGGElement> };
  stoppered?: boolean;
  stopperRef?: RefObject<SVGSVGElement | null>;
  sealTiming?: TestTubeSealTiming;
  liquidOverlay?: ReactNode;
  receivingSameReagent?: boolean;
};

export function TestTube({
  contents,
  heldBy,
  continuedClamp,
  stoppered = false,
  stopperRef,
  sealTiming,
  liquidOverlay,
  receivingSameReagent,
}: TestTubeProps) {
  return (
    <span aria-hidden="true" className="absolute inset-0">
      <GlassBack />
      <span className="absolute overflow-hidden" style={LIQUID_BOX_STYLE}>
        <Liquid
          contents={contents}
          receivingSameReagent={receivingSameReagent}
        />
        {liquidOverlay}
        {stoppered && sealTiming && <SealingFuse timing={sealTiming} />}
      </span>
      {stoppered && <RubberStopper elementRef={stopperRef} />}
      <GlassFront />
      {heldBy && (
        <TestTubeClamp
          side={heldBy}
          appears={!continuedClamp}
          swingRef={continuedClamp?.swingRef}
        />
      )}
    </span>
  );
}
