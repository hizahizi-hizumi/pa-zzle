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
  getCellPoint,
  getPiecePlacement,
  listTrayOrder,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { PackingPuzzleBlockedCells } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleBlockedCells";
import { PackingPuzzleCrumbs } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleCrumbs";
import { PackingPuzzleLandingShadow } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleLandingShadow";
import { PackingPuzzleLid } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleLid";
import { PackingPuzzleNest } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleNest";
import { PackingPuzzlePieceButton } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzlePieceButton";
import { PackingPuzzleRoundCookies } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleRoundCookies";
import { PackingPuzzleSheet } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleSheet";
import { PackingPuzzleTin } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleTin";
import { PackingPuzzleTrace } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleTrace";
import {
  PLACE_MS,
  PRESS_IN_MS,
} from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/place-timing";
import { useTurnHint } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/use-turn-hint";
import { useBoardArea } from "@/games/packing-puzzle/ui/board/use-board-area";
import { usePackingPuzzleInput } from "@/games/packing-puzzle/ui/board/use-packing-puzzle-input";
import { usePackingPuzzleKeyboard } from "@/games/packing-puzzle/ui/board/use-packing-puzzle-keyboard";
import {
  type CookieDough,
  cookieDoughs,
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

/** 置く動きのうち、このところまで進んだら、着く先の影を見せる。 */
const NEST_APPEAR_RATIO = 0.8;
/** 押し合ってふくらむ波が、1マス進むのに掛かる時間。 */
const PACKED_WAVE_MS_PER_CELL = 22;

function getDough(trayIndex: number): CookieDough {
  return cookieDoughs[trayIndex % cookieDoughs.length]!;
}

/** 置いてあるピースのマス。`exceptIndices` のピースは除く。 */
function listPackedCells(
  puzzleState: PackingPuzzleState,
  shapes: readonly PackingPuzzleShape[],
  exceptIndices: readonly (number | null)[],
): PackingPuzzleCell[] {
  return puzzleState.flatMap(({ position }, pieceIndex) =>
    position === null || exceptIndices.includes(pieceIndex)
      ? []
      : listPackingPuzzleCoveredCells(shapes[pieceIndex]!, position),
  );
}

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

const noCells: readonly PackingPuzzleCell[] = [];

export function PackingPuzzleBoard({
  board,
  puzzleState,
  operation = null,
  interactionDisabled,
  lid = "open",
  hintsTurning = false,
  markedCells = noCells,
  renderCellMark,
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
    lastPlacedIndex === null ||
    lastPlacedPosition === null ||
    operation === null
      ? null
      : {
          operationId: operation.id,
          shape: shapes[lastPlacedIndex]!,
          position: lastPlacedPosition,
          placement: getPiecePlacement(
            layout,
            shapes[lastPlacedIndex]!,
            lastPlacedIndex,
            lastPlacedPosition,
          )!,
          dough: getDough(trayOrder.indexOf(lastPlacedIndex)),
        };
  // 全部詰まったら、最後のクッキーから外へ、押し合うように順にふくらむ。
  const packed =
    placedPiece !== null &&
    puzzleState.every(({ position }) => position !== null);

  const carriedIndex = carried?.pieceIndex ?? null;
  const packedCells = useMemo(
    () => listPackedCells(puzzleState, shapes, [carriedIndex]),
    [puzzleState, shapes, carriedIndex],
  );
  const packedCellsBeforePlacing = useMemo(
    () => listPackedCells(puzzleState, shapes, [carriedIndex, lastPlacedIndex]),
    [puzzleState, shapes, carriedIndex, lastPlacedIndex],
  );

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
      {trayOrder.map((pieceIndex) => {
        const shape = shapes[pieceIndex]!;
        const placement = getPiecePlacement(layout, shape, pieceIndex, null);
        return (
          placement !== null && (
            <PackingPuzzleTrace
              key={pieceIndex}
              shape={shape}
              x={placement.x}
              y={placement.y}
              cellPx={placement.cellPx}
              shown={
                puzzleState[pieceIndex]!.position !== null ||
                carried?.pieceIndex === pieceIndex
              }
            />
          )
        );
      })}
      <PackingPuzzleTin frame={board.frame} layout={layout} />
      <PackingPuzzleNest
        frame={board.frame}
        layout={layout}
        packedCells={packedCellsBeforePlacing}
      />
      {placedPiece !== null && (
        // 並ぶ部品と `key` が重なると、替わった後も前の影が画面に残る。
        // 置いた所の影は、クッキーがほとんど覆ってから見せる。着いた後では、1コマだけ紙の白が覗く。
        <PackingPuzzleNest
          key={`nest-${placedPiece.operationId}`}
          frame={board.frame}
          layout={layout}
          packedCells={packedCells}
          delayMs={placeDurationMs * NEST_APPEAR_RATIO}
        />
      )}
      <PackingPuzzleRoundCookies frame={board.frame} layout={layout} />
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
            dough={getDough(trayIndex)}
            packedDelayMs={
              // 最後のクッキーは、押し込まれる動きだけにする。
              packed && position !== null && pieceIndex !== lastPlacedIndex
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
      {placedPiece !== null && (
        <PackingPuzzleCrumbs
          key={`crumbs-${placedPiece.operationId}`}
          shape={placedPiece.shape}
          placement={placedPiece.placement}
          dough={placedPiece.dough}
          delayMs={placeDurationMs}
        />
      )}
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
        />
      )}
    </div>
  );
}
