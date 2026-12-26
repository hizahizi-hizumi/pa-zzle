import { playPartStyles } from "@/components/play-part-styles";
import {
  getShikakuCellPosition,
  listShikakuRectangleCellIndices,
  type ShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import {
  CELL_UNIT,
  getPixelLength,
} from "@/games/shikaku/ui/board/board-geometry";
import { cn } from "@/lib/utils";

type ShikakuCluesProps = {
  board: ShikakuBoard;
  area: ShikakuRectangle;
  ground: "paper" | "violated" | "room";
};

const FONT_SIZE = 52;
const HALO_WIDTH_PX = 9;

const figureClassNames = {
  paper: playPartStyles.given,
  violated: cn(
    playPartStyles.wrong,
    "stroke-play-wrong-face [paint-order:stroke]",
  ),
  room: playPartStyles.done,
} as const satisfies Record<ShikakuCluesProps["ground"], string>;

export function ShikakuClues({ board, area, ground }: ShikakuCluesProps) {
  return listShikakuRectangleCellIndices(board, area).map((cellIndex) => {
    const clue = board.clues[cellIndex] ?? null;
    if (clue === null) {
      return null;
    }
    const { row, column } = getShikakuCellPosition(board, cellIndex);
    return (
      <text
        key={cellIndex}
        className={figureClassNames[ground]}
        // 反した四角では、斜線に紛れないよう、数字のまわりを面の色で空ける。
        strokeWidth={
          ground === "violated"
            ? HALO_WIDTH_PX * getPixelLength(board)
            : undefined
        }
        strokeLinejoin="round"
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
