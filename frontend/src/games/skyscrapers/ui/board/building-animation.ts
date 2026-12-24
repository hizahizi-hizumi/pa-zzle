import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import {
  getBuildingTallness,
  LOT_UNITS,
} from "@/games/skyscrapers/ui/board/building-geometry";
import { prefersReducedMotion } from "@/lib/motion";

const DROP_HEIGHT = LOT_UNITS * 0.42;
/** 低いビルは軽く弾み、高いビルは重く据わる。 */
const LIGHTEST_REBOUND_HEIGHT = LOT_UNITS * 0.075;
const HEAVIEST_REBOUND_HEIGHT = LOT_UNITS * 0.015;

const DROP_DURATION_MS = 210;
/** 押してから手応えが遅れて感じられないよう、台に当たるまでを短くする。 */
export const BUILDING_LANDING_MS = 90;
const LANDING_OFFSET = BUILDING_LANDING_MS / DROP_DURATION_MS;

/** 指でつまんだブロックを台に置く。台に当たる瞬間までは速くなり、小さく一度だけ弾む。 */
function getDropKeyframes(tallness: number): Keyframe[] {
  const reboundHeight =
    LIGHTEST_REBOUND_HEIGHT +
    (HEAVIEST_REBOUND_HEIGHT - LIGHTEST_REBOUND_HEIGHT) * tallness;
  return [
    { transform: `translateY(${-DROP_HEIGHT}px)`, easing: "ease-in" },
    { transform: "translateY(0)", offset: LANDING_OFFSET, easing: "ease-out" },
    {
      transform: `translateY(${-reboundHeight}px)`,
      offset: 0.72,
      easing: "ease-in",
    },
    { transform: "translateY(0)" },
  ];
}

/** 台から離れている間の影は薄い。 */
const shadowKeyframes: Keyframe[] = [
  { opacity: 0.15, easing: "ease-in" },
  { opacity: 1, offset: LANDING_OFFSET },
  { opacity: 1 },
];

const liftKeyframes: Keyframe[] = [
  { transform: "translateY(0)", opacity: 1, easing: "ease-out" },
  { transform: `translateY(${-DROP_HEIGHT}px)`, opacity: 0 },
];
const LIFT_DURATION_MS = 170;

/** 建てたビルを上から置き、消したビルを上へつまみ上げる。 */
export function animateSkyscrapersOperation(
  board: HTMLElement,
  size: number,
  operation: SkyscrapersOperation,
): void {
  if (prefersReducedMotion()) {
    return;
  }
  const { type, cellIndex } = operation;
  if (type === "built") {
    const tallness = getBuildingTallness(size, operation.buildingHeight);
    board
      .querySelector(`[data-building="${cellIndex}"]`)
      ?.animate?.(getDropKeyframes(tallness), DROP_DURATION_MS);
    board
      .querySelector(`[data-building-shadow="${cellIndex}"]`)
      ?.animate?.(shadowKeyframes, DROP_DURATION_MS);
  }
  if (type === "demolished") {
    board
      .querySelector("[data-demolished-building]")
      ?.animate?.(liftKeyframes, LIFT_DURATION_MS);
  }
}
