import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";

import { useTouchTap } from "@/components/touch-tap";
import { TENTS_DISPLAY_NAME } from "@/games/tents/display-name";
import {
  getTentsCellPosition,
  type TentsPlacement,
} from "@/games/tents/puzzle/board";
import type { TentsCycleDirection } from "@/games/tents/puzzle/transitions";
import type { TentsBoardView } from "@/games/tents/session/session";
import {
  getTentsBoardSpan,
  getTentsGridTemplate,
} from "@/games/tents/ui/board/board-geometry";
import { listTentsClearSteps } from "@/games/tents/ui/board/clear/clear-steps";
import {
  type TentsArrowKeyMove,
  tentsArrowKeys,
  tentsPlacementKeys,
} from "@/games/tents/ui/board/keyboard-input";
import { TentsCell } from "@/games/tents/ui/board/TentsBoard/TentsCell";
import { TentsLineNumber } from "@/games/tents/ui/board/TentsBoard/TentsLineNumber";
import { TentsPairLines } from "@/games/tents/ui/board/TentsBoard/TentsPairLines";
import { campColorStyle } from "@/games/tents/ui/camp-colors";

type TentsBoardProps = {
  board: TentsBoardView;
  interactionDisabled: boolean;
  completed?: boolean;
  /** キーはマスの番号。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  onCycleCell: (cellIndex: number, direction: TentsCycleDirection) => void;
  onPlaceCell: (cellIndex: number, placement: TentsPlacement) => void;
};

const placementByInputKey: ReadonlyMap<string, TentsPlacement> = new Map(
  tentsPlacementKeys.map(({ key, placement }) => [key, placement]),
);

const offsetByArrowKey: ReadonlyMap<string, TentsArrowKeyMove> = new Map(
  tentsArrowKeys.map((move) => [move.key, move]),
);

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

export function TentsBoard({
  board,
  interactionDisabled,
  completed = false,
  cellOverlays,
  onCycleCell,
  onPlaceCell,
}: TentsBoardProps) {
  const { size, cells, rows, columns } = board;
  const [focusableCellIndex, setFocusableCellIndex] = useState(0);
  const cellElementRefs = useRef(new Map<number, HTMLButtonElement>());
  const { getTapHandlers } = useTouchTap();
  const clearSteps = useMemo(
    () => (completed ? listTentsClearSteps(board) : []),
    [completed, board],
  );
  const clearStepByTent = new Map(
    clearSteps.map(({ tentIndex, step }) => [tentIndex, step]),
  );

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

  const cycleBackward = useCallback(
    (cellIndex: number) => onCycleCell(cellIndex, "backward"),
    [onCycleCell],
  );

  function moveFocus({ rowOffset, columnOffset }: TentsArrowKeyMove): void {
    const { row, column } = getTentsCellPosition(size, focusableCellIndex);
    const nextRow = Math.min(size - 1, Math.max(0, row + rowOffset));
    const nextColumn = Math.min(size - 1, Math.max(0, column + columnOffset));
    const nextCellIndex = nextRow * size + nextColumn;
    setFocusableCellIndex(nextCellIndex);
    cellElementRefs.current.get(nextCellIndex)?.focus();
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    if (interactionDisabled || hasModifierKey(event)) {
      return;
    }

    const move = offsetByArrowKey.get(event.key);
    if (move) {
      event.preventDefault();
      moveFocus(move);
      return;
    }

    const placement = placementByInputKey.get(event.key);
    if (placement !== undefined) {
      event.preventDefault();
      onPlaceCell(focusableCellIndex, placement);
    }
  }

  const lineNumbers = [
    ...columns.map((view, line) => ({ axis: "column", line, view }) as const),
    ...rows.map((view, line) => ({ axis: "row", line, view }) as const),
  ];
  const gridTemplate = getTentsGridTemplate(size);
  return (
    <div className="size-full [container-type:inline-size]">
      <div
        role="group"
        aria-label={`${TENTS_DISPLAY_NAME}盤面`}
        data-completed={completed || undefined}
        className="relative grid size-full"
        style={
          {
            ...campColorStyle,
            gridTemplateColumns: gridTemplate,
            gridTemplateRows: gridTemplate,
            "--tents-cell-size": `calc(100cqw / ${getTentsBoardSpan(size)})`,
          } as CSSProperties
        }
        onKeyDown={handleKeyDown}
      >
        {lineNumbers.map(({ axis, line, view }) => (
          <TentsLineNumber
            key={`${axis}:${line}`}
            axis={axis}
            line={line}
            view={view}
            completed={completed}
          />
        ))}
        {cells.map(function renderCell(view, cellIndex) {
          const { row, column } = getTentsCellPosition(size, cellIndex);
          return (
            <TentsCell
              key={`${row}:${column}`}
              row={row}
              column={column}
              cellIndex={cellIndex}
              view={view}
              tentClearStep={clearStepByTent.get(cellIndex) ?? null}
              disabled={interactionDisabled}
              focusable={cellIndex === focusableCellIndex}
              overlay={cellOverlays?.get(cellIndex)}
              tapHandlers={getTapHandlers(() =>
                onCycleCell(cellIndex, "forward"),
              )}
              onElementChange={handleCellElementChange}
              onCycleBackward={cycleBackward}
              onFocus={setFocusableCellIndex}
            />
          );
        })}
        <span
          aria-hidden="true"
          className="pointer-events-none relative border-2 border-(--camp-frame)"
          style={{ gridRow: "2 / -1", gridColumn: "2 / -1" }}
        />
        {completed && <TentsPairLines size={size} steps={clearSteps} />}
      </div>
    </div>
  );
}
