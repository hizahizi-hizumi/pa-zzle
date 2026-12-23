import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import type { PackingPuzzleAction } from "@/games/packing-puzzle/play/operation";
import type {
  PackingPuzzleBoard,
  PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import { getPackingPuzzlePieceShape } from "@/games/packing-puzzle/puzzle/rules";
import type {
  PackingPuzzleCell,
  PackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";
import {
  type BoardLayout,
  type BoardRect,
  getCellPoint,
  getRectCenter,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { DestinationHint } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/TouchableExample/MoveHint/DestinationHint";

type MoveHintProps = {
  layout: BoardLayout;
  board: PackingPuzzleBoard;
  puzzleState: PackingPuzzleState;
  action: PackingPuzzleAction;
};

function getPieceRect(
  layout: BoardLayout,
  shape: PackingPuzzleShape,
  pieceIndex: number,
  position: PackingPuzzleCell | null,
): BoardRect | null {
  if (position === null) {
    const slot = layout.traySlots[pieceIndex];
    return slot === undefined
      ? null
      : { x: slot.x, y: slot.y, width: slot.size, height: slot.size };
  }
  return {
    ...getCellPoint(layout, position),
    width: shape.columnCount * layout.frame.cellPx,
    height: shape.rowCount * layout.frame.cellPx,
  };
}

/** 押すピースを枠で囲む。運ぶ手なら、置く先の形と、そこへ向かう矢印も添える。 */
export function MoveHint({
  layout,
  board,
  puzzleState,
  action,
}: MoveHintProps) {
  const { pieceIndex } = action;
  const position = puzzleState[pieceIndex]?.position ?? null;
  const shape = getPackingPuzzlePieceShape(board, puzzleState, pieceIndex);
  const from = getPieceRect(layout, shape, pieceIndex, position);
  if (from === null) {
    return null;
  }
  const to =
    action.type === "drop" && action.position !== null
      ? getPieceRect(layout, shape, pieceIndex, action.position)
      : null;
  return (
    <span
      data-move-hint={action.type}
      data-hinted-piece={pieceIndex}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10"
    >
      <span
        className="absolute"
        style={{
          left: from.x,
          top: from.y,
          width: from.width,
          height: from.height,
        }}
      >
        <HowToPlayPressHint
          frame={position === null ? "edge" : "outside"}
          outline="slightly-rounded"
          pointer={to === null ? "outside-corner" : "fingertip-on-center"}
          ground={position === null ? "dark" : "light"}
        />
      </span>
      {to === null ? null : (
        <DestinationHint
          from={getRectCenter(from)}
          to={to}
          shape={shape}
          cellPx={layout.frame.cellPx}
        />
      )}
    </span>
  );
}
