import { type RefObject, useLayoutEffect, useRef } from "react";

import type { PackingPuzzleOperation } from "@/games/packing-puzzle/play/operation";
import type { PiecePlacement } from "@/games/packing-puzzle/ui/board/board-geometry";
import {
  PRESS_IN_MS,
  REJECTION_SHAKE_MS,
  RETURN_MS,
} from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/place-timing";
import {
  MOTION_EASING,
  playRejectionShake,
  prefersReducedMotion,
} from "@/lib/motion";

const LIFT_MS = 110;
const TURN_MS = 170;
/** 動いている間、ほかのクッキーと缶の上に描く。 */
const MOVING_Z_INDEX = 20;

/** 回る動きの `transform` と重ねられるよう、`translate` で揺らす。 */
const rejectionShakeKeyframes: Keyframe[] = [
  { translate: "0px" },
  { translate: "-5px", offset: 0.2 },
  { translate: "5px", offset: 0.45 },
  { translate: "-3px", offset: 0.7 },
  { translate: "0px" },
];

/** 回る動きの `transform` と重ねられるよう、`scale` でふくらませる。 */
const pressInKeyframes: Keyframe[] = [
  { scale: "1" },
  { scale: "1.06", offset: 0.25 },
  { scale: "0.985", offset: 0.6 },
  { scale: "1" },
];

type CookieMotionOptions = {
  buttonRef: RefObject<HTMLElement | null>;
  faceRef: RefObject<HTMLElement | null>;
  turnRef: RefObject<HTMLElement | null>;
  placement: PiecePlacement;
  /** 置き場所が替わったかを見分けるための、置いたマス（手元なら空）の文字列。 */
  positionKey: string;
  carried: boolean;
  /** このピースへの操作だけを渡す。 */
  operation: PackingPuzzleOperation | null;
  placeDurationMs: number;
};

type Shown = Pick<
  CookieMotionOptions,
  "placement" | "positionKey" | "carried"
> & { operationId: number | null };

function readTransform(element: Element): DOMMatrixReadOnly | null {
  const { transform } = window.getComputedStyle(element);
  return transform === "none" || transform === ""
    ? null
    : new DOMMatrixReadOnly(transform);
}

/** ピースごと拡大・縮小しても縁の線の太さが変わって見えないよう、`scale` を打ち消す太さから元の太さへ戻す。 */
function keepOutlineWidth(
  face: Element,
  scale: number,
  timing: { holdMs: number; duration: number },
) {
  const outline = face.querySelector("[data-cookie-outline]");
  if (typeof outline?.animate !== "function" || scale === 1) {
    return;
  }
  for (const animation of outline.getAnimations()) {
    animation.cancel();
  }
  const width = Number.parseFloat(window.getComputedStyle(outline).strokeWidth);
  const start = `${width / scale}px`;
  outline.animate(
    [
      { strokeWidth: start },
      {
        strokeWidth: start,
        offset: timing.holdMs / timing.duration,
        easing: MOTION_EASING.standard,
      },
      { strokeWidth: `${width}px` },
    ],
    { duration: timing.duration },
  );
}

/**
 * 替わる前に見えていた所から、新しい所へ動かす。ボタンそのものは初めから新しい所に置くので、動いている間も次の操作を受ける。
 */
export function useCookieMotion({
  buttonRef,
  faceRef,
  turnRef,
  placement,
  positionKey,
  carried,
  operation,
  placeDurationMs,
}: CookieMotionOptions): void {
  const operationId = operation?.id ?? null;
  const shownRef = useRef<Shown>({
    placement,
    positionKey,
    carried,
    operationId,
  });
  const moveRef = useRef<Animation | null>(null);
  const turnAnimationRef = useRef<Animation | null>(null);
  const pressInRef = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const shown = shownRef.current;
    shownRef.current = { placement, positionKey, carried, operationId };
    const face = faceRef.current;
    const button = buttonRef.current;
    const turn = turnRef.current;
    if (
      typeof face?.animate !== "function" ||
      !button ||
      !turn ||
      prefersReducedMotion()
    ) {
      return;
    }

    const operated = operation !== null && shown.operationId !== operationId;
    if (operated && operation.type === "turned") {
      const matrix = readTransform(turn);
      const shownDegrees =
        matrix === null ? 0 : (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI;
      turnAnimationRef.current?.cancel();
      turnAnimationRef.current = turn.animate(
        [
          { transform: `rotate(${shownDegrees - 90}deg)` },
          { transform: "rotate(0deg)" },
        ],
        { duration: TURN_MS, easing: MOTION_EASING.enter },
      );
    }

    const rejected = operated && operation.type === "rejected";
    if (
      shown.carried === carried &&
      shown.positionKey === positionKey &&
      !rejected
    ) {
      return;
    }
    const moving = moveRef.current?.playState === "running";
    const matrix = moving ? readTransform(face) : null;
    moveRef.current?.cancel();
    pressInRef.current?.cancel();
    const from = {
      x: shown.placement.x + (matrix?.e ?? 0) - placement.x,
      y: shown.placement.y + (matrix?.f ?? 0) - placement.y,
      scale: (shown.placement.cellPx * (matrix?.a ?? 1)) / placement.cellPx,
    };
    const travelMs = carried
      ? LIFT_MS
      : positionKey === ""
        ? RETURN_MS
        : placeDurationMs;
    const holdMs = rejected ? REJECTION_SHAKE_MS : 0;
    const duration = holdMs + travelMs;
    const start = `translate(${from.x}px, ${from.y}px) scale(${from.scale})`;
    // 置けない所で離したら、離した所で揺れてから戻り、どこで離したかを見せる。
    moveRef.current = face.animate(
      [
        { transform: start },
        {
          transform: start,
          offset: holdMs / duration,
          easing: MOTION_EASING.standard,
        },
        { transform: "translate(0px, 0px) scale(1)" },
      ],
      { duration },
    );
    keepOutlineWidth(face, from.scale, { holdMs, duration });
    if (rejected) {
      playRejectionShake(turn, rejectionShakeKeyframes, {
        durationMs: REJECTION_SHAKE_MS,
        easing: MOTION_EASING.standard,
      });
    }
    if (!carried && !rejected && positionKey !== "") {
      pressInRef.current = turn.animate(pressInKeyframes, {
        duration: PRESS_IN_MS,
        delay: travelMs,
        easing: MOTION_EASING.standard,
      });
    }
    if (!carried) {
      button.animate([{ zIndex: MOVING_Z_INDEX }, { zIndex: MOVING_Z_INDEX }], {
        duration,
      });
    }
  });
}
