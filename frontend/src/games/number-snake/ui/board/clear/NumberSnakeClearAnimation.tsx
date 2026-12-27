import { type ReactNode, useLayoutEffect, useRef } from "react";
import { SHAPE_CELL_SIZE } from "@/games/number-snake/ui/board/board-geometry";
import {
  getNumberSnakeClearArrivalMs,
  NUMBER_SNAKE_CLEAR_FINISH_OFFSET_MS,
  NUMBER_SNAKE_CLEAR_NUMBER_MS,
  NUMBER_SNAKE_CLEAR_NUMBER_PEAK_OFFSET,
  NUMBER_SNAKE_CLEAR_TRAVEL_MS,
} from "@/games/number-snake/ui/board/board-motion-timing";
import { CROSSING_FACE_REACH } from "@/games/number-snake/ui/board/NumberSnakeBoard/completed-snake";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type NumberSnakeClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const CLEAR_FINISH_MS = 420;
const CLEAR_HOLD_MS = 320;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

/** 胴が着いた所で、丸を胴の中へ縮め、数字を胴の上の場所へ寄せる時間。 */
const ABSORB_MS = 160;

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

/** 数字 `number` が道の上で占める割合。1が0、`lastNumber` が1。 */
function getPathProgress(number: number, lastNumber: number): number {
  return (number - 1) / Math.max(1, lastNumber - 1);
}

/** 胴が通る順に、数字を少しふくらませる。頭は、胴が通りきってから動かす。 */
function animateNumbers(numbers: readonly HTMLElement[]) {
  return numbers.slice(0, -1).map((number, index) =>
    number.animate?.(numberKeyframes, {
      duration: NUMBER_SNAKE_CLEAR_NUMBER_MS,
      delay: getNumberSnakeClearArrivalMs(
        getPathProgress(index + 1, numbers.length),
      ),
    }),
  );
}

/** 太い胴を、しっぽから頭まで1本の線のまま伸ばす。どの数字にも、道の割合どおりの時刻に着く。 */
function animateBody(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<SVGElement>("[data-body-distances]"),
    (body) => {
      const distances = (body.dataset.bodyDistances ?? "")
        .split(" ")
        .map(Number);
      // 破線の間は、次の破線が道の中に入らない長さにする。
      const gap = (distances.at(-1) ?? 0) + SHAPE_CELL_SIZE;
      return body.animate?.(
        distances.map((distance) => ({
          strokeDasharray: `${distance} ${gap}`,
          strokeLinecap: "round",
        })),
        { duration: NUMBER_SNAKE_CLEAR_TRAVEL_MS },
      );
    },
  );
}

/** 胴が着いたときに `from` から `to` の今の姿へ替える。着くまでは `from` を見せて待たせる。 */
function animateOnArrival(
  element: Element,
  from: Keyframe,
  to: Keyframe,
  progress: number,
) {
  return element.animate?.([from, to], {
    duration: ABSORB_MS,
    delay: getNumberSnakeClearArrivalMs(progress),
    fill: "backwards",
  });
}

/** 胴が着くまで `unfinished` を見せ、着いたら一度に今の姿へ替える。 */
function holdUntilArrival(
  element: Element,
  unfinished: Keyframe,
  progress: number,
) {
  return element.animate?.([unfinished, unfinished], {
    duration: getNumberSnakeClearArrivalMs(progress),
  });
}

function animateArrivals(container: HTMLElement, lastNumber: number) {
  function listElements(selector: string): (HTMLElement | SVGElement)[] {
    return Array.from(container.querySelectorAll(selector));
  }
  const beads = listElements("[data-bead-face]").map((bead) => ({
    bead,
    progress: getPathProgress(Number(bead.dataset.beadFace), lastNumber),
  }));
  return [
    ...beads.map(({ bead, progress }) =>
      animateOnArrival(
        bead,
        { transform: "scale(1)" },
        { transform: bead.style.transform },
        progress,
      ),
    ),
    // 丸と数字の色を少しずつ替えると、途中で同じ色になって数字が読めなくなる。
    ...beads.map(({ bead, progress }) =>
      holdUntilArrival(
        bead,
        { color: bead.dataset.unfinishedColor ?? "" },
        progress,
      ),
    ),
    ...listElements("[data-ink]").map((ink) =>
      holdUntilArrival(
        ink,
        { fill: "var(--play-own-color)" },
        getPathProgress(Number(ink.dataset.ink), lastNumber),
      ),
    ),
    ...listElements("[data-completed-offset]").map((number) =>
      animateOnArrival(
        number,
        { transform: "translate(0px, 0px)" },
        { transform: number.style.transform },
        getPathProgress(Number(number.dataset.completedOffset), lastNumber),
      ),
    ),
    // 描き直す胴が、伸びている胴の先より前に出ないようにする。
    ...listElements("[data-crossing]").map((crossing) =>
      animateOnArrival(
        crossing,
        { opacity: 0 },
        { opacity: 1 },
        getPathProgress(
          Number(crossing.dataset.crossing) + CROSSING_FACE_REACH.after,
          lastNumber,
        ),
      ),
    ),
  ];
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
    ...animateBody(container),
    ...animateArrivals(container, numbers.length),
    ...animateHead(container, numbers),
  ].filter((animation) => animation !== undefined);
}

/** しっぽから頭まで順に、丸と細い線を1匹の蛇の胴に変え、頭がふくらんで応えてから結果へ進める。 */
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
