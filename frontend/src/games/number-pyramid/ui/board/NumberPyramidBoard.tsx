import type { CSSProperties, ReactNode } from "react";

import { NUMBER_PYRAMID_DISPLAY_NAME } from "@/games/number-pyramid/display-name";
import {
  listNumberPyramidCellPositions,
  type NumberPyramidBoard as NumberPyramidBoardState,
} from "@/games/number-pyramid/puzzle/board";
import {
  listNumberPyramidViolatingCells,
  type NumberPyramidViolations,
} from "@/games/number-pyramid/puzzle/rules";
import type { NumberPyramidMemo } from "@/games/number-pyramid/puzzle/state";
import { NumberPyramidCell } from "@/games/number-pyramid/ui/board/NumberPyramidBoard/NumberPyramidCell";

type NumberPyramidBoardProps = {
  clues: NumberPyramidBoardState;
  board: NumberPyramidBoardState;
  memos: readonly NumberPyramidMemo[];
  selectedCellIndex: number | null;
  violations: NumberPyramidViolations;
  interactionDisabled: boolean;
  renderCellOverlay?: (cellIndex: number) => ReactNode;
  onSelectCell: (cellIndex: number) => void;
};

const emptyMemo: NumberPyramidMemo = { numbers: [], draft: null };

export function NumberPyramidBoard({
  clues,
  board,
  memos,
  selectedCellIndex,
  violations,
  interactionDisabled,
  renderCellOverlay,
  onSelectCell,
}: NumberPyramidBoardProps) {
  const { baseSize } = board;
  const violatingCells = listNumberPyramidViolatingCells(violations);
  const positionedCells = listNumberPyramidCellPositions(baseSize).map(
    (position, cellIndex) => ({ position, cellIndex }),
  );
  // 読み上げと Tab の順を、見た目どおり上の段からにする。
  const cellsFromTop = [...positionedCells].sort(
    (left, right) => right.position.row - left.position.row,
  );

  return (
    <div className="w-full [container-type:inline-size]">
      <div
        role="group"
        aria-label={`${NUMBER_PYRAMID_DISPLAY_NAME}盤面`}
        className="grid aspect-square touch-manipulation select-none"
        style={
          {
            "--number-pyramid-cell": `calc(100cqw / ${baseSize})`,
            // 上のマスは下の2マスの境目に載るので、マスの半分を1列とする。
            gridTemplateColumns: `repeat(${baseSize * 2}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${baseSize}, minmax(0, 1fr))`,
          } as CSSProperties
        }
      >
        {cellsFromTop.map(({ position, cellIndex }) => (
          <NumberPyramidCell
            key={cellIndex}
            position={position}
            value={board.cells[cellIndex] ?? null}
            clue={clues.cells[cellIndex] !== null}
            memo={memos[cellIndex] ?? emptyMemo}
            selected={cellIndex === selectedCellIndex}
            violating={violatingCells.has(cellIndex)}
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
