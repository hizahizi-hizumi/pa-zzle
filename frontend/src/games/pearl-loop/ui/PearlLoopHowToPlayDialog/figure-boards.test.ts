import {
  inspectPearlLoopBoard,
  isPearlLoopSolved,
} from "@/games/pearl-loop/puzzle/rules";
import {
  createGoalFigure,
  goalThreadCount,
  pearlLoopHowToPlayExamples,
} from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";

describe("createGoalFigure", () => {
  test("糸を全部引くと、本番の判定でクリアになること", () => {
    const { board, edgeStates } = createGoalFigure(goalThreadCount);

    const solved = isPearlLoopSolved(board, edgeStates);

    expect(solved).toBe(true);
  });

  test("途中の盤面には、渡した数だけ糸を引くこと", () => {
    const { edgeStates } = createGoalFigure(5);

    const threadCount = edgeStates.filter((state) => state === "thread").length;

    expect(threadCount).toBe(5);
  });

  test("引いていく途中のどの盤面にも、決まりを破った印が出ないこと", () => {
    const statuses = Array.from({ length: goalThreadCount + 1 }, (_, count) => {
      const { board, edgeStates } = createGoalFigure(count);
      return inspectPearlLoopBoard(board, edgeStates);
    });

    const violated = statuses.filter(
      ({ pearlStates, branchingCells, prematureLoops }) =>
        pearlStates.includes("broken") ||
        branchingCells.length + prematureLoops.length > 0,
    );

    expect(violated).toEqual([]);
  });
});

describe("例の手がかり", () => {
  test("最初に示す手がかりが、例の最初の盤面のものであること", () => {
    const starts = pearlLoopHowToPlayExamples
      .filter(({ hints }) => hints.length > 0)
      .map(({ edgeStates, hints }) => [hints[0]?.edgeStates, edgeStates]);

    const mismatched = starts.filter(
      ([hinted, start]) => JSON.stringify(hinted) !== JSON.stringify(start),
    );

    expect(mismatched).toEqual([]);
  });
});
