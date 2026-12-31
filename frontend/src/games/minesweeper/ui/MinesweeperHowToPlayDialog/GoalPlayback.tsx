import { useMemo } from "react";

import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import {
  createMinesweeperExampleBoard,
  type MinesweeperExampleBoard,
  solveMinesweeperExample,
} from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/example-board";
import { goalFigure } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/HowToPlayBoard";

function renderBoard(example: MinesweeperExampleBoard, cleared: boolean) {
  return (
    <HowToPlayBoard
      example={example}
      size="goal"
      label="ゴールの盤面"
      cleared={cleared}
    />
  );
}

export function GoalPlayback() {
  const start = useMemo(() => createMinesweeperExampleBoard(goalFigure), []);
  const goal = useMemo(() => solveMinesweeperExample(start), [start]);

  return (
    <HowToPlayGoalCrossFade
      start={renderBoard(start, false)}
      goal={renderBoard(goal, true)}
      skipLabel="開き終えた姿まで飛ばす"
    />
  );
}
