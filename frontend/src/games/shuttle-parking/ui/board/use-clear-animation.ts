import { type RefObject, useEffect, useEffectEvent } from "react";
import {
  CLEAR_HOLD_MS,
  CLEAR_PART_MS,
  getClearSpreadDelayMs,
  REDUCED_MOTION_CLEAR_HOLD_MS,
} from "@/games/play-motion";
import { playAnimations, prefersReducedMotion } from "@/lib/motion";

/** 駐車場の幅と高さを1とした場所。 */
export type ShuttleParkingLotPoint = { x: number; y: number };

const lotCenter: ShuttleParkingLotPoint = { x: 0.5, y: 0.5 };

function readPersonPoint(person: Element): ShuttleParkingLotPoint {
  const [x = 0, y = 0] = (person.getAttribute("data-clear-person") ?? "")
    .split(",")
    .map(Number);
  return { x, y };
}

/** 送り出した全員を、最後の車がいた所から順に、空になった駐車場へ現す。 */
export function useShuttleParkingClearAnimation(
  targetRef: RefObject<HTMLElement | null>,
  clearing: boolean,
  departureShown: boolean,
  lastCarPoint: ShuttleParkingLotPoint | null,
  onComplete: () => void,
): void {
  const animateCrowd = useEffectEvent(function animateCrowd() {
    const persons = [
      ...(targetRef.current?.querySelectorAll("[data-clear-person]") ?? []),
    ].filter((person) => typeof person.animate === "function");
    const origin = lastCarPoint ?? lotCenter;
    const distances = persons.map((person) => {
      const { x, y } = readPersonPoint(person);
      return Math.hypot(x - origin.x, y - origin.y);
    });
    const farthest = Math.max(...distances);
    return persons.map((person, index) =>
      person.animate([{ opacity: 0 }, { opacity: 1 }], {
        delay: getClearSpreadDelayMs(distances[index]!, farthest),
        duration: CLEAR_PART_MS,
        easing: "ease-in-out",
        fill: "both",
      }),
    );
  });

  useEffect(() => {
    if (!clearing || !departureShown) return;
    if (prefersReducedMotion()) {
      for (const person of targetRef.current?.querySelectorAll(
        "[data-clear-person]",
      ) ?? []) {
        person.animate?.(
          [{ opacity: 1 }, { opacity: 1 }],
          REDUCED_MOTION_CLEAR_HOLD_MS,
        );
      }
    }
    return playAnimations({
      animate: animateCrowd,
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
      unanimatedHoldMs: CLEAR_HOLD_MS,
      onFinished: onComplete,
    });
  }, [targetRef, clearing, departureShown, onComplete]);
}
