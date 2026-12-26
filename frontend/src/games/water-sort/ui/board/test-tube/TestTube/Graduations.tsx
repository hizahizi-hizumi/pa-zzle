import type { WaterSortBottle } from "@/games/water-sort/puzzle/state";
import { getReagentMarkTone } from "@/games/water-sort/ui/board/test-tube/reagent";
import {
  getSurfaceY,
  TUBE_SLOT_COUNT,
  type TubeGeometry,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

type GraduationsProps = {
  contents: WaterSortBottle;
  geometry: TubeGeometry;
};

const MARK_WIDTH_RATIO = 0.28;

const markToneClassNames = {
  light: "stroke-white/60",
  dark: "stroke-play-line/65",
} as const;

/** 目盛りの線の色。色の境目は、目盛りが無くても段の区切りが見えるので `null`。 */
function getMarkTone(
  contents: WaterSortBottle,
  slot: number,
): keyof typeof markToneClassNames | null {
  if (slot > contents.length) {
    return "dark";
  }
  const above = contents[slot];
  return above !== undefined && above === contents[slot - 1]
    ? getReagentMarkTone(above)
    : null;
}

/** 同じ色が何段続くかと、あと何段入るかを示す。 */
export function Graduations({ contents, geometry }: GraduationsProps) {
  const { left, right } = geometry.inner;
  return Array.from({ length: TUBE_SLOT_COUNT }, (_, index) => index + 1).map(
    function renderMark(slot) {
      const tone = getMarkTone(contents, slot);
      return (
        tone && (
          <path
            key={slot}
            d={`M${right} ${getSurfaceY(geometry, slot)}h${(left - right) * MARK_WIDTH_RATIO}`}
            className={`stroke-1 [vector-effect:non-scaling-stroke] ${markToneClassNames[tone]}`}
          />
        )
      );
    },
  );
}
