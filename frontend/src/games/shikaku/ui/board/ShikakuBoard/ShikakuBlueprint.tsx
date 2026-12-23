import type { ShikakuBoard } from "@/games/shikaku/puzzle/board";
import { CELL_UNIT } from "@/games/shikaku/ui/board/board-geometry";

type ShikakuBlueprintProps = {
  board: Pick<ShikakuBoard, "rows" | "columns">;
};

const FINE_LINES_PER_CELL = 4;

function getGridPath(width: number, height: number, step: number): string {
  function listOffsets(length: number): number[] {
    return Array.from(
      { length: length / step + 1 },
      (_, index) => index * step,
    );
  }
  return [
    ...listOffsets(width).map((x) => `M${x} 0V${height}`),
    ...listOffsets(height).map((y) => `M0 ${y}H${width}`),
  ].join("");
}

/** まだ壁を引いていない、青焼きの方眼。 */
export function ShikakuBlueprint({
  board: { rows, columns },
}: ShikakuBlueprintProps) {
  const width = columns * CELL_UNIT;
  const height = rows * CELL_UNIT;
  return (
    <>
      <rect
        width={width}
        height={height}
        className="fill-(--floor-plan-blueprint)"
      />
      <path
        className="stroke-(--floor-plan-blueprint-fine-line)"
        strokeWidth={1.5}
        d={getGridPath(width, height, CELL_UNIT / FINE_LINES_PER_CELL)}
      />
      <path
        className="stroke-(--floor-plan-blueprint-line)"
        strokeWidth={4}
        d={getGridPath(width, height, CELL_UNIT)}
      />
    </>
  );
}
