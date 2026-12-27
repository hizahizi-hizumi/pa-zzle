import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import type { LastDrawnLink } from "@/games/pearl-loop/ui/board/thread-growth";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

const FADE_MS = 400;
const FIRST_BOUNCE_MS = 600;
/** 真珠の数によらない、最初と最後の真珠が弾み始める間。 */
const BOUNCE_ROUND_MS = 900;
const BOUNCE_MS = 300;
const CLEAR_HOLD_MS = 300;
/** 動きを減らす設定でも、完成した輪を見渡す時間を取る。 */
const REDUCED_MOTION_CLEAR_HOLD_MS = 1_600;

const fadeOutKeyframes: Keyframe[] = [{ opacity: 1 }, { opacity: 0 }];

const bounceKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.16)", offset: 0.4 },
  { transform: "scale(1)" },
];

/** `order` は、弾む順の真珠の番号。 */
export function getPearlBounceStartMs(
  order: number,
  pearlCount: number,
): number {
  return (
    FIRST_BOUNCE_MS + (order * BOUNCE_ROUND_MS) / Math.max(1, pearlCount - 1)
  );
}

/** 最後に引いた所から、引いた向きのまま輪をたどった順のマス。 */
function followLoop(
  loopCells: readonly number[],
  lastDrawn: LastDrawnLink | null,
): number[] {
  const start = lastDrawn === null ? -1 : loopCells.indexOf(lastDrawn.to);
  const cells =
    start < 0
      ? [...loopCells]
      : [...loopCells.slice(start), ...loopCells.slice(0, start)];
  const [first = 0, next, ...rest] = cells;
  return next !== undefined && next === lastDrawn?.from
    ? [first, ...[next, ...rest].toReversed()]
    : cells;
}

/**
 * 弾む真珠を追い越さずに、輪を1周する光の動き。
 *
 * `loopCells` を順に結んで閉じた、長さ 1 の線に付ける。線は、最初の2マスの真ん中から始まる。
 */
function createLoopLightMotion(
  { pearls }: PearlLoopBoard,
  loopCells: readonly number[],
  followed: readonly number[],
): { keyframes: Keyframe[]; durationMs: number } {
  const [first = 0, second] = followed;
  const count = Math.max(1, followed.length);
  const start = loopCells.indexOf(first);
  const forward = loopCells[(start + 1) % count] === second;
  const origin = (start - 0.5) / count;

  function lightUpTo(ratio: number): Keyframe {
    return {
      strokeDasharray: `${ratio} ${1 - ratio}`,
      // 線の向きと逆に進む光は、光の根元ではなく先を、破線の始まりにする。
      strokeDashoffset: `${1 - origin + (forward ? 0 : ratio)}`,
    };
  }

  const stops = followed.flatMap((cell, index) =>
    pearls[cell] === null ? [] : [index / count],
  );
  const startsMs = stops.map((_, order) =>
    getPearlBounceStartMs(order, stops.length),
  );
  const durationMs = (startsMs.at(-1) ?? FIRST_BOUNCE_MS) + BOUNCE_MS;
  return {
    keyframes: [
      { ...lightUpTo(0), offset: 0 },
      ...stops.map((ratio, order) => ({
        ...lightUpTo(ratio),
        offset: (startsMs[order] ?? 0) / durationMs,
      })),
      { ...lightUpTo(1), offset: 1 },
    ],
    durationMs,
  };
}

type PearlClear = {
  board: PearlLoopBoard;
  loopCells: readonly number[];
  lastDrawn: LastDrawnLink | null;
  onFinished: () => void;
};

/** マスの点・×・縁取りを消して真珠と輪だけを残し、輪に光を1周通しながら、光の届いた真珠を弾ませる。 */
export function playPearlClear(
  figure: SVGSVGElement,
  { board, loopCells, lastDrawn, onFinished }: PearlClear,
): () => void {
  function animateParts(
    selector: string,
    keyframes: Keyframe[],
    options: KeyframeAnimationOptions,
  ): Animation[] {
    return [...figure.querySelectorAll(selector)].flatMap(
      (part) => part.animate?.(keyframes, options) ?? [],
    );
  }

  return playAnimations({
    animate() {
      const fades = animateParts("[data-clear-fade]", fadeOutKeyframes, {
        duration: FADE_MS,
        easing: MOTION_EASING.standard,
        fill: "forwards",
      });
      const followed = followLoop(loopCells, lastDrawn);
      const pearls = followed.filter((cell) => board.pearls[cell] !== null);
      const light = createLoopLightMotion(board, loopCells, followed);
      const lights = animateParts("[data-loop-light]", light.keyframes, {
        duration: light.durationMs,
      });
      const bounces = pearls.flatMap((cell, order) =>
        animateParts(`[data-pearl="${cell}"]`, bounceKeyframes, {
          duration: BOUNCE_MS,
          delay: getPearlBounceStartMs(order, pearls.length),
          easing: MOTION_EASING.standard,
        }),
      );
      return [...fades, ...lights, ...bounces];
    },
    completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
    reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
    unanimatedHoldMs: 0,
    onFinished,
  });
}

export const _private = { followLoop, createLoopLightMotion };
