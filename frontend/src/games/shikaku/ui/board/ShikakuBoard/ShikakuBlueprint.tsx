import { playPartStyles } from "@/components/play-part-styles";
import type { ShikakuBoard } from "@/games/shikaku/puzzle/board";
import { getInnerSeamPath } from "@/games/shikaku/ui/board/board-geometry";

type ShikakuBlueprintProps = {
  board: Pick<ShikakuBoard, "rows" | "columns">;
};

/** まだ壁を引いていないマスの区切り。 */
export function ShikakuBlueprint({
  board: { rows, columns },
}: ShikakuBlueprintProps) {
  return (
    <path
      className={playPartStyles.rule}
      d={getInnerSeamPath({ top: 0, left: 0, height: rows, width: columns })}
    />
  );
}
