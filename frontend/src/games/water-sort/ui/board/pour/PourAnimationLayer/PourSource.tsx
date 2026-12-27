import { useEffect, useRef } from "react";

import {
  getOverlayStyle,
  POUR_LAYER_ORDER,
  type PourClocks,
} from "@/games/water-sort/ui/board/pour/PourAnimationLayer/animation-view";
import { TiltedLiquid } from "@/games/water-sort/ui/board/pour/PourAnimationLayer/PourSource/TiltedLiquid";
import { TiltedMarks } from "@/games/water-sort/ui/board/pour/PourAnimationLayer/PourSource/TiltedMarks";
import type { PourAnimation } from "@/games/water-sort/ui/board/pour/pour-animation";
import {
  getSourcePose,
  type PourPath,
} from "@/games/water-sort/ui/board/pour/pour-path";
import { useAnimationFrame } from "@/games/water-sort/ui/board/pour/use-animation-frame";
import {
  HELD_SHADOW_BLUR_PX,
  HELD_SHADOW_OFFSET_PX,
  HELD_SHADOW_PROPERTIES,
} from "@/games/water-sort/ui/board/test-tube/held-shadow";
import { TestTube } from "@/games/water-sort/ui/board/test-tube/TestTube";
import { getTubeGeometryOf } from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";
import { playAnimations } from "@/lib/motion";

type PourSourceProps = {
  animation: PourAnimation;
  clocks: PourClocks;
  onFinish: (animationId: number) => void;
};

/** 試験管だけを compositor で動かすと液の描き直しが遅れたときにずれるため、同じ時計で描く。 */
const CLOCK_KEYFRAMES: Keyframe[] = [{ opacity: 1 }, { opacity: 1 }];

function toTransform(path: PourPath, elapsedMs: number): string {
  const { x, y, tiltDeg } = getSourcePose(path, elapsedMs);
  return `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${tiltDeg.toFixed(2)}deg)`;
}

/** 傾けても影を画面の下へ落とし、置かれていた所へ戻るのに合わせて縮める。 */
function getHeldShadow(path: PourPath, elapsedMs: number) {
  const { flowEndMs, durationMs } = path.timing;
  const height = Math.min(
    1,
    Math.max(0, (durationMs - elapsedMs) / (durationMs - flowEndMs)),
  );
  const radian = (getSourcePose(path, elapsedMs).tiltDeg * Math.PI) / 180;
  return {
    x: HELD_SHADOW_OFFSET_PX * height * Math.sin(radian),
    y: HELD_SHADOW_OFFSET_PX * height * Math.cos(radian),
    blur: HELD_SHADOW_BLUR_PX * height,
  };
}

export function PourSource({ animation, clocks, onFinish }: PourSourceProps) {
  const sourceRef = useRef<HTMLDivElement>(null);
  const { path } = animation;
  function getElapsedMs(): number {
    return clocks.getElapsedMs(animation.id);
  }

  useAnimationFrame(function drawSource() {
    const elapsedMs = getElapsedMs();
    const { style } = sourceRef.current ?? {};
    if (style) {
      style.transform = toTransform(path, elapsedMs);
      const shadow = getHeldShadow(path, elapsedMs);
      style.setProperty(HELD_SHADOW_PROPERTIES.x, `${shadow.x.toFixed(2)}px`);
      style.setProperty(HELD_SHADOW_PROPERTIES.y, `${shadow.y.toFixed(2)}px`);
      style.setProperty(
        HELD_SHADOW_PROPERTIES.blur,
        `${shadow.blur.toFixed(2)}px`,
      );
    }
  });

  useEffect(() => {
    const sourceElement = sourceRef.current;
    if (!sourceElement?.animate) {
      onFinish(animation.id);
      return;
    }

    const cancel = playAnimations({
      animate() {
        const sourceAnimation = sourceElement.animate(CLOCK_KEYFRAMES, {
          duration: animation.timing.durationMs,
        });
        clocks.start(animation.id, sourceAnimation);
        return [sourceAnimation];
      },
      completion: { type: "after-animations", holdMs: 0 },
      reducedMotionHoldMs: 0,
      unanimatedHoldMs: 0,
      onFinished() {
        onFinish(animation.id);
      },
    });

    return () => {
      cancel();
      clocks.stop(animation.id);
    };
  }, [onFinish, animation, clocks]);

  return (
    <div
      ref={sourceRef}
      aria-hidden="true"
      className="pointer-events-none fixed origin-top will-change-transform"
      style={{
        ...getOverlayStyle(animation.source.rect, POUR_LAYER_ORDER.source),
        transform: toTransform(path, 0),
      }}
    >
      <TestTube
        contents={[]}
        held
        geometry={getTubeGeometryOf(animation.source.rect)}
        liquidOverlay={
          <TiltedLiquid animation={animation} getElapsedMs={getElapsedMs} />
        }
        marksOverlay={
          <TiltedMarks animation={animation} getElapsedMs={getElapsedMs} />
        }
      />
    </div>
  );
}
