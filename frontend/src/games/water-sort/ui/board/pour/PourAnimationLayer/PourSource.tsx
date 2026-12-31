import { useEffect, useRef } from "react";
import {
  getOverlayStyle,
  POUR_LAYER_ORDER,
  type PourClocks,
} from "@/games/water-sort/ui/board/pour/PourAnimationLayer/animation-view";
import { TiltedLiquid } from "@/games/water-sort/ui/board/pour/PourAnimationLayer/PourSource/TiltedLiquid";
import { TiltedMarks } from "@/games/water-sort/ui/board/pour/PourAnimationLayer/PourSource/TiltedMarks";
import type { PourAnimation } from "@/games/water-sort/ui/board/pour/pour-animation";
import { getSourceRemainingSlots } from "@/games/water-sort/ui/board/pour/pour-path";
import { TestTube } from "@/games/water-sort/ui/board/test-tube/TestTube";
import { getTubeGeometryOf } from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";
import { playAnimations } from "@/lib/motion";

type PourSourceProps = {
  animation: PourAnimation;
  clocks: PourClocks;
  onFinish: (animationId: number) => void;
};

/** 注ぎの長さを測る時計にだけ使い、見た目は変えない。 */
const CLOCK_KEYFRAMES: Keyframe[] = [{ zIndex: 2 }, { zIndex: 2 }];

export function PourSource({ animation, clocks, onFinish }: PourSourceProps) {
  const sourceRef = useRef<HTMLDivElement>(null);
  const { id, timing, hurried } = animation;
  const isReleased = animation.releasedBottleIndexes.includes(
    animation.source.bottleIndex,
  );
  const { offset, tiltDeg } = animation.path;
  function getRemainingSlots(): number {
    return getSourceRemainingSlots(animation.path, clocks.getElapsedMs(id));
  }

  useEffect(() => {
    const sourceElement = sourceRef.current;
    if (!sourceElement?.animate) {
      onFinish(id);
      return;
    }

    const cancel = playAnimations({
      animate() {
        const sourceAnimation = sourceElement.animate(CLOCK_KEYFRAMES, {
          duration: timing.durationMs,
        });
        clocks.start(id, sourceAnimation);
        return [sourceAnimation];
      },
      completion: { type: "after-animations", holdMs: 0 },
      reducedMotionHoldMs: 0,
      unanimatedHoldMs: 0,
      onFinished() {
        onFinish(id);
      },
    });

    return () => {
      cancel();
      clocks.stop(id);
    };
  }, [onFinish, id, timing, clocks]);

  useEffect(() => {
    if (hurried) {
      clocks.hurry(id);
    }
  }, [hurried, id, clocks]);

  return (
    <div ref={sourceRef}>
      {!isReleased && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed origin-top"
          style={{
            ...getOverlayStyle(animation.source.rect, POUR_LAYER_ORDER.source),
            transform: `translate(${offset.x}px, ${offset.y}px) rotate(${tiltDeg}deg)`,
          }}
        >
          <TestTube
            contents={[]}
            held
            geometry={getTubeGeometryOf(animation.source.rect)}
            liquidOverlay={
              <TiltedLiquid
                animation={animation}
                getRemainingSlots={getRemainingSlots}
              />
            }
            marksOverlay={
              <TiltedMarks
                animation={animation}
                getRemainingSlots={getRemainingSlots}
              />
            }
          />
        </div>
      )}
    </div>
  );
}
