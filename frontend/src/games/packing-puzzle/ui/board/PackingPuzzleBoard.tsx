import { type ReactNode, useMemo, useRef, useState } from "react";

import { PACKING_PUZZLE_DISPLAY_NAME } from "@/games/packing-puzzle/display-name";
import type { PackingPuzzleOperation } from "@/games/packing-puzzle/play/operation";
import type {
  PackingPuzzleBoard as Board,
  PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import {
  canPlacePackingPuzzlePiece,
  getPackingPuzzlePieceShape,
  isPackingPuzzlePieceHalfOverFrame,
  listPackingPuzzleBlockedCells,
  listPackingPuzzleCoveredCells,
} from "@/games/packing-puzzle/puzzle/rules";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import {
  type BoardLayout,
  createBoardLayout,
  getPiecePlacement,
  listTrayOrder,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { PackingPuzzleBlockedCells } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleBlockedCells";
import { PackingPuzzleFrameFloor } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleFrameFloor";
import { PackingPuzzleLandingShadow } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleLandingShadow";
import { PackingPuzzleMergedFace } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleMergedFace";
import { PackingPuzzlePieceButton } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzlePieceButton";
import { PackingPuzzleTrace } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleTrace";
import { useTurnHint } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/use-turn-hint";
import { useBoardArea } from "@/games/packing-puzzle/ui/board/use-board-area";
import { usePackingPuzzleInput } from "@/games/packing-puzzle/ui/board/use-packing-puzzle-input";
import { usePackingPuzzleKeyboard } from "@/games/packing-puzzle/ui/board/use-packing-puzzle-keyboard";
import { cn } from "@/lib/utils";
import "@/games/packing-puzzle/ui/board/packing-puzzle-board.css";

type PackingPuzzleBoardProps = {
  board: Board;
  puzzleState: PackingPuzzleState;
  /** 直前の操作。置けない所で離した操作なら、つかえたマスを示す。 */
  operation?: PackingPuzzleOperation | null;
  interactionDisabled: boolean;
  /** ピースが回ることを、手が止まったときの動きで伝える。 */
  hintsTurning?: boolean;
  /** ピースの上に重ねて描く物。 */
  renderOverlay?: (layout: BoardLayout) => ReactNode;
  /** 送る画面の中に並べて使う。指の送りはピースの上でだけ止め、キーは盤面にフォーカスがあるときだけ受ける。 */
  embedded?: boolean;
  /** ピースをつかんでいる間、離すのをやめて元へ戻す操作を知らせる。離したら `null` を知らせる。 */
  onHoldingChange?: (cancelHolding: (() => void) | null) => void;
  /** ピースの境目も手元の跡も無い、1枚になった姿で描く。 */
  completed?: boolean;
  onTapPiece: (pieceIndex: number) => void;
  /** `position` が `null` なら、手元で離した。 */
  onDropPiece: (pieceIndex: number, position: PackingPuzzleCell | null) => void;
};

export function PackingPuzzleBoard({
  board,
  puzzleState,
  operation = null,
  interactionDisabled,
  hintsTurning = false,
  renderOverlay,
  embedded = false,
  onHoldingChange,
  completed = false,
  onTapPiece,
  onDropPiece,
}: PackingPuzzleBoardProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  // 開き直したプレイが読み戻した知らせでは、つかえたマスをもう一度示さない。
  const [restoredOperationId] = useState(operation?.id ?? null);
  const area = useBoardArea(areaRef);
  const layout = useMemo(() => createBoardLayout(board, area), [board, area]);
  const shapes = useMemo(
    () =>
      puzzleState.map((_, pieceIndex) =>
        getPackingPuzzlePieceShape(board, puzzleState, pieceIndex),
      ),
    [board, puzzleState],
  );
  const coveredCells = useMemo(
    () =>
      puzzleState.flatMap(({ position }, pieceIndex) =>
        position === null
          ? []
          : listPackingPuzzleCoveredCells(shapes[pieceIndex]!, position),
      ),
    [puzzleState, shapes],
  );
  const trayOrder = useMemo(() => listTrayOrder(board.pieces), [board]);

  function canPlace(pieceIndex: number, cell: PackingPuzzleCell): boolean {
    return canPlacePackingPuzzlePiece(board, puzzleState, pieceIndex, cell);
  }

  function isAimedAtFrame(
    pieceIndex: number,
    cell: PackingPuzzleCell,
  ): boolean {
    return isPackingPuzzlePieceHalfOverFrame(
      board,
      puzzleState,
      pieceIndex,
      cell,
    );
  }

  function changeHolding(holding: boolean) {
    onHoldingChange?.(
      holding
        ? () => {
            cancelCarry();
            releaseHeldPiece();
          }
        : null,
    );
  }

  const {
    carried: draggedPiece,
    pressedPieceIndex,
    cancelCarry,
    getPieceHandlers,
  } = usePackingPuzzleInput({
    areaRef,
    layout,
    interactionDisabled,
    canPlace,
    isAimedAtFrame,
    onTapPiece,
    onDropPiece,
    onHoldingChange: changeHolding,
  });
  const { heldPiece, releaseHeldPiece } = usePackingPuzzleKeyboard({
    areaRef,
    board,
    puzzleState,
    layout,
    interactionDisabled,
    acceptsPageKeys: !embedded,
    canPlace,
    onTapPiece,
    onDropPiece,
    onCancelPointer: cancelCarry,
    onHoldingChange: changeHolding,
  });
  const carried = draggedPiece ?? heldPiece;

  const nudgedPieceIndex = useTurnHint({
    board,
    puzzleState,
    enabled: hintsTurning,
    touching: pressedPieceIndex !== null || carried !== null,
  });

  return (
    <div
      ref={areaRef}
      role="group"
      aria-label={`${PACKING_PUZZLE_DISPLAY_NAME}盤面`}
      className={cn(
        "relative size-full select-none [-webkit-touch-callout:none]",
        !embedded && "touch-none",
      )}
    >
      <PackingPuzzleFrameFloor
        frame={board.frame}
        layout={layout}
        coveredCells={coveredCells}
      />
      {carried !== null && carried.landing !== null && (
        <PackingPuzzleLandingShadow
          layout={layout}
          shape={shapes[carried.pieceIndex]!}
          landing={carried.landing}
        />
      )}
      {operation?.type === "rejected" &&
        operation.id !== restoredOperationId && (
          <PackingPuzzleBlockedCells
            key={`blocked-${operation.id}`}
            layout={layout}
            cells={listPackingPuzzleBlockedCells(
              board,
              puzzleState,
              operation.pieceIndex,
              operation.position,
            )}
          />
        )}
      {layout.tray !== null && (
        <div
          data-clear="vanish"
          className={completed ? "opacity-0" : undefined}
        >
          {trayOrder.map((pieceIndex) => {
            const awayFromTray =
              puzzleState[pieceIndex]!.position !== null ||
              carried?.pieceIndex === pieceIndex;
            const shape = shapes[pieceIndex]!;
            const placement = getPiecePlacement(
              layout,
              shape,
              pieceIndex,
              null,
            );
            return (
              awayFromTray &&
              placement !== null && (
                <PackingPuzzleTrace
                  key={pieceIndex}
                  shape={shape}
                  placement={placement}
                />
              )
            );
          })}
        </div>
      )}
      {completed && (
        <PackingPuzzleMergedFace frame={board.frame} layout={layout} />
      )}
      {/* 問題のピースの並びは答えを左上から読んだ順なので、Tab の順と読み上げの番号には手元の並びを使う。 */}
      {trayOrder.map((pieceIndex, trayIndex) => {
        const { position } = puzzleState[pieceIndex]!;
        const shape = shapes[pieceIndex]!;
        const placement = getPiecePlacement(
          layout,
          shape,
          pieceIndex,
          position,
        );
        if (placement === null) {
          return null;
        }
        const carriedPoint =
          carried?.pieceIndex === pieceIndex ? carried.point : null;
        return (
          <PackingPuzzlePieceButton
            key={pieceIndex}
            pieceIndex={pieceIndex}
            trayIndex={trayIndex}
            shape={shape}
            position={position}
            placement={placement}
            slot={
              position === null && carriedPoint === null
                ? (layout.traySlots[pieceIndex] ?? null)
                : null
            }
            carriedPoint={carriedPoint}
            frameCellPx={layout.frame.cellPx}
            pressed={pressedPieceIndex === pieceIndex}
            nudged={nudgedPieceIndex === pieceIndex}
            disabled={interactionDisabled}
            handlers={getPieceHandlers(pieceIndex, shape, position, placement)}
          />
        );
      })}
      {renderOverlay?.(layout)}
    </div>
  );
}
