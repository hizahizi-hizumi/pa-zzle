import { type ReactNode, useEffect, useRef } from "react";

import { MOTION_EASING, playAnimations } from "@/lib/motion";

type NurikabeClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

/** 波の中の順番を持つ海のマス。盤面の海のマスが `data-clear-wave-step` に順番を置く。 */
const waveCellSelector = "[data-clear-wave-step]";

/** 1マス進む間合いの上限。広い盤でも、波が渡り切るまでを `CLEAR_WAVE_SPREAD_MAX_MS` に収める。 */
const CLEAR_WAVE_STAGGER_MAX_MS = 70;
const CLEAR_WAVE_SPREAD_MAX_MS = 1_100;
const CLEAR_WAVE_DURATION_MS = 420;
/** 水が満ちた盤面を、結果へ進める前に一拍見せる時間。 */
const CLEAR_HOLD_MS = 450;
/** 動きを減らす設定では、波が渡る時間が無い分、水が満ちた盤面を長く見せる。 */
const REDUCED_MOTION_CLEAR_HOLD_MS = 1_500;

/** 墨の海に水が満ちる。盤面は解き終えた色（水）で描くので、始まる前は墨の色に留める。 */
const clearWaveKeyframes: Keyframe[] = [
  { backgroundColor: "var(--nurikabe-ink)", filter: "brightness(1)" },
  {
    backgroundColor: "var(--nurikabe-sea)",
    filter: "brightness(1.6)",
    offset: 0.45,
  },
  { backgroundColor: "var(--nurikabe-sea)", filter: "brightness(1)" },
];

function getWaveStep(element: HTMLElement): number {
  return Number(element.dataset.clearWaveStep ?? 0);
}

/** つながった海を、最後に塗ったマスから広がる順に水で満たしてから結果へ進める。 */
export function NurikabeClearAnimation({
  active,
  onComplete,
  children,
}: NurikabeClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const cellElements = Array.from(
          containerRef.current?.querySelectorAll<HTMLElement>(
            waveCellSelector,
          ) ?? [],
        );
        const lastStep = Math.max(1, ...cellElements.map(getWaveStep));
        const staggerMs = Math.min(
          CLEAR_WAVE_STAGGER_MAX_MS,
          CLEAR_WAVE_SPREAD_MAX_MS / lastStep,
        );
        return cellElements.flatMap(function animateCell(element) {
          return (
            element.animate?.(clearWaveKeyframes, {
              duration: CLEAR_WAVE_DURATION_MS,
              delay: getWaveStep(element) * staggerMs,
              easing: MOTION_EASING.celebrate,
              fill: "backwards",
            }) ?? []
          );
        });
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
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
