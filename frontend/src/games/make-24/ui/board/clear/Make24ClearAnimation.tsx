import { type ReactNode, useLayoutEffect, useRef } from "react";

import {
  getMake24IngotRect,
  getMake24MoveTransform,
  make24MoldRect,
} from "@/games/make-24/ui/board/board-geometry";
import {
  CLEAR_COOL_MS,
  CLEAR_FILL_MS,
  CLEAR_FILL_START_MS,
  CLEAR_GOLD_START_MS,
  CLEAR_HOLD_MS,
  CLEAR_REDUCED_MOTION_HOLD_MS,
  CLEAR_SHINE_MS,
  CLEAR_TRAVEL_DURATION_MS,
  CLEAR_TRAVEL_START_MS,
} from "@/games/make-24/ui/board/clear/clear-timing";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type Make24ClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

type ClearPart = {
  selector: string;
  keyframes: Keyframe[];
  timing: KeyframeAnimationOptions;
};

function listIngotParts(cardIndex: number): ClearPart[] {
  const toMold = getMake24MoveTransform(
    getMake24IngotRect(cardIndex),
    make24MoldRect,
  );
  const travelStart =
    CLEAR_TRAVEL_START_MS / (CLEAR_TRAVEL_START_MS + CLEAR_TRAVEL_DURATION_MS);
  return [
    {
      selector: "[data-finished-ingot]",
      keyframes: [
        { transform: "translate(0, 0)", opacity: 1 },
        {
          transform: "translate(0, 0)",
          opacity: 1,
          offset: travelStart,
          easing: MOTION_EASING.standard,
        },
        { transform: toMold, opacity: 1 },
      ],
      timing: { duration: CLEAR_TRAVEL_START_MS + CLEAR_TRAVEL_DURATION_MS },
    },
    {
      selector: "[data-finished-ingot] [data-ingot-heat]",
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
      timing: {
        delay: CLEAR_TRAVEL_START_MS,
        duration: CLEAR_TRAVEL_DURATION_MS / 2,
        fill: "forwards",
      },
    },
    {
      selector: "[data-finished-ingot] [data-ingot-molten]",
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
      timing: {
        delay: CLEAR_TRAVEL_START_MS + CLEAR_TRAVEL_DURATION_MS / 2,
        duration: CLEAR_TRAVEL_DURATION_MS / 3,
        fill: "forwards",
      },
    },
  ];
}

// 動きは終わった後に残さない。最後の姿は、鋳型に収まった金の延べ棒の見た目と同じにする。
const goldParts: readonly ClearPart[] = [
  {
    selector: "[data-gold-bar]",
    keyframes: [
      { clipPath: "inset(0 50% 0 50%)" },
      { clipPath: "inset(0 0% 0 0%)" },
    ],
    timing: {
      delay: CLEAR_FILL_START_MS,
      duration: CLEAR_FILL_MS,
      easing: MOTION_EASING.enter,
      fill: "backwards",
    },
  },
  {
    selector: "[data-gold-molten]",
    keyframes: [{ opacity: 1 }, { opacity: 0 }],
    timing: {
      delay: CLEAR_GOLD_START_MS,
      duration: CLEAR_COOL_MS,
      easing: MOTION_EASING.standard,
      fill: "backwards",
    },
  },
  {
    selector: "[data-gold-stamp]",
    keyframes: [{ opacity: 0 }, { opacity: 1 }],
    timing: {
      delay: CLEAR_GOLD_START_MS + CLEAR_COOL_MS / 4,
      duration: CLEAR_COOL_MS / 2,
      fill: "backwards",
    },
  },
  {
    selector: "[data-gold-lift]",
    keyframes: [
      { transform: "scale(1)" },
      { transform: "scale(1.045)", offset: 0.4 },
      { transform: "scale(1)" },
    ],
    timing: {
      delay: CLEAR_GOLD_START_MS,
      duration: CLEAR_COOL_MS + CLEAR_SHINE_MS / 2,
      easing: MOTION_EASING.standard,
    },
  },
  {
    selector: "[data-gold-light]",
    keyframes: [{ opacity: 0 }, { opacity: 1 }],
    timing: {
      delay: CLEAR_GOLD_START_MS,
      duration: CLEAR_COOL_MS,
      fill: "backwards",
    },
  },
  {
    selector: "[data-gold-shine]",
    keyframes: [
      { transform: "translateX(-100%) skewX(-12deg)", opacity: 1 },
      { transform: "translateX(420%) skewX(-12deg)", opacity: 1 },
    ],
    timing: {
      delay: CLEAR_GOLD_START_MS + CLEAR_COOL_MS / 2,
      duration: CLEAR_SHINE_MS,
      easing: MOTION_EASING.standard,
    },
  },
];

export function Make24ClearAnimation({
  active,
  onComplete,
  children,
}: Make24ClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // 仕上がった姿を一瞬見せてから始まりの姿へ戻らないよう、描く前に動きを当てる。
  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    const container = containerRef.current;
    return playAnimations({
      animate() {
        const ingot = container?.querySelector<HTMLElement>(
          "[data-finished-ingot]",
        );
        const parts = [
          ...(ingot ? listIngotParts(Number(ingot.dataset.finishedIngot)) : []),
          ...goldParts,
        ];
        return parts.flatMap(
          ({ selector, keyframes, timing }) =>
            container?.querySelector(selector)?.animate?.(keyframes, timing) ??
            [],
        );
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  return (
    <div ref={containerRef} className="w-full">
      {children}
    </div>
  );
}
