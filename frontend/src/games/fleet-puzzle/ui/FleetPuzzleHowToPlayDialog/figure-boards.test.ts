import {
  fillFleetPuzzleBlanks,
  formatFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  findFleetPuzzleRuleViolations,
  isFleetPuzzleSolved,
} from "@/games/fleet-puzzle/puzzle/rules";
import { fleetPuzzleTutorialBoard } from "@/games/fleet-puzzle/tutorial/tutorial";
import {
  clueExamples,
  goalBoard,
  lineExamples,
  parseFleetPuzzleFigure,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";
import {
  goalFigure,
  goalMarks,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/goal-playback";

describe("ゴールの盤面", () => {
  test("数字と船の一覧の合計が合い、最後の姿がクリアになること", () => {
    const solved = isFleetPuzzleSolved(goalFigure.board, goalMarks);

    expect(solved).toBe(true);
  });

  test("最初から見えているマスの形が、最後の姿と食い違わないこと", () => {
    const { touchingPairs } = findFleetPuzzleRuleViolations(
      goalFigure.board,
      fillFleetPuzzleBlanks(goalMarks),
    );

    expect(touchingPairs).toEqual([]);
    expect(goalMarks[17]).toBe("water");
  });

  test("これから解くチュートリアルの盤面の答えを見せないこと", () => {
    const { board } = parseFleetPuzzleFigure(goalBoard);

    expect(formatFleetPuzzleBoard(board)).not.toBe(
      formatFleetPuzzleBoard(fleetPuzzleTutorialBoard),
    );
  });
});

describe("例の対", () => {
  const pairs = [
    ["数字の例", clueExamples],
    ["数字を押す例", lineExamples],
  ] as const;

  test.each(pairs)("%s で、比べる2つの盤面の数字をそろえること", (_, pair) => {
    const clues = pair.map((example) => {
      const { board } = parseFleetPuzzleFigure(example);
      return [board.rowClues, board.columnClues];
    });

    expect(clues[0]).toEqual(clues[1]);
  });
});
