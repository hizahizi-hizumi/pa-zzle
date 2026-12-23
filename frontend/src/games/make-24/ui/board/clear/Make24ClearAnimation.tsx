import { type ReactNode, useLayoutEffect, useRef } from "react";

import {
  getMake24IngotRect,
  getMake24MoveTransform,
  MAKE_24_INGOT_HEIGHT,
  MAKE_24_INGOT_WIDTH,
  make24MoldRect,
} from "@/games/make-24/ui/board/board-geometry";
import {
  CLEAR_COOL_MS,
  CLEAR_FILL_MS,
  CLEAR_FILL_START_MS,
  CLEAR_GOLD_START_MS,
  CLEAR_HANDOVER_MS,
  CLEAR_HOLD_MS,
  CLEAR_REDUCED_MOTION_HOLD_MS,
  CLEAR_SHINE_MS,
  CLEAR_TRAVEL_DURATION_MS,
  CLEAR_TRAVEL_START_MS,
} from "@/games/make-24/ui/board/clear/clear-timing";
import { METAL_BAR_BEVEL } from "@/games/make-24/ui/board/metal-bar";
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
  const ingotRect = getMake24IngotRect(cardIndex);
  const inMold = `${getMake24MoveTransform(ingotRect, make24MoldRect)} scale(${make24MoldRect.height / ingotRect.height})`;
  const travelStart =
    CLEAR_TRAVEL_START_MS / (CLEAR_TRAVEL_START_MS + CLEAR_TRAVEL_DURATION_MS);
  return [
    {
      selector: "[data-finished-ingot]",
      keyframes: [
        { transform: "translate(0, 0) scale(1)", opacity: 1 },
        {
          transform: "translate(0, 0) scale(1)",
          opacity: 1,
          offset: travelStart,
          easing: MOTION_EASING.standard,
        },
        { transform: inMold, opacity: 1 },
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

const shrunkIngotWidth =
  (MAKE_24_INGOT_WIDTH * make24MoldRect.height) / MAKE_24_INGOT_HEIGHT;

/** 鋳型の高さに縮んだ地金が、鋳型の両端まで広がるのに要る片側の幅。 */
const fillInset = (make24MoldRect.width - shrunkIngotWidth) / 2;

const barBodyWidth = make24MoldRect.width - METAL_BAR_BEVEL * 2;

const fillTiming = {
  delay: CLEAR_FILL_START_MS,
  duration: CLEAR_FILL_MS,
  easing: MOTION_EASING.enter,
  fill: "backwards",
} as const satisfies KeyframeAnimationOptions;

// 動きは終わった後に残さない。最後の姿は、鋳型に収まった金の延べ棒の見た目と同じにする。
const goldParts: readonly ClearPart[] = [
  {
    // 縮んだ地金の下で先に現し、入れ替わりに隙間を作らない。
    selector: "[data-gold-bar]",
    keyframes: [{ opacity: 0 }, { opacity: 0 }],
    timing: { duration: CLEAR_FILL_START_MS - CLEAR_HANDOVER_MS },
  },
  {
    selector: "[data-gold-bar] [data-bar-body]",
    keyframes: [
      {
        transform: `scaleX(${(shrunkIngotWidth - METAL_BAR_BEVEL * 2) / barBodyWidth})`,
      },
      { transform: "scaleX(1)" },
    ],
    timing: fillTiming,
  },
  {
    selector: '[data-gold-bar] [data-bar-end="left"]',
    keyframes: [
      { transform: `translateX(${fillInset}px)` },
      { transform: "translateX(0)" },
    ],
    timing: fillTiming,
  },
  {
    selector: '[data-gold-bar] [data-bar-end="right"]',
    keyframes: [
      { transform: `translateX(${-fillInset}px)` },
      { transform: "translateX(0)" },
    ],
    timing: fillTiming,
  },
  {
    selector: "[data-gold-sheen]",
    keyframes: [
      {
        transform: `translateX(${(fillInset / make24MoldRect.width) * 100}%) scaleX(${shrunkIngotWidth / make24MoldRect.width})`,
      },
      { transform: "translateX(0) scaleX(1)" },
    ],
    timing: fillTiming,
  },
  // 数と式は、縮んだ地金の字と重なる大きさから、延べ棒の刻印の大きさへ続けて動かす。
  {
    selector: "[data-gold-number]",
    keyframes: [
      { transform: "translateY(11.4%) scale(1.37)" },
      { transform: "translateY(0) scale(1)" },
    ],
    timing: fillTiming,
  },
  {
    selector: "[data-gold-expression]",
    keyframes: [
      { transform: "translateY(26.4%) scale(0.71)" },
      { transform: "translateY(0) scale(1)" },
    ],
    timing: fillTiming,
  },
  {
    selector: '[data-gold-bar] [data-bar-tone="molten"]',
    keyframes: [{ opacity: 1 }, { opacity: 0 }],
    timing: {
      delay: CLEAR_GOLD_START_MS,
      duration: CLEAR_COOL_MS,
      easing: MOTION_EASING.standard,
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
        return parts.flatMap(({ selector, keyframes, timing }) =>
          Array.from(container?.querySelectorAll(selector) ?? []).flatMap(
            (element) => element.animate?.(keyframes, timing) ?? [],
          ),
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
