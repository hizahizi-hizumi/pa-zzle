import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import { LOT_UNITS } from "@/games/skyscrapers/ui/board/building-geometry";
import { prefersReducedMotion } from "@/lib/motion";

const DROP_HEIGHT = LOT_UNITS * 0.42;
const REBOUND_HEIGHT = LOT_UNITS * 0.045;

const DROP_DURATION_MS = 210;
/** 押してから手応えが遅れて感じられないよう、台に当たるまでを短くする。 */
export const BUILDING_LANDING_MS = 90;
const LANDING_OFFSET = BUILDING_LANDING_MS / DROP_DURATION_MS;

/** 指でつまんだブロックを台に置く。台に当たる瞬間までは速くなり、小さく一度だけ弾む。 */
const dropKeyframes: Keyframe[] = [
  { transform: `translateY(${-DROP_HEIGHT}px)`, easing: "ease-in" },
  { transform: "translateY(0)", offset: LANDING_OFFSET, easing: "ease-out" },
  {
    transform: `translateY(${-REBOUND_HEIGHT}px)`,
    offset: 0.72,
    easing: "ease-in",
  },
  { transform: "translateY(0)" },
];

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
  { type, cellIndex }: SkyscrapersOperation,
): void {
  if (prefersReducedMotion()) {
    return;
  }
  if (type === "built") {
    board
      .querySelector(`[data-building="${cellIndex}"]`)
      ?.animate?.(dropKeyframes, DROP_DURATION_MS);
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
