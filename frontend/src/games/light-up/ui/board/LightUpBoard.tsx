import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import { useTouchTap } from "@/components/touch-tap";
import { LIGHT_UP_DISPLAY_NAME } from "@/games/light-up/display-name";
import {
  getLightUpCellPosition,
  type LightUpPlacement,
} from "@/games/light-up/puzzle/board";
import type { LightUpCellView } from "@/games/light-up/session/session";
import { blueprintColorStyle } from "@/games/light-up/ui/blueprint-colors";
import { getLightUpBoardProportions } from "@/games/light-up/ui/board/board-proportions";
import {
  type CellSightBands,
  listSightBands,
} from "@/games/light-up/ui/board/camera-sight";
import {
  type LightUpArrowKeyMove,
  lightUpArrowKeys,
  lightUpPlacementKeys,
} from "@/games/light-up/ui/board/keyboard-input";
import {
  LightUpCell,
  type LightUpPreviousCell,
} from "@/games/light-up/ui/board/LightUpBoard/LightUpCell";
import { LightUpGridLines } from "@/games/light-up/ui/board/LightUpBoard/LightUpGridLines";
import { playChangeMotion } from "@/games/light-up/ui/board/play-change-motion";
import {
  advanceShownLightUpCells,
  type ShownLightUpCells,
} from "@/games/light-up/ui/board/shown-cells";
import type { PressButton } from "@/games/press-button";

type LightUpBoardProps = {
  size: number;
  cells: readonly LightUpCellView[];
  interactionDisabled: boolean;
  /** キーはマスの番号。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  /** チュートリアルの覆いを、盤面の範囲に掛ける。 */
  spotlightArea?: boolean;
  completed?: boolean;
  onPressCell: (cellIndex: number, button: PressButton) => void;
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

const noSights: CellSightBands = { horizontal: null, vertical: null };

export function LightUpBoard({
  size,
  cells,
  interactionDisabled,
  cellOverlays,
  spotlightArea = false,
  completed = false,
  onPressCell,
  onPlaceCell,
}: LightUpBoardProps) {
  const [focusableCellIndex, setFocusableCellIndex] = useState(0);
  const cellElementRefs = useRef(new Map<number, HTMLButtonElement>());
  const { getTapHandlers } = useTouchTap();
  const sights = listSightBands(size, cells);
  const proportions = getLightUpBoardProportions(size);
  const [shownCells, setShownCells] = useState<ShownLightUpCells>({
    cells,
    changeCount: 0,
    change: null,
  });
  const nextShownCells = advanceShownLightUpCells(shownCells, cells);
  if (nextShownCells !== shownCells) {
    setShownCells(nextShownCells);
  }
  const { change } = nextShownCells;
  const previousSights =
    change === null ? null : listSightBands(size, change.previousCells);

  function getPreviousCell(cellIndex: number): LightUpPreviousCell | null {
    const view = change?.previousCells[cellIndex];
    return change === null || view === undefined
      ? null
      : {
          id: change.id,
          view,
          sights: previousSights?.[cellIndex] ?? noSights,
        };
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: マスの物が替わるたびに1度だけ動かす。
  useLayoutEffect(() => {
    if (change === null) {
      return;
    }
    const animations = playChangeMotion(
      (cellIndex) => cellElementRefs.current.get(cellIndex),
      size,
      cells,
      change,
    );
    return () => {
      for (const animation of animations) {
        animation.cancel();
      }
    };
  }, [change]);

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

  const pressSecondary = useCallback(
    (cellIndex: number) => onPressCell(cellIndex, "secondary"),
    [onPressCell],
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
      data-completed={completed || undefined}
      className="relative grid size-full [container-type:inline-size]"
      style={
        {
          ...blueprintColorStyle,

          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          "--light-up-clue-size": `calc(100cqw / ${size} * ${proportions.clueRatio})`,
          "--light-up-camera-size": `${proportions.cameraRatio * 100}%`,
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
            sights={sights[cellIndex] ?? noSights}
            previous={getPreviousCell(cellIndex)}
            completed={completed}
            disabled={interactionDisabled}
            focusable={cellIndex === focusableCellIndex}
            overlay={cellOverlays?.get(cellIndex)}
            tapHandlers={getTapHandlers(() =>
              onPressCell(cellIndex, "primary"),
            )}
            onElementChange={handleCellElementChange}
            onSecondaryPress={pressSecondary}
            onFocus={setFocusableCellIndex}
          />
        );
      })}
      <LightUpGridLines size={size} cells={cells} completed={completed} />
      {spotlightArea && (
        <span
          aria-hidden="true"
          {...{ [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" }}
          // 盤の外枠の線は半分が盤面の外へ出るので、線の外側まで覆う。
          className="pointer-events-none absolute -inset-px"
        />
      )}
    </div>
  );
}
