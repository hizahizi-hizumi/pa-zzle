import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import { createStraightOutlinePath } from "@/games/packing-puzzle/ui/board/cell-outline";
import type { CookieDough } from "@/games/packing-puzzle/ui/packing-puzzle-colors";

type CookieMixInPatternProps = {
  cells: readonly PackingPuzzleCell[];
  mixIn: NonNullable<CookieDough["mixIn"]>;
};

const CORE_INSET_CELLS = 0.34;
const CORE_CORNER_RADIUS_CELLS = 0.05;

/** 1マスの中央から見た粒の形。4つの向きに回して並べ、クッキーを回しても同じ見た目に戻るようにする。 */
const grainPaths = {
  chips:
    "M-0.27 -0.16L-0.15 -0.27L-0.09 -0.14L-0.18 -0.08ZM0.06 -0.24L0.13 -0.27L0.16 -0.19L0.09 -0.17Z",
  sesame:
    "M-0.28 -0.11a0.036 0.022 -40 1 1 0.055 -0.046a0.036 0.022 -40 1 1 -0.055 0.046ZM0.08 -0.2a0.036 0.022 20 1 1 0.068 0.024a0.036 0.022 20 1 1 -0.068 -0.024Z",
};

/** 生地に混ぜた物。 */
export function CookieMixInPattern({
  cells,
  mixIn: { type, color },
}: CookieMixInPatternProps) {
  if (type === "core") {
    return (
      <path
        d={createStraightOutlinePath(
          cells,
          CORE_INSET_CELLS + CORE_CORNER_RADIUS_CELLS,
        )}
        fill={color}
        stroke={color}
        strokeWidth={CORE_CORNER_RADIUS_CELLS * 2}
        strokeLinejoin="round"
      />
    );
  }
  return cells.flatMap(({ row, column }) =>
    [0, 90, 180, 270].map((degrees) => (
      <path
        key={`${row},${column},${degrees}`}
        d={grainPaths[type]}
        transform={`translate(${column + 0.5} ${row + 0.5}) rotate(${degrees})`}
        fill={color}
      />
    )),
  );
}
