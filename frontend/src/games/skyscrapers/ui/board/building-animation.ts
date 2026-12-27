import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import {
  getBuildingGeometry,
  getBuildingTallness,
} from "@/games/skyscrapers/ui/board/building-geometry";
import { prefersReducedMotion } from "@/lib/motion";

/** 押してから手応えが遅れて感じられないよう、屋上が収まるまでを短くする。 */
export const BUILDING_LANDING_MS = 90;
/** 高いビルほど、影が伸びきるまでを長くする。 */
const SHORTEST_SHADOW_MS = 90;
const LONGEST_SHADOW_MS = 210;
const DEMOLISH_MS = 170;
const LANDING_EASING = "ease-in";
const SHADOW_EASING = "ease-out";
const DEMOLISH_EASING = "ease-out";
const LIFTED_SCALE = 1.16;
/** 影がすべて屋上の下に隠れる大きさ。 */
const HIDDEN_SHADOW_SCALE = 0.5;

/** SVG の図形は `transform-origin` の既定が図の左上なので、拡大の中心を自分で決める。 */
function scaleAround(center: number, scale: number): string {
  return `translate(${center}px, ${center}px) scale(${scale}) translate(${-center}px, ${-center}px)`;
}

/** 建てたビルの屋上をマスに置き、置いた瞬間から影を伸ばす。消したビルは、持ち上げながら薄くする。 */
export function animateSkyscrapersOperation(
  board: HTMLElement,
  size: number,
  operation: SkyscrapersOperation,
): void {
  if (prefersReducedMotion()) {
    return;
  }
  const { type, cellIndex } = operation;
  if (type !== "built" && type !== "demolished") {
    return;
  }
  const { buildingHeight } = operation;
  const { roof } = getBuildingGeometry(size, buildingHeight);
  if (type === "demolished") {
    board.querySelector("[data-demolished-building]")?.animate?.(
      [
        { transform: scaleAround(roof.center, 1), opacity: 1 },
        { transform: scaleAround(roof.center, LIFTED_SCALE), opacity: 0 },
      ],
      { duration: DEMOLISH_MS, easing: DEMOLISH_EASING },
    );
    return;
  }
  // 外の数字を押して見ている間は、光が届く前の姿も重なっているので、両方を動かす。
  const building = `[data-building="${cellIndex}"]`;
  for (const part of board.querySelectorAll(
    `${building} [data-building-roof]`,
  )) {
    part.animate?.(
      [
        { transform: scaleAround(roof.center, LIFTED_SCALE) },
        { transform: scaleAround(roof.center, 1) },
      ],
      { duration: BUILDING_LANDING_MS, easing: LANDING_EASING },
    );
  }
  for (const part of board.querySelectorAll(
    `${building} [data-building-shadow]`,
  )) {
    part.animate?.(
      [
        { transform: scaleAround(roof.start, HIDDEN_SHADOW_SCALE) },
        { transform: scaleAround(roof.start, 1) },
      ],
      {
        duration:
          SHORTEST_SHADOW_MS +
          (LONGEST_SHADOW_MS - SHORTEST_SHADOW_MS) *
            getBuildingTallness(size, buildingHeight),
        delay: BUILDING_LANDING_MS,
        easing: SHADOW_EASING,
        fill: "backwards",
      },
    );
  }
}
