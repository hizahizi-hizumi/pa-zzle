import { HELD_TUBE_LIFT_PX } from "@/games/water-sort/ui/board/held-tube";
import { WATER_SORT_BOTTLE_ASPECT_RATIO } from "@/games/water-sort/ui/board/WaterSortBoard";
import { labSceneColorClassName } from "@/games/water-sort/ui/lab-scene-colors";
import { cn } from "@/lib/utils";

export const FIGURE_GROUND_SIDE_OVERHANG_RATIO = 0.3;
const GROUND_BELOW_RATIO = 0.12;
const GROUND_ABOVE_HELD_RATIO = 0.2;

const bottle = "var(--water-sort-figure-bottle)";
const groundSideInset = `calc(${bottle} * ${-FIGURE_GROUND_SIDE_OVERHANG_RATIO})`;

export function FigureGround() {
  return (
    <span
      aria-hidden="true"
      data-figure-ground=""
      style={{
        left: groundSideInset,
        right: groundSideInset,
        bottom: `calc(${bottle} * ${-GROUND_BELOW_RATIO})`,
        // 持ち上げた試験管と試験管ばさみも地に収めるため、持ち上げ量を高さに含める。
        height: `calc(${bottle} * ${1 / WATER_SORT_BOTTLE_ASPECT_RATIO + GROUND_BELOW_RATIO + GROUND_ABOVE_HELD_RATIO} + ${HELD_TUBE_LIFT_PX}px)`,
      }}
      className={cn(
        "pointer-events-none absolute overflow-hidden rounded-md bg-(--lab-wall)",
        labSceneColorClassName,
      )}
    >
      <span className="absolute inset-x-0 bottom-0 h-[calc(var(--water-sort-figure-bottle)*0.14)] bg-(--lab-bench)" />
    </span>
  );
}
