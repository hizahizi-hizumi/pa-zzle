import { type ReactNode, useLayoutEffect, useRef } from "react";

import { PLAY_LIFTED_SHADOW } from "@/components/play-part-styles";
import {
  GATHER_PEG_MS,
  GATHER_SPREAD_MS,
  GATHER_START_MS,
  HOP_LANDING_OFFSET,
  HOP_MS,
  HOP_START_MS,
} from "@/games/peg-solitaire/ui/board/clear/clear-timing";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type PegSolitaireClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const CLEAR_HOLD_MS = 400;
const CLEAR_REDUCED_MOTION_HOLD_MS = 1000;

const gatherKeyframes: Keyframe[] = [
  { opacity: 1, transform: "scale(0)", easing: MOTION_EASING.enter },
  {
    opacity: 1,
    transform: "scale(1)",
    offset: 0.45,
    easing: MOTION_EASING.exit,
  },
  { opacity: 1, transform: "scale(0)" },
];

/** 最後の1手で跳ぶ動きの `transform` と重ならないよう、`translate` と `scale` で動かす。長さの割合はペグの直径に対するもの。 */
const hopKeyframes: Keyframe[] = [
  { translate: "0 0", scale: "1", easing: MOTION_EASING.enter },
  {
    translate: "0 -60%",
    scale: "1.7",
    filter: PLAY_LIFTED_SHADOW,
    offset: 0.42,
    easing: MOTION_EASING.exit,
  },
  {
    translate: "0 0",
    scale: "1",
    offset: HOP_LANDING_OFFSET,
    easing: MOTION_EASING.enter,
  },
  { translate: "0 0", scale: "0.86", offset: 0.88 },
  { translate: "0 0", scale: "1" },
];

/** ペグは跳ぶ動きの途中で本当の位置からずれているので、動かない穴で測る。 */
function getHoleCenter(part: Element): { x: number; y: number } {
  const { x, y, width, height } = (
    part.parentElement ?? part
  ).getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2 };
}

function animateGathering(
  lostPegs: readonly Element[],
  lastPeg: Element,
): Animation[] {
  const goal = getHoleCenter(lastPeg);
  const distances = lostPegs.map((lostPeg) => {
    const { x, y } = getHoleCenter(lostPeg);
    return Math.hypot(x - goal.x, y - goal.y);
  });
  const nearest = Math.min(...distances);
  const range = Math.max(1, Math.max(...distances) - nearest);
  return lostPegs.flatMap(
    (lostPeg, index) =>
      lostPeg.animate?.(gatherKeyframes, {
        duration: GATHER_PEG_MS,
        delay:
          GATHER_START_MS +
          (1 - (distances[index]! - nearest) / range) * GATHER_SPREAD_MS,
      }) ?? [],
  );
}

/** 空いた穴のペグが、残った1つから遠い順に顔を出しては消え、全部消えると、残ったペグが高く跳ねる。 */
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
        const container = containerRef.current;
        const lastPeg = container?.querySelector("[data-peg]");
        if (!container || !lastPeg) {
          return [];
        }
        const hop = lastPeg.animate?.(hopKeyframes, {
          duration: HOP_MS,
          delay: HOP_START_MS,
        });
        return [
          ...animateGathering(
            Array.from(container.querySelectorAll("[data-lost-peg]")),
            lastPeg,
          ),
          ...(hop ? [hop] : []),
        ];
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
