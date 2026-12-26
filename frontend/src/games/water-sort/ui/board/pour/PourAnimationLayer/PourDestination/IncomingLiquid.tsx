import { useRef } from "react";

import { getDestinationFill } from "@/games/water-sort/ui/board/pour/destination-fill";
import type { PourClocks } from "@/games/water-sort/ui/board/pour/PourAnimationLayer/animation-view";
import type { PourAnimation } from "@/games/water-sort/ui/board/pour/pour-animation";
import { useAnimationFrame } from "@/games/water-sort/ui/board/pour/use-animation-frame";
import { getReagentColor } from "@/games/water-sort/ui/board/test-tube/reagent";
import {
  getFillPercent,
  getTubeGeometryOf,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

type IncomingLiquidProps = {
  /** 同じ注ぎ先への注ぎ。成り立った順。 */
  animations: readonly PourAnimation[];
  clocks: PourClocks;
};

export function IncomingLiquid({ animations, clocks }: IncomingLiquidProps) {
  const liquidRef = useRef<HTMLSpanElement>(null);
  const first = animations[0];

  useAnimationFrame(function drawIncomingLiquid() {
    // 空か同じ試薬の上にしか注げないので、注いだ液をひとつの層として扱える。
    const fill = getDestinationFill(animations, clocks.getElapsedMs);
    const liquid = liquidRef.current;
    if (!fill || !first || !liquid) {
      return;
    }
    // 遊び方のタブを替えて親が見えなくなったら一緒に隠れるよう、visible にはしない。
    liquid.style.visibility = fill.incoming ? "inherit" : "hidden";
    if (fill.incoming) {
      const geometry = getTubeGeometryOf(first.destination.rect);
      const bottom = getFillPercent(geometry, fill.incoming.fromSlot);
      const top = getFillPercent(geometry, fill.incoming.toSlot);
      liquid.style.bottom = `calc(${bottom}% - 0.5px)`;
      liquid.style.height = `calc(${top - bottom}% + 0.5px)`;
    }
  });

  return (
    first && (
      <span
        ref={liquidRef}
        className="absolute inset-x-0 invisible"
        style={{ backgroundColor: getReagentColor(first.colorIndex) }}
      />
    )
  );
}
