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
import type {
  PackingPuzzleCell,
  PackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";
import {
  type BoardLayout,
  createBoardLayout,
  getPiecePlacement,
  listTrayOrder,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { PackingPuzzleBlockedCells } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleBlockedCells";
import { PackingPuzzleFrameFloor } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleFrameFloor";
import { PackingPuzzleLandingShadow } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleLandingShadow";
import { PackingPuzzlePieceButton } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzlePieceButton";
import { PackingPuzzleTrace } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleTrace";
import {
  PLACE_MS,
  PRESS_IN_MS,
} from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/place-timing";
import { useTurnHint } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/use-turn-hint";
import { useBoardArea } from "@/games/packing-puzzle/ui/board/use-board-area";
import { usePackingPuzzleInput } from "@/games/packing-puzzle/ui/board/use-packing-puzzle-input";
import { usePackingPuzzleKeyboard } from "@/games/packing-puzzle/ui/board/use-packing-puzzle-keyboard";
import { cn } from "@/lib/utils";
import "@/games/packing-puzzle/ui/board/packing-puzzle-board.css";

type PackingPuzzleBoardProps = {
  board: Board;
  puzzleState: PackingPuzzleState;
  /** 直前の操作。盤面はこれに合わせて、回る・揺れるなどの反応を返す。 */
  operation?: PackingPuzzleOperation | null;
  interactionDisabled: boolean;
  /** ピースが回ることを、問題を開いたときの動きで伝える。 */
  hintsTurning?: boolean;
  /** ピースの上に重ねて描く物。 */
  renderOverlay?: (layout: BoardLayout) => ReactNode;
  /** 送る画面の中に並べて使う。指の送りはピースの上でだけ止め、キーは盤面にフォーカスがあるときだけ受ける。 */
  embedded?: boolean;
  /** ピースをつかんでいる間、離すのをやめて元へ戻す操作を知らせる。離したら `null` を知らせる。 */
  onHoldingChange?: (cancelHolding: (() => void) | null) => void;
  /** 離したピースが置く所へ収まる動きの長さ。 */
  placeDurationMs?: number;
  onTapPiece: (pieceIndex: number) => void;
  /** `position` が `null` なら、手元で離した。 */
  onDropPiece: (pieceIndex: number, position: PackingPuzzleCell | null) => void;
};

/** 詰まったピースを照らす光が、1マス進むのに掛かる時間。 */
const PACKED_WAVE_MS_PER_CELL = 40;

type PlacedShape = { shape: PackingPuzzleShape; position: PackingPuzzleCell };

/** 2つのピースの、外接する四角の中心の間の距離。1マスを 1 とする。 */
function getCenterDistance(first: PlacedShape, second: PlacedShape): number {
  return Math.hypot(
    first.position.row +
      first.shape.rowCount / 2 -
      (second.position.row + second.shape.rowCount / 2),
    first.position.column +
      first.shape.columnCount / 2 -
      (second.position.column + second.shape.columnCount / 2),
  );
}

export function PackingPuzzleBoard({
  board,
  puzzleState,
  operation = null,
  interactionDisabled,
  hintsTurning = false,
  renderOverlay,
  embedded = false,
  onHoldingChange,
  placeDurationMs = PLACE_MS,
  onTapPiece,
  onDropPiece,
}: PackingPuzzleBoardProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  // 開き直したプレイが読み戻した知らせには、もう一度反応を返さない。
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

  const getTurnHint = useTurnHint({
    board,
    puzzleState,
    enabled: hintsTurning,
    touching: pressedPieceIndex !== null || carried !== null,
  });

  const lastPlacedIndex =
    operation?.type === "placed" && operation.id !== restoredOperationId
      ? operation.pieceIndex
      : null;
  const lastPlacedPosition =
    lastPlacedIndex === null ? null : puzzleState[lastPlacedIndex]!.position;
  const placedPiece =
    lastPlacedIndex === null || lastPlacedPosition === null
      ? null
      : { shape: shapes[lastPlacedIndex]!, position: lastPlacedPosition };
  // 全部詰まったら、最後のピースから外へ順に白く照らし、ピースの分かれ方を見せる。
  const packed = puzzleState.every(({ position }) => position !== null);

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
      {layout.tray !== null &&
        trayOrder.map((pieceIndex) => {
          const shape = shapes[pieceIndex]!;
          const placement = getPiecePlacement(layout, shape, pieceIndex, null);
          return (
            placement !== null && (
              <PackingPuzzleTrace
                key={pieceIndex}
                shape={shape}
                placement={placement}
                shown={
                  puzzleState[pieceIndex]!.position !== null ||
                  carried?.pieceIndex === pieceIndex
                }
              />
            )
          );
        })}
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
            packed={packed}
            packedDelayMs={
              packed && placedPiece !== null && position !== null
                ? placeDurationMs +
                  PRESS_IN_MS / 2 +
                  getCenterDistance(placedPiece, { shape, position }) *
                    PACKED_WAVE_MS_PER_CELL
                : null
            }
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
            turnHint={getTurnHint(pieceIndex)}
            operation={operation}
            disabled={interactionDisabled}
            handlers={getPieceHandlers(pieceIndex, shape, position, placement)}
            placeDurationMs={placeDurationMs}
          />
        );
      })}
      {renderOverlay?.(layout)}
    </div>
  );
}
