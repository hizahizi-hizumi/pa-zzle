import { type ReactNode, useLayoutEffect, useRef } from "react";

import {
  AFTER_CLEAR_ATTRIBUTE,
  BEFORE_CLEAR_ATTRIBUTE,
} from "@/games/light-up/ui/board/clear/before-clear-attribute";
import {
  playWipe,
  RULE_CLEAR_HOLD_MS,
  RULE_CLEAR_LEAD_MS,
  RULE_CLEAR_MS,
} from "@/games/rule-motion";
import { playAnimations } from "@/lib/motion";

type LightUpClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const CLEAR_REDUCED_MOTION_HOLD_MS = 900;
/** 盤の外枠の線は半分が盤の外へ出るので、境目の通る範囲を広げて切らない。 */
const OUTLINE_BLEED_PX = 2;

function wipeBoard(container: HTMLElement): Animation[] {
  const board = container
    .querySelector("[data-completed]")
    ?.getBoundingClientRect();
  if (!board) {
    return [];
  }
  return [
    ...container.querySelectorAll(
      `[${BEFORE_CLEAR_ATTRIBUTE}], [${AFTER_CLEAR_ATTRIBUTE}]`,
    ),
  ].flatMap((part) => {
    const { left, top } = part.getBoundingClientRect();
    return (
      playWipe(part, {
        durationMs: RULE_CLEAR_MS,
        delayMs: RULE_CLEAR_LEAD_MS,
        disappear: part.hasAttribute(BEFORE_CLEAR_ATTRIBUTE),
        box: {
          left: board.left - left - OUTLINE_BLEED_PX,
          top: board.top - top - OUTLINE_BLEED_PX,
          width: board.width + 2 * OUTLINE_BLEED_PX,
          height: board.height + 2 * OUTLINE_BLEED_PX,
        },
      }) ?? []
    );
  });
}

/** 盤の左の端から右の端まで境目を1回通し、マスの線・視界の帯・置かない印を消して、結果へ進める。 */
export function LightUpClearAnimation({
  active,
  onComplete,
  children,
}: LightUpClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // 完成した姿を一瞬見せてから始まりの姿へ戻らないよう、描く前に動きを当てる。
  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    const container = containerRef.current;
    return playAnimations({
      animate: () => (container ? wipeBoard(container) : []),
      completion: { type: "after-animations", holdMs: RULE_CLEAR_HOLD_MS },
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
