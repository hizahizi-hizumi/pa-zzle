import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import { getConstellationPath } from "@/games/pearl-loop/ui/board/constellation-lines";
import type { LastDrawnLink } from "@/games/pearl-loop/ui/board/thread-growth";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

const FADE_MS = 400;
/** 最後の1本が伸び終えてから、線を細く短くし始める。 */
const LINE_SHRINK_DELAY_MS = 250;
const LINE_SHRINK_MS = 350;
const FIRST_TWINKLE_MS = 600;
/** 真珠の数によらない、最初と最後の真珠がまたたき始める間。 */
const TWINKLE_ROUND_MS = 900;
const TWINKLE_MS = 300;
const CLEAR_HOLD_MS = 300;
/** 動きを減らす設定でも、完成した星座を見渡す時間を取る。 */
const REDUCED_MOTION_CLEAR_HOLD_MS = 1_600;

const fadeOutKeyframes: Keyframe[] = [{ opacity: 1 }, { opacity: 0 }];

const twinkleKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.16)", offset: 0.4 },
  { transform: "scale(1)" },
];

/** `order` は、またたく順の真珠の番号。 */
export function getPearlTwinkleStartMs(
  order: number,
  pearlCount: number,
): number {
  return (
    FIRST_TWINKLE_MS + (order * TWINKLE_ROUND_MS) / Math.max(1, pearlCount - 1)
  );
}

/** 最後に引いた所から、引いた向きのまま輪をたどった順の真珠。 */
function listTwinklingPearls(
  { pearls }: PearlLoopBoard,
  loopCells: readonly number[],
  lastDrawn: LastDrawnLink | null,
): number[] {
  const start = lastDrawn === null ? -1 : loopCells.indexOf(lastDrawn.to);
  const cells =
    start < 0
      ? [...loopCells]
      : [...loopCells.slice(start), ...loopCells.slice(0, start)];
  const [first = 0, next, ...rest] = cells;
  const followed =
    next !== undefined && next === lastDrawn?.from
      ? [first, ...[next, ...rest].toReversed()]
      : cells;
  return followed.filter((cell) => pearls[cell] !== null);
}

/** `gap` は、線が真珠の中心から途切れる長さ。 */
type LineShape = { gap: number; width: number };

type ConstellationClear = {
  board: PearlLoopBoard;
  loopCells: readonly number[];
  lastDrawn: LastDrawnLink | null;
  /** 引き終えた糸と、星座図の線の姿。 */
  lineShapes: { from: LineShape; to: LineShape };
  onFinished: () => void;
};

/** 引き終えた盤面の絵を、マスの点と縁取りを消し、線を細くして真珠の手前で途切れさせ、真珠を順にまたたかせて、星座の姿にする。 */
export function playConstellationClear(
  figure: SVGSVGElement,
  { board, loopCells, lastDrawn, lineShapes, onFinished }: ConstellationClear,
): () => void {
  let frame = 0;

  function drawLines(ratio: number) {
    const { from, to } = lineShapes;
    function mix(one: number, other: number): number {
      return one + (other - one) * ratio;
    }
    const line = figure.querySelector("[data-line]");
    line?.setAttribute(
      "d",
      getConstellationPath(board, loopCells, mix(from.gap, to.gap)),
    );
    line?.setAttribute("stroke-width", String(mix(from.width, to.width)));
  }

  function followLineShrink(shrink: Animation) {
    const ratio = shrink.effect?.getComputedTiming().progress ?? 1;
    // 最後の1本が伸びている間は、伸びる途中の糸を描き替えない。
    if (ratio > 0) {
      drawLines(ratio);
    }
    if (ratio < 1) {
      frame = requestAnimationFrame(() => followLineShrink(shrink));
    }
  }

  function animateParts(
    selector: string,
    keyframes: Keyframe[],
    options: KeyframeAnimationOptions,
  ): Animation[] {
    return [...figure.querySelectorAll(selector)].flatMap(
      (part) => part.animate?.(keyframes, options) ?? [],
    );
  }

  const cancel = playAnimations({
    animate() {
      const fades = animateParts("[data-clear-fade]", fadeOutKeyframes, {
        duration: FADE_MS,
        easing: MOTION_EASING.standard,
        fill: "forwards",
      });
      // 線の道筋は CSS で動かせないので、何も変えない動きの進み具合に合わせて描く。
      const shrinks = animateParts("[data-line]", [], {
        duration: LINE_SHRINK_MS,
        delay: LINE_SHRINK_DELAY_MS,
        easing: MOTION_EASING.standard,
        fill: "both",
      });
      shrinks.slice(0, 1).forEach(followLineShrink);
      const pearls = listTwinklingPearls(board, loopCells, lastDrawn);
      const twinkles = pearls.flatMap((cell, order) =>
        animateParts(`[data-pearl="${cell}"]`, twinkleKeyframes, {
          duration: TWINKLE_MS,
          delay: getPearlTwinkleStartMs(order, pearls.length),
          easing: MOTION_EASING.standard,
        }),
      );
      return [...fades, ...shrinks, ...twinkles];
    },
    completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
    reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
    unanimatedHoldMs: 0,
    onFinished,
  });

  return function cancelClear() {
    cancel();
    cancelAnimationFrame(frame);
  };
}

export const _private = { listTwinklingPearls };
