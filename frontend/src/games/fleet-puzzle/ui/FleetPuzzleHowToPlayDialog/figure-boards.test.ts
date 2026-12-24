import {
  fillFleetPuzzleBlanks,
  formatFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  findFleetPuzzleRuleViolations,
  isFleetPuzzleSolved,
} from "@/games/fleet-puzzle/puzzle/rules";
import { getNextFleetPuzzleMark } from "@/games/fleet-puzzle/puzzle/transitions";
import { fleetPuzzleTutorialBoard } from "@/games/fleet-puzzle/tutorial/tutorial";
import {
  clueExamples,
  cycleMarks,
  goalBoard,
  lineExamples,
  parseFleetPuzzleFigure,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";
import {
  createGoalMarks,
  goalFigure,
  goalShipCells,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/goal-playback";

describe("ゴールの盤面", () => {
  const goalMarks = createGoalMarks(goalShipCells.length);

  test("数字と船の一覧の合計が合い、最後の姿がクリアになること", () => {
    const solved = isFleetPuzzleSolved(goalFigure.board, goalMarks);

    expect(solved).toBe(true);
  });

  test("最後の1マスを置くまで、クリアにも違反にもならないこと", () => {
    const states = goalShipCells.map((_, count) => createGoalMarks(count));

    const early = states.filter(
      (marks) =>
        isFleetPuzzleSolved(goalFigure.board, marks) ||
        Object.values(
          findFleetPuzzleRuleViolations(goalFigure.board, marks),
        ).some((found) => found.length > 0),
    );

    expect(early).toEqual([]);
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

describe("cycleMarks", () => {
  test("本番で押すたびに変わる順と一致すること", () => {
    const next = cycleMarks.slice(0, -1).map(getNextFleetPuzzleMark);

    expect(next).toEqual(cycleMarks.slice(1));
  });
});
