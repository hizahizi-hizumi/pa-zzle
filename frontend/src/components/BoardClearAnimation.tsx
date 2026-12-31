import { type ReactNode, useLayoutEffect, useRef } from "react";

import {
  animateClearChange,
  CLEAR_HOLD_MS,
  REDUCED_MOTION_CLEAR_HOLD_MS,
} from "@/games/play-motion";
import { playAnimations } from "@/lib/motion";
import { cn } from "@/lib/utils";

type BoardClearAnimationProps = {
  active: boolean;
  /** 解き終えた姿で見せるか。渡すと、中の物は `group-data-cleared/clear:` で終わりの姿を決められる。 */
  cleared?: boolean;
  onComplete: () => void;
  /** 消えるか現れるほかに変わる物があるゲームが渡す。描き直しても同じ関数を渡す。 */
  animate?: (container: HTMLElement) => Animation[];
  className?: string;
  children: ReactNode;
};

/** `data-clear` を付けた物を、同時に消すか現す。付けた物は、完成した盤面の姿（消えたか、現れた姿）で描いておく。 */
export function animateClearParts(container: HTMLElement): Animation[] {
  return [
    ...Array.from(container.querySelectorAll('[data-clear="vanish"]')).flatMap(
      (element) => animateClearChange(element, { opacity: 1 }, { opacity: 0 }),
    ),
    ...Array.from(container.querySelectorAll('[data-clear="appear"]')).flatMap(
      (element) => animateClearChange(element, { opacity: 0 }, { opacity: 1 }),
    ),
  ];
}

/** 解き終えた盤の全体を、答えだけの姿へ1回だけ変える。 */
export function BoardClearAnimation({
  active,
  cleared = false,
  onComplete,
  animate = animateClearParts,
  className = "contents",
  children,
}: BoardClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // 完成した姿を一瞬見せてから始まりの姿へ戻らないよう、描く前に動きを当てる。
  useLayoutEffect(() => {
    if (!active) {
      return;
    }
    return playAnimations({
      animate: () =>
        containerRef.current ? animate(containerRef.current) : [],
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, animate, onComplete]);

  return (
    <div
      ref={containerRef}
      data-cleared={cleared || undefined}
      className={cn("group/clear", className)}
    >
      {children}
    </div>
  );
}
