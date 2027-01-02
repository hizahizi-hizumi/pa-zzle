import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useRef,
  useState,
} from "react";

import { playPartStyles } from "@/components/play-part-styles";
import { useOverlappingTouchTap } from "@/components/touch-tap";
import { PIPE_PUZZLE_DISPLAY_NAME } from "@/games/pipe-puzzle/display-name";
import {
  getPipePuzzleCellPosition,
  getPipePuzzleSourceCell,
  type PipePuzzleBoard as PipePuzzleBoardShape,
  type PipePuzzleBoardState,
} from "@/games/pipe-puzzle/puzzle/board";
import { listPipePuzzleWaterSteps } from "@/games/pipe-puzzle/puzzle/rules";
import {
  findNextPipePuzzleCell,
  pipePuzzleArrowKeys,
} from "@/games/pipe-puzzle/ui/board/keyboard-input";
import { PipePuzzleCell } from "@/games/pipe-puzzle/ui/board/PipePuzzleBoard/PipePuzzleCell";
import { cn } from "@/lib/utils";

type PipePuzzleBoardProps = {
  board: PipePuzzleBoardShape;
  boardState: PipePuzzleBoardState;
  interactionDisabled: boolean;
  /** キーはマスの番号。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  onPressCell: (cellIndex: number) => void;
};

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

/** 外枠を除いた区切りの線。マスの一辺を1とする。 */
function createGridPath({ columns, rows }: PipePuzzleBoardShape): string {
  const columnLines = Array.from(
    { length: columns - 1 },
    (_, index) => `M${index + 1} 0v${rows}`,
  );
  const rowLines = Array.from(
    { length: rows - 1 },
    (_, index) => `M0 ${index + 1}h${columns}`,
  );
  return [...columnLines, ...rowLines].join("");
}

export function PipePuzzleBoard({
  board,
  boardState,
  interactionDisabled,
  cellOverlays,
  onPressCell,
}: PipePuzzleBoardProps) {
  const { columns, rows, pipes } = board;
  const sourceCell = getPipePuzzleSourceCell(board);
  const waterSteps = listPipePuzzleWaterSteps(board, boardState.turns);
  const [focusableCellIndex, setFocusableCellIndex] = useState(0);
  const cellElementRefs = useRef(new Map<number, HTMLButtonElement>());
  const { getTapHandlers } = useOverlappingTouchTap();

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
    if (interactionDisabled || hasModifierKey(event)) {
      return;
    }
    // 押し続けた Enter は click を繰り返し起こし、同じパイプを回し続ける。
    if (event.key === "Enter" && event.repeat) {
      event.preventDefault();
      return;
    }
    const move = pipePuzzleArrowKeys.find(({ key }) => key === event.key);
    if (move === undefined) {
      return;
    }
    event.preventDefault();
    const nextCellIndex = findNextPipePuzzleCell(
      board,
      focusableCellIndex,
      move,
    );
    setFocusableCellIndex(nextCellIndex);
    cellElementRefs.current.get(nextCellIndex)?.focus();
  }

  return (
    <div
      role="group"
      aria-label={`${PIPE_PUZZLE_DISPLAY_NAME}盤面`}
      className="relative grid w-full"
      style={{
        aspectRatio: `${columns} / ${rows}`,
        gridTemplate: `repeat(${rows}, minmax(0, 1fr)) / repeat(${columns}, minmax(0, 1fr))`,
      }}
      onKeyDown={handleKeyDown}
    >
      <svg
        viewBox={`0 0 ${columns} ${rows}`}
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 size-full",
          playPartStyles.boardEdge,
        )}
      >
        <path d={createGridPath(board)} className={playPartStyles.rule} />
      </svg>
      {pipes.map(function renderCell(kind, cellIndex) {
        const position = getPipePuzzleCellPosition(board, cellIndex);
        return (
          <PipePuzzleCell
            key={`${position.row}:${position.column}`}
            cellIndex={cellIndex}
            position={position}
            view={{
              kind,
              turn: boardState.turns[cellIndex] ?? 0,
              locked: boardState.locks[cellIndex] === true,
              watered: waterSteps[cellIndex] !== null,
              source: cellIndex === sourceCell,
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
  );
}
