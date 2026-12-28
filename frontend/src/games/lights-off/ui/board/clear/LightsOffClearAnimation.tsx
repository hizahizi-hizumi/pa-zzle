import { type ReactNode, useLayoutEffect, useRef } from "react";

import {
  MOONLIGHT_SWEEP_MS,
  moonlightKeyframes,
} from "@/games/lights-off/ui/board/clear/moonlight";
import { LIGHT_SPREAD_TOTAL_MS } from "@/games/lights-off/ui/board/light-spread";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type LightsOffClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

/** 最後の明かりが消え、全部の窓が暗くなったのを見せてから、月明かりを通す。 */
const DARKNESS_HOLD_MS = 280;
export const MOONLIGHT_START_MS = LIGHT_SPREAD_TOTAL_MS + DARKNESS_HOLD_MS;
const MARK_GLEAM_MS = 320;
const CLEAR_HOLD_MS = 650;
const CLEAR_REDUCED_MOTION_HOLD_MS = 1000;

const markGleamKeyframes: Keyframe[] = [
  { backgroundColor: "var(--window-mark)", transform: "scale(1)" },
  // 印は帯と近い明るさなので、帯の明るい所が重なる前に白くしないと、消えたように見える。
  { backgroundColor: "var(--play-touch)", offset: 0.1 },
  {
    backgroundColor: "var(--play-touch)",
    transform: "scale(1.6)",
    offset: 0.4,
  },
  { backgroundColor: "var(--play-touch)", transform: "scale(1)" },
];

function animateMoonlight(container: HTMLElement): Animation[] {
  const sweeps = Array.from(
    container.querySelectorAll("[data-moonlight]"),
  ).flatMap(
    (element) =>
      element.animate?.(moonlightKeyframes, {
        duration: MOONLIGHT_SWEEP_MS,
        delay: MOONLIGHT_START_MS,
      }) ?? [],
  );
  const gleams = Array.from(
    container.querySelectorAll("[data-gleam-ms]"),
  ).flatMap(
    (element) =>
      element.animate?.(markGleamKeyframes, {
        duration: MARK_GLEAM_MS,
        delay:
          MOONLIGHT_START_MS + Number(element.getAttribute("data-gleam-ms")),
        easing: MOTION_EASING.celebrate,
        fill: "backwards",
      }) ?? [],
  );
  return [...sweeps, ...gleams];
}

/** 暗くなった窓を月明かりの帯が1回横切り、通った窓の印を白く光らせてから、結果へ進める。 */
export function LightsOffClearAnimation({
  active,
  onComplete,
  children,
}: LightsOffClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // 完成した姿を一瞬見せてから始まりの姿へ戻らないよう、描く前に動きを当てる。
  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    const container = containerRef.current;
    return playAnimations({
      animate: () => (container ? animateMoonlight(container) : []),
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
