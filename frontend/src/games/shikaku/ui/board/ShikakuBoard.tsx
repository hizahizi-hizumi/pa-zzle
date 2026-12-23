import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";

import { SHIKAKU_DISPLAY_NAME } from "@/games/shikaku/display-name";
import {
  areSameShikakuRectangles,
  createShikakuRectangleBetweenCells,
  doShikakuRectanglesOverlap,
  getShikakuCellPosition,
  listShikakuRectangleCellIndices,
  type ShikakuBoard as ShikakuBoardState,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/wrapping";
import {
  CELL_UNIT,
  findTracedCellIndex,
  getTouchLockStyle,
} from "@/games/shikaku/ui/board/board-geometry";
import { listShikakuClearSteps } from "@/games/shikaku/ui/board/clear/clear-steps";
import {
  SHIKAKU_CANCEL_KEY,
  shikakuArrowKeys,
  shikakuRemoveKeys,
} from "@/games/shikaku/ui/board/keyboard-input";
import { ShikakuBlocks } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuBlocks";
import { ShikakuCell } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuCell";
import { ShikakuClues } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuClues";
import { ShikakuDraft } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuDraft";
import { ShikakuDraftFrame } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuDraftFrame";
import { ShikakuPiece } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuPiece";
import { ShikakuUnwrapping } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuUnwrapping";
import { chocolateColorStyle } from "@/games/shikaku/ui/chocolate-colors";
import { cn } from "@/lib/utils";

type ShikakuBoardProps = {
  board: ShikakuBoardState;
  rectangles: readonly ShikakuDrawnRectangle[];
  interactionDisabled: boolean;
  /** 箱に詰め終えた姿で描く。 */
  completed?: boolean;
  /** キーはマスの番号。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  /** 四角の引き方の1つを、引く前の枠で見せる。 */
  outlinedRectangle?: ShikakuRectangle | null;
  onDrawRectangle: (rectangle: ShikakuRectangle) => void;
  onRemoveRectangle: (cellIndex: number) => void;
  /** 指のスクロールを、このマスから始まるときだけ止める。渡さないときは盤面の全体で止める。 */
  touchLockCells?: readonly number[];
  /** 引く前の四角の、終わりのマスが変わった。 */
  onDraftResize?: (endCellIndex: number) => void;
  /** 四角を引き始めると、引くのをやめる手を渡す。引き終えるかやめると `null` を渡す。 */
  onDraftingChange?: (cancelDraft: (() => void) | null) => void;
};

type PointerDrag = {
  pointerId: number;
  startCellIndex: number;
  cellIndex: number;
  leftStartCell: boolean;
};

type Draft = {
  startCellIndex: number;
  endCellIndex: number;
  cellSide: number;
};

type WrappedRectangle = ShikakuDrawnRectangle & { wrapIndex: number };

function isWrapped(
  rectangle: ShikakuDrawnRectangle,
): rectangle is WrappedRectangle {
  return rectangle.wrapIndex !== null;
}

function getRectangleKey({ top, left, height, width }: ShikakuRectangle) {
  return `${top}:${left}:${height}:${width}`;
}

export function ShikakuBoard({
  board,
  rectangles,
  interactionDisabled,
  completed = false,
  cellOverlays,
  outlinedRectangle = null,
  touchLockCells,
  onDrawRectangle,
  onRemoveRectangle,
  onDraftResize,
  onDraftingChange,
}: ShikakuBoardProps) {
  const { rows, columns, clues } = board;
  const boardRef = useRef<HTMLDivElement>(null);
  const cellElementRefs = useRef(new Map<number, HTMLButtonElement>());
  const pointerDragRef = useRef<PointerDrag | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [focusableCellIndex, setFocusableCellIndex] = useState(0);
  const [initialRectangles] = useState(rectangles);
  const [shown, setShown] = useState({ board, rectangles });
  const [unwrapping, setUnwrapping] = useState<readonly WrappedRectangle[]>([]);

  if (shown.board !== board || shown.rectangles !== rectangles) {
    const removed = shown.rectangles
      .filter(isWrapped)
      .filter((rectangle) => !rectangles.includes(rectangle));
    setShown({ board, rectangles });
    setUnwrapping(
      shown.board === board
        ? [
            ...unwrapping.filter(
              (rectangle) =>
                !removed.some((other) =>
                  areSameShikakuRectangles(rectangle, other),
                ),
            ),
            ...removed,
          ]
        : [],
    );
  }

  const boardArea = { top: 0, left: 0, height: rows, width: columns };
  const draftRectangle =
    draft &&
    createShikakuRectangleBetweenCells(
      board,
      draft.startCellIndex,
      draft.endCellIndex,
    );
  const draftCoversSeveralCells =
    draft !== null && draft.startCellIndex !== draft.endCellIndex;
  const { steps: clearSteps } = listShikakuClearSteps(rectangles);
  const rectangleByCellIndex = new Map(
    rectangles.flatMap((rectangle) =>
      listShikakuRectangleCellIndices(board, rectangle).map(
        (cellIndex) => [cellIndex, rectangle] as const,
      ),
    ),
  );

  const drafting = draft !== null;
  const reportDrafting = useEffectEvent((active: boolean) => {
    onDraftingChange?.(
      active
        ? () => {
            pointerDragRef.current = null;
            setDraft(null);
          }
        : null,
    );
  });
  useEffect(() => {
    if (!drafting) {
      return;
    }
    reportDrafting(true);
    return () => reportDrafting(false);
  }, [drafting]);

  function getCellSide(): number {
    return (boardRef.current?.getBoundingClientRect().width ?? 0) / columns;
  }

  function resizeDraft(startCellIndex: number, endCellIndex: number): void {
    setDraft({ startCellIndex, endCellIndex, cellSide: getCellSide() });
    onDraftResize?.(endCellIndex);
  }

  function finishDraft(startCellIndex: number, endCellIndex: number): void {
    setDraft(null);
    if (startCellIndex !== endCellIndex) {
      onDrawRectangle(
        createShikakuRectangleBetweenCells(board, startCellIndex, endCellIndex),
      );
    }
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    const isMainButton = event.pointerType !== "mouse" || event.button === 0;
    if (
      interactionDisabled ||
      !event.isPrimary ||
      !isMainButton ||
      pointerDragRef.current
    ) {
      return;
    }
    // 押したマスのボタンへフォーカスを移さず、文字の選択も始めない。
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const cellIndex = findTracedCellIndex(
      board,
      event.currentTarget.getBoundingClientRect(),
      event,
      null,
    );
    pointerDragRef.current = {
      pointerId: event.pointerId,
      startCellIndex: cellIndex,
      cellIndex,
      leftStartCell: false,
    };
    setDraft({
      startCellIndex: cellIndex,
      endCellIndex: cellIndex,
      cellSide: getCellSide(),
    });
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    const drag = pointerDragRef.current;
    if (drag?.pointerId !== event.pointerId) {
      return;
    }
    const cellIndex = findTracedCellIndex(
      board,
      event.currentTarget.getBoundingClientRect(),
      event,
      drag.cellIndex,
    );
    if (cellIndex === drag.cellIndex) {
      return;
    }
    pointerDragRef.current = { ...drag, cellIndex, leftStartCell: true };
    resizeDraft(drag.startCellIndex, cellIndex);
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>): void {
    const drag = pointerDragRef.current;
    if (drag?.pointerId !== event.pointerId) {
      return;
    }
    pointerDragRef.current = null;
    finishDraft(drag.startCellIndex, drag.cellIndex);
    if (!drag.leftStartCell) {
      onRemoveRectangle(drag.startCellIndex);
    }
  }

  function handlePointerCancel(event: ReactPointerEvent<HTMLDivElement>): void {
    if (pointerDragRef.current?.pointerId === event.pointerId) {
      pointerDragRef.current = null;
      setDraft(null);
    }
  }

  function moveFocus(rowOffset: number, columnOffset: number): void {
    const { row, column } = getShikakuCellPosition(board, focusableCellIndex);
    const nextRow = Math.min(rows - 1, Math.max(0, row + rowOffset));
    const nextColumn = Math.min(
      columns - 1,
      Math.max(0, column + columnOffset),
    );
    const nextCellIndex = nextRow * columns + nextColumn;
    if (nextCellIndex === focusableCellIndex) {
      return;
    }
    setFocusableCellIndex(nextCellIndex);
    cellElementRefs.current.get(nextCellIndex)?.focus();
    if (draft) {
      resizeDraft(draft.startCellIndex, nextCellIndex);
    }
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    if (
      interactionDisabled ||
      pointerDragRef.current ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }
    const move = shikakuArrowKeys.find(({ key }) => key === event.key);
    if (move) {
      event.preventDefault();
      moveFocus(move.rowOffset, move.columnOffset);
    } else if (event.key === SHIKAKU_CANCEL_KEY && draft) {
      event.preventDefault();
      setDraft(null);
    } else if (shikakuRemoveKeys.some((key) => key === event.key)) {
      event.preventDefault();
      setDraft(null);
      onRemoveRectangle(focusableCellIndex);
    }
  }

  function handleCellPress(cellIndex: number): void {
    if (draft) {
      finishDraft(draft.startCellIndex, cellIndex);
      return;
    }
    setDraft({
      startCellIndex: cellIndex,
      endCellIndex: cellIndex,
      cellSide: getCellSide(),
    });
  }

  const handleCellElementChange = useCallback(
    (cellIndex: number, element: HTMLButtonElement | null) => {
      if (element) {
        cellElementRefs.current.set(cellIndex, element);
      } else {
        cellElementRefs.current.delete(cellIndex);
      }
    },
    [],
  );

  return (
    <div
      ref={boardRef}
      role="group"
      aria-label={`${SHIKAKU_DISPLAY_NAME}盤面 ${rows}行${columns}列`}
      data-completed={completed || undefined}
      className={cn(
        "relative isolate size-full select-none [-webkit-touch-callout:none]",
        touchLockCells === undefined ? "touch-none" : "touch-pan-y",
      )}
      style={chocolateColorStyle}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handlePointerCancel}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={handleKeyDown}
    >
      {/* 縁に置いた指も、いちばん近い端のマスとして受ける。 */}
      <span
        aria-hidden="true"
        className="absolute -inset-2.5 bg-(--chocolate-liner-paper)"
      />
      <svg
        aria-hidden="true"
        className="absolute inset-0 block size-full"
        viewBox={`0 0 ${columns * CELL_UNIT} ${rows * CELL_UNIT}`}
        preserveAspectRatio="none"
      >
        <rect
          width={columns * CELL_UNIT}
          height={rows * CELL_UNIT}
          className="fill-(--chocolate-tray)"
        />
        <ShikakuBlocks
          cells={clues.map((_, cellIndex) =>
            getShikakuCellPosition(board, cellIndex),
          )}
          tone="chocolate"
        />
        <ShikakuClues board={board} area={boardArea} ground="chocolate" />
      </svg>
      {unwrapping.map((rectangle) => (
        <ShikakuUnwrapping
          key={getRectangleKey(rectangle)}
          board={board}
          rectangle={rectangle}
          onFinished={() =>
            setUnwrapping((current) =>
              current.filter((other) => other !== rectangle),
            )
          }
        />
      ))}
      {rectangles.map((rectangle, index) => (
        <ShikakuPiece
          key={getRectangleKey(rectangle)}
          board={board}
          rectangle={rectangle}
          entering={!initialRectangles.includes(rectangle)}
          faded={
            draftRectangle !== null &&
            draftCoversSeveralCells &&
            doShikakuRectanglesOverlap(rectangle, draftRectangle)
          }
          clearStep={clearSteps[index] ?? null}
        />
      ))}
      <div
        className="absolute inset-0 grid"
        style={{
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        }}
      >
        {clues.map((clue, cellIndex) => {
          const position = getShikakuCellPosition(board, cellIndex);
          return (
            <ShikakuCell
              key={`${position.row}:${position.column}`}
              cellIndex={cellIndex}
              position={position}
              clue={clue}
              rectangle={rectangleByCellIndex.get(cellIndex) ?? null}
              disabled={interactionDisabled}
              focusable={cellIndex === focusableCellIndex}
              overlay={cellOverlays?.get(cellIndex)}
              onElementChange={handleCellElementChange}
              onPress={handleCellPress}
              onFocus={setFocusableCellIndex}
            />
          );
        })}
      </div>
      {touchLockCells?.map((cellIndex) => (
        <span
          key={cellIndex}
          aria-hidden="true"
          data-touch-lock-cell={cellIndex}
          className="absolute -translate-1/2 cursor-crosshair touch-none"
          style={getTouchLockStyle(board, cellIndex)}
        />
      ))}
      {completed && (
        <span
          aria-hidden="true"
          data-clear-part="box"
          className="pointer-events-none absolute -inset-2.5 border-10 border-t-(--chocolate-box-top) border-r-(--chocolate-box-right) border-b-(--chocolate-box-bottom) border-l-(--chocolate-box-left) inset-ring-2 inset-ring-(--chocolate-box-lining)"
        />
      )}
      {outlinedRectangle && !draft && (
        <ShikakuDraftFrame board={board} rectangle={outlinedRectangle} />
      )}
      {draft && draftRectangle && (
        <ShikakuDraft
          board={board}
          rectangle={draftRectangle}
          endCellIndex={draft.endCellIndex}
          cellSide={draft.cellSide}
        />
      )}
    </div>
  );
}
