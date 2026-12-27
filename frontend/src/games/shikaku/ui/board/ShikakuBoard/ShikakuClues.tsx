import { playPartStyles } from "@/components/play-part-styles";
import {
  getShikakuCellPosition,
  listShikakuRectangleCellIndices,
  type ShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import { violatingClueColor } from "@/games/shikaku/ui/board/board-colors";
import { CELL_UNIT } from "@/games/shikaku/ui/board/board-geometry";

type ShikakuCluesProps = {
  board: ShikakuBoard;
  area: ShikakuRectangle;
  /** `open` は背景の上、`rectangle` は引いた四角の面の上、`lit` は完成して白くなった四角の面の上。 */
  ground: "open" | "rectangle" | "lit";
  /** 決まりに反した四角に入っているマス。 */
  violatingCells?: ReadonlySet<number>;
  /** 完成したときに、面と一緒に色を変える段。 */
  clearStep?: number | null;
};

const FONT_SIZE = 54;

const figureClassNames = {
  open: playPartStyles.given,
  rectangle: playPartStyles.onFilledFace,
  lit: playPartStyles.own,
} as const satisfies Record<ShikakuCluesProps["ground"], string>;

export function ShikakuClues({
  board,
  area,
  ground,
  violatingCells,
  clearStep = null,
}: ShikakuCluesProps) {
  return listShikakuRectangleCellIndices(board, area).map((cellIndex) => {
    const clue = board.clues[cellIndex] ?? null;
    if (clue === null) {
      return null;
    }
    const violating = violatingCells?.has(cellIndex);
    const { row, column } = getShikakuCellPosition(board, cellIndex);
    return (
      <text
        key={cellIndex}
        data-clear-part="clue"
        data-clear-step={clearStep ?? undefined}
        className={violating ? playPartStyles.wrong : figureClassNames[ground]}
        style={violating ? { fill: violatingClueColor } : undefined}
        fontSize={FONT_SIZE}
        textAnchor="middle"
        x={(column + 0.5) * CELL_UNIT}
        y={(row + 0.5) * CELL_UNIT}
        dy="0.355em"
      >
        {clue}
      </text>
    );
  });
}
