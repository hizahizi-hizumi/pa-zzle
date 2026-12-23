import {
  inspectLoopPuzzleBoard,
  isLoopPuzzleSolved,
} from "@/games/loop-puzzle/puzzle/rules";
import {
  clueFigures,
  createGoalFigure,
  goalLineCount,
  loopFigures,
  pathFigures,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";

describe("createGoalFigure", () => {
  test("線を全部引くと、本番の判定でクリアになること", () => {
    const { board, edgeStates } = createGoalFigure(goalLineCount);

    const solved = isLoopPuzzleSolved(board, edgeStates);

    expect(solved).toBe(true);
  });

  test("途中の盤面には、渡した数だけ線を引くこと", () => {
    const { edgeStates } = createGoalFigure(5);

    const lineCount = edgeStates.filter((state) => state === "line").length;

    expect(lineCount).toBe(5);
  });
});

describe("ルールの例", () => {
  test("数字の例が、ちょうどと多すぎになっていること", () => {
    const states = clueFigures.map(
      ({ board, edgeStates }) =>
        inspectLoopPuzzleBoard(board, edgeStates).clueStates[1],
    );

    expect(states).toEqual(["settled", "over"]);
  });

  test("枝分かれの例にだけ、枝分かれした点があること", () => {
    const branching = pathFigures.map(
      ({ board, edgeStates }) =>
        inspectLoopPuzzleBoard(board, edgeStates).branchingDots.length > 0,
    );

    expect(branching).toEqual([true, false]);
  });

  test("輪の例のうち、輪が1つの例だけを輪が仕上がった姿にすること", () => {
    const finished = loopFigures.map(
      ({ board, edgeStates }) =>
        !inspectLoopPuzzleBoard(board, edgeStates).onlyLoopUnfinished,
    );

    expect(finished).toEqual([true, false]);
  });
});
