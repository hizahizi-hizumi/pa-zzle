import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  getTutorialSpotlightAreaColorStyle,
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
} from "@/components/TutorialSpotlight";
import { useTouchTap } from "@/components/touch-tap";
import { NUMBER_SNAKE_DISPLAY_NAME } from "@/games/number-snake/display-name";
import {
  getNumberSnakeCellPosition,
  isNumberSnakeGivenCell,
  type NumberSnakeBoard as NumberSnakeBoardState,
  type NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import {
  listNumberSnakeLinks,
  listNumberSnakeSeparatedCells,
} from "@/games/number-snake/puzzle/rules";
import { numberSnakeArrowKeys } from "@/games/number-snake/ui/board/keyboard-input";
import { NumberSnakeCell } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeCell";
import { NumberSnakeCord } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeCord";
import {
  numberSnakeTone,
  numberSnakeToneStyle,
} from "@/games/number-snake/ui/number-snake-tone";

type NumberSnakeBoardProps = {
  board: NumberSnakeBoardState;
  numbers: NumberSnakeNumbers;
  interactionDisabled: boolean;
  /** キーはマスの番号。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  /** チュートリアルの覆いを、盤面の範囲に掛ける。 */
  spotlightArea?: boolean;
  onPressCell: (cellIndex: number) => void;
};

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

export function NumberSnakeBoard({
  board,
  numbers,
  interactionDisabled,
  cellOverlays,
  spotlightArea = false,
  onPressCell,
}: NumberSnakeBoardProps) {
  const { size } = board;
  const [focusableCellIndex, setFocusableCellIndex] = useState(0);
  const cellElementRefs = useRef(new Map<number, HTMLButtonElement>());
  const { getTapHandlers } = useTouchTap();
  const links = useMemo(
    () => listNumberSnakeLinks(size, numbers),
    [size, numbers],
  );
  const separatedCells = listNumberSnakeSeparatedCells(links);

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

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    const move = numberSnakeArrowKeys.find(({ key }) => key === event.key);
    if (interactionDisabled || !move || hasModifierKey(event)) {
      return;
    }
    event.preventDefault();
    const { row, column } = getNumberSnakeCellPosition(
      size,
      focusableCellIndex,
    );
    const nextRow = Math.min(size - 1, Math.max(0, row + move.rowOffset));
    const nextColumn = Math.min(
      size - 1,
      Math.max(0, column + move.columnOffset),
    );
    const nextCellIndex = nextRow * size + nextColumn;
    setFocusableCellIndex(nextCellIndex);
    cellElementRefs.current.get(nextCellIndex)?.focus();
  }

  return (
    <div
      role="group"
      aria-label={`${NUMBER_SNAKE_DISPLAY_NAME}盤面`}
      {...(spotlightArea && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
      className="relative size-full rounded-[5%] bg-(--bead-tray) [container-type:inline-size]"
      style={
        {
          ...numberSnakeToneStyle,
          ...getTutorialSpotlightAreaColorStyle(numberSnakeTone.tray),
          "--number-snake-cell-size": `calc(100cqw / ${size})`,
        } as CSSProperties
      }
      onKeyDown={handleKeyDown}
    >
      <NumberSnakeCord size={size} links={links} />
      <div
        className="relative grid size-full"
        style={{
          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
        }}
      >
        {numbers.map((number, cellIndex) => {
          const { row, column } = getNumberSnakeCellPosition(size, cellIndex);
          return (
            <NumberSnakeCell
              key={`${row}:${column}`}
              row={row}
              column={column}
              cellIndex={cellIndex}
              view={{
                number,
                given: isNumberSnakeGivenCell(board, cellIndex),
                separated: separatedCells.has(cellIndex),
              }}
              disabled={interactionDisabled}
              focusable={cellIndex === focusableCellIndex}
              overlay={cellOverlays?.get(cellIndex)}
              tapHandlers={getTapHandlers(() => onPressCell(cellIndex))}
              onElementChange={handleCellElementChange}
              onFocus={setFocusableCellIndex}
            />
          );
        })}
      </div>
    </div>
  );
}
