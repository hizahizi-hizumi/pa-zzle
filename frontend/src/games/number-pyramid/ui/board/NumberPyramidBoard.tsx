import {
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
} from "react";

import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import { NUMBER_PYRAMID_DISPLAY_NAME } from "@/games/number-pyramid/display-name";
import {
  getNumberPyramidCellPosition,
  listNumberPyramidCellPositions,
  type NumberPyramidBoard as NumberPyramidBoardState,
} from "@/games/number-pyramid/puzzle/board";
import {
  listNumberPyramidViolatingCells,
  type NumberPyramidViolations,
} from "@/games/number-pyramid/puzzle/rules";
import {
  getNumberPyramidMemo,
  type NumberPyramidMemo,
} from "@/games/number-pyramid/puzzle/state";
import {
  getNumberPyramidCellCalmColors,
  type NumberPyramidNumberSource,
  numberPyramidTone,
} from "@/games/number-pyramid/ui/board/cell-tone";
import { NumberPyramidCell } from "@/games/number-pyramid/ui/board/NumberPyramidBoard/NumberPyramidCell";
import { animateNumberPyramidSumFill } from "@/games/number-pyramid/ui/board/sum-fill-animation";

type NumberPyramidBoardProps = {
  clues: NumberPyramidBoardState;
  /** 足し算で埋まった数も入れた盤面。 */
  board: NumberPyramidBoardState;
  memos: readonly NumberPyramidMemo[];
  sumCellIndices: readonly number[];
  selectedCellIndex: number | null;
  violations: NumberPyramidViolations;
  interactionDisabled: boolean;
  /** 盤面を覆い、`renderCellOverlay` で抜いたマスだけを浮かび上がらせるか。 */
  spotlighting?: boolean;
  renderCellOverlay?: (cellIndex: number) => ReactNode;
  onSelectCell: (cellIndex: number) => void;
};

export function NumberPyramidBoard({
  clues,
  board,
  memos,
  sumCellIndices,
  selectedCellIndex,
  violations,
  interactionDisabled,
  spotlighting = false,
  renderCellOverlay,
  onSelectCell,
}: NumberPyramidBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const { baseSize } = board;
  const violatingCells = listNumberPyramidViolatingCells(violations);
  const positionedCells = listNumberPyramidCellPositions(baseSize).map(
    (position, cellIndex) => ({ position, cellIndex }),
  );
  // 読み上げの順を、見た目どおり上の段からにする。
  const cellsFromTop = [...positionedCells].sort(
    (left, right) => right.position.row - left.position.row,
  );
  // マスの間は矢印キーで移るので、Tab の止まり先は1つにする。
  const tabStopCellIndex = selectedCellIndex ?? clues.cells.indexOf(null);

  function getSource(cellIndex: number): NumberPyramidNumberSource {
    if (clues.cells[cellIndex] !== null) {
      return "clue";
    }
    return sumCellIndices.includes(cellIndex) ? "sum" : "entered";
  }

  const shownRef = useRef({ cells: board.cells, violatingCells });
  useLayoutEffect(() => {
    const before = shownRef.current;
    shownRef.current = { cells: board.cells, violatingCells };
    if (boardRef.current === null || before.cells === board.cells) {
      return;
    }
    function locate(cellIndex: number) {
      const { row } = getNumberPyramidCellPosition(baseSize, cellIndex);
      return { cellIndex, row };
    }
    animateNumberPyramidSumFill(
      boardRef.current,
      sumCellIndices
        .filter(
          (cellIndex) => board.cells[cellIndex] !== before.cells[cellIndex],
        )
        .map(locate),
      [...violatingCells]
        .filter((cellIndex) => !before.violatingCells.has(cellIndex))
        .map((cellIndex) => ({
          ...locate(cellIndex),
          calmColors: getNumberPyramidCellCalmColors(
            getSource(cellIndex),
            cellIndex === selectedCellIndex,
          ),
        })),
    );
  });

  return (
    <div className="w-full [container-type:inline-size]">
      <div
        ref={boardRef}
        role="group"
        aria-label={`${NUMBER_PYRAMID_DISPLAY_NAME}盤面`}
        {...(spotlighting && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
        className="grid aspect-square touch-manipulation select-none [-webkit-touch-callout:none]"
        style={
          {
            "--number-pyramid-cell": `calc(100cqw / ${baseSize})`,
            "--number-pyramid-sum": numberPyramidTone.sum,
            "--number-pyramid-memo-on-selected":
              numberPyramidTone.memoOnSelected,
            "--number-pyramid-wrong-on-selected":
              numberPyramidTone.wrongOnSelected,
            // 上のマスは下の2マスの境目に載るので、マスの半分を1列とする。
            gridTemplateColumns: `repeat(${baseSize * 2}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${baseSize}, minmax(0, 1fr))`,
          } as CSSProperties
        }
      >
        {cellsFromTop.map(({ position, cellIndex }) => (
          <NumberPyramidCell
            key={cellIndex}
            cellIndex={cellIndex}
            baseSize={baseSize}
            position={position}
            value={board.cells[cellIndex] ?? null}
            source={getSource(cellIndex)}
            memo={getNumberPyramidMemo({ memos }, cellIndex)}
            selected={cellIndex === selectedCellIndex}
            violating={violatingCells.has(cellIndex)}
            focusable={cellIndex === tabStopCellIndex}
            disabled={interactionDisabled}
            overlay={renderCellOverlay?.(cellIndex)}
            style={{
              gridColumn: `${position.row + position.column * 2 + 1} / span 2`,
              gridRow: baseSize - position.row,
            }}
            onSelect={() => onSelectCell(cellIndex)}
          />
        ))}
      </div>
    </div>
  );
}
