import {
  getShikakuCellPosition,
  listShikakuRectangleCellIndices,
  type ShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import { CELL_UNIT } from "@/games/shikaku/ui/board/board-geometry";
import { cn } from "@/lib/utils";

type ShikakuCluesProps = {
  board: ShikakuBoard;
  area: ShikakuRectangle;
  ground: "chocolate" | "violated" | "wrap";
};

const FONT_SIZE = 56;

const colorClassNames = {
  chocolate: "fill-(--chocolate-clue)",
  violated: "fill-(--chocolate-violated-clue)",
  wrap: "fill-(--chocolate-wrap-clue)",
} as const satisfies Record<ShikakuCluesProps["ground"], string>;

export function ShikakuClues({ board, area, ground }: ShikakuCluesProps) {
  return (
    <g
      className={cn("font-bold font-sans", colorClassNames[ground])}
      fontSize={FONT_SIZE}
      textAnchor="middle"
    >
      {listShikakuRectangleCellIndices(board, area).map((cellIndex) => {
        const clue = board.clues[cellIndex] ?? null;
        const { row, column } = getShikakuCellPosition(board, cellIndex);
        return (
          clue !== null && (
            <text
              key={cellIndex}
              x={(column + 0.5) * CELL_UNIT}
              y={(row + 0.5) * CELL_UNIT}
              dy="0.36em"
            >
              {clue}
            </text>
          )
        );
      })}
    </g>
  );
}
