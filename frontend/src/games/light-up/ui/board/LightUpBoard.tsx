import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useRef,
  useState,
} from "react";

import { useTouchTap } from "@/components/touch-tap";
import { LIGHT_UP_DISPLAY_NAME } from "@/games/light-up/display-name";
import {
  getLightUpCellPosition,
  type LightUpPlacement,
} from "@/games/light-up/puzzle/board";
import type { LightUpCycleDirection } from "@/games/light-up/puzzle/transitions";
import type { LightUpCellView } from "@/games/light-up/session/session";
import {
  type LightUpArrowKeyMove,
  lightUpArrowKeys,
  lightUpPlacementKeys,
} from "@/games/light-up/ui/board/keyboard-input";
import { LightUpCell } from "@/games/light-up/ui/board/LightUpBoard/LightUpCell";
import { gallerySceneColorClassName } from "@/games/light-up/ui/gallery-scene-colors";
import { cn } from "@/lib/utils";

type LightUpBoardProps = {
  size: number;
  cells: readonly LightUpCellView[];
  interactionDisabled: boolean;
  onCycleCell: (cellIndex: number, direction: LightUpCycleDirection) => void;
  onPlaceCell: (cellIndex: number, placement: LightUpPlacement) => void;
};

const placementByInputKey: ReadonlyMap<string, LightUpPlacement> = new Map(
  lightUpPlacementKeys.map(({ key, placement }) => [key, placement]),
);

const offsetByArrowKey: ReadonlyMap<string, LightUpArrowKeyMove> = new Map(
  lightUpArrowKeys.map((move) => [move.key, move]),
);

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

/** 完成演出で電球がともる順番。上の行から、行の中では左から。 */
function listClearSteps(cells: readonly LightUpCellView[]): (number | null)[] {
  let step = 0;
  return cells.map((view) => (view.placement === "bulb" ? step++ : null));
}

/**
 * 夜の展示室の見取り図。白いマスは床、黒いマスは光をさえぎる柱で、電球の光が届いた床だけが明るくなる。
 * マスの間は目地の細い線で区切る。
 */
export function LightUpBoard({
  size,
  cells,
  interactionDisabled,
  onCycleCell,
  onPlaceCell,
}: LightUpBoardProps) {
  const [focusableCellIndex, setFocusableCellIndex] = useState(0);
  const cellElementRefs = useRef(new Map<number, HTMLButtonElement>());
  const { getTapHandlers } = useTouchTap();
  const clearSteps = listClearSteps(cells);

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

  function moveFocus(
    cellIndex: number,
    rowOffset: number,
    columnOffset: number,
  ): void {
    const { row, column } = getLightUpCellPosition(size, cellIndex);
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

    const offset = offsetByArrowKey.get(event.key);
    if (offset) {
      event.preventDefault();
      moveFocus(focusableCellIndex, offset.rowOffset, offset.columnOffset);
      return;
    }

    if (!placementByInputKey.has(event.key)) {
      return;
    }
    event.preventDefault();
    onPlaceCell(focusableCellIndex, placementByInputKey.get(event.key) ?? null);
  }

  return (
    <div
      role="group"
      aria-label={`${LIGHT_UP_DISPLAY_NAME}盤面`}
      className={cn(
        "grid size-full gap-px border-2 border-(--gallery-frame) bg-(--gallery-frame) [container-type:inline-size]",
        gallerySceneColorClassName,
      )}
      style={
        {
          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          "--light-up-cell-size": `calc(100cqw / ${size})`,
        } as CSSProperties
      }
      onKeyDown={handleKeyDown}
    >
      {cells.map(function renderCell(view, cellIndex) {
        const { row, column } = getLightUpCellPosition(size, cellIndex);
        return (
          <LightUpCell
            key={`${row}:${column}`}
            row={row}
            column={column}
            cellIndex={cellIndex}
            view={view}
            clearStep={clearSteps[cellIndex] ?? null}
            disabled={interactionDisabled}
            focusable={cellIndex === focusableCellIndex}
            tapHandlers={getTapHandlers(() =>
              onCycleCell(cellIndex, "forward"),
            )}
            onElementChange={handleCellElementChange}
            onCycleBackward={cycleBackward}
            onFocus={setFocusableCellIndex}
          />
        );
      })}
    </div>
  );
}
