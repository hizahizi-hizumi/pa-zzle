import { useRef } from "react";

import { getDestinationFill } from "@/games/water-sort/ui/board/pour/destination-fill";
import type { PourClocks } from "@/games/water-sort/ui/board/pour/PourAnimationLayer/animation-view";
import type { PourAnimation } from "@/games/water-sort/ui/board/pour/pour-animation";
import { getMarkScale } from "@/games/water-sort/ui/board/pour/tilted-liquid";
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
  clocks: PourClocks;
};

/** 増えていく液の真ん中に、切れていない形のまま大きくなる印。 */
export function IncomingMarks({ animations, clocks }: IncomingMarksProps) {
  const markRefs = useRef<Array<SVGGElement | null>>([]);
  const first = animations[0];

  useAnimationFrame(function drawIncomingMarks() {
    const fill = getDestinationFill(animations, clocks.getElapsedMs);
    if (!fill || !first) {
      return;
    }
    const geometry = getTubeGeometryOf(first.destination.rect);
    markRefs.current.forEach((element, index) => {
      const slot = fill.baseSlots + index;
      const [x, settledY] = getSlotCenter(geometry, slot);
      const slotBottomY = getSurfaceY(geometry, slot);
      const filledRatio = Math.min(1, Math.max(0, fill.surfaceSlots - slot));
      element?.setAttribute(
        "transform",
        getReagentMarkTransform(geometry, {
          center: [x, slotBottomY + (settledY - slotBottomY) * filledRatio],
          scale: getMarkScale(filledRatio),
        }),
      );
    });
  });

  return (
    first &&
    Array.from(
      { length: TUBE_SLOT_COUNT - first.destination.before.length },
      (_, index) => (
        <ReagentMark
          // biome-ignore lint/suspicious/noArrayIndexKey: 段は位置で決まる
          key={index}
          ref={(element) => {
            markRefs.current[index] = element;
          }}
          colorIndex={first.colorIndex}
        />
      ),
    )
  );
}
