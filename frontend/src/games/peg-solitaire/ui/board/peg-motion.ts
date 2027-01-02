import { PLAY_LIFTED_SHADOW } from "@/components/play-part-styles";
import type { BoardPoint } from "@/games/peg-solitaire/ui/board/board-geometry";
import {
  getJumpTiming,
  JUMP_END_MS,
  JUMP_MS,
  REMOVAL_MS,
  SETTLE_MS,
} from "@/games/peg-solitaire/ui/board/jump-timing";
import {
  MOTION_EASING,
  playRejectionShake,
  prefersReducedMotion,
} from "@/lib/motion";

const REJECTION_SHAKE_MS = 360;

/** 長さの割合はペグの直径に対するもの。跳べない穴を押した指の下にペグがあっても、左右に見える幅まで揺らす。 */
const rejectionShakeKeyframes: Keyframe[] = [
  { translate: "0 0" },
  { translate: "-50% 0", offset: 0.2 },
  { translate: "50% 0", offset: 0.5 },
  { translate: "-25% 0", offset: 0.78 },
  { translate: "0 0" },
];

/** 動かしているペグは、同じ色・同じ形のペグの上を通る。持ち上げた物の線だけでは下のペグとつながって見えるので、大きくして、下のペグとの間も空けて見せる。 */
export const CARRIED_PEG_SCALE = 1.15;
export const CARRIED_PEG_GAP = "0 0 0 4px var(--play-ground-color)";

const airborneStyle = {
  outline: "var(--border-width-play-line) solid var(--play-line-color)",
  boxShadow: CARRIED_PEG_GAP,
};

export function createOffsetTransform({ x, y }: BoardPoint, scale = 1): string {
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
      { transform: createOffsetTransform(offsetPx), ...airborneStyle },
      {
        transform: createOffsetTransform(
          { x: offsetPx.x / 2, y: offsetPx.y / 2 },
          1.25,
        ),
        filter: PLAY_LIFTED_SHADOW,
        ...airborneStyle,
      },
      { transform: createOffsetTransform({ x: 0, y: 0 }), ...airborneStyle },
    ],
    { duration: JUMP_MS, easing: MOTION_EASING.standard },
  );
}

/** `offsetPx` は、入る穴から見た、離した所の位置。 */
export function playSettle(peg: Element, offsetPx: BoardPoint): void {
  animate(
    peg,
    [
      {
        transform: createOffsetTransform(offsetPx, CARRIED_PEG_SCALE),
        ...airborneStyle,
      },
      { transform: createOffsetTransform({ x: 0, y: 0 }), ...airborneStyle },
    ],
    { duration: SETTLE_MS, easing: MOTION_EASING.enter },
  );
}

export function playRemoval(lostPeg: Element, dragged: boolean): void {
  animate(
    lostPeg,
    [
      { opacity: 1, transform: "scale(1)" },
      { opacity: 1, transform: "scale(0)" },
    ],
    {
      duration: REMOVAL_MS,
      delay: getJumpTiming(dragged).removalStartMs,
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

/** 最後の手が終わるまでは跳べるペグの色のまま見せ、色が変わると同時に、跳べない穴を押したときと同じ揺れを全部のペグに付ける。 */
export function playStuck(peg: Element): void {
  const touchColor = { backgroundColor: "var(--play-touch)" };
  animate(peg, [touchColor, touchColor], { duration: JUMP_END_MS });
  playRejectionShake(peg, rejectionShakeKeyframes, {
    durationMs: REJECTION_SHAKE_MS,
    easing: MOTION_EASING.standard,
    delayMs: JUMP_END_MS,
  });
}
