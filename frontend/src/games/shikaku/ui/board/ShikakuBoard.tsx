import {
  type CSSProperties,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useRef,
  useState,
} from "react";

import { SHIKAKU_DISPLAY_NAME } from "@/games/shikaku/display-name";
import {
  createShikakuRectangleBetweenCells,
  getShikakuCellPosition,
  getShikakuRectangleArea,
  listShikakuRectangleCellIndices,
  type ShikakuBoard as ShikakuBoardState,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import type { ShikakuRectangleView } from "@/games/shikaku/session/session";
import {
  findNearestCellIndex,
  getRectangleBoxStyle,
} from "@/games/shikaku/ui/board/board-geometry";
import {
  ShikakuCell,
  type ShikakuCellCover,
} from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuCell";
import { ShikakuDraft } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuDraft";
import { ShikakuRectanglePiece } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuRectanglePiece";
import { chocolateColorStyle } from "@/games/shikaku/ui/chocolate-colors";

type ShikakuBoardProps = {
  board: ShikakuBoardState;
  rectangles: readonly ShikakuRectangleView[];
  interactionDisabled: boolean;
  /** キーはマスの番号。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  onDrawRectangle: (rectangle: ShikakuRectangle) => void;
  onRemoveRectangle: (cellIndex: number) => void;
};

type Drag = {
  pointerId: number;
  startCellIndex: number;
  cellIndex: number;
  leftStartCell: boolean;
};

function listCellCovers(
  board: ShikakuBoardState,
  rectangles: readonly ShikakuRectangleView[],
): Map<number, ShikakuCellCover> {
  return new Map(
    rectangles.flatMap(({ rectangle, fitting }) =>
      listShikakuRectangleCellIndices(board, rectangle).map(
        (cellIndex) => [cellIndex, fitting ? "fitting" : "violating"] as const,
      ),
    ),
  );
}

export function ShikakuBoard({
  board,
  rectangles,
  interactionDisabled,
  cellOverlays,
  onDrawRectangle,
  onRemoveRectangle,
}: ShikakuBoardProps) {
  const { rows, columns, clues } = board;
  const dragRef = useRef<Drag | null>(null);
  const [draft, setDraft] = useState<ShikakuRectangle | null>(null);
  const covers = listCellCovers(board, rectangles);

  function findCellIndex(event: ReactPointerEvent<HTMLElement>): number {
    return findNearestCellIndex(
      board,
      event.currentTarget.getBoundingClientRect(),
      event,
    );
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    const isMainButton = event.pointerType !== "mouse" || event.button === 0;
    if (
      interactionDisabled ||
      !event.isPrimary ||
      !isMainButton ||
      dragRef.current
    ) {
      return;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const cellIndex = findCellIndex(event);
    dragRef.current = {
      pointerId: event.pointerId,
      startCellIndex: cellIndex,
      cellIndex,
      leftStartCell: false,
    };
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    const drag = dragRef.current;
    if (drag?.pointerId !== event.pointerId) {
      return;
    }
    const cellIndex = findCellIndex(event);
    if (cellIndex === drag.cellIndex) {
      return;
    }
    dragRef.current = { ...drag, cellIndex, leftStartCell: true };
    setDraft(
      createShikakuRectangleBetweenCells(board, drag.startCellIndex, cellIndex),
    );
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>): void {
    const drag = dragRef.current;
    if (drag?.pointerId !== event.pointerId) {
      return;
    }
    endDrag();
    if (drag.cellIndex !== drag.startCellIndex) {
      onDrawRectangle(
        createShikakuRectangleBetweenCells(
          board,
          drag.startCellIndex,
          drag.cellIndex,
        ),
      );
    } else if (!drag.leftStartCell) {
      onRemoveRectangle(drag.startCellIndex);
    }
  }

  function handlePointerCancel(event: ReactPointerEvent<HTMLDivElement>): void {
    if (dragRef.current?.pointerId === event.pointerId) {
      endDrag();
    }
  }

  function endDrag(): void {
    dragRef.current = null;
    setDraft(null);
  }

  return (
    <div
      role="group"
      aria-label={`${SHIKAKU_DISPLAY_NAME}盤面 ${rows}行${columns}列`}
      className="relative isolate size-full touch-none select-none bg-(--chocolate-block) [-webkit-touch-callout:none] [container-type:inline-size]"
      style={
        {
          ...chocolateColorStyle,
          "--shikaku-cell-size": `calc(100cqw / ${columns})`,
        } as CSSProperties
      }
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handlePointerCancel}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(to_right,var(--chocolate-groove)_1px,transparent_1px),linear-gradient(to_bottom,var(--chocolate-groove)_1px,transparent_1px)]"
        style={{ backgroundSize: `${100 / columns}cqw ${100 / columns}cqw` }}
      />
      {rectangles.map((view) => {
        const { top, left } = view.rectangle;
        return (
          <ShikakuRectanglePiece
            key={`${top}:${left}`}
            view={view}
            boxStyle={getRectangleBoxStyle(board, view.rectangle)}
          />
        );
      })}
      <div
        className="relative grid size-full"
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
              position={position}
              clue={clue}
              cover={covers.get(cellIndex) ?? "uncovered"}
              overlay={cellOverlays?.get(cellIndex)}
            />
          );
        })}
      </div>
      {draft && (
        <ShikakuDraft
          cellCount={getShikakuRectangleArea(draft)}
          boxStyle={getRectangleBoxStyle(board, draft)}
        />
      )}
    </div>
  );
}
