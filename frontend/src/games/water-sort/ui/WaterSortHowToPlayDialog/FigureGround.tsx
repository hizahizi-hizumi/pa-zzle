import { HELD_TUBE_LIFT_PX } from "@/games/water-sort/ui/board/held-tube";
import { STANDARD_TUBE_ASPECT_RATIO } from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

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
        // 持ち上げた試験管も地に収めるため、持ち上げ量を高さに含める。
        height: `calc(${bottle} * ${1 / STANDARD_TUBE_ASPECT_RATIO + GROUND_BELOW_RATIO + GROUND_ABOVE_HELD_RATIO} + ${HELD_TUBE_LIFT_PX}px)`,
      }}
      className="pointer-events-none absolute rounded-md bg-play-ground"
    />
  );
}
