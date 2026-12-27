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

const FACE_BLEND_MS = 160;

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

function listOrderedNumberElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>("[data-number]"),
  ).sort(
    (left, right) => Number(left.dataset.number) - Number(right.dataset.number),
  );
}

/** 色が通る順に、数字を少しふくらませる。頭は、色が通りきってから動かす。 */
function animateNumbers(numbers: readonly HTMLElement[]) {
  const lastOrder = Math.max(1, numbers.length - 1);
  return numbers.slice(0, -1).map((number, order) =>
    number.animate?.(numberKeyframes, {
      duration: NUMBER_SNAKE_CLEAR_NUMBER_MS,
      delay: getNumberSnakeClearArrivalMs(order / lastOrder),
    }),
  );
}

/** 完成した色を、しっぽから頭まで節の順に通す。 */
function animateFaces(container: HTMLElement) {
  const faces = Array.from(
    container.querySelectorAll<SVGElement>("[data-face]"),
  );
  const lastOrder = Math.max(
    1,
    ...faces.map(({ dataset }) => Number(dataset.face) - 1),
  );
  return faces.map((face) =>
    face.animate?.(
      [
        { color: face.dataset.unfinishedColor ?? "" },
        { color: face.style.color },
      ],
      {
        duration: FACE_BLEND_MS,
        delay: getNumberSnakeClearArrivalMs(
          (Number(face.dataset.face) - 1) / lastOrder,
        ),
        // 着くまでは、完成する前の色を見せて待たせる。
        fill: "backwards",
      },
    ),
  );
}

/** 置いた数字の字を、胴の色が替わるのに合わせて、濃い胴の上の色へ替える。 */
function animateInks(container: HTMLElement, lastNumber: number) {
  return Array.from(
    container.querySelectorAll<SVGElement>("[data-ink]"),
    (ink) =>
      ink.animate?.(
        [{ fill: "var(--play-own-color)" }, { fill: "var(--play-touch)" }],
        {
          duration: FACE_BLEND_MS,
          delay: getNumberSnakeClearArrivalMs(
            (Number(ink.dataset.ink) - 1) / Math.max(1, lastNumber - 1),
          ),
          fill: "backwards",
        },
      ),
  );
}

function animateHead(container: HTMLElement, numbers: readonly HTMLElement[]) {
  return [numbers.at(-1), ...container.querySelectorAll("[data-head]")].map(
    (element) =>
      element?.animate?.(headKeyframes, {
        duration: CLEAR_FINISH_MS,
        delay: NUMBER_SNAKE_CLEAR_FINISH_OFFSET_MS,
      }),
  );
}

function animateSnake(container: HTMLElement): Animation[] {
  const numbers = listOrderedNumberElements(container);
  return [
    ...animateNumbers(numbers),
    ...animateFaces(container),
    ...animateInks(container, numbers.length),
    ...animateHead(container, numbers),
  ].filter((animation) => animation !== undefined);
}

/** しっぽから頭まで完成の色を通し、頭がふくらんで応えてから結果へ進める。 */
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
