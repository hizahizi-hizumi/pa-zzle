import { type ReactNode, useLayoutEffect, useRef } from "react";
import {
  BODY_WIDTH,
  SHAPE_CELL_SIZE,
} from "@/games/number-snake/ui/board/board-geometry";
import {
  getNumberSnakeClearArrivalMs,
  NUMBER_SNAKE_CLEAR_FINISH_OFFSET_MS,
  NUMBER_SNAKE_CLEAR_NUMBER_MS,
  NUMBER_SNAKE_CLEAR_NUMBER_PEAK_OFFSET,
} from "@/games/number-snake/ui/board/board-motion-timing";

import { getPathGrowthKeyframes } from "@/games/number-snake/ui/board/path-growth";
import { numberSnakeTone } from "@/games/number-snake/ui/number-snake-tone";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type NumberSnakeClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const CLEAR_FINISH_MS = 420;
const CLEAR_HOLD_MS = 320;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

/**
 * 頭まで通った後、頭がふくらみきるころに舌を出す。
 * `scripts/assets/number_snake_sounds.ts` のクリアの音も、この時刻に舌の息を鳴らす。
 */
const TONGUE_DELAY_MS = 160;
const TONGUE_MS = 200;
/** 色の先端が関節の丸みに入ってから中心に着くまでの、1組を通る時間に対する割合。 */
const JOINT_FILL_RATIO = BODY_WIDTH / 2 / SHAPE_CELL_SIZE;
const SPOT_BLEND_MS = 160;

function getSwellKeyframes(scale: number, peakOffset: number): Keyframe[] {
  // 音と合わせられるよう、いちばん大きくなる時刻をイージングで動かさない。
  return [
    { transform: "none", easing: MOTION_EASING.enter },
    {
      transform: `scale(${scale})`,
      offset: peakOffset,
      easing: MOTION_EASING.standard,
    },
    { transform: "none" },
  ];
}

const numberKeyframes = getSwellKeyframes(
  1.16,
  NUMBER_SNAKE_CLEAR_NUMBER_PEAK_OFFSET,
);
const headKeyframes = getSwellKeyframes(1.22, 0.4);

const tongueKeyframes: Keyframe[] = [
  { transform: "scaleX(0)" },
  { transform: "none" },
];

function findNumberElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>("[data-number]"),
  ).sort(
    (left, right) => Number(left.dataset.number) - Number(right.dataset.number),
  );
}

/** 色が通る順に、数字を少しふくらませ、地を体の色になじませる。頭は、色が通りきってから動かす。 */
function animateNumbers(numbers: readonly HTMLElement[]) {
  const lastOrder = Math.max(1, numbers.length - 1);
  return numbers.flatMap((number, order) => {
    const delay = getNumberSnakeClearArrivalMs(order / lastOrder);
    return [
      order === lastOrder
        ? undefined
        : number.animate?.(numberKeyframes, {
            duration: NUMBER_SNAKE_CLEAR_NUMBER_MS,
            delay,
          }),
      number
        .querySelector("[data-spot]")
        ?.animate?.(
          [
            { fill: numberSnakeTone.spot },
            { fill: numberSnakeTone["spot-done"] },
          ],
          { duration: SPOT_BLEND_MS, delay, fill: "backwards" },
        ),
    ];
  });
}

/** 完成した色を、しっぽから頭まで胴の中に通す。 */
function animateBody(container: HTMLElement) {
  const links = Array.from(container.querySelectorAll("[data-done-link]"));
  return links.flatMap((link, order) => {
    const paths = Array.from(link.querySelectorAll("path"));
    return paths.map((path, part) => {
      function getArrivalMs(offset: number): number {
        return getNumberSnakeClearArrivalMs(
          (order + (part + offset) / paths.length) / links.length,
        );
      }
      return path.animate?.(getPathGrowthKeyframes("forward"), {
        duration: getArrivalMs(1) - getArrivalMs(0),
        delay: getArrivalMs(0),
        // 着くまでは、下に敷いた完成する前の色を見せて待たせる。
        fill: "backwards",
      });
    });
  });
}

/** 色の先端が関節に着くときに、胴の丸みを満たし終える。 */
function animateJoints(container: HTMLElement) {
  const joints = Array.from(
    container.querySelectorAll<SVGElement>("[data-done-joint]"),
  );
  const linkMs = getNumberSnakeClearArrivalMs(
    1 / Math.max(1, joints.length - 1),
  );
  const duration = linkMs * JOINT_FILL_RATIO;
  return joints.map((joint, order) =>
    joint.animate?.([{ transform: "scale(0)" }, { transform: "none" }], {
      duration,
      delay: Math.max(0, order * linkMs - duration),
      easing: MOTION_EASING.enter,
      fill: "backwards",
    }),
  );
}

function animateHead(container: HTMLElement, numbers: readonly HTMLElement[]) {
  return [
    numbers.at(-1)?.animate?.(headKeyframes, {
      duration: CLEAR_FINISH_MS,
      delay: NUMBER_SNAKE_CLEAR_FINISH_OFFSET_MS,
    }),
    container.querySelector("[data-tongue]")?.animate?.(tongueKeyframes, {
      duration: TONGUE_MS,
      delay: NUMBER_SNAKE_CLEAR_FINISH_OFFSET_MS + TONGUE_DELAY_MS,
      easing: MOTION_EASING.enter,
      fill: "backwards",
    }),
  ];
}

function animateSnake(container: HTMLElement): Animation[] {
  const numbers = findNumberElements(container);
  return [
    ...animateNumbers(numbers),
    ...animateBody(container),
    ...animateJoints(container),
    ...animateHead(container, numbers),
  ].filter((animation) => animation !== undefined);
}

/** しっぽから頭まで完成の色を通し、頭が舌を出して応えてから結果へ進める。 */
export function NumberSnakeClearAnimation({
  active,
  onComplete,
  children,
}: NumberSnakeClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        return containerRef.current ? animateSnake(containerRef.current) : [];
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
