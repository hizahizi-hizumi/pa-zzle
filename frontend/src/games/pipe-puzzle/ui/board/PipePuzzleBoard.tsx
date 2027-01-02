import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useRef,
  useState,
} from "react";

import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import { PIPE_PUZZLE_DISPLAY_NAME } from "@/games/pipe-puzzle/display-name";
import type { PipePuzzleOperation } from "@/games/pipe-puzzle/play/operation";
import {
  getPipePuzzleCellPosition,
  getPipePuzzleSourceCell,
  type PipePuzzleBoard as PipePuzzleBoardShape,
  type PipePuzzleBoardState,
} from "@/games/pipe-puzzle/puzzle/board";
import { listPipePuzzleWaterSteps } from "@/games/pipe-puzzle/puzzle/rules";
import { getPipePuzzleCellAccessibleName } from "@/games/pipe-puzzle/ui/board/cell-accessible-name";
import {
  findNextPipePuzzleCell,
  isPipePuzzleLockKey,
  pipePuzzleArrowKeys,
} from "@/games/pipe-puzzle/ui/board/keyboard-input";
import { PipePuzzleCell } from "@/games/pipe-puzzle/ui/board/PipePuzzleBoard/PipePuzzleCell";
import { PipePuzzleFigure } from "@/games/pipe-puzzle/ui/board/PipePuzzleFigure";
import { useCellPress } from "@/games/pipe-puzzle/ui/board/use-cell-press";
import { useSettledTurns } from "@/games/pipe-puzzle/ui/board/use-settled-turns";

type PipePuzzleBoardProps = {
  board: PipePuzzleBoardShape;
  boardState: PipePuzzleBoardState;
  interactionDisabled: boolean;
  operation?: PipePuzzleOperation | null;
  /** 全部に水が届いた姿を、手が止まるのを待たずに、最後のパイプが回り終わったら見せるか。 */
  solved?: boolean;
  /** 盤の上から指でページをスクロールできるようにするか。 */
  allowsScroll?: boolean;
  /** キーはマスの番号。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  /** チュートリアルで、`cellOverlays` の中で示したマスのほかを覆うか。 */
  spotlighting?: boolean;
  onPressCell: (cellIndex: number) => void;
  /** 長押し・右クリック・L キーで知らせる。渡さなければ、どれも受けない。 */
  onToggleLock?: (cellIndex: number) => void;
};

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

function listWateredCells(
  board: PipePuzzleBoardShape,
  turns: readonly number[],
): boolean[] {
  return listPipePuzzleWaterSteps(board, turns).map((step) => step !== null);
}

export function PipePuzzleBoard({
  board,
  boardState,
  interactionDisabled,
  operation = null,
  solved = false,
  allowsScroll = false,
  cellOverlays,
  spotlighting = false,
  onPressCell,
  onToggleLock,
}: PipePuzzleBoardProps) {
  const { columns, rows, pipes } = board;
  const { turns, locks } = boardState;
  const sourceCell = getPipePuzzleSourceCell(board);
  const wateredCells = listWateredCells(board, turns);
  const settledTurns = useSettledTurns(turns);
  const [focusableCellIndex, setFocusableCellIndex] = useState(0);
  const cellElementRefs = useRef(new Map<number, HTMLButtonElement>());
  const { getCellPressHandlers } = useCellPress({
    onPressCell,
    onSecondaryPressCell: onToggleLock,
  });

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
    if (isPipePuzzleLockKey(event.key)) {
      if (!event.repeat) {
        onToggleLock?.(focusableCellIndex);
      }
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
      <PipePuzzleFigure
        board={board}
        boardState={boardState}
        wateredCells={
          solved ? wateredCells : listWateredCells(board, settledTurns)
        }
        solved={solved}
        operation={operation}
      />
      {spotlighting && (
        // 盤面の外を向いた口は外枠の線の外側まではみ出すので、その先だけが濃いまま残らないよう、盤面より広く覆う。
        <span
          aria-hidden="true"
          {...{ [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" }}
          className="pointer-events-none absolute -inset-0.5"
        />
      )}
      {pipes.map(function renderCell(kind, cellIndex) {
        const position = getPipePuzzleCellPosition(board, cellIndex);
        return (
          <PipePuzzleCell
            key={`${position.row}:${position.column}`}
            cellIndex={cellIndex}
            accessibleName={getPipePuzzleCellAccessibleName(position, {
              kind,
              turn: turns[cellIndex] ?? 0,
              locked: locks[cellIndex] === true,
              watered: wateredCells[cellIndex] === true,
              source: cellIndex === sourceCell,
            })}
            disabled={interactionDisabled}
            focusable={cellIndex === focusableCellIndex}
            allowsScroll={allowsScroll}
            overlay={cellOverlays?.get(cellIndex)}
            pressHandlers={getCellPressHandlers(cellIndex)}
            onElementChange={handleCellElementChange}
            onFocus={setFocusableCellIndex}
          />
        );
      })}
    </div>
  );
}
