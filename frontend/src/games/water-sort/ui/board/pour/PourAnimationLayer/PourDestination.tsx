import { useRef } from "react";

import {
  createElapsedReader,
  getOverlayStyle,
  POUR_LAYER_ORDER,
  type PourClocks,
} from "@/games/water-sort/ui/board/pour/PourAnimationLayer/animation-view";
import { IncomingLiquid } from "@/games/water-sort/ui/board/pour/PourAnimationLayer/PourDestination/IncomingLiquid";
import { IncomingMarks } from "@/games/water-sort/ui/board/pour/PourAnimationLayer/PourDestination/IncomingMarks";
import type { PourAnimation } from "@/games/water-sort/ui/board/pour/pour-animation";
import { useAnimationFrame } from "@/games/water-sort/ui/board/pour/use-animation-frame";
import { TestTube } from "@/games/water-sort/ui/board/test-tube/TestTube";
import { getTubeGeometryOf } from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

type PourDestinationProps = {
  /** 同じ注ぎ先への注ぎ。成り立った順。 */
  animations: readonly PourAnimation[];
  clocks: PourClocks;
  getLiftY: (bottleIndex: number) => number;
};

export function PourDestination({
  animations,
  clocks,
  getLiftY,
}: PourDestinationProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const getElapsedMs = createElapsedReader(animations, clocks);
  const first = animations[0];

  useAnimationFrame(function drawDestination() {
    const style = overlayRef.current?.style;
    if (!style || !first) {
      return;
    }
    const { destination } = first;
    // 液を入れ終える前に選ばれたら、持ち上がる試験管に合わせて動かす。
    if (animations.some(({ hurried }) => hurried)) {
      style.top = `${destination.rect.top + getLiftY(destination.bottleIndex)}px`;
    }
  });

  if (!first) {
    return null;
  }

  return (
    <div
      ref={overlayRef}
      aria-hidden="true"
      className="pointer-events-none fixed"
      style={getOverlayStyle(
        first.destination.rect,
        POUR_LAYER_ORDER.destination,
      )}
    >
      <TestTube
        contents={first.destination.before}
        geometry={getTubeGeometryOf(first.destination.rect)}
        liquidOverlay={
          <IncomingLiquid animations={animations} getElapsedMs={getElapsedMs} />
        }
        marksOverlay={
          <IncomingMarks animations={animations} getElapsedMs={getElapsedMs} />
        }
      />
    </div>
  );
}
