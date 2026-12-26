import { playPartStyles } from "@/components/play-part-styles";
import type { ShikakuBoard } from "@/games/shikaku/puzzle/board";
import {
  CELL_UNIT,
  getInnerSeamPath,
} from "@/games/shikaku/ui/board/board-geometry";

type ShikakuBlueprintProps = {
  board: Pick<ShikakuBoard, "rows" | "columns">;
};

/** まだ壁を引いていない方眼紙。 */
export function ShikakuBlueprint({
  board: { rows, columns },
}: ShikakuBlueprintProps) {
  return (
    <>
      <rect
        width={columns * CELL_UNIT}
        height={rows * CELL_UNIT}
        className="fill-(--floor-plan-paper)"
      />
      <path
        className={playPartStyles.rule}
        d={getInnerSeamPath({ top: 0, left: 0, height: rows, width: columns })}
      />
    </>
  );
}
