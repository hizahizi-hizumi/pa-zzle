import { type ReactNode, useLayoutEffect, useRef } from "react";

import { JUMP_MS } from "@/games/peg-solitaire/ui/board/peg-motion";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type PegSolitaireClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const HOP_MS = 420;
const CLEAR_HOLD_MS = 350;
const CLEAR_REDUCED_MOTION_HOLD_MS = 1000;

/** 最後の1手で跳ぶ動きの `transform` と重ならないよう、`translate` と `scale` で動かす。 */
const hopKeyframes: Keyframe[] = [
  { translate: "0 0", scale: "1", easing: MOTION_EASING.enter },
  {
    translate: "0 -55%",
    scale: "1.2",
    offset: 0.45,
    easing: MOTION_EASING.exit,
  },
  { translate: "0 0", scale: "1" },
];

/** 残った1つのペグが、もう跳び越す相手のいない盤で、その場で1回跳ねる。 */
export function PegSolitaireClearAnimation({
  active,
  onComplete,
  children,
}: PegSolitaireClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!active) {
      return;
    }
    return playAnimations({
      animate() {
        const lastPeg = containerRef.current?.querySelector("[data-peg]");
        const hop = lastPeg?.animate?.(hopKeyframes, {
          duration: HOP_MS,
          delay: JUMP_MS,
        });
        return hop ? [hop] : [];
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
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

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS };
