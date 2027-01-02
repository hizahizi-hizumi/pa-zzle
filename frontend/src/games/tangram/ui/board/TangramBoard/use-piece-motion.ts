import { type RefObject, useLayoutEffect, useRef } from "react";

import type { TangramOperation } from "@/games/tangram/play/operation";
import type { BoardPoint } from "@/games/tangram/ui/board/board-geometry";
import {
  PLACE_MS,
  REJECTION_HOLD_MS,
  REJECTION_SHAKE_MS,
  RETURN_MS,
} from "@/games/tangram/ui/board/TangramBoard/motion-timing";
import {
  MOTION_EASING,
  playRejectionShake,
  prefersReducedMotion,
} from "@/lib/motion";

const LIFT_MS = 110;
const TURN_MS = 150;
const FLIP_MS = 220;
const TURN_DEGREES = 45;
/** 動いている間、ほかのピースと影の上に描く。 */
const MOVING_Z_INDEX = 20;

/** 回る動きの `transform` と重ねられるよう、`translate` で揺らす。 */
const rejectionShakeKeyframes: Keyframe[] = [
  { translate: "0px" },
  { translate: "-5px", offset: 0.2 },
  { translate: "5px", offset: 0.45 },
  { translate: "-3px", offset: 0.7 },
  { translate: "0px" },
];

type PieceMotionOptions = {
  buttonRef: RefObject<HTMLElement | null>;
  /** 中心の移動を見せる要素。 */
  moveRef: RefObject<HTMLElement | null>;
  /** 中心のまわりの回転と裏返しを見せる要素。 */
  turnRef: RefObject<HTMLElement | null>;
  center: BoardPoint;
  /** 置き場所が替わったかを見分けるための、置いた所（手元なら空）の文字列。 */
  positionKey: string;
  carried: boolean;
  /** このピースへの操作だけを渡す。 */
  operation: TangramOperation | null;
};

type Shown = Pick<PieceMotionOptions, "center" | "positionKey" | "carried"> & {
  operationId: number | null;
};

function readTransform(element: Element): DOMMatrixReadOnly | null {
  const { transform } = window.getComputedStyle(element);
  return transform === "none" || transform === ""
    ? null
    : new DOMMatrixReadOnly(transform);
}

/**
 * 替わる前に見えていた所から、新しい所へ動かす。ボタンそのものは初めから新しい所に置くので、動いている間も次の操作を受ける。
 */
export function usePieceMotion({
  buttonRef,
  moveRef,
  turnRef,
  center,
  positionKey,
  carried,
  operation,
}: PieceMotionOptions): void {
  const operationId = operation?.id ?? null;
  const shownRef = useRef<Shown>({ center, positionKey, carried, operationId });
  const moveAnimationRef = useRef<Animation | null>(null);
  const turnAnimationRef = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const shown = shownRef.current;
    shownRef.current = { center, positionKey, carried, operationId };
    const move = moveRef.current;
    const button = buttonRef.current;
    const turn = turnRef.current;
    if (
      typeof move?.animate !== "function" ||
      !button ||
      !turn ||
      prefersReducedMotion()
    ) {
      return;
    }

    const bumped =
      operation?.type === "rejected" && operation.obstacle !== "no-corner";
    const operated =
      operation !== null && shown.operationId !== operationId
        ? operation.type
        : null;
    if (operated === "turned") {
      const matrix = readTransform(turn);
      const shownDegrees =
        matrix === null ? 0 : (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI;
      turnAnimationRef.current?.cancel();
      turnAnimationRef.current = turn.animate(
        [
          { transform: `rotate(${shownDegrees - TURN_DEGREES}deg)` },
          { transform: "rotate(0deg)" },
        ],
        { duration: TURN_MS, easing: MOTION_EASING.enter },
      );
    }
    if (operated === "flipped") {
      turnAnimationRef.current?.cancel();
      turnAnimationRef.current = turn.animate(
        [{ transform: "scaleX(-1)" }, { transform: "scaleX(1)" }],
        { duration: FLIP_MS, easing: MOTION_EASING.standard },
      );
    }

    const rejected = operated === "rejected";
    const turnedInHand =
      (operated === "turned" || operated === "flipped") && !carried;
    if (
      shown.carried === carried &&
      shown.positionKey === positionKey &&
      !rejected &&
      !turnedInHand
    ) {
      return;
    }
    const moving = moveAnimationRef.current?.playState === "running";
    const matrix = moving ? readTransform(move) : null;
    moveAnimationRef.current?.cancel();
    const from = {
      x: shown.center.x + (matrix?.e ?? 0) - center.x,
      y: shown.center.y + (matrix?.f ?? 0) - center.y,
    };
    function getTravelMs(): number {
      if (carried) return LIFT_MS;
      if (positionKey !== "") return PLACE_MS;
      // 手元で回したピースは、形の真ん中がずれる分だけ動く。
      return shown.positionKey === "" && !shown.carried ? TURN_MS : RETURN_MS;
    }
    const holdMs = rejected ? REJECTION_HOLD_MS : 0;
    const duration = holdMs + getTravelMs();
    const start = `translate(${from.x}px, ${from.y}px)`;
    // 置けない所で離したら、離した所に留まってから戻る。揺れるのは、影の縁かほかのピースにつかえたときだけ。
    moveAnimationRef.current = move.animate(
      [
        { transform: start },
        {
          transform: start,
          offset: holdMs / duration,
          easing: MOTION_EASING.standard,
        },
        { transform: "translate(0px, 0px)" },
      ],
      { duration },
    );
    if (rejected && bumped) {
      playRejectionShake(turn, rejectionShakeKeyframes, {
        durationMs: REJECTION_SHAKE_MS,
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
