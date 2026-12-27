import { type RefObject, useLayoutEffect, useRef } from "react";

import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import {
  BLANK_CLEARING_DURATION_MS,
  BLANK_CLEARING_INTERVAL_MS,
} from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/blank-clearing";
import {
  MOTION_EASING,
  playRejectionShake,
  prefersReducedMotion,
} from "@/lib/motion";

const RIPPLE_DURATION_MS = 360;
const LINE_OUTLINE_DURATION_MS = 420;
const GIVEN_LOCK_DURATION_MS = 700;

const rippleKeyframes: Keyframe[] = [
  { opacity: 0.9, transform: "scale(0.7)" },
  { opacity: 0, transform: "scale(1.25)" },
];
const blankClearingKeyframes: Keyframe[] = [{ opacity: 1 }, { opacity: 0 }];
const lineOutlineKeyframes: Keyframe[] = [
  { opacity: 0 },
  { opacity: 0.8, offset: 0.2 },
  { opacity: 0.8, offset: 0.6 },
  { opacity: 0 },
];
/** 動きを減らす設定では、濃さも移り変わらせずに、押した行・列の枠か、動かせないマスの錠だけを示す。 */
const stillLineOutlineKeyframes: Keyframe[] = [
  { opacity: 0.8 },
  { opacity: 0.8 },
];
const givenLockKeyframes: Keyframe[] = [
  { opacity: 0, transform: "scale(0.7)" },
  { opacity: 1, transform: "scale(1)", offset: 0.15 },
  { opacity: 1, transform: "scale(1)", offset: 0.7 },
  { opacity: 0, transform: "scale(1)" },
];
const stillGivenLockKeyframes: Keyframe[] = [{ opacity: 1 }, { opacity: 1 }];
const clueShakeKeyframes: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(-14%)" },
  { transform: "translateX(12%)" },
  { transform: "translateX(-7%)" },
  { transform: "translateX(0)" },
];

function animateAll(
  container: HTMLElement,
  selector: string,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
): void {
  for (const element of container.querySelectorAll(selector)) {
    const order = Number(element.getAttribute("data-motion-order") ?? 0);
    element.animate?.(keyframes, {
      ...options,
      delay: order * BLANK_CLEARING_INTERVAL_MS,
      fill: "backwards",
    });
  }
}

/** 船を置くと波紋が広がり、数字を押すと空白が数字の側から海に変わり、合っていない数字を押すと数字とその行・列が揺れて光る。
 * 最初から見えているマスを押すと、動かせないと分かる錠が浮かぶ。 */
export function useBoardMotion(
  containerRef: RefObject<HTMLElement | null>,
  operation: FleetPuzzleOperation | null,
): void {
  // 読み込み直した直後に復元した操作では、動きを流さない。
  const animatedOperationIdRef = useRef(operation?.id ?? null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (
      !container ||
      !operation ||
      animatedOperationIdRef.current === operation.id
    ) {
      return;
    }
    animatedOperationIdRef.current = operation.id;
    if (prefersReducedMotion()) {
      if (operation.type === "line-rejected") {
        animateAll(
          container,
          '[data-motion="line-outline"]',
          stillLineOutlineKeyframes,
          { duration: LINE_OUTLINE_DURATION_MS },
        );
      }
      if (operation.type === "given-pressed") {
        animateAll(
          container,
          '[data-motion="given-lock"]',
          stillGivenLockKeyframes,
          { duration: GIVEN_LOCK_DURATION_MS },
        );
      }
      return;
    }
    switch (operation.type) {
      case "ship-placed":
        animateAll(container, '[data-motion="ripple"]', rippleKeyframes, {
          duration: RIPPLE_DURATION_MS,
          easing: MOTION_EASING.enter,
        });
        break;
      case "line-filled":
        animateAll(
          container,
          '[data-motion="blank-clearing"]',
          blankClearingKeyframes,
          {
            duration: BLANK_CLEARING_DURATION_MS,
            easing: MOTION_EASING.standard,
          },
        );
        break;
      case "line-rejected":
        animateAll(
          container,
          '[data-motion="line-outline"]',
          lineOutlineKeyframes,
          { duration: LINE_OUTLINE_DURATION_MS },
        );
        playRejectionShake(
          container.querySelector(
            `[data-clue="${operation.line.axis}:${operation.line.index}"]`,
          ),
          clueShakeKeyframes,
          { durationMs: LINE_OUTLINE_DURATION_MS, easing: "linear" },
        );
        break;
      case "given-pressed":
        animateAll(
          container,
          '[data-motion="given-lock"]',
          givenLockKeyframes,
          { duration: GIVEN_LOCK_DURATION_MS },
        );
        break;
    }
  }, [containerRef, operation]);
}
