import { type RefObject, useLayoutEffect, useRef } from "react";

import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import {
  measureSvgUnitsPerScreenPx,
  playRefusalNudge,
  prefersReducedMotion,
} from "@/lib/motion";

const STILL_LINE_OUTLINE_MS = 420;
const STILL_GIVEN_LOCK_MS = 700;

/** 動きを減らす設定では、寄せる代わりに、押した行・列の枠か、動かせないマスの錠を、動かさずに示す。 */
const stillLineOutlineKeyframes: Keyframe[] = [
  { opacity: 0.8 },
  { opacity: 0.8 },
];
const stillGivenLockKeyframes: Keyframe[] = [{ opacity: 1 }, { opacity: 1 }];

function showStillRefusal(
  container: HTMLElement,
  operation: FleetPuzzleOperation,
): void {
  if (operation.type === "line-rejected") {
    container
      .querySelector('[data-motion="line-outline"]')
      ?.animate?.(stillLineOutlineKeyframes, STILL_LINE_OUTLINE_MS);
  }
  if (operation.type === "given-pressed") {
    container
      .querySelector('[data-motion="given-lock"]')
      ?.animate?.(stillGivenLockKeyframes, STILL_GIVEN_LOCK_MS);
  }
}

function findPlacedMark(
  container: HTMLElement,
  cellIndex: number,
): Element | null {
  return container.querySelector(`[data-placed-mark="${cellIndex}"]`);
}

/** 変えられない所を押すと、押した数字か、押した船や点が寄る。 */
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
      showStillRefusal(container, operation);
      return;
    }
    switch (operation.type) {
      case "line-rejected":
        playRefusalNudge(
          container.querySelector(
            `[data-clue="${operation.line.axis}:${operation.line.index}"]`,
          ),
        );
        break;
      case "given-pressed": {
        const mark = findPlacedMark(container, operation.cellIndex);
        // 船は、続いたマスが1つの形なので、全体を寄せる。
        const fixture = mark?.closest("[data-ship]") ?? mark;
        playRefusalNudge(fixture, {
          unitsPerScreenPx: measureSvgUnitsPerScreenPx(fixture),
        });
        break;
      }
    }
  }, [containerRef, operation]);
}
