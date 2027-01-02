import { type ReactNode, useEffect, useRef } from "react";

import { MOTION_EASING, playAnimations } from "@/lib/motion";

type NumberPyramidClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const CLEAR_ROW_INTERVAL_MS = 110;
const CLEAR_NUMBER_POP_MS = 360;
const CLEAR_HOLD_MS = 300;
/** Web Animations が利用できない環境でも、演出と同じほどの間を置いて結果へ進める。 */
const CLEAR_UNANIMATED_HOLD_MS = 900;

const numberPopKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.25)", offset: 0.4 },
  { transform: "scale(1)" },
];

/** 下の段から上の段へ、足し算が積み上がる順に数を弾ませる。 */
function animateNumbers(container: HTMLElement | null): Animation[] {
  return Array.from(
    container?.querySelectorAll<HTMLElement>("[data-pyramid-row]") ?? [],
  ).flatMap((cell) => {
    const animation = cell
      .querySelector<HTMLElement>("[data-pyramid-number]")
      ?.animate?.(numberPopKeyframes, {
        duration: CLEAR_NUMBER_POP_MS,
        delay: Number(cell.dataset.pyramidRow) * CLEAR_ROW_INTERVAL_MS,
        easing: MOTION_EASING.celebrate,
      });
    return animation ? [animation] : [];
  });
}

export function NumberPyramidClearAnimation({
  active,
  onComplete,
  children,
}: NumberPyramidClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate: () => animateNumbers(containerRef.current),
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: 0,
      unanimatedHoldMs: CLEAR_UNANIMATED_HOLD_MS,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  return (
    <div ref={containerRef} className="w-full">
      {children}
    </div>
  );
}
