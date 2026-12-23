import { type ReactNode, useMemo, useRef } from "react";

import { PACKING_PUZZLE_DISPLAY_NAME } from "@/games/packing-puzzle/display-name";
import type {
  PackingPuzzleBoard as Board,
  PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import { getPackingPuzzlePieceShape } from "@/games/packing-puzzle/puzzle/rules";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import {
  createBoardLayout,
  getPiecePlacement,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { PackingPuzzlePieceButton } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzlePieceButton";
import { PackingPuzzleTin } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleTin";
import { useBoardArea } from "@/games/packing-puzzle/ui/board/use-board-area";
import { usePackingPuzzleInput } from "@/games/packing-puzzle/ui/board/use-packing-puzzle-input";
import { packingPuzzleColorStyle } from "@/games/packing-puzzle/ui/packing-puzzle-colors";

type PackingPuzzleBoardProps = {
  board: Board;
  puzzleState: PackingPuzzleState;
  interactionDisabled: boolean;
  /** `false` なら枠と置いたピースだけを描き、手元のピースは描かない。 */
  showsTray?: boolean;
  /** 枠の中で見せる所（チュートリアルの置き先など）。 */
  markedCells?: readonly PackingPuzzleCell[];
  renderCellMark?: () => ReactNode;
  pieceOverlays?: ReadonlyMap<number, ReactNode>;
  onTapPiece: (pieceIndex: number) => void;
  onDropPiece: (pieceIndex: number, position: PackingPuzzleCell) => void;
};

const noCells: readonly PackingPuzzleCell[] = [];

export function PackingPuzzleBoard({
  board,
  puzzleState,
  interactionDisabled,
  showsTray = true,
  markedCells = noCells,
  renderCellMark,
  pieceOverlays,
  onTapPiece,
  onDropPiece,
}: PackingPuzzleBoardProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  const area = useBoardArea(areaRef);
  const layout = useMemo(
    () => createBoardLayout(board, area, showsTray),
    [board, area, showsTray],
  );
  const { drag, getPieceHandlers } = usePackingPuzzleInput({
    areaRef,
    layout,
    interactionDisabled,
    onTapPiece,
    onDropPiece,
  });
  const { frame } = layout;

  return (
    <div
      ref={areaRef}
      role="group"
      aria-label={`${PACKING_PUZZLE_DISPLAY_NAME}盤面`}
      className="relative size-full touch-none select-none [-webkit-touch-callout:none]"
      style={packingPuzzleColorStyle}
    >
      <PackingPuzzleTin frame={board.frame} layout={layout} />
      {puzzleState.map(({ position }, pieceIndex) => {
        const shape = getPackingPuzzlePieceShape(
          board,
          puzzleState,
          pieceIndex,
        );
        const placement = getPiecePlacement(
          layout,
          shape,
          pieceIndex,
          position,
        );
        if (placement === null) {
          return null;
        }
        const dragged = drag?.pieceIndex === pieceIndex ? drag : null;
        return (
          <PackingPuzzlePieceButton
            // biome-ignore lint/suspicious/noArrayIndexKey: ピースは並びの番号そのもので識別する
            key={pieceIndex}
            pieceIndex={pieceIndex}
            shape={shape}
            position={position}
            placement={placement}
            slot={
              position === null && dragged === null
                ? (layout.traySlots[pieceIndex] ?? null)
                : null
            }
            draggedPoint={dragged?.point ?? null}
            frameCellPx={frame.cellPx}
            disabled={interactionDisabled}
            handlers={getPieceHandlers(pieceIndex, shape, placement)}
            overlay={pieceOverlays?.get(pieceIndex) ?? null}
          />
        );
      })}
      {renderCellMark !== undefined &&
        markedCells.map(({ row, column }) => (
          <span
            key={`${row},${column}`}
            aria-hidden="true"
            className="pointer-events-none absolute p-0.5"
            style={{
              left: frame.x + column * frame.cellPx,
              top: frame.y + row * frame.cellPx,
              width: frame.cellPx,
              height: frame.cellPx,
            }}
          >
            <span className="relative block size-full">{renderCellMark()}</span>
          </span>
        ))}
    </div>
  );
}
