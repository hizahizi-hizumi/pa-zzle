import { useId, useRef } from "react";

import { getDestinationFill } from "@/games/water-sort/ui/board/pour/destination-fill";
import type { PourAnimation } from "@/games/water-sort/ui/board/pour/pour-animation";
import { useAnimationFrame } from "@/games/water-sort/ui/board/pour/use-animation-frame";
import {
  getReagentMarkTransform,
  ReagentMark,
} from "@/games/water-sort/ui/board/test-tube/ReagentMark";
import {
  getSlotCenter,
  getSurfaceY,
  getTubeGeometryOf,
  TUBE_SLOT_COUNT,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

type IncomingMarksProps = {
  /** 同じ注ぎ先への注ぎ。成り立った順。 */
  animations: readonly PourAnimation[];
  getElapsedMs: (animationId: number) => number;
};

/** 置く所に止まったまま、上がってくる液面の下だけに見える印。 */
export function IncomingMarks({
  animations,
  getElapsedMs,
}: IncomingMarksProps) {
  const clipId = useId();
  const surfaceRef = useRef<SVGRectElement>(null);
  const first = animations[0];

  useAnimationFrame(function drawIncomingMarks() {
    const fill = getDestinationFill(animations, getElapsedMs);
    if (!fill || !first) {
      return;
    }
    const geometry = getTubeGeometryOf(first.destination.rect);
    surfaceRef.current?.setAttribute(
      "y",
      getSurfaceY(geometry, fill.surfaceSlots).toFixed(2),
    );
  });

  if (!first) {
    return null;
  }
  const geometry = getTubeGeometryOf(first.destination.rect);
  const { width, height } = geometry;
  const settledSlotCount = first.destination.before.length;
  return (
    <>
      <clipPath id={clipId}>
        <rect ref={surfaceRef} y={height} width={width} height={height} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        {Array.from(
          { length: TUBE_SLOT_COUNT - settledSlotCount },
          (_, index) => (
            <ReagentMark
              // biome-ignore lint/suspicious/noArrayIndexKey: 段は位置で決まる
              key={index}
              colorIndex={first.colorIndex}
              transform={getReagentMarkTransform(geometry, {
                center: getSlotCenter(geometry, settledSlotCount + index),
              })}
            />
          ),
        )}
      </g>
    </>
  );
}
