import { HELD_TUBE_LIFT_PX } from "@/games/water-sort/ui/board/held-tube";
import { WATER_SORT_BOTTLE_ASPECT_RATIO } from "@/games/water-sort/ui/board/WaterSortBoard";
import { labSceneColorClassName } from "@/games/water-sort/ui/lab-scene-colors";
import { cn } from "@/lib/utils";

/** 地が、並べた試験管の左右の端から外へ張り出す幅（試験管の幅に対する比）。 */
export const FIGURE_GROUND_SIDE_OVERHANG_RATIO = 0.3;
/** 地が、試験管の箱の下の端から下へ出る高さと、持ち上げた試験管の箱の上の端から上に取る余白（試験管の幅に対する比）。 */
const GROUND_BELOW_RATIO = 0.12;
const GROUND_ABOVE_HELD_RATIO = 0.2;

const bottle = "var(--water-sort-figure-bottle)";
const groundSideInset = `calc(${bottle} * ${-FIGURE_GROUND_SIDE_OVERHANG_RATIO})`;

/**
 * 遊び方の図の試験管の後ろに敷く、プレイ画面と同じ理科室の壁と実験台の天板の縁。試験管のガラスはプレイ画面の地に合わせた色なので、
 * 遊び方の白い面の上では見分けにくい。
 * 試験管を1段に並べた図の箱（下の端が試験管の箱の下の端）の中で、最初の子に置く。試験管の幅は `--water-sort-figure-bottle` から読む。
 * 本番と同じだけ持ち上げた試験管と試験管ばさみも地の中に収まるよう、試験管の上と左右に余白を取る。
 */
export function FigureGround() {
  return (
    <span
      aria-hidden="true"
      data-figure-ground=""
      style={{
        left: groundSideInset,
        right: groundSideInset,
        bottom: `calc(${bottle} * ${-GROUND_BELOW_RATIO})`,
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
