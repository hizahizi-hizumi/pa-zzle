import { type ReactNode, useLayoutEffect, useRef } from "react";
import {
  getNumberSnakeClearArrivalMs,
  NUMBER_SNAKE_CLEAR_FINISH_OFFSET_MS,
  NUMBER_SNAKE_CLEAR_NUMBER_MS,
  NUMBER_SNAKE_CLEAR_NUMBER_PEAK_OFFSET,
} from "@/games/number-snake/ui/board/board-motion-timing";

import { MOTION_EASING, playAnimations } from "@/lib/motion";

type NumberSnakeClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const CLEAR_FINISH_MS = 420;
const CLEAR_HOLD_MS = 320;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

/** 頭まで通った後、頭がうなずき終えるころに舌を出す。 */
const TONGUE_DELAY_MS = 160;
const TONGUE_MS = 200;
const JOINT_FILL_MS = 80;

const numberKeyframes: Keyframe[] = [
  { transform: "none" },
  { transform: "scale(1.18)", offset: NUMBER_SNAKE_CLEAR_NUMBER_PEAK_OFFSET },
  { transform: "none" },
];

const headKeyframes: Keyframe[] = [
  { transform: "none" },
  { transform: "scale(1.2)", offset: 0.4 },
  { transform: "none" },
];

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

/** 数字が通る順に、少しずつふくらませる。 */
function animateNumbers(numbers: readonly HTMLElement[]) {
  const lastOrder = Math.max(1, numbers.length - 1);
  return numbers.map((number, order) =>
    number.animate?.(numberKeyframes, {
      duration: NUMBER_SNAKE_CLEAR_NUMBER_MS,
      delay: getNumberSnakeClearArrivalMs(order / lastOrder),
      easing: MOTION_EASING.celebrate,
    }),
  );
}

/** 完成した色を、しっぽから頭まで胴の中に通す。 */
function animateBody(container: HTMLElement) {
  const links = Array.from(container.querySelectorAll("[data-done-link]"));
  return links.flatMap((link, order) => {
    const paths = Array.from(link.querySelectorAll("path"));
    return paths.map((path, part) => {
      const arrivalMs = (offset: number) =>
        getNumberSnakeClearArrivalMs(
          (order + (part + offset) / paths.length) / links.length,
        );
      return path.animate?.(
        [
          { strokeDasharray: "1 1", strokeDashoffset: 1 },
          { strokeDasharray: "1 1", strokeDashoffset: 0 },
        ],
        {
          duration: arrivalMs(1) - arrivalMs(0),
          delay: arrivalMs(0),
          // 着くまでは、下に敷いた完成する前の色を見せて待たせる。
          fill: "backwards",
        },
      );
    });
  });
}

/** 色の先端が関節に着くときに、胴の丸みを満たし終える。 */
function animateJoints(container: HTMLElement) {
  const joints = Array.from(
    container.querySelectorAll<SVGElement>("[data-done-joint]"),
  );
  return joints.map((joint, order) =>
    joint.animate?.([{ transform: "scale(0)" }, { transform: "none" }], {
      duration: JOINT_FILL_MS,
      delay: Math.max(
        0,
        getNumberSnakeClearArrivalMs(order / Math.max(1, joints.length - 1)) -
          JOINT_FILL_MS,
      ),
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
      easing: MOTION_EASING.celebrate,
      composite: "add",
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

/** しっぽから頭まで完成の色を通し、頭をうなずかせて舌を出してから結果へ進める。 */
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
