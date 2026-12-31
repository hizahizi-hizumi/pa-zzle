import { useId, useRef } from "react";

import type { PourAnimation } from "@/games/water-sort/ui/board/pour/pour-animation";
import {
  getTiltedMarkCenters,
  getTiltedSurfaceY,
} from "@/games/water-sort/ui/board/pour/tilted-liquid";
import { useAnimationFrame } from "@/games/water-sort/ui/board/pour/use-animation-frame";
import {
  getReagentMarkTransform,
  ReagentMark,
} from "@/games/water-sort/ui/board/test-tube/ReagentMark";
import { getTubeGeometryOf } from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

type TiltedMarksProps = {
  animation: PourAnimation;
  getRemainingSlots: () => number;
};

/** 三角と逆三角のように、回すと別の試薬に見える印があるので、試験管を傾けても印は画面に対して回さない。 */
export function TiltedMarks({
  animation,
  getRemainingSlots,
}: TiltedMarksProps) {
  const { path } = animation;
  const { tiltDeg } = path;
  const contents = animation.source.before;
  const geometry = getTubeGeometryOf(path.source);
  const clipId = useId();
  const surfaceRef = useRef<SVGRectElement>(null);
  const markCenters = getTiltedMarkCenters(geometry, contents.length, tiltDeg);

  useAnimationFrame(function drawTiltedMarks() {
    const remainingSlots = getRemainingSlots();
    surfaceRef.current?.setAttribute(
      "transform",
      `translate(0 ${getTiltedSurfaceY(geometry, remainingSlots, tiltDeg, geometry.width / 2).toFixed(2)}) translate(${geometry.width / 2} 0) rotate(${(-tiltDeg).toFixed(2)})`,
    );
  });

  return (
    <>
      <clipPath id={clipId}>
        <rect
          ref={surfaceRef}
          x={-geometry.height}
          y={0}
          width={geometry.height * 2}
          height={geometry.height * 2}
        />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        {markCenters.map((center, slot) => {
          const colorIndex = contents[slot];
          return (
            colorIndex !== undefined && (
              <ReagentMark
                // biome-ignore lint/suspicious/noArrayIndexKey: 段は位置で決まる
                key={slot}
                colorIndex={colorIndex}
                transform={getReagentMarkTransform(geometry, {
                  center,
                  rotationDeg: -tiltDeg,
                })}
              />
            )
          );
        })}
      </g>
    </>
  );
}
