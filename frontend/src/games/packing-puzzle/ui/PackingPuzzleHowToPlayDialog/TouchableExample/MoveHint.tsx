import type { CSSProperties } from "react";

import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import type { PackingPuzzleAction } from "@/games/packing-puzzle/play/operation";
import type {
  PackingPuzzleBoard,
  PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import { getPackingPuzzlePieceShape } from "@/games/packing-puzzle/puzzle/rules";
import {
  type BoardLayout,
  getPieceCoreRect,
  getPiecePlacement,
  getRectCenter,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { DestinationHint } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/TouchableExample/MoveHint/DestinationHint";
import { cn } from "@/lib/utils";

type MoveHintProps = {
  layout: BoardLayout;
  board: PackingPuzzleBoard;
  puzzleState: PackingPuzzleState;
  action: PackingPuzzleAction;
  /** ピースが動いた後に出すか。着くのを待ってから出す。 */
  settling: boolean;
};

/** 押すか運ぶピースを指で示す。運ぶ手なら、置く先の形と、そこへ向かう矢印も添える。 */
export function MoveHint({
  layout,
  board,
  puzzleState,
  action,
  settling,
}: MoveHintProps) {
  const { pieceIndex } = action;
  const position = puzzleState[pieceIndex]?.position ?? null;
  const shape = getPackingPuzzlePieceShape(board, puzzleState, pieceIndex);
  const placement = getPiecePlacement(layout, shape, pieceIndex, position);
  if (placement === null) {
    return null;
  }
  const pressed = getPieceCoreRect(placement, shape);
  const destination =
    action.type === "drop" && action.position !== null
      ? getPiecePlacement(layout, shape, pieceIndex, action.position)
      : null;
  return (
    <span
      // 手が進んだときも、前の手がかりを使い回さずに出し直す。
      key={`${action.type} ${position?.row},${position?.column}`}
      data-move-hint={action.type}
      data-hinted-piece={pieceIndex}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 z-10",
        settling &&
          "animate-in fill-mode-backwards fade-in-0 delay-300 duration-(--duration-fast)",
      )}
    >
      {destination === null ? null : (
        <DestinationHint
          from={getRectCenter(pressed)}
          to={destination}
          shape={shape}
        />
      )}
      <span
        className="absolute"
        style={
          {
            left: pressed.x,
            top: pressed.y,
            width: pressed.width,
            height: pressed.height,
            "--how-to-play-unit": `${layout.frame.cellPx}px`,
          } as CSSProperties
        }
      >
        <HowToPlayPressHint
          frame="edge"
          outline="slightly-rounded"
          pointer="fingertip-on-center"
          ground="light"
        />
      </span>
    </span>
  );
}
