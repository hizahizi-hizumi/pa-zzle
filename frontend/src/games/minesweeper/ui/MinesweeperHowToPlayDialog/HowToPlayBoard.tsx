import type { CSSProperties } from "react";
import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import type { HowToPlayPressHintGesture } from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { MinesweeperInputMode } from "@/games/minesweeper/input-mode";
import { MinesweeperBoard } from "@/games/minesweeper/ui/board/MinesweeperBoard";
import {
  listMinesweeperExampleVisibleCells,
  type MinesweeperExampleBoard,
  type MinesweeperExampleCandidate,
} from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/example-board";
import { CellMarks } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/HowToPlayBoard/CellMarks";
import { minesweeperGroundDesign } from "@/games/minesweeper/ui/minesweeper-ground-design";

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
  cleared?: boolean;
  onRevealCell?: (cellIndex: number) => void;
  onToggleFlag?: (cellIndex: number) => void;
  onChordCell?: (cellIndex: number) => void;
};

/** ゴールの盤面だけは白いページに直に出るので、端が見えるよう、プレイ画面の地を周りに見せる。 */
const GOAL_GROUND_PADDING = "0.5rem";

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
  cleared = false,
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
  const sceneAttributes = getPlaySceneAttributes(minesweeperGroundDesign);
  const style: CSSProperties = {
    ...sceneAttributes.style,
    width:
      size === "goal"
        ? goalBoardWidth
        : `calc(${columns} * var(--minesweeper-figure-cell))`,
    padding: size === "goal" ? GOAL_GROUND_PADDING : undefined,
  };

  const board = (
    <MinesweeperBoard
      rows={rows}
      columns={columns}
      cells={cells}
      mode={mode}
      interactionDisabled={!interactive || interactionDisabled}
      cleared={cleared}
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
      <div
        {...sceneAttributes}
        className={`shrink-0 ${sizeClassNames[size]}`}
        style={style}
      >
        {board}
      </div>
    );
  }
  return (
    <div
      {...sceneAttributes}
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
