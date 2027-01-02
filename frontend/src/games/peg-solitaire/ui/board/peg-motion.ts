import type { BoardPoint } from "@/games/peg-solitaire/ui/board/board-geometry";
import {
  MOTION_EASING,
  playRejectionShake,
  prefersReducedMotion,
} from "@/lib/motion";

/** 選んだペグが、隣のペグを跳び越えて先の穴に入るまで。 */
export const JUMP_MS = 220;
/** 引いたペグが、離した所から穴に入るまで。 */
const SETTLE_MS = 110;
const REJECTION_SHAKE_MS = 240;

const rejectionShakeKeyframes: Keyframe[] = [
  { translate: "0px" },
  { translate: "-5px", offset: 0.2 },
  { translate: "5px", offset: 0.45 },
  { translate: "-3px", offset: 0.7 },
  { translate: "0px" },
];

function createOffsetTransform({ x, y }: BoardPoint, scale = 1): string {
  return `translate(${x}px, ${y}px) scale(${scale})`;
}

function animate(
  element: Element,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
): void {
  if (!prefersReducedMotion()) {
    element.animate?.(keyframes, options);
  }
}

/** `offsetPx` は、着く穴から見た、跳ぶ前の穴の位置。跳び越える所で近づいて見えるよう、途中で大きくする。 */
export function playJump(peg: Element, offsetPx: BoardPoint): void {
  animate(
    peg,
    [
      { transform: createOffsetTransform(offsetPx) },
      {
        transform: createOffsetTransform(
          { x: offsetPx.x / 2, y: offsetPx.y / 2 },
          1.25,
        ),
      },
      { transform: createOffsetTransform({ x: 0, y: 0 }) },
    ],
    { duration: JUMP_MS, easing: MOTION_EASING.standard },
  );
}

/** `offsetPx` は、入る穴から見た、離した所の位置。 */
export function playSettle(peg: Element, offsetPx: BoardPoint): void {
  animate(
    peg,
    [
      { transform: createOffsetTransform(offsetPx) },
      { transform: createOffsetTransform({ x: 0, y: 0 }) },
    ],
    { duration: SETTLE_MS, easing: MOTION_EASING.enter },
  );
}

/** 引いて跳ばしたときは、跳び越す間が無いので、すぐに抜く。 */
export function playRemoval(peg: Element, dragged: boolean): void {
  animate(
    peg,
    [
      { opacity: 1, transform: "scale(1)" },
      { opacity: 1, transform: "scale(0)" },
    ],
    {
      duration: JUMP_MS / 2,
      delay: dragged ? 0 : JUMP_MS / 2,
      easing: MOTION_EASING.exit,
      fill: "backwards",
    },
  );
}

/** 跳ぶ動きの `transform` と重ねられるよう、`translate` で揺らす。 */
export function playRejection(peg: Element): void {
  playRejectionShake(peg, rejectionShakeKeyframes, {
    durationMs: REJECTION_SHAKE_MS,
    easing: MOTION_EASING.standard,
  });
}
