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
  ground: "blueprint" | "violated" | "room";
};

const FONT_SIZE = 56;
const PLATE_WIDTH = 74;
const PLATE_HEIGHT = 62;
const PLATE_RADIUS = 10;

const colorClassNames = {
  blueprint: "fill-(--floor-plan-blueprint-clue)",
  violated: "fill-(--floor-plan-violated-clue)",
  room: "fill-(--floor-plan-room-clue)",
} as const satisfies Record<ShikakuCluesProps["ground"], string>;

/** 部屋の中の数字は、床の模様と家具に紛れないよう、広さの札に載せる。 */
export function ShikakuClues({ board, area, ground }: ShikakuCluesProps) {
  return listShikakuRectangleCellIndices(board, area).map((cellIndex) => {
    const clue = board.clues[cellIndex] ?? null;
    if (clue === null) {
      return null;
    }
    const { row, column } = getShikakuCellPosition(board, cellIndex);
    const x = (column + 0.5) * CELL_UNIT;
    const y = (row + 0.5) * CELL_UNIT;
    return (
      <g key={cellIndex}>
        {ground === "room" && (
          <rect
            className="fill-(--floor-plan-clue-plate)"
            x={x - PLATE_WIDTH / 2}
            y={y - PLATE_HEIGHT / 2}
            width={PLATE_WIDTH}
            height={PLATE_HEIGHT}
            rx={PLATE_RADIUS}
          />
        )}
        <text
          className={cn("font-bold font-sans", colorClassNames[ground])}
          fontSize={FONT_SIZE}
          textAnchor="middle"
          x={x}
          y={y}
          dy="0.36em"
        >
          {clue}
        </text>
      </g>
    );
  });
}
