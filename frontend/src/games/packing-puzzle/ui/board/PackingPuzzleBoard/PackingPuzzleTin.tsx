import {
  isPackingPuzzleOpenCell,
  listPackingPuzzleOpenCells,
  type PackingPuzzleFrame,
} from "@/games/packing-puzzle/puzzle/board";
import {
  type BoardLayout,
  FRAME_RIM_CELLS,
  getTinRect,
  TIN_CORNER_RADIUS_CELLS,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { createStraightOutlinePath } from "@/games/packing-puzzle/ui/board/cell-outline";
import { PackingPuzzleRoundCookie } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleRoundCookie";

type PackingPuzzleTinProps = {
  frame: PackingPuzzleFrame;
  layout: BoardLayout;
};

const TIN_SHADOW_OFFSET_CELLS = { x: 0.08, y: 0.11 } as const;
/** 巻き締めた縁の幅。残りの幅は、紙までの缶の内側の壁になる。 */
const TIN_LIP_CELLS = 0.1;
const CARD_CORNER_RADIUS_CELLS = 0.1;

/** 紙を敷いた缶。置けないマスには、丸いクッキーを先に詰めてある。 */
export function PackingPuzzleTin({ frame, layout }: PackingPuzzleTinProps) {
  const { rowCount, columnCount, openCells } = frame;
  const tin = getTinRect(layout, frame);
  const width = columnCount + FRAME_RIM_CELLS * 2;
  const height = rowCount + FRAME_RIM_CELLS * 2;
  const filledCells = openCells.flatMap((open, index) =>
    open
      ? []
      : [
          {
            row: Math.floor(index / columnCount),
            column: index % columnCount,
          },
        ],
  );
  const creases = listPackingPuzzleOpenCells(frame)
    .flatMap(({ row, column }) => [
      isPackingPuzzleOpenCell(frame, { row, column: column + 1 })
        ? `M${column + 1} ${row}v1`
        : "",
      isPackingPuzzleOpenCell(frame, { row: row + 1, column })
        ? `M${column} ${row + 1}h1`
        : "",
    ])
    .join("");
  return (
    <svg
      aria-hidden="true"
      className="absolute overflow-visible"
      style={{
        left: tin.x,
        top: tin.y,
        width: tin.width,
        height: tin.height,
      }}
      viewBox={`${-FRAME_RIM_CELLS} ${-FRAME_RIM_CELLS} ${width} ${height}`}
    >
      <rect
        x={-FRAME_RIM_CELLS + TIN_SHADOW_OFFSET_CELLS.x}
        y={-FRAME_RIM_CELLS + TIN_SHADOW_OFFSET_CELLS.y}
        width={width}
        height={height}
        rx={TIN_CORNER_RADIUS_CELLS}
        fill="var(--packing-shadow)"
      />
      <rect
        x={-FRAME_RIM_CELLS}
        y={-FRAME_RIM_CELLS}
        width={width}
        height={height}
        rx={TIN_CORNER_RADIUS_CELLS}
        fill="var(--packing-tin-lip)"
      />
      <rect
        x={-FRAME_RIM_CELLS + TIN_LIP_CELLS}
        y={-FRAME_RIM_CELLS + TIN_LIP_CELLS}
        width={width - TIN_LIP_CELLS * 2}
        height={height - TIN_LIP_CELLS * 2}
        rx={TIN_CORNER_RADIUS_CELLS - TIN_LIP_CELLS}
        fill="var(--packing-tin)"
      />
      <rect
        width={columnCount}
        height={rowCount}
        fill="var(--packing-tin-paper)"
      />
      <path
        d={creases}
        stroke="var(--packing-tin-paper-crease)"
        strokeWidth={0.035}
      />
      {filledCells.length > 0 && (
        <path
          d={createStraightOutlinePath(filledCells, CARD_CORNER_RADIUS_CELLS)}
          fillRule="evenodd"
          fill="var(--packing-round-cookie-card)"
          stroke="var(--packing-round-cookie-card)"
          strokeWidth={CARD_CORNER_RADIUS_CELLS * 2}
          strokeLinejoin="round"
        />
      )}
      {filledCells.map(({ row, column }) => (
        <PackingPuzzleRoundCookie
          key={`${row},${column}`}
          row={row}
          column={column}
        />
      ))}
    </svg>
  );
}
