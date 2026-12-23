import {
  listPackingPuzzleOpenCells,
  type PackingPuzzleFrame,
} from "@/games/packing-puzzle/puzzle/board";
import {
  type BoardLayout,
  FRAME_RIM_CELLS,
} from "@/games/packing-puzzle/ui/board/board-geometry";

type PackingPuzzleTinProps = {
  frame: PackingPuzzleFrame;
  layout: BoardLayout;
};

const TIN_CORNER_RADIUS_CELLS = 0.25;
const PAPER_CREASE_CELLS = 0.03;

export function PackingPuzzleTin({ frame, layout }: PackingPuzzleTinProps) {
  const { x, y, cellPx } = layout.frame;
  const width = frame.columnCount + FRAME_RIM_CELLS * 2;
  const height = frame.rowCount + FRAME_RIM_CELLS * 2;
  return (
    <svg
      aria-hidden="true"
      className="absolute"
      style={{
        left: x - FRAME_RIM_CELLS * cellPx,
        top: y - FRAME_RIM_CELLS * cellPx,
        width: width * cellPx,
        height: height * cellPx,
      }}
      viewBox={`${-FRAME_RIM_CELLS} ${-FRAME_RIM_CELLS} ${width} ${height}`}
    >
      <rect
        x={-FRAME_RIM_CELLS}
        y={-FRAME_RIM_CELLS}
        width={width}
        height={height}
        rx={TIN_CORNER_RADIUS_CELLS}
        fill="var(--packing-tin)"
      />
      {listPackingPuzzleOpenCells(frame).map(({ row, column }) => (
        <rect
          key={`${row},${column}`}
          x={column}
          y={row}
          width={1}
          height={1}
          fill="var(--packing-tin-paper)"
          stroke="var(--packing-tin-paper-crease)"
          strokeWidth={PAPER_CREASE_CELLS}
        />
      ))}
    </svg>
  );
}
