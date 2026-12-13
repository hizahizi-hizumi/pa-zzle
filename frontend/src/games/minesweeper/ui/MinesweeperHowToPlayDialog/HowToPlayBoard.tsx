import type { CSSProperties } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import type { HowToPlayPressHintGesture } from "@/components/HowToPlayPressHint";
import {
  MinesweeperBoard,
  type MinesweeperInputMode,
} from "@/games/minesweeper/ui/board/MinesweeperBoard";
import {
  MINESWEEPER_BOARD_GAP_PX,
  MINESWEEPER_BOARD_PADDING_INLINE_PX,
} from "@/games/minesweeper/ui/board/MinesweeperBoardGrid";
import {
  listMinesweeperExampleVisibleCells,
  type MinesweeperExampleBoard,
  type MinesweeperExampleCandidate,
} from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/example-board";
import { CellMarks } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/HowToPlayBoard/CellMarks";

type MinesweeperHowToPlayBoardSize = "goal" | "example" | "inherited";

type MinesweeperHowToPlayHint = {
  cellIndex: number;
  press: HowToPlayPressHintGesture;
};

type HowToPlayBoardProps = {
  example: MinesweeperExampleBoard;
  size: MinesweeperHowToPlayBoardSize;
  mode?: MinesweeperInputMode;
  candidates?: ReadonlyMap<number, MinesweeperExampleCandidate>;
  hint?: MinesweeperHowToPlayHint | null;
  pressedCellIndex?: number;
  label?: string;
  interactionDisabled?: boolean;
  onRevealCell?: (cellIndex: number) => void;
  onToggleFlag?: (cellIndex: number) => void;
  onChordCell?: (cellIndex: number) => void;
};

function getBoardWidth(columns: number): string {
  return `calc(${columns} * var(--minesweeper-figure-cell) + ${(columns - 1) * MINESWEEPER_BOARD_GAP_PX + MINESWEEPER_BOARD_PADDING_INLINE_PX}px)`;
}

const goalBoardWidth = `min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px))`;

const sizeClassNames = {
  goal: "",
  example:
    "[--minesweeper-figure-cell:40px] lg:[--minesweeper-figure-cell:48px]",
  inherited: "",
} as const satisfies Record<MinesweeperHowToPlayBoardSize, string>;

function ignorePress() {}

export function HowToPlayBoard({
  example,
  size,
  mode = "reveal",
  candidates,
  hint,
  pressedCellIndex,
  label,
  interactionDisabled = false,
  onRevealCell,
  onToggleFlag,
  onChordCell,
}: HowToPlayBoardProps) {
  const { rows, columns } = example.board;
  const cells = listMinesweeperExampleVisibleCells(example);
  const interactive =
    onRevealCell !== undefined ||
    onToggleFlag !== undefined ||
    onChordCell !== undefined;
  const style: CSSProperties = {
    width: size === "goal" ? goalBoardWidth : getBoardWidth(columns),
  };

  const board = (
    <MinesweeperBoard
      rows={rows}
      columns={columns}
      cells={cells}
      mode={mode}
      interactionDisabled={!interactive || interactionDisabled}
      onRevealCell={onRevealCell ?? ignorePress}
      onToggleFlag={onToggleFlag ?? ignorePress}
      onChordCell={onChordCell ?? ignorePress}
      renderCellOverlay={(cellIndex) => {
        const candidate = candidates?.get(cellIndex);
        const hinted = hint?.cellIndex === cellIndex;
        const pressed = pressedCellIndex === cellIndex;
        if (candidate === undefined && !hinted && !pressed) {
          return null;
        }
        return (
          <CellMarks
            candidate={candidate}
            hint={hinted ? hint?.press : undefined}
            pressed={pressed}
            occupied={cells[cellIndex]?.state !== "hidden"}
          />
        );
      }}
    />
  );

  if (interactive) {
    return (
      <div className={`shrink-0 ${sizeClassNames[size]}`} style={style}>
        {board}
      </div>
    );
  }
  return (
    <div
      role={label === undefined ? undefined : "img"}
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
      className={`shrink-0 ${sizeClassNames[size]}`}
      style={style}
    >
      {/* 本番の盤面部品は押せないマスもボタンで描くので、絵の中身として読み上げない。 */}
      <div aria-hidden="true">{board}</div>
    </div>
  );
}
