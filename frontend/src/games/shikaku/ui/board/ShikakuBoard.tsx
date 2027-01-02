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

import { playPartStyles } from "@/components/play-part-styles";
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
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/transitions";
import {
  CELL_UNIT,
  findTracedCellIndex,
  getOpenSeamPath,
  getTouchLockStyle,
} from "@/games/shikaku/ui/board/board-geometry";
import { listShikakuClearDelaysMs } from "@/games/shikaku/ui/board/clear/clear-steps";
import {
  SHIKAKU_CANCEL_KEY,
  shikakuArrowKeys,
  shikakuRemoveKeys,
} from "@/games/shikaku/ui/board/keyboard-input";
import { ShikakuCell } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuCell";
import { ShikakuClues } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuClues";
import { ShikakuDraftFrame } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuDraftFrame";
import { ShikakuDraftTag } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuDraftTag";
import { ShikakuErasing } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuErasing";
import { ShikakuPiece } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuPiece";
import { cn } from "@/lib/utils";

type ShikakuBoardProps = {
  board: ShikakuBoardState;
  rectangles: readonly ShikakuDrawnRectangle[];
  interactionDisabled: boolean;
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
  const [erasing, setErasing] = useState<readonly ShikakuDrawnRectangle[]>([]);

  if (shown.board !== board || shown.rectangles !== rectangles) {
    const removed = shown.rectangles.filter(
      (rectangle) => !rectangles.includes(rectangle),
    );
    setShown({ board, rectangles });
    setErasing(
      shown.board === board
        ? [
            ...erasing.filter(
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
  const framedRectangle = draftRectangle ?? outlinedRectangle;
  const clearDelaysMs = listShikakuClearDelaysMs(rectangles);
  const rectangleByCellIndex = new Map(
    rectangles.flatMap((rectangle) =>
      listShikakuRectangleCellIndices(board, rectangle).map(
        (cellIndex) => [cellIndex, rectangle] as const,
      ),
    ),
  );

  const violatingCells = new Set(
    Array.from(rectangleByCellIndex).flatMap(([cellIndex, { isFitting }]) =>
      isFitting ? [] : [cellIndex],
    ),
  );

  const reportUnmount = useEffectEvent(() => {
    if (draft) {
      onDraftingChange?.(null);
    }
  });
  // 引いている途中で盤面が外れると、終わりを知らせるハンドラが来ない。
  useEffect(() => () => reportUnmount(), []);

  function getCellSide(): number {
    return (boardRef.current?.getBoundingClientRect().width ?? 0) / columns;
  }

  function beginDraft(cellIndex: number): void {
    setDraft({
      startCellIndex: cellIndex,
      endCellIndex: cellIndex,
      cellSide: getCellSide(),
    });
    onDraftingChange?.(endDraft);
  }

  function endDraft(): void {
    pointerDragRef.current = null;
    setDraft(null);
    onDraftingChange?.(null);
  }

  function resizeDraft(startCellIndex: number, endCellIndex: number): void {
    setDraft({ startCellIndex, endCellIndex, cellSide: getCellSide() });
    onDraftResize?.(endCellIndex);
  }

  function finishDraft(startCellIndex: number, endCellIndex: number): void {
    endDraft();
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
    // 指では、押したマスのボタンへフォーカスを移さず、文字の選択も始めない。マウスでは、引いた後に矢印キーで続けられるよう、フォーカスを移す。
    if (event.pointerType !== "mouse") {
      event.preventDefault();
    }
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
    beginDraft(cellIndex);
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
    finishDraft(drag.startCellIndex, drag.cellIndex);
    if (!drag.leftStartCell) {
      onRemoveRectangle(drag.startCellIndex);
    }
  }

  function handlePointerCancel(event: ReactPointerEvent<HTMLDivElement>): void {
    if (pointerDragRef.current?.pointerId === event.pointerId) {
      endDraft();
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
      endDraft();
    } else if (shikakuRemoveKeys.some((key) => key === event.key)) {
      event.preventDefault();
      if (draft) {
        endDraft();
      }
      onRemoveRectangle(focusableCellIndex);
    }
  }

  function handleCellPress(cellIndex: number): void {
    if (draft) {
      finishDraft(draft.startCellIndex, cellIndex);
      return;
    }
    beginDraft(cellIndex);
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
      className={cn(
        "relative isolate size-full select-none [-webkit-touch-callout:none]",
        touchLockCells === undefined ? "touch-none" : "touch-pan-y",
      )}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handlePointerCancel}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={handleKeyDown}
    >
      {/* 縁に置いた指も、いちばん近い端のマスとして受ける。 */}
      <span aria-hidden="true" className="absolute -inset-2.5" />
      <div
        className={cn(
          "absolute inset-0 isolate overflow-hidden",
          playPartStyles.boardEdge,
          // 完成した盤面は四角で埋まり、四角の端が盤の縁になる。最後の四角が引き終わるまでは枠を残す。
          completed &&
            "outline-transparent transition-[outline-color] delay-[220ms] duration-0",
        )}
      >
        <svg
          aria-hidden="true"
          className="absolute inset-0 block size-full"
          viewBox={`0 0 ${columns * CELL_UNIT} ${rows * CELL_UNIT}`}
          preserveAspectRatio="none"
        >
          <path
            className={playPartStyles.rule}
            d={getOpenSeamPath(board, rectangleByCellIndex)}
          />
          <ShikakuClues
            board={board}
            area={boardArea}
            ground="open"
            violatingCells={violatingCells}
          />
        </svg>
        {erasing.map((rectangle) => (
          <ShikakuErasing
            key={getRectangleKey(rectangle)}
            board={board}
            rectangle={rectangle}
            onFinished={() =>
              setErasing((current) =>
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
            clearDelayMs={completed ? (clearDelaysMs[index] ?? null) : null}
          />
        ))}
        {framedRectangle && (
          <ShikakuDraftFrame board={board} rectangle={framedRectangle} />
        )}
      </div>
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
      {/* 始めのマスだけの間は離しても何も引かないので、札を出さない。 */}
      {draft && draftRectangle && draftCoversSeveralCells && (
        <ShikakuDraftTag
          board={board}
          rectangle={draftRectangle}
          endCellIndex={draft.endCellIndex}
          cellSide={draft.cellSide}
        />
      )}
    </div>
  );
}
