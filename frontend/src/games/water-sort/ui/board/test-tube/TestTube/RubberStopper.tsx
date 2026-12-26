import type { RefObject } from "react";

import { TubeFigure } from "@/games/water-sort/ui/board/test-tube/TestTube/TubeFigure";
import {
  STOPPER_HEAD_TOP,
  TUBE_MOUTH_Y,
  type TubeGeometry,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

type RubberStopperProps = {
  geometry: TubeGeometry;
  elementRef?: RefObject<SVGSVGElement | null>;
};

/** 口に差した栓だと分かるよう、頭を口より広く、差した所を管より細くし、間のガラスを見せる。 */
const HEAD_OVERHANG = { top: 2.6, bottom: 1.4 } as const;
const PLUG_INSET = { top: 2.6, bottom: 4.6 } as const;
const PLUG_BOTTOM = 18;

function getStopperPath({ inner: { left, right } }: TubeGeometry): string {
  return [
    `M${left - HEAD_OVERHANG.top} ${STOPPER_HEAD_TOP}`,
    `H${right + HEAD_OVERHANG.top}`,
    `L${right + HEAD_OVERHANG.bottom} ${TUBE_MOUTH_Y}`,
    `H${right - PLUG_INSET.top}`,
    `L${right - PLUG_INSET.bottom} ${PLUG_BOTTOM}`,
    `H${left + PLUG_INSET.bottom}`,
    `L${left + PLUG_INSET.top} ${TUBE_MOUTH_Y}`,
    `H${left - HEAD_OVERHANG.bottom}Z`,
  ].join("");
}

/** まだ解いていない試験管より目立たないよう、背景に近い色で塗る。 */
export function RubberStopper({ geometry, elementRef }: RubberStopperProps) {
  return (
    <TubeFigure
      ref={elementRef}
      geometry={geometry}
      className="origin-[50%_3%] fill-[color-mix(in_oklab,var(--play-ground-color)_55%,var(--play-line-color))]"
    >
      <path data-rubber-stopper="" d={getStopperPath(geometry)} />
    </TubeFigure>
  );
}
