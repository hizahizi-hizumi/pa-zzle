import { type ReactNode, useEffect, useRef } from "react";

import { MOTION_EASING, playAnimations } from "@/lib/motion";

type TakuzuTutorialRewindProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const placedTileSelector = '[data-takuzu-tile="placed"]';
const REWIND_STAGGER_MS = 40;
const REWIND_DURATION_MS = 220;
const REWIND_SETTLE_MS = 80;

const rewindKeyframes: Keyframe[] = [{ opacity: 1 }, { opacity: 0 }];

function getWaveStep(element: HTMLElement): number {
  return Number(element.dataset.clearWaveStep ?? 0);
}

export function TakuzuTutorialRewind({
  active,
  onComplete,
  children,
}: TakuzuTutorialRewindProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const tileElements =
          containerRef.current?.querySelectorAll<HTMLElement>(
            placedTileSelector,
          ) ?? [];
        return Array.from(tileElements).flatMap(function animateTile(element) {
          return (
            element.animate?.(rewindKeyframes, {
              duration: REWIND_DURATION_MS,
              delay: getWaveStep(element) * REWIND_STAGGER_MS,
              easing: MOTION_EASING.exit,
              fill: "both",
            }) ?? []
          );
        });
      },
      completion: { type: "after-animations", holdMs: REWIND_SETTLE_MS },
      reducedMotionHoldMs: 0,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  return (
    <div ref={containerRef} className="size-full">
      {children}
    </div>
  );
}
