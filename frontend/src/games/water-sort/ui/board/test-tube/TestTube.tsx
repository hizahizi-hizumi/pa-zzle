import type { ReactNode, Ref, RefObject } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import type { WaterSortBottle } from "@/games/water-sort/puzzle/state";
import { RackRail } from "@/games/water-sort/ui/board/RackRail";
import { heldShadowFilter } from "@/games/water-sort/ui/board/test-tube/held-shadow";
import { getReagentColor } from "@/games/water-sort/ui/board/test-tube/reagent";
import type { TestTubeSealTiming } from "@/games/water-sort/ui/board/test-tube/seal-timing";
import { Graduations } from "@/games/water-sort/ui/board/test-tube/TestTube/Graduations";
import { Liquid } from "@/games/water-sort/ui/board/test-tube/TestTube/Liquid";
import { RubberStopper } from "@/games/water-sort/ui/board/test-tube/TestTube/RubberStopper";
import { SealingFuse } from "@/games/water-sort/ui/board/test-tube/TestTube/SealingFuse";
import { TubeFigure } from "@/games/water-sort/ui/board/test-tube/TestTube/TubeFigure";
import { TubeRim } from "@/games/water-sort/ui/board/test-tube/TestTube/TubeRim";
import {
  getLiquidBoxStyle,
  type TubeGeometry,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";
import { labSceneColorClassName } from "@/games/water-sort/ui/lab-scene-colors";
import { cn } from "@/lib/utils";

type TestTubeProps = {
  contents: WaterSortBottle;
  geometry: TubeGeometry;
  held?: boolean;
  /** `inserting` は、栓を差している途中。口の縁とガラスの線を残す。 */
  stopper?: "none" | "inserting" | "seated";
  stopperRef?: RefObject<SVGSVGElement | null>;
  sealTiming?: TestTubeSealTiming;
  liquidOverlay?: ReactNode;
  /** 盤面の横木より手前に重ねて描くとき、横木を試験管の手前にも描く。 */
  behindRackRail?: boolean;
  ref?: Ref<HTMLSpanElement>;
};

const edgeClassName = cn(
  playPartStyles.outlinedTouch,
  "opacity-(--glass-edge-opacity,1)",
);

export function TestTube({
  contents,
  geometry,
  held = false,
  stopper = "none",
  stopperRef,
  sealTiming,
  liquidOverlay,
  behindRackRail = false,
  ref,
}: TestTubeProps) {
  const liquidBoxStyle = getLiquidBoxStyle(geometry);
  const sealed = stopper === "seated";
  return (
    <span
      ref={ref}
      aria-hidden="true"
      data-held={held ? "" : undefined}
      className={cn("absolute inset-0", labSceneColorClassName)}
    >
      <TubeFigure
        geometry={geometry}
        // ほかの試験管の前を通るとき、後ろの液が透けて混ざった色に見えないよう、ガラスを塗りつぶす。
        className="fill-(--lab-glass)"
        style={{
          filter: held ? heldShadowFilter : undefined,
          // 縁の線が無いので、液の端との1px未満のずれからガラスの白がはみ出さないよう、液の色で塗る。
          fill: sealed ? getReagentColor(contents[0] ?? 0) : undefined,
        }}
      >
        <path d={geometry.bodyPath} />
        {held && <TubeRim geometry={geometry} />}
      </TubeFigure>
      <span className="absolute overflow-hidden" style={liquidBoxStyle}>
        <Liquid contents={contents} geometry={geometry} />
      </span>
      {!sealed && (
        <TubeFigure geometry={geometry}>
          <Graduations contents={contents} geometry={geometry} />
        </TubeFigure>
      )}
      <span className="absolute overflow-hidden" style={liquidBoxStyle}>
        {liquidOverlay}
        {sealTiming && <SealingFuse timing={sealTiming} />}
      </span>
      {!sealed && (
        <TubeFigure geometry={geometry}>
          <path
            d={geometry.bodyPath}
            className={cn(edgeClassName, "fill-none")}
          />
        </TubeFigure>
      )}
      {stopper !== "none" && (
        <RubberStopper geometry={geometry} elementRef={stopperRef} />
      )}
      {behindRackRail && <RackRail layer="front" />}
      {!sealed && (
        <TubeFigure geometry={geometry}>
          <TubeRim
            geometry={geometry}
            className={cn(edgeClassName, "fill-(--lab-glass)")}
          />
        </TubeFigure>
      )}
    </span>
  );
}
