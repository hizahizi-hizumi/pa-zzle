import type { RefObject } from "react";

import { TubeFigure } from "@/games/water-sort/ui/board/test-tube/TestTube/TubeFigure";
import {
  STOPPER_HEAD_TOP,
  TUBE_FULL_SURFACE_Y,
  type TubeGeometry,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

type RubberStopperProps = {
  geometry: TubeGeometry;
  elementRef?: RefObject<SVGSVGElement | null>;
};

const HEAD_OVERHANG = 1;
const HEAD_BOTTOM = 6.3;

export function RubberStopper({ geometry, elementRef }: RubberStopperProps) {
  const { left, right } = geometry.inner;
  return (
    <TubeFigure
      ref={elementRef}
      geometry={geometry}
      className="origin-[50%_3%] fill-play-line"
    >
      <path
        data-rubber-stopper=""
        d={`M${left - HEAD_OVERHANG} ${STOPPER_HEAD_TOP}H${right + HEAD_OVERHANG}L${right} ${HEAD_BOTTOM}V${TUBE_FULL_SURFACE_Y}H${left}V${HEAD_BOTTOM}Z`}
      />
    </TubeFigure>
  );
}
