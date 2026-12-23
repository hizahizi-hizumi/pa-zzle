import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import { PACKING_PUZZLE_DISPLAY_NAME } from "@/games/packing-puzzle/display-name";
import type { PackingPuzzleOperation } from "@/games/packing-puzzle/play/operation";
import type {
  PackingPuzzleBoard as Board,
  PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import {
  canPlacePackingPuzzlePiece,
  findPackingPuzzleObstacle,
  getPackingPuzzlePieceShape,
  listPackingPuzzleBlockedCells,
} from "@/games/packing-puzzle/puzzle/rules";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import {
  type BoardLayout,
  createBoardLayout,
  getCellPoint,
  getPiecePlacement,
  listTrayOrder,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { PackingPuzzleBlockedCells } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleBlockedCells";
import { PackingPuzzleLandingShadow } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleLandingShadow";
import { PackingPuzzleLid } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleLid";
import { PackingPuzzlePieceButton } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzlePieceButton";
import { PackingPuzzleSheet } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleSheet";
import { PackingPuzzleTin } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleTin";
import { useTurnHint } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/use-turn-hint";
import { useBoardArea } from "@/games/packing-puzzle/ui/board/use-board-area";
import { usePackingPuzzleInput } from "@/games/packing-puzzle/ui/board/use-packing-puzzle-input";
import { usePackingPuzzleKeyboard } from "@/games/packing-puzzle/ui/board/use-packing-puzzle-keyboard";
import {
  cookieIcings,
  packingPuzzleColorStyle,
} from "@/games/packing-puzzle/ui/packing-puzzle-colors";
import { cn } from "@/lib/utils";
import "@/games/packing-puzzle/ui/board/packing-puzzle-board.css";

export type PackingPuzzleLidState = "open" | "closing" | "closed";

type PackingPuzzleBoardProps = {
  board: Board;
  puzzleState: PackingPuzzleState;
  /** 直前の操作。盤面はこれに合わせて、回る・揺れるなどの反応を返す。 */
  operation?: PackingPuzzleOperation | null;
  interactionDisabled: boolean;
  lid?: PackingPuzzleLidState;
  /** ピースが回ることを、問題を開いたときの動きで伝える。 */
  hintsTurning?: boolean;
  /** `false` なら枠と置いたピースだけを描き、手元のピースは描かない。 */
  showsTray?: boolean;
  /** 枠の中で見せる所（チュートリアルの置き先など）。 */
  markedCells?: readonly PackingPuzzleCell[];
  renderCellMark?: () => ReactNode;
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

const noCells: readonly PackingPuzzleCell[] = [];

export function PackingPuzzleBoard({
  board,
  puzzleState,
  operation = null,
  interactionDisabled,
  lid = "open",
  hintsTurning = false,
  showsTray = true,
  markedCells = noCells,
  renderCellMark,
  renderOverlay,
  embedded = false,
  onHoldingChange,
  placeDurationMs,
  onTapPiece,
  onDropPiece,
}: PackingPuzzleBoardProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  // 開き直したプレイが読み戻した知らせには、もう一度反応を返さない。
  const [restoredOperationId] = useState(operation?.id ?? null);
  const area = useBoardArea(areaRef);
  const layout = useMemo(
    () => createBoardLayout(board, area, showsTray),
    [board, area, showsTray],
  );
  const shapes = useMemo(
    () =>
      puzzleState.map((_, pieceIndex) =>
        getPackingPuzzlePieceShape(board, puzzleState, pieceIndex),
      ),
    [board, puzzleState],
  );
  const trayOrder = useMemo(() => listTrayOrder(board.pieces), [board]);

  function canPlace(pieceIndex: number, cell: PackingPuzzleCell): boolean {
    return canPlacePackingPuzzlePiece(board, puzzleState, pieceIndex, cell);
  }

  function isOverlapping(pieceIndex: number, cell: PackingPuzzleCell): boolean {
    const obstacle = findPackingPuzzleObstacle(
      board,
      puzzleState,
      pieceIndex,
      cell,
    );
    return obstacle !== null && obstacle !== "outside";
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
    isOverlapping,
    onTapPiece,
    onDropPiece,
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
  });
  const carried = draggedPiece ?? heldPiece;
  const holding = carried !== null;

  useEffect(() => {
    onHoldingChange?.(
      holding
        ? () => {
            cancelCarry();
            releaseHeldPiece();
          }
        : null,
    );
  }, [onHoldingChange, holding, cancelCarry, releaseHeldPiece]);

  const getTurnHint = useTurnHint({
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
      style={packingPuzzleColorStyle}
    >
      {layout.tray !== null && <PackingPuzzleSheet tray={layout.tray} />}
      <PackingPuzzleTin frame={board.frame} layout={layout} />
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
            key={operation.id}
            layout={layout}
            cells={listPackingPuzzleBlockedCells(
              board,
              puzzleState,
              operation.pieceIndex,
              operation.position,
            )}
          />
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
            icing={cookieIcings[trayIndex % cookieIcings.length]!}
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
      {renderCellMark !== undefined &&
        markedCells.map((cell) => {
          const { x, y } = getCellPoint(layout, cell);
          return (
            <span
              key={`${cell.row},${cell.column}`}
              aria-hidden="true"
              className="pointer-events-none absolute p-0.5"
              style={{
                left: x,
                top: y,
                width: layout.frame.cellPx,
                height: layout.frame.cellPx,
              }}
            >
              <span className="relative block size-full">
                {renderCellMark()}
              </span>
            </span>
          );
        })}
      {renderOverlay?.(layout)}
      {lid !== "open" && (
        <PackingPuzzleLid
          frame={board.frame}
          layout={layout}
          closing={lid === "closing"}
          descent={embedded ? "low" : "high"}
        />
      )}
    </div>
  );
}
