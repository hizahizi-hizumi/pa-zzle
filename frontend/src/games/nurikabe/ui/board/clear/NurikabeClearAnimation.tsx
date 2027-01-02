import { type ReactNode, useLayoutEffect, useRef } from "react";

import {
  BEFORE_CLEAR_ATTRIBUTE,
  CLUE_ATTRIBUTE,
} from "@/games/nurikabe/ui/board/NurikabeBoard/garden-attributes";
import {
  playWipe,
  RULE_CLEAR_HOLD_MS,
  RULE_CLEAR_LEAD_MS,
  RULE_CLEAR_MS,
} from "@/games/rule-motion";
import { playAnimations } from "@/lib/motion";

type NurikabeClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

/** 動きを減らす設定では、境目が通る時間が無い分、解き終えた盤面を長く見せる。 */
const REDUCED_MOTION_CLEAR_HOLD_MS = 1_500;

const clearWipe = {
  durationMs: RULE_CLEAR_MS,
  delayMs: RULE_CLEAR_LEAD_MS,
} as const;

/** 囲み終えた庭の面・マスの線・印・薄い数字を境目が通った所から消し、濃い数字に替える。 */
function wipeBoard(container: HTMLElement): Animation[] {
  const beforeClear = container.querySelector<SVGElement>(
    `[${BEFORE_CLEAR_ATTRIBUTE}]`,
  );
  const figure = beforeClear?.ownerSVGElement;
  if (!beforeClear || !figure) {
    return [];
  }
  const { width, height } = figure.viewBox.baseVal;
  const board = figure.getBoundingClientRect();
  return [
    playWipe(beforeClear, {
      ...clearWipe,
      disappear: true,
      box: { left: 0, top: 0, width, height },
      referenceBox: "view-box",
    }),
    ...Array.from(container.querySelectorAll(`[${CLUE_ATTRIBUTE}]`), (clue) => {
      const { left, top } = clue.getBoundingClientRect();
      return playWipe(clue, {
        ...clearWipe,
        box: {
          left: board.left - left,
          top: board.top - top,
          width: board.width,
          height: board.height,
        },
      });
    }),
  ].filter((animation) => animation !== null);
}

/** 盤の左の端から右の端まで境目を1回通し、完成の姿へ替える。 */
export function NurikabeClearAnimation({
  active,
  onComplete,
  children,
}: NurikabeClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // 完成の姿を1コマも見せないよう、描いた直後に演出を始める。
  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    const container = containerRef.current;
    return playAnimations({
      animate: () => (container ? wipeBoard(container) : []),
      completion: { type: "after-animations", holdMs: RULE_CLEAR_HOLD_MS },
      reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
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
